// Minimal service worker so the site can be installed as an app (and appear in the Android share sheet).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {}); // network only, no caching
