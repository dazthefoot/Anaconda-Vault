// Anaconda Vault · offline support
// Network first: when there's signal you always get the latest version from the website.
// With no signal (or very slow signal) the last copy saved on the phone opens instead.
// Your training log is never stored here; it stays in the app's own storage on the phone.
const CACHE = 'anaconda-vault-v39';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {})))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('anaconda-vault-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Wait up to `ms` for the network on page loads, then fall back to the saved copy
const timeout = (p, ms) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('slow')), ms); p.then(r => { clearTimeout(t); ok(r); }, err => { clearTimeout(t); no(err); }); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // YouTube, fonts etc. go straight to the internet
  const page = req.mode === 'navigate' && (url.pathname.endsWith('/') || url.pathname.endsWith('.html'));   // the app itself (PDFs open as their own pages)
  const net = fetch(req).then(res => {
    if (res && res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(page ? 'index.html' : req, copy)); }
    return res;
  });
  e.respondWith((page ? timeout(net, 6000) : net).catch(() =>
    caches.match(page ? 'index.html' : req, {ignoreSearch: true}).then(hit => hit || (page ? caches.match('./') : null)).then(hit => hit || net)
  ));
});
