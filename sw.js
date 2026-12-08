// Service worker: rende l'app installabile e apribile senza rete.
// Prima sempre la rete; la copia serve solo se la rete non risponde. Si salvano solo i file dell'app:
// mai le risposte di Supabase (itinerario, biglietti, link temporanei).
var CACHE = 'giappone-app-v1';
var LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/';
var FILES = ['./', 'index.html', 'config.js', 'logic.js', 'offline-files.js', 'manifest.json', 'icon.svg', LEAFLET + 'leaflet.js', LEAFLET + 'leaflet.css']
  .map(function (f) { return new URL(f, self.location).href; });

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(FILES.map(function (u) { return c.add(u).catch(function () {}); }));
  }));
});
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  var req = e.request, url = req.url.split('#')[0].split('?')[0];
  if (req.method !== 'GET' || FILES.indexOf(url) < 0) return;
  var copy = function () { return caches.match(url); };
  var net = fetch(req).then(function (res) {
    if (res.ok) { var c = res.clone(); caches.open(CACHE).then(function (k) { k.put(url, c); }); }
    return res;
  });
  e.respondWith(new Promise(function (ok, no) {
    // Rete lenta: dopo 4 secondi si usa la copia, se c'è.
    var t = setTimeout(function () { copy().then(function (r) { if (r) ok(r); }); }, 4000);
    net.then(function (r) { clearTimeout(t); ok(r); }, function (err) {
      clearTimeout(t);
      copy().then(function (r) { if (r) ok(r); else no(err); });
    });
  }));
});
