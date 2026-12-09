/* VICO DAILY Service Worker — Scope-Relative Cache-First Assets (100% Offline App Shell), Stale-While-Revalidate Feeds, Air-Gap Privacy & Lock-Screen Notifications */
const CACHE_ASSETS = 'vico-daily-assets-v4';
const CACHE_FEEDS = 'vico-daily-feeds-v4';
const CACHE_PACKS = 'vico-daily-packs-v1';

const SCOPE_URL = new URL('./', self.registration ? self.registration.scope : self.location.href);
const SCOPE_INDEX = new URL('index.html', SCOPE_URL).href;
const AIRGAP_FLAG_KEY = new URL('__vico_airgap_flag__', SCOPE_URL).href;

const PRECACHE_PATHS = [
  './',
  'index.html',
  'manifest.json',
  'icon.svg',
  'pwa-192x192.png',
  'pwa-512x512.png',
  'pwa-maskable-512x512.png',
  'apple-touch-icon.png',
];

let airGapEnabled = null; // null = not yet loaded from Cache Storage after SW wake

async function persistAirGapFlag(next) {
  airGapEnabled = Boolean(next);
  try {
    const cache = await caches.open(CACHE_PACKS);
    await cache.put(
      AIRGAP_FLAG_KEY,
      new Response(airGapEnabled ? '1' : '0', { headers: { 'Content-Type': 'text/plain' } })
    );
  } catch {
    // ignore storage errors
  }
}

async function isAirGapActive() {
  if (airGapEnabled !== null) return airGapEnabled;
  try {
    const cache = await caches.open(CACHE_PACKS);
    const hit = await cache.match(AIRGAP_FLAG_KEY);
    if (hit) {
      const val = (await hit.text()).trim();
      airGapEnabled = val === '1';
      return airGapEnabled;
    }
  } catch {
    // ignore
  }
  airGapEnabled = false;
  return false;
}

