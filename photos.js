(() => {
  'use strict';
  const catalog = window.CruisePhotoCatalog || {};
  const filePattern = /^photos\/[a-z0-9-]+-[a-f0-9]{10}\.webp$/;
  const getPhotos = id => Object.hasOwn(catalog, id) && Array.isArray(catalog[id])
    ? catalog[id].filter(entry => entry && filePattern.test(entry.file)) : [];
  const embedded = window.__EMBED && window.CruisePhotoBytes;
  const imageUrl = file => embedded
    ? (/^[A-Za-z0-9+/]+={0,2}$/.test(embedded[file] || '') ? 'data:image/webp;base64,' + embedded[file] : 'data:,')
    : file;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);

  function thumb(id, label, icon, size = '', product = false) {
    const [photo] = getPhotos(id);
    // An empty private catalog entry requests an icon for a reviewed missing photo.
    const fallback = icon || (product && Object.hasOwn(catalog, id) ? '🛍️' : '');
    if (!photo) return fallback ? '<span class="cat-icon ' + size + '" aria-hidden="true">' + fallback + '</span>' : '';
    return '<button type="button" class="cat-icon photo-thumb ' + size + (product ? ' photo-product' : '') +
      '" data-photo-id="' + escape(id) + '" data-photo-label="' + escape(label) +
      '" aria-label="' + escape('看照片・' + label) + '"><span aria-hidden="true">' + fallback +
      '</span><img src="' + imageUrl(photo.file) + '" alt="" loading="lazy" decoding="async"></button>';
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
    const photos = getPhotos(button.dataset.photoId);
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
        return '<figure><img src="' + imageUrl(photo.file) + '" alt="' + title + '" decoding="async">' +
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
  window.CruisePhotos = { thumb };
})();
