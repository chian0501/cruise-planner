/* 購物的瀏覽器狀態與靜態目錄分離；不寫 trip、spend、草稿或網路。 */
(function () {
  'use strict';
  const catalog = () => window.CruiseShopCatalog;
  const STATUS = { must: '必買', want: '想買', maybe: '隨緣', unavailable: '缺貨', bought: '已買' };
  const sessions = new Map();
  let activeId = '', hooks = {}, host = null;
  const filters = { query: '', group: 'all', status: 'all' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const str = (s, n = 2000) => typeof s === 'string' ? s.slice(0, n) : '';
  const validId = id => typeof id === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,159}$/.test(id) && !['constructor', 'prototype'].includes(id);
  const key = id => 'cruise-shop-v1:' + id;
  const blank = () => ({ version: 1, entries: Object.create(null), custom: [] });
  const current = () => sessions.get(activeId);
  function safeURL(url) {
    try { const u = new URL(url); return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password ? u.href : ''; }
    catch (_) { return ''; }
  }
  function product(p) {
    if (!p || !validId(p.id)) return null;
    return { id: p.id, group: str(p.group, 80) || 'custom', zh: str(p.zh, 240) || '未命名商品', ja: str(p.ja, 1000) || '日文品名待核',
      category: str(p.category, 80) || '自訂', price: { amount: typeof p.price?.amount === 'number' && Number.isFinite(p.price.amount) ? p.price.amount : null,
        currency: 'JPY', label: str(p.price?.label, 500) || '價格待核' },
      stores: Array.isArray(p.stores) ? p.stores.map(x => str(x, 200)).filter(Boolean).slice(0, 10) : [],
      sources: Array.isArray(p.sources) ? p.sources.filter(x => x && safeURL(x.url)).slice(0, 10).map(x => ({ label: str(x.label, 100) || '來源（需網路）', url: safeURL(x.url) })) : [],
      evidence: str(p.evidence), note: str(p.note), stock: 'unconfirmed' };
  }
  function record(r = {}) {
    return { ...r, status: Object.hasOwn(STATUS, r.status) ? r.status : 'maybe',
      qty: Number.isFinite(Number(r.qty)) && Number(r.qty) >= 1 ? Math.min(9999, Math.floor(Number(r.qty))) : 1,
      paid: r.paid !== null && r.paid !== '' && Number.isFinite(Number(r.paid)) && Number(r.paid) >= 0 ? Number(r.paid) : null,
      currency: ['JPY', 'TWD', 'USD'].includes(r.currency) ? r.currency : 'JPY', note: str(r.note) };
  }
  function readSession(id) {
    const session = { data: blank(), dirty: false, error: '', blocked: false, saved: false, incomplete: false };
    try {
      const text = localStorage.getItem(key(id));
      if (text) {
        const raw = JSON.parse(text);
        if (raw.version !== 1 || !raw.entries || typeof raw.entries !== 'object' || Array.isArray(raw.entries) || !Array.isArray(raw.custom)) throw new Error('格式待確認');
        session.data = { ...raw, version: 1, entries: Object.create(null), custom: raw.custom.map(product).filter(Boolean) };
        for (const [id, r] of Object.entries(raw.entries)) {
          if (validId(id) && r && typeof r === 'object' && !Array.isArray(r)) session.data.entries[id] = record(r);
          else session.incomplete = true;
        }
        session.incomplete ||= session.data.custom.length !== raw.custom.length;
      }
    } catch (_) {
      session.blocked = true;
      session.error = '讀不到原有購物紀錄，尚未覆寫。請保留此瀏覽器資料，按「重新讀取」再試。';
    }
    return session;
  }
  function load(id) {
    activeId = id;
    if (!sessions.has(id)) sessions.set(id, readSession(id));
    filters.query = ''; filters.group = 'all'; filters.status = 'all';
  }
  function backupSnapshot(id) {
    const s = current();
    if (id !== activeId || !s || s.blocked || s.incomplete) throw Error('讀不到完整的購物紀錄，未建立備份。');
    return JSON.parse(JSON.stringify(s.data));
  }
  function restoreBackup(id, data) {
    const entries = Object.assign(Object.create(null), data.entries);
    sessions.set(id, { data: { ...data, entries }, dirty: false, error: '', blocked: false, saved: true, incomplete: false });
    load(id);
  }
  function persist() {
    const s = current();
    if (!s || s.blocked) return false;
    try {
      localStorage.setItem(key(activeId), JSON.stringify(s.data));
      s.dirty = false; s.saved = true; s.error = ''; s.incomplete = false;
      return true;
    } catch (_) {
      s.dirty = true; s.saved = false;
      s.error = '尚未儲存：瀏覽器空間不足或禁止儲存。本次修改暫留此頁，重新整理會遺失；請按「重試儲存」。行程草稿未受影響。';
      hooks.toast?.('購物尚未儲存，請保留此頁並重試');
      return false;
    }
  }
  function allProducts() {
    const s = current(); if (!s) return [];
    const seeded = activeId === catalog().tripId ? catalog().items.map(product).filter(Boolean) : [];
    const all = seeded.concat(s.data.custom);
    const seen = new Set(all.map(p => p.id));
    // 下架／目錄變更時保留已操作商品的快照和狀態，絕不清理未知 ID。
    for (const [id, r] of Object.entries(s.data.entries)) if (!seen.has(id)) {
      all.push({ ...(product(r.snapshot) || product({ id, zh: '先前儲存的商品（目錄未提供）' })), group: 'saved', retired: true });
    }
    return all;
  }
  function stateFor(id) { return record(current().data.entries[id]); }
  function setRecord(p, updates) {
    const s = current(); if (s.blocked) return;
    s.data.entries[p.id] = { ...stateFor(p.id), ...updates, snapshot: product(p) };
    s.dirty = true; persist();
  }
  function groupList() {
    return (activeId === catalog().tripId ? catalog().groups.slice() : []).concat([
      { id: 'custom', title: '自己加的商品', note: '只存在這個瀏覽器。' },
      { id: 'saved', title: '目錄已調整・保留的紀錄', note: '保留先前商品快照及購買狀態。' }
    ]);
  }
  function groupsForStop(tripId, stopId) { return tripId === catalog().tripId ? (catalog().stopGroups[stopId] || []) : []; }
  function filterForStop(tripId, stopId) {
    filters.group = groupsForStop(tripId, stopId)[0] || 'all'; filters.query = ''; filters.status = 'all';
  }
  function cardHTML(p) {
    const r = stateFor(p.id);
    return `<article class="shop-card status-${r.status}" data-shop-id="${esc(p.id)}">
      <div class="shop-card-heading"><div class="shop-card-label">${window.CruisePhotos.thumb(p.id, p.zh, '', '', true, window.CruisePhotos.keyFor('shop', p.id))}<div><span class="shop-category">${esc(p.category)}</span><h3>${esc(p.zh)}</h3></div></div><span class="shop-status">${STATUS[r.status]}</span></div>
      <p class="shop-ja" lang="ja">${esc(p.ja)}</p>
      <div class="shop-price">參考價：${esc(p.price.label)}<small>研究／截圖參考，非現場售價</small></div>
      <p class="shop-stock">${r.status === 'unavailable' ? '你標記為缺貨；僅此個人紀錄。' : r.status === 'bought' ? '你標記為已買；僅此個人紀錄。' : '順路找候選・庫存待核'}</p>
      ${p.retired ? '<p class="shop-retired">目錄已調整，保留先前的商品與狀態。</p>' : ''}
      <div class="shop-controls"><label>購買狀態<select data-field="status" aria-label="${esc(p.zh)} 購買狀態">${Object.entries(STATUS).map(([k,v]) => `<option value="${k}"${r.status === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="shop-qty">數量<input data-field="qty" type="number" min="1" max="9999" step="1" value="${r.qty}" aria-label="${esc(p.zh)} 數量"></label></div>
      <div class="shop-actions"><button type="button" class="btn" data-shop-edit="${esc(p.id)}">實付・備註・照片</button><button type="button" class="btn" data-shop-big="${esc(p.id)}">給店員看</button></div>
      ${r.paid != null ? `<p class="shop-paid">實付合計：${esc(r.currency)} ${r.paid.toLocaleString('zh-TW', { maximumFractionDigits: 2 })}（未計入費用）</p>` : ''}
      ${r.note ? `<p class="shop-user-note">你的備註：${esc(r.note)}</p>` : ''}
      <details class="shop-details"><summary>店家候選・包裝與來源</summary><p>尋找候選：${esc(p.stores.join('／') || '自行決定，庫存待核')}</p>${p.note ? `<p>${esc(p.note)}</p>` : ''}<p>${esc(p.evidence || '自行新增，資料未查證。')}</p>
      ${p.sources.length ? `<div class="spotlinks">${p.sources.map(x => `<a class="spotlink" href="${esc(safeURL(x.url))}" target="_blank" rel="noopener noreferrer">${esc(x.label)} ↗</a>`).join('')}</div>` : '<p>沒有已核外部商品頁，包裝請現場核對。</p>'}</details>
    </article>`;
  }
  function render(container = host) {
    if (!container || !current()) return; host = container;
    const s = current(), all = allProducts(), groups = groupList();
    const query = filters.query.trim().toLocaleLowerCase();
    const list = all.filter(p => (filters.group === 'all' || p.group === filters.group) && (filters.status === 'all' || stateFor(p.id).status === filters.status) &&
      (!query || [p.zh, p.ja, p.category, p.stores.join(' '), p.note, stateFor(p.id).note].join(' ').toLocaleLowerCase().includes(query)));
    const focused = document.activeElement?.id === 'shop-search';
    const scroll = window.scrollY;
    container.innerHTML = `<div class="shop-notice"><b>順路找・庫存待核</b><p>實付不自動計入費用</p><p class="shop-local-note">換裝置時，到「更多 → 完整備份／搬家」帶走購物紀錄。</p><details class="shop-help"><summary>說明</summary><p>參考價與庫存請現場核對；首里城固定時段、退稅與回船優先。購物只存在這台裝置；來源連結需網路。</p><button type="button" class="text-button" data-shop-expenses>費用頁手動記帳</button></details></div>
      <div class="shop-save-status${s.error ? ' error' : ''}" role="status" aria-live="polite">${esc(s.error || (s.saved ? '已儲存到此瀏覽器' : ''))}${s.error ? `<button type="button" class="btn" id="shop-retry">${s.blocked ? '重新讀取' : '重試儲存'}</button>` : ''}</div>
      <div class="shop-toolbar"><label class="shop-search-label">找商品<input type="search" id="shop-search" placeholder="中文、日文、店家或備註" value="${esc(filters.query)}"></label>
      <label>原定店家／分組<select id="shop-group"><option value="all">全部分組</option>${groups.map(g => `<option value="${g.id}"${filters.group === g.id ? ' selected' : ''}>${esc(g.title)}</option>`).join('')}</select></label>
      <label>狀態<select id="shop-status-filter"><option value="all">全部狀態</option>${Object.entries(STATUS).map(([k,v]) => `<option value="${k}"${filters.status === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      <button type="button" class="btn primary" id="shop-add"${s.blocked ? ' disabled' : ''}>＋ 自己加商品</button></div>
      <div class="shop-count" role="status">顯示 ${list.length} / ${all.length} 項・已買 ${all.filter(p => stateFor(p.id).status === 'bought').length} 項${filters.group !== 'all' || filters.query || filters.status !== 'all' ? '<button type="button" class="text-button" id="shop-clear">顯示全部</button>' : ''}</div>
      ${groups.map(g => {
        const rows = list.filter(p => p.group === g.id);
        return rows.length ? `<section class="shop-group"><div class="shop-group-title"><h3>${esc(g.title)}</h3><span>${rows.length} 項</span></div><p class="shop-group-note">${esc(g.note || '')}</p><div class="shop-grid">${rows.map(cardHTML).join('')}</div></section>` : '';
      }).join('')}
      ${!list.length ? `<p class="emptynote">${all.length ? '沒有符合的商品，試試其他搜尋或分組。' : '這趟沒有預設購物商品，可以用「自己加商品」建立清單。'}</p>` : ''}`;
    const $ = q => container.querySelector(q);
    $('#shop-search').oninput = e => { filters.query = e.target.value; render(); };
    $('#shop-group').onchange = e => { filters.group = e.target.value; render(); };
    $('#shop-status-filter').onchange = e => { filters.status = e.target.value; render(); };
    $('#shop-add').onclick = () => openEditor();
    $('[data-shop-expenses]').onclick = () => hooks.goExpenses?.();
    const clear = $('#shop-clear'); if (clear) clear.onclick = () => { filters.query = ''; filters.group = 'all'; filters.status = 'all'; render(); };
    const retry = $('#shop-retry'); if (retry) retry.onclick = () => {
      if (s.blocked) sessions.set(activeId, readSession(activeId)); else persist(); render();
    };
    container.querySelectorAll('[data-field]').forEach(el => {
      el.disabled = s.blocked;
      el.onchange = () => {
        if (!el.reportValidity()) return;
        const p = all.find(p => p.id === el.closest('[data-shop-id]').dataset.shopId);
        setRecord(p, { [el.dataset.field]: el.dataset.field === 'qty' ? Number(el.value) : el.value }); render();
      };
    });
    container.querySelectorAll('[data-shop-edit]').forEach(b => { b.disabled = s.blocked; b.onclick = () => openEditor(all.find(p => p.id === b.dataset.shopEdit)); });
    container.querySelectorAll('[data-shop-big]').forEach(b => b.onclick = () => showCard(all.find(p => p.id === b.dataset.shopBig), b));
    if (focused) { const input = $('#shop-search'); input.focus({ preventScroll: true }); input.setSelectionRange(input.value.length, input.value.length); }
    window.scrollTo(0, scroll);
  }
  function openEditor(p) {
    const isNew = !p, s = current(); if (s.blocked) return;
    const id = p?.id || 'custom-' + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
    const localPhotoKey = window.CruisePhotos.keyFor('shop', id);
    const r = p ? stateFor(p.id) : record();
    const dlg = document.getElementById('editor');
    dlg.innerHTML = `<form id="shop-form"><div class="dlghead"><h2>${isNew ? '自己加商品' : '實付・備註・照片'}</h2><button type="button" class="iconbtn" data-close aria-label="關閉">✕</button></div><div class="dlgbody">
      ${isNew ? '<label class="full">中文名稱<input name="zh" required maxlength="240"></label><label class="full">日文／包裝名稱（不知道可空白）<input name="ja" maxlength="1000"></label><label class="full">店家候選<input name="store" maxlength="200" placeholder="原動線的店家，庫存待核"></label><label class="full">商品來源網址（選填、需網路）<input name="url" type="url" placeholder="https://…"></label>' : `<p class="full shop-editor-name">${esc(p.zh)}</p>`}
      ${window.CruisePhotos.editorFields(p?.id, localPhotoKey)}
      <label>狀態<select name="status">${Object.entries(STATUS).map(([k,v]) => `<option value="${k}"${r.status === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      <label>數量<input name="qty" type="number" min="1" max="9999" step="1" required value="${r.qty}"></label>
      <label>實付合計（原幣，可留空）<input name="paid" type="number" min="0" step="0.01" inputmode="decimal" value="${r.paid ?? ''}"></label>
      <label>幣別<select name="currency">${['JPY','TWD','USD'].map(c => `<option${c === r.currency ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
      <label class="full">備註<textarea name="note" rows="3" maxlength="2000">${esc(r.note)}</textarea></label>
      <p class="full dlghint">實付填的是這筆商品的合計，不會乘數量，不會自動加入總費用；需要時到費用頁手動記一筆。</p></div>
      <div class="dlgfoot"><button type="button" class="btn" data-close>取消</button><button type="submit" class="btn primary">儲存到此瀏覽器</button></div></form>`;
    dlg.showModal();
    dlg.querySelectorAll('[data-close]').forEach(b => b.onclick = () => dlg.close());
    const f = dlg.querySelector('form');
    f.onsubmit = async e => {
      e.preventDefault(); if (f.dataset.photoBusy || !f.reportValidity()) return;
      const fd = new FormData(f);
      let next = p;
      if (isNew) {
        const url = String(fd.get('url') || '').trim();
        if (url && !safeURL(url)) { hooks.toast?.('來源只接受 http 或 https 網址'); return; }
        const name = String(fd.get('zh')).trim(); if (!name) return;
        next = product({ id, group: 'custom', zh: name,
          ja: String(fd.get('ja')).trim(), stores: [String(fd.get('store')).trim()].filter(Boolean),
          sources: url ? [{ label: '自填來源／包裝（需網路）', url }] : [], evidence: '使用者自行新增，名稱、來源與庫存尚未查證。' });
      }
      if (!await window.CruisePhotos.saveEditor(f, localPhotoKey)) return;
      p = next;
      if (isNew) s.data.custom.push(p);
      setRecord(p, { status: fd.get('status'), qty: Number(fd.get('qty')), paid: fd.get('paid') === '' ? null : Number(fd.get('paid')), currency: fd.get('currency'), note: String(fd.get('note')).trim() });
      if (isNew) { filters.query = ''; filters.group = 'custom'; filters.status = 'all'; }
      dlg.close(); render();
    };
  }
  function showCard(p, trigger) {
    const r = stateFor(p.id), ov = document.createElement('dialog');
    ov.className = 'shop-big-card'; ov.setAttribute('aria-label', '給店員看的商品卡');
    ov.innerHTML = `<button type="button" class="btn" data-close>關閉商品卡 ✕</button><div class="shop-big-content"><p lang="ja" class="shop-big-question">この商品はありますか？</p>${window.CruisePhotos.picture(p.id, p.zh, window.CruisePhotos.keyFor('shop', p.id))}<h2 lang="ja">${esc(p.ja)}</h2><p>${esc(p.zh)}</p><p class="shop-big-qty">× ${r.qty}</p><p>參考價：${esc(p.price.label)}</p><p>${esc(p.note)}</p><p class="shop-big-hint">商品名・パッケージをご確認ください。<br>請核對品名與包裝，庫存待確認。</p>${p.sources.map(x => `<a class="spotlink" href="${esc(safeURL(x.url))}" target="_blank" rel="noopener noreferrer">來源／包裝（需網路） ↗</a>`).join('')}</div>`;
    document.body.appendChild(ov); ov.showModal();
    ov.querySelector('[data-close]').onclick = () => ov.close();
    ov.onclose = () => { ov.remove(); trigger?.focus({ preventScroll: true }); };
  }
  window.addEventListener('beforeunload', e => {
    if ([...sessions.values()].some(s => s.dirty)) { e.preventDefault(); e.returnValue = ''; }
  });
  window.CruiseShop = { init: opts => { hooks = opts; }, load, render, groupsForStop, filterForStop,
    backupSnapshot, restoreBackup, storageKey: key,
    // 只供同頁診斷／回歸讀取，回傳副本以免測試直接改動狀態。
    getState: () => JSON.parse(JSON.stringify(current()?.data || blank())), safeURL };
})();
