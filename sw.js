self.__CRUISE_RELEASE = {"id":"98aedbbb22d2969efeeaf6628213b4ee84dac52fdb291adda91bf064cf6f3428","base":"offline-releases/98aedbbb22d2969efeeaf6628213b4ee84dac52fdb291adda91bf064cf6f3428/","hashes":{"index.html":"c14023c60ecd30387142c97eab3445a4c6449867db29c081bae572815e166ca1","app.js":"0d8101a9f4b4b1d3865f12fa830deb6ebd14bab4ded845c53e6631d59d40e194","styles.css":"1e2db82a7c647d9a7c3ee21f7e7691045e977740a1af627e0077f08c0294edf8","illustrations.js":"79616f03d8387972a77190e4925a108f896fda65b0912c7acd96f8fb5a4798bb","shopping-catalog.js":"3019acd6f47e4ea963c6ab0db1902f6c085c95e24f81469ec47aa6df131db55c","shopping.js":"7a931401009ce4b10189adbfa396b40273a790929cab835de04dd9cc68f54d55","manifest.webmanifest":"1ab37a9bcf4d8faf7bbf78edf47c71c4d28eb3cfa624f055b4957f390995ce7f","data/trips.json":"f750a35a00e333c20260da5de43d104c6b39b03b04f76aa25b86ce9ce74da1ce","data/msc-2026-12.json":"193bb2d151305befa4fbceb80977d97260a46f8c412988a0fbfa6eb57aee5bc4","data/star-explorer-2026-09.json":"c1e958f055f0ef5a0630b4e17a268bb5837da232603f8d3ac8a60f542992de3c","icons/favicon.svg":"137e85a902e81090667aa59ebad70b91be763d0d5d7196b890eee919cf7ddd92","icons/apple-touch-icon.png":"5aff92d3aad9865ea09f7953736acad2f4005b1914ad6c9ec1bf4dbb2ca7b992","icons/icon-512.png":"542c15feabf5ff7b5b55eab4e13aec686968a9ee8f92eaeed79f5468d6e68aa9"}};
// CORE is one immutable release: download and verify everything before skipWaiting.
// build-public.js supplies a content-addressed release; the source server uses ./.
// Runtime requests never write network responses into CORE, including during updates.
const RELEASE = self.__CRUISE_RELEASE || { id: 'r6-offline-3', base: './', hashes: null };
const SCOPE = new URL(self.registration.scope);
const PREFIX = 'cruise-planner:' + encodeURIComponent(SCOPE.href) + ':';
const CACHE = PREFIX + RELEASE.id;
const CORE = [
  'index.html', 'app.js', 'styles.css', 'illustrations.js', 'shopping-catalog.js', 'shopping.js', 'manifest.webmanifest',
  'data/trips.json', 'data/msc-2026-12.json', 'data/star-explorer-2026-09.json',
  'icons/favicon.svg', 'icons/apple-touch-icon.png', 'icons/icon-512.png'
];
const CDN = [
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'
];

const localURL = file => new URL(file, SCOPE).href;
const releaseURL = file => new URL(RELEASE.base + file, SCOPE).href;
const ALIASES = new Map(CORE.flatMap(file => [[localURL(file), file], [releaseURL(file), file]]));
ALIASES.set(SCOPE.href, 'index.html');

async function valid(file, response) {
  if (!response || !response.ok) return false;
  if (!RELEASE.hashes) return true;
  const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
  const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  return hex === RELEASE.hashes[file];
}
async function complete(cache) {
  const checks = await Promise.all(CORE.map(async file => valid(file, await cache.match(localURL(file)))));
  return checks.every(Boolean) && await valid('index.html', await cache.match(SCOPE.href));
}
async function download(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try { return await fetch(url, { cache: 'reload', redirect: 'error', signal: ctrl.signal }); }
  finally { clearTimeout(timer); }
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    if (!await complete(cache)) {
      // No CORE writes until all downloads and hashes pass. Never delete a cache on
      // install failure: another worker may already be using this exact release ID.
      const responses = await Promise.all(CORE.map(async file => {
        const response = await download(releaseURL(file));
        if (!await valid(file, response)) throw new Error('Incomplete offline release: ' + file);
        return response;
      }));
      await Promise.all(CORE.map((file, i) => cache.put(localURL(file), responses[i].clone())));
      await cache.put(SCOPE.href, responses[0].clone());
      if (!await complete(cache)) throw new Error('Offline CORE verification failed');
    }
    // CDN is optional and cannot make an incomplete CORE eligible for activation.
    await Promise.all(CDN.map(async url => {
      try { const response = await download(url); if (response.ok) await cache.put(url, response); } catch {}
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    if (!await complete(await caches.open(CACHE))) throw new Error('Refusing incomplete offline activation');
    const keys = await caches.keys();
    // Legacy global names belong to this deployment only at its canonical scope.
    const legacyScope = SCOPE.pathname === '/cruise-planner/';
    const obsolete = keys.filter(key => key !== CACHE && (
      key.startsWith(PREFIX) || (legacyScope && /^cruise-planner-v[12]$/.test(key))
    ));
    await Promise.all(obsolete.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', e => {
  if (e.data === 'CRUISE_OFFLINE_RELEASE' && e.ports[0]) e.ports[0].postMessage(RELEASE.id);
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameScope = url.origin === SCOPE.origin && url.pathname.startsWith(SCOPE.pathname);
  if (!sameScope && !CDN.includes(url.href)) return;
  const key = new URL(url.href); key.search = ''; key.hash = '';
  const file = sameScope && ALIASES.get(key.href);
  if (!file && req.mode !== 'navigate' && !CDN.includes(url.href)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (file || (sameScope && req.mode === 'navigate')) {
      const hit = await cache.match(localURL(file || 'index.html'));
      if (hit) return hit;
      // Fetching an unversioned network fallback here could mix two releases.
      return new Response('Offline release unavailable; reconnect and retry update.', { status: 503 });
    }
    const hit = await cache.match(req);
    return hit || fetch(req); // CDN only; map tiles / weather / FX bypass this worker.
  })());
});
