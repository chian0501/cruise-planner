(() => {
  'use strict';
  const catalog = window.CruisePhotoCatalog || {};
  const filePattern = /^photos\/[a-z0-9-]+-[a-f0-9]{10}\.webp$/;
  const publicPhotos = id => Object.hasOwn(catalog, id) && Array.isArray(catalog[id])
    ? catalog[id].filter(entry => entry && filePattern.test(entry.file)) : [];
  // Personal attachments never leave the browser. Keep them apart from published
  // photos and the small localStorage records; use one image per card.
  let tripId = '', loadVersion = 0, dbPromise;
  const localPhotos = new Map();
  const maxPhotoBytes = 350 * 1024, maxPhotoSide = 960;
  const keyFor = (kind, id) => kind + ':' + id;
  const storageKey = (trip, key) => JSON.stringify([trip, key]);
  function database() {
    if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
      try {
        const request = indexedDB.open('cruise-local-photos-v1', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('images', {keyPath:'key'}).createIndex('trip', 'trip');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(Error('瀏覽器無法使用照片儲存空間'));
        request.onblocked = () => reject(Error('請關閉其他舊版網頁後重試'));
      } catch (error) { reject(error); }
    }).catch(error => { dbPromise = null; throw error; });
    return dbPromise;
  }
  function cachePhoto(key, blob) {
    const old = localPhotos.get(key);
    if (old) URL.revokeObjectURL(old);
    localPhotos.delete(key);
    if (blob instanceof Blob && blob.type === 'image/jpeg') localPhotos.set(key, URL.createObjectURL(blob));
  }
  function resetCache(trip) {
    const version = ++loadVersion;
    for (const url of localPhotos.values()) URL.revokeObjectURL(url);
    localPhotos.clear(); tripId = trip;
    return version;
  }
  async function readRows(trip) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('images', 'readonly');
      const request = tx.objectStore('images').index('trip').getAll(trip);
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(Error('讀不到這趟旅程的自訂照片。'));
    });
  }
  async function load(trip) {
    const version = resetCache(trip);
    try {
      const rows = await readRows(trip);
      if (version !== loadVersion) return;
      for (const row of rows) cachePhoto(row.card, row.blob);
    } catch (_) { /* Published reference images still work without local storage. */ }
  }
  async function replaceRows(trip, rows, writeStorage) {
    const db = await database();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('images', 'readwrite');
      const store = tx.objectStore('images');
      let rollback, failure;
      tx.oncomplete = resolve;
      tx.onabort = () => {
        try { rollback?.(); }
        catch (error) { failure = error; }
        reject(failure || Error('無法儲存照片，可能是瀏覽器空間不足。'));
      };
      const keys = store.index('trip').getAllKeys(trip);
      keys.onsuccess = () => {
        try {
          for (const key of keys.result) store.delete(key);
          for (const { card, blob } of rows) store.put({ key: storageKey(trip, card), trip, card, blob });
          // The last request runs after all photo writes. Keep the transaction open
          // until both synchronous localStorage writes can be rolled back on abort.
          store.index('trip').count(trip).onsuccess = () => {
            try { rollback = writeStorage(); }
            catch (error) { failure = error; tx.abort(); }
          };
        } catch (error) { failure = error; tx.abort(); }
      };
    });
    resetCache(trip);
    for (const { card, blob } of rows) cachePhoto(card, blob);
  }
  function jpegSize(bytes) {
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
    let size, scanning = false, hasScan = false;
    for (let offset = 2; offset < bytes.length;) {
      if (bytes[offset++] !== 0xff) {
        if (scanning) continue;
        return null;
      }
      while (bytes[offset] === 0xff) offset++;
      const marker = bytes[offset++];
      if (scanning && (marker === 0 || (marker >= 0xd0 && marker <= 0xd7))) continue;
      if (marker === 0xd9) return hasScan && offset === bytes.length ? size : null;
      if (marker < 0xc0 || marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || offset + 2 > bytes.length) return null;
      const length = bytes[offset] * 256 + bytes[offset + 1];
      if (length < 2 || offset + length > bytes.length) return null;
      if ([0xc0, 0xc1, 0xc2].includes(marker)) {
        if (size || length < 8 || bytes[offset + 2] !== 8) return null;
        size = { height: bytes[offset + 3] * 256 + bytes[offset + 4], width: bytes[offset + 5] * 256 + bytes[offset + 6] };
      }
      scanning = marker === 0xda;
      if (scanning && !size) return null;
      hasScan ||= scanning;
      offset += length;
    }
    return null;
  }
  async function checkJPEG(blob) {
    const invalid = () => Error('自訂照片必須是可讀取的 JPEG（最長邊 960 像素、單張 350 KiB 以內）。');
    if (!(blob instanceof Blob) || blob.type !== 'image/jpeg' || !blob.size || blob.size > maxPhotoBytes) throw invalid();
    const size = jpegSize(new Uint8Array(await blob.arrayBuffer()));
    if (!size?.width || !size.height || Math.max(size.width, size.height) > maxPhotoSide) throw invalid();
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(invalid());
        image.src = url;
      });
      if (!image.naturalWidth || !image.naturalHeight || Math.max(image.naturalWidth, image.naturalHeight) > maxPhotoSide) throw invalid();
    } finally { URL.revokeObjectURL(url); }
  }
  function getPhotos(id, localKey = '') {
    const localUrl = localPhotos.get(localKey);
    return localUrl ? [{localUrl, note:'你自己新增的照片・僅此瀏覽器儲存'}] : publicPhotos(id);
  }
  async function compress(file) {
    if (file.size > 35 * 1024 * 1024) throw Error('照片超過 35 MB，請先縮小。');
    if (!file.type.startsWith('image/') || /svg/i.test(file.type) || /\.svgz?$/i.test(file.name)) throw Error('請選擇 JPG、PNG 或其他相簿照片。');
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise((resolve,reject) => {
        img.onload = resolve;
        img.onerror = () => reject(Error('無法讀取這張照片，請改用 JPG 或 PNG。'));
        img.src = url;
      });
      if (!img.naturalWidth || !img.naturalHeight || img.naturalWidth * img.naturalHeight > 60000000) throw Error('照片尺寸太大，請先縮小。');
      const ratio = Math.min(1,maxPhotoSide / Math.max(img.naturalWidth,img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1,Math.round(img.naturalWidth*ratio));
      canvas.height = Math.max(1,Math.round(img.naturalHeight*ratio));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle='#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      let blob;
      for (const quality of [.85,.72,.6,.45]) {
        blob = await new Promise(resolve => canvas.toBlob(resolve,'image/jpeg',quality));
        if (blob && blob.size <= maxPhotoBytes) break;
      }
      if (!blob || blob.type !== 'image/jpeg' || blob.size > maxPhotoBytes) throw Error('照片壓縮失敗，請選擇較小的圖片。');
      return blob;
    } finally { URL.revokeObjectURL(url); }
  }
  function editorFields(id, localKey) {
    const [photo] = getPhotos(id,localKey);
    return '<div class="full local-photo-field"><label>照片（選填）<input type="file" name="local-photo" accept="image/*"></label>' +
      (photo ? '<img class="local-photo-preview" src="' + escape(photoSrc(photo)) + '" alt="目前的照片">' : '') +
      (localPhotos.has(localKey) ? '<label class="check"><input type="checkbox" name="remove-local-photo"> 移除自訂照片（恢復原本配圖）</label>' : '') +
      '<p>照片會自動縮小並存於此瀏覽器。換裝置時，請到「更多 → 完整備份／搬家」一起帶走。</p><p class="local-photo-error" role="alert" hidden></p></div>';
  }
  async function saveEditor(form, localKey) {
    const field = form.elements.namedItem('local-photo');
    const file = field?.files?.[0];
    const remove = form.elements.namedItem('remove-local-photo')?.checked;
    if (!file && !remove) return true;
    if (form.dataset.photoBusy) return false;
    form.dataset.photoBusy = '1';
    const buttons = Array.from(form.querySelectorAll('button')).filter(b=>!b.disabled);
    buttons.forEach(b=>b.disabled=true);
    const error = form.querySelector('.local-photo-error');
    error.hidden = true;
    try {
      const trip = tripId, blob = file ? await compress(file) : null;
      const db = await database();
      await new Promise((resolve,reject) => {
        const tx=db.transaction('images','readwrite'), store=tx.objectStore('images');
        const key=storageKey(trip,localKey);
        if (blob) store.put({key,trip,card:localKey,blob}); else store.delete(key);
        tx.oncomplete=resolve;
        tx.onabort=tx.onerror=()=>reject(Error('照片未儲存，可能是瀏覽器空間不足。請重試。'));
      });
      if (trip === tripId) cachePhoto(localKey,blob);
      return true;
    } catch (err) {
      error.textContent=err.message || '照片儲存失敗，請重試。'; error.hidden=false; return false;
    } finally {
      delete form.dataset.photoBusy;
      buttons.forEach(b=>b.disabled=false);
    }
  }
  const embedded = window.__EMBED && window.CruisePhotoBytes;
  const imageUrl = file => embedded
    ? (/^[A-Za-z0-9+/]+={0,2}$/.test(embedded[file] || '') ? 'data:image/webp;base64,' + embedded[file] : 'data:,')
    : file;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);

  const photoSrc = photo => photo.localUrl || imageUrl(photo.file);
  function picture(id, label, localKey) {
    const [photo] = getPhotos(id, localKey);
    return photo ? '<img class="shop-big-photo" src="' + escape(photoSrc(photo)) + '" alt="' + escape(label) + '">' : '';
  }
  function thumb(id, label, icon, size = '', product = false, localKey = '') {
    const [photo] = getPhotos(id,localKey);
    // An empty private catalog entry requests an icon for a reviewed missing photo.
    const fallback = icon || (product && Object.hasOwn(catalog, id) ? '🛍️' : '');
    if (!photo) return fallback ? '<span class="cat-icon ' + size + '" aria-hidden="true">' + fallback + '</span>' : '';
    return '<button type="button" class="cat-icon photo-thumb ' + size + (product ? ' photo-product' : '') +
      '" data-photo-id="' + escape(id) + '" data-local-photo-key="' + escape(localKey) + '" data-photo-label="' + escape(label) +
      '" aria-label="' + escape('看照片・' + label) + '"><span aria-hidden="true">' + fallback +
      '</span><img src="' + escape(photoSrc(photo)) + '" alt="" loading="lazy" decoding="async"></button>';
  }

  function sourceLink(url, label) {
    try {
      const safe = new URL(url);
      if (safe.protocol === 'https:' && !safe.username && !safe.password && !safe.port &&
          safe.hostname.includes('.') && !/notion|secure|localhost|file-block|amazonaws\.com$/i.test(safe.hostname) &&
          !/^(?:\d+\.){3}\d+$/.test(safe.hostname) &&
          ![...safe.searchParams.keys()].some(k => /token|signature|credential|auth|session|key|x-amz|expires/i.test(k))) {
        return '<a href="' + escape(safe.href) + '" target="_blank" rel="noopener noreferrer">' + escape(label) + '</a>';
      }
    } catch {}
    return escape(label);
  }

  function open(button) {
    const photos = getPhotos(button.dataset.photoId, button.dataset.localPhotoKey);
    if (!photos.length) return;
    let dialog = document.getElementById('cruise-photo');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'cruise-photo';
      dialog.setAttribute('aria-labelledby', 'cruise-photo-title');
      document.body.appendChild(dialog);
    }
    const title = escape(button.dataset.photoLabel);
    dialog.innerHTML = '<form method="dialog"><div class="dlghead"><h2 id="cruise-photo-title">' + title +
      '</h2><button type="submit" class="iconbtn" aria-label="關閉照片" autofocus>✕</button></div></form>' +
      '<div class="photo-gallery">' + photos.map(photo => {
        const credit = photo.credit ? sourceLink(photo.source, photo.credit) + ' · ' + sourceLink(photo.licenseUrl, photo.license) :
          photo.source ? sourceLink(photo.source, photo.sourceLabel || '圖片來源頁') : '';
        return '<figure><img src="' + escape(photoSrc(photo)) + '" alt="' + title + '" decoding="async">' +
          (photo.note || credit ? '<figcaption>' + escape(photo.note) + (credit ? '<div>' + credit + '</div>' : '') + '</figcaption>' : '') +
          '</figure>';
      }).join('') + '</div>';
    if (!dialog.open) dialog.showModal();
  }

  document.addEventListener('error', event => {
    const image = event.target;
    if (image.matches?.('.photo-thumb img')) {
      const button = image.closest('button');
      const fallback = button.firstElementChild;
      fallback.className = button.classList.contains('cat-icon-lg') ? 'cat-icon cat-icon-lg' : 'cat-icon';
      button.replaceWith(fallback);
    } else if (image.matches?.('#cruise-photo img')) {
      const text = document.createElement('p');
      text.textContent = '照片暫時無法顯示';
      image.replaceWith(text);
    }
  }, true);
  document.addEventListener('click', event => {
    const button = event.target.closest?.('[data-photo-id]');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    open(button);
  }, true);
  window.CruisePhotos = { thumb, picture, keyFor, load, editorFields, saveEditor, readRows, replaceRows, checkJPEG, maxPhotoBytes };
})();
