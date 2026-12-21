'use strict';
const CACHE_NAME = 'midiking-app-v10';
const CORE_ASSETS = [
  './',
  './styles.css',
  './chord-engine.js',
  './audio-midi.js',
  './voicings.js',
  './chordpro.js',
  './karaoke-synth.js',
  './midi-roll.js',
  './exercise.js',
  './app.js',
  './manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png'
];

// Strip the redirected flag so Cloudflare Pages 308 responses never break SW navigation
async function cleanResponse(res) {
  if (!res || !res.redirected) return res;
  const body = await res.clone().arrayBuffer();
  return new Response(body, {
    status: res.status,
    statusText: res.statusText,
    headers: new Headers(res.headers)
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        CORE_ASSETS.map(async (asset) => {
          try {
            const res = await fetch(asset, { cache: 'reload' });
            if (res && res.ok) {
              await cache.put(asset, await cleanResponse(res));
            }
          } catch (e) {}
        })
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('midiking-') && k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never intercept Cloudflare internal paths
  if (url.origin === self.location.origin && url.pathname.startsWith('/cdn-cgi/')) return;

  // Navigation requests (HTML): network-first without invalid overrides or redirected cached responses
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(async (res) => {
          const clean = await cleanResponse(res);
          if (clean && clean.ok) {
            const copy = clean.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./', copy)).catch(() => {});
          }
          return clean;
        })
        .catch(async () => {
          const cached = await caches.match('./');
          return cached || new Response('Offline — open MIDI King online once to cache.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
        })
    );
    return;
  }

  // Same-origin static assets: network-first with cache fallback
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req.url, { cache: 'no-cache' })
        .then(async (res) => {
          const clean = await cleanResponse(res);
          if (clean && clean.ok) {
            const copy = clean.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return clean;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          return cached || Response.error();
        })
    );
    return;
  }

  // Google Fonts: stale-while-revalidate
  if (url.hostname.includes('fonts.googleapis.com') || url.hostname.includes('fonts.gstatic.com')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        }).catch(() => cached);
        return cached || net;
      })
    );
  }
});