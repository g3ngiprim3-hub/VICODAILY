/* VICO DAILY Service Worker — Cache-First Assets, Stale-While-Revalidate Feeds, Air-Gap Privacy & Lock-Screen Notifications */
const CACHE_ASSETS = 'vico-daily-assets-v1';
const CACHE_FEEDS = 'vico-daily-feeds-v1';

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
];

let airGapEnabled = false;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_ASSETS).then((cache) => cache.addAll(PRECACHE_URLS).catch(() => undefined))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_ASSETS && k !== CACHE_FEEDS)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'SET_AIRGAP') {
    airGapEnabled = Boolean(data.enabled);
  }
  if (data.type === 'CLEAR_CACHES') {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
    );
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const isSameOrigin = url.origin === self.location.origin;

  // Enforce Privacy Air-Gap inside Service Worker (serve already-cached local entries, 0% outbound traffic)
  if (airGapEnabled && !isSameOrigin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return new Response(JSON.stringify({ blocked: true, reason: 'VICO DAILY Air-Gap Mode Active' }), {
          status: 451,
          statusText: 'Blocked by Privacy Air-Gap',
          headers: { 'Content-Type': 'application/json' },
        });
      })
    );
    return;
  }

  // Cache-First for external font files while online so offline/Air-Gap keeps crisp typography
  const isFont =
    url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (isFont) {
    event.respondWith(
      caches.open(CACHE_ASSETS).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const res = await fetch(req);
          if (res && (res.status === 200 || res.type === 'opaque')) {
            cache.put(req, res.clone()).catch(() => undefined);
          }
          return res;
        } catch {
          return new Response('', { status: 504 });
        }
      })
    );
    return;
  }

  // Feeds / RSS / News: Stale-While-Revalidate
  const isFeed =
    url.pathname.includes('rss') ||
    url.pathname.includes('feed') ||
    url.pathname.endsWith('.xml') ||
    url.pathname.endsWith('.atom') ||
    url.hostname.includes('rss');

  if (isFeed) {
    event.respondWith(
      caches.open(CACHE_FEEDS).then(async (cache) => {
        const cached = await cache.match(req);
        const networkPromise = fetch(req)
          .then((res) => {
            if (res && (res.status === 200 || res.type === 'opaque')) {
              cache.put(req, res.clone()).catch(() => undefined);
            }
            return res;
          })
          .catch(() => cached || new Response('', { status: 504 }));
        return cached || networkPromise;
      })
    );
    return;
  }

  // Static same-origin assets: Cache-First (skip Vite HMR/module dev URLs when uncached)
  if (isSameOrigin) {
    const isStaticAsset =
      /\.(png|jpg|jpeg|svg|webp|ico|woff2?|css|webmanifest|json)$/i.test(url.pathname);
    if (isStaticAsset) {
      event.respondWith(
        caches.open(CACHE_ASSETS).then(async (cache) => {
          const cached = await cache.match(req);
          if (cached) return cached;
          try {
            const res = await fetch(req);
            if (res && res.status === 200) {
              cache.put(req, res.clone()).catch(() => undefined);
            }
            return res;
          } catch {
            return new Response('', { status: 404 });
          }
        })
      );
      return;
    }

    // Navigation fallback for offline launch
    if (req.mode === 'navigate') {
      event.respondWith(
        fetch(req)
          .then((res) => {
            const clone = res.clone();
            caches.open(CACHE_ASSETS).then((c) => c.put('/index.html', clone)).catch(() => undefined);
            return res;
          })
          .catch(() => caches.match('/index.html'))
      );
    }
  }
});

// Notification action clicks (Lock-screen support on Android/iOS/Desktop)
self.addEventListener('notificationclick', (event) => {
  const action = event.action || 'open';
  const alarmId = event.notification.data?.alarmId;
  event.notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        client.postMessage({ type: 'ALARM_NOTIFICATION_ACTION', action, alarmId });
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('/?autostart=1&section=alarms');
      }
      return undefined;
    })
  );
});