async function safePrecacheUrls(cache, rawPaths) {
  await Promise.allSettled(
    rawPaths.map(async (rawPath) => {
      try {
        const clean = rawPath.startsWith('/') ? rawPath.slice(1) : rawPath;
        const resolvedUrl = new URL(clean, SCOPE_URL).href;
        const res = await fetch(resolvedUrl, { cache: 'no-cache' });
        if (res && res.ok) {
          await cache.put(resolvedUrl, res);
        }
      } catch {
        // Skip failing asset without aborting rest of precache
      }
    })
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_ASSETS).then(async (cache) => {
      await safePrecacheUrls(cache, PRECACHE_PATHS);
      // Discover and precache compiled Vite JS/CSS/asset bundles referenced by index.html
      try {
        const res = await fetch(SCOPE_INDEX, { cache: 'no-cache' });
        if (res && res.ok) {
          await cache.put(SCOPE_INDEX, res.clone());
          const html = await res.text();
          const assetUrls = new Set();
          const matches = html.matchAll(/(?:src|href)=["'](\.?\/?(?:assets|src\/assets)\/[^"']+)["']/gi);
          for (const m of matches) {
            if (m[1]) assetUrls.add(m[1]);
          }
          if (assetUrls.size > 0) {
            await safePrecacheUrls(cache, Array.from(assetUrls));
          }
        }
      } catch {
        // Offline during install update — keep existing cache intact
      }
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_ASSETS && k !== CACHE_FEEDS && k !== CACHE_PACKS)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

const scheduledAlarmTimers = new Map();

function syncScheduledAlarmTimers(entries, turnOffLabel) {
  for (const timerId of scheduledAlarmTimers.values()) {
    clearTimeout(timerId);
  }
  scheduledAlarmTimers.clear();

  if (!Array.isArray(entries)) return;
  const now = Date.now();
  const iconUrl = new URL('pwa-192x192.png', SCOPE_URL).href;
  const maxDelay = 24 * 60 * 60 * 1000;

  for (const entry of entries) {
    if (!entry || !entry.id || typeof entry.fireAtMs !== 'number') continue;
    const delayMs = entry.fireAtMs - now;
    if (delayMs <= 0 || delayMs > maxDelay) continue;
    const timerId = setTimeout(() => {
      scheduledAlarmTimers.delete(entry.id);
      if (!self.registration || !self.registration.showNotification) return;
      self.registration
        .showNotification(entry.title || 'VICO DAILY', {
          body: entry.body || '',
          icon: iconUrl,
          badge: iconUrl,
          tag: entry.tag || `vico-${entry.kind || 'alarm'}-${entry.id}`,
          renotify: true,
          requireInteraction: true,
          silent: false,
          vibrate: [240, 120, 240, 120, 360],
          data: { alarmId: entry.id, kind: entry.kind || 'alarm' },
          actions: [
            { action: 'snooze-5', title: '+5 min' },
            { action: 'snooze-10', title: '+10 min' },
            { action: 'dismiss', title: turnOffLabel || 'Off' },
          ],
        })
        .catch(() => undefined);
    }, delayMs);
    scheduledAlarmTimers.set(entry.id, timerId);
  }
}

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'SET_AIRGAP') {
    event.waitUntil(persistAirGapFlag(data.enabled));
  }
  if (data.type === 'CLEAR_CACHES') {
    airGapEnabled = false;
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
    );
  }
  if (data.type === 'SYNC_SCHEDULED_ALARMS') {
    syncScheduledAlarmTimers(data.entries, data.turnOffLabel);
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const isSameOrigin = url.origin === self.location.origin;

  // Enforce persisted Privacy Air-Gap inside Service Worker (0% outbound traffic even after SW wake)
  if (!isSameOrigin) {
    event.respondWith(
      (async () => {
        if (await isAirGapActive()) {
          const cached = await caches.match(req);
          if (cached) return cached;
          return new Response(
            JSON.stringify({ blocked: true, reason: 'VICO DAILY Air-Gap Mode Active' }),
            {
              status: 451,
              statusText: 'Blocked by Privacy Air-Gap',
              headers: { 'Content-Type': 'application/json' },
            }
          );
        }

        const isFont =
          url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
        if (isFont) {
          const cache = await caches.open(CACHE_ASSETS);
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
        }

        const isFeed =
          url.pathname.includes('rss') ||
          url.pathname.includes('feed') ||
          url.pathname.endsWith('.xml') ||
          url.pathname.endsWith('.atom') ||
          url.hostname.includes('rss');
        if (isFeed) {
          const cache = await caches.open(CACHE_FEEDS);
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
        }

        return fetch(req);
      })()
    );
    return;
  }

  // Static same-origin assets (including JS/CSS/images/JSON): Cache-First for hashed assets, Network-First for manifest.json
  if (isSameOrigin) {
    if (url.pathname.endsWith('manifest.json')) {
      event.respondWith(
        caches.open(CACHE_ASSETS).then(async (cache) => {
          try {
            const netRes = await fetch(req, { cache: 'no-cache' });
            if (netRes && netRes.status === 200) {
              cache.put(req, netRes.clone()).catch(() => undefined);
            }
            return netRes;
          } catch {
            return (await cache.match(req)) || new Response('{}', { status: 404 });
          }
        })
      );
      return;
    }

    const isStaticAsset =
      /\.(js|mjs|css|png|jpg|jpeg|svg|webp|ico|woff2?|webmanifest|json)$/i.test(url.pathname) ||
      url.pathname.includes('/assets/');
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

    // Navigation fallback for instant offline launch (even with query params like ?autostart=1)
    if (req.mode === 'navigate') {
      event.respondWith(
        caches.open(CACHE_ASSETS).then(async (cache) => {
          try {
            const netRes = await fetch(req);
            if (netRes && netRes.status === 200) {
              cache.put(SCOPE_INDEX, netRes.clone()).catch(() => undefined);
            }
            return netRes;
          } catch {
            return (
              (await cache.match(SCOPE_INDEX)) ||
              (await cache.match(SCOPE_URL.href)) ||
              Response.error()
            );
          }
        })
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
        return self.clients.openWindow(new URL('?autostart=1&section=alarms', SCOPE_URL).href);
      }
      return undefined;
    })
  );
});
