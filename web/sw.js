const CACHE_NAME = 'viperpad-437-v10';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon.svg',
  './styles/tokens.css',
  './styles/cockpit.css',
  './js/audio.js',
  './js/bmsCallbacks.js',
  './js/dedEngine.js',
  './js/mfdRenderer.js',
  './js/rwrRenderer.js',
  './js/store.js',
  './js/components/controls.js',
  './js/components/dedIcp.js',
  './js/components/mfdBezel.js',
  './js/components/rwrPanel.js',
  './js/components/radioDrawer.js',
  './js/views/mainFlight.js',
  './js/views/leftConsole.js',
  './js/views/rightConsole.js',
  './js/views/centerGlare.js',
  './js/views/customStudio.js',
  './js/views/connectHub.js',
  './js/briefingParser.js',
  './js/views/briefingHub.js',
  './js/views/tacticalMap.js',
  './js/views/taxiHub.js',
  './js/views/photoCockpit.js',
  './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  if (url.pathname.startsWith('/bridge/') || url.pathname.startsWith('/api/')) {
    event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
    return;
  }
  // Cache-first ONLY for heavy static image assets; Network-first for HTML/JS/CSS so updates appear on 1st refresh!
  const isHeavyAsset = /\.(webp|png|jpg|jpeg|svg)$/i.test(url.pathname);
  if (isHeavyAsset) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((res) => {
          if (res && res.status === 200 && url.origin === self.location.origin) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        });
      })
    );
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200 && url.origin === self.location.origin) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
