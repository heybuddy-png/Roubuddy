const CACHE_VERSION = 'roubuddy-v2';
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;
const FONTS_CACHE = `${CACHE_VERSION}-fonts`;

const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192x192.png',
  '/icon-512x512.png',
  '/icon-maskable-512x512.png',
  '/apple-touch-icon.png',
];

const COMPANION_ASSETS = [
  '/src/assets/images/iaspfty_avatar_1798381122053.jpg',
  '/src/assets/images/haritha_avatar_1798381124310.jpg',
  '/src/assets/images/haritha_calm_banner_1798381121719.jpg',
  '/src/assets/images/yobuddy_avatar_1798828369515.jpg',
];

async function cacheIndividually(cache, urls) {
  await Promise.allSettled(
    urls.map(async (url) => {
      try {
        const res = await fetch(url, { cache: 'reload' });
        if (res.ok) {
          await cache.put(url, res);
        }
      } catch {
        // Ignore individual asset failure during offline install
      }
    })
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await cacheIndividually(cache, [...APP_SHELL, ...COMPANION_ASSETS]);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL_CACHE, RUNTIME_CACHE, FONTS_CACHE]);
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'PRECACHE_NOW') {
    const port = event.ports && event.ports[0];
    event.waitUntil(
      (async () => {
        try {
          const shell = await caches.open(SHELL_CACHE);
          const extraUrls = Array.isArray(data.urls) ? data.urls : [];
          await cacheIndividually(shell, [...APP_SHELL, ...COMPANION_ASSETS, ...extraUrls]);
          if (port) port.postMessage({ ok: true, updatedAt: new Date().toISOString() });
        } catch {
          if (port) port.postMessage({ ok: false });
        }
      })()
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Cache-first for Google Fonts so typography stays crisp offline
  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONTS_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response.ok || response.type === 'opaque') {
            cache.put(request, response.clone());
          }
          return response;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // Never intercept API calls or other cross-origin requests (e.g. Google Maps tiles)
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return;
  }

  // Network-first for navigation with cached app shell fallback for offline access
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response.ok) {
            const cache = await caches.open(SHELL_CACHE);
            cache.put('/index.html', response.clone());
          }
          return response;
        } catch {
          const shell = await caches.open(SHELL_CACHE);
          return (
            (await shell.match('/index.html')) ||
            (await shell.match('/')) ||
            new Response('Offline — please reconnect once to finish saving Roubuddy.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        }
      })()
    );
    return;
  }

  // Stale-while-revalidate for same-origin JS, CSS, images, and static files
  event.respondWith(
    (async () => {
      const runtime = await caches.open(RUNTIME_CACHE);
      const cached = (await runtime.match(request)) || (await caches.match(request));

      const networkFetch = fetch(request)
        .then((response) => {
          if (response.ok && response.type === 'basic') {
            runtime.put(request, response.clone());
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })()
  );
});
