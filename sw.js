// GEARMASTERR service worker: keeps a copy of the site on the phone so the app opens offline.
// Site files: network first (new versions arrive on the next open), saved copy when offline or slow.
// lib/ files carry their version in the name, so the saved copy is always right.
// The two lists and versions are filled in by build.py.
const PAGES = 'gmcc-pages-81f5198dd4fb', LIBS = 'gmcc-libs-237f1e3dda4c';
const PAGE_FILES = ["", "app.js", "manifest.webmanifest", "favicon-48.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "maskable-512.png"];
const LIB_FILES = ["lib/html2canvas-1.4.1.min.js", "lib/jspdf-2.5.1.umd.min.js", "lib/katex-0.16.11/fonts/KaTeX_AMS-Regular.woff2", "lib/katex-0.16.11/fonts/KaTeX_Caligraphic-Bold.woff2", "lib/katex-0.16.11/fonts/KaTeX_Caligraphic-Regular.woff2", "lib/katex-0.16.11/fonts/KaTeX_Fraktur-Bold.woff2", "lib/katex-0.16.11/fonts/KaTeX_Fraktur-Regular.woff2", "lib/katex-0.16.11/fonts/KaTeX_Main-Bold.woff2", "lib/katex-0.16.11/fonts/KaTeX_Main-BoldItalic.woff2", "lib/katex-0.16.11/fonts/KaTeX_Main-Italic.woff2", "lib/katex-0.16.11/fonts/KaTeX_Main-Regular.woff2", "lib/katex-0.16.11/fonts/KaTeX_Math-BoldItalic.woff2", "lib/katex-0.16.11/fonts/KaTeX_Math-Italic.woff2", "lib/katex-0.16.11/fonts/KaTeX_SansSerif-Bold.woff2", "lib/katex-0.16.11/fonts/KaTeX_SansSerif-Italic.woff2", "lib/katex-0.16.11/fonts/KaTeX_SansSerif-Regular.woff2", "lib/katex-0.16.11/fonts/KaTeX_Script-Regular.woff2", "lib/katex-0.16.11/fonts/KaTeX_Size1-Regular.woff2", "lib/katex-0.16.11/fonts/KaTeX_Size2-Regular.woff2", "lib/katex-0.16.11/fonts/KaTeX_Size3-Regular.woff2", "lib/katex-0.16.11/fonts/KaTeX_Size4-Regular.woff2", "lib/katex-0.16.11/fonts/KaTeX_Typewriter-Regular.woff2", "lib/katex-0.16.11/katex.min.css", "lib/katex-0.16.11/katex.min.js", "lib/montserrat-6.0.1/montserrat-extra-wght-normal.woff2", "lib/montserrat-6.0.1/montserrat-latin-ext-wght-normal.woff2", "lib/montserrat-6.0.1/montserrat-latin-wght-normal.woff2", "lib/montserrat-6.0.1/montserrat.css"];
const SLOW_MS = 4000;
const BASE = new URL('./', self.location).href;

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const pages = await caches.open(PAGES), libs = await caches.open(LIBS);
    await pages.addAll(PAGE_FILES.map((f) => new Request(BASE + f, { cache: 'no-cache' })));
    // Libraries already saved by an earlier version are not downloaded again.
    const have = await Promise.all(LIB_FILES.map((f) => libs.match(BASE + f)));
    await libs.addAll(LIB_FILES.filter((f, i) => !have[i]).map((f) => BASE + f));
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // Other sites under the same github.io address keep their own caches: only touch ours.
    for (const k of await caches.keys()) if (k.startsWith('gmcc-') && k !== PAGES && k !== LIBS) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(BASE)) return;
  const path = new URL(req.url).pathname.slice(new URL(BASE).pathname.length);
  if (path.startsWith('lib/')) e.respondWith(libFile(req));
  else e.respondWith(siteFile(e, path === 'index.html' ? '' : path));
});

async function libFile(req) {
  const hit = await (await caches.open(LIBS)).match(req, { ignoreSearch: true });
  return hit || fetch(req);
}

async function siteFile(e, path) {
  const cache = await caches.open(PAGES), key = BASE + path;
  // Only files this version knows about are kept, so the saved copy cannot grow.
  const net = fetch(key, { cache: 'no-cache' }).then(async (res) => {
    if (res.ok && !res.redirected && PAGE_FILES.includes(path)) await cache.put(key, res.clone());
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  const saved = await cache.match(key);
  if (!saved) return net;
  const slow = new Promise((r) => setTimeout(r, SLOW_MS, null));
  const res = await Promise.race([net.catch(() => null), slow]);
  return res && res.ok ? res : saved;
}
