// Service worker: rende l'app installabile e apribile senza rete.
// Prima sempre la rete; la copia serve solo se la rete non risponde. Si salvano solo i file dell'app:
// mai le risposte di Supabase (itinerario, biglietti, link temporanei).
// Quando cambiano logic.js o offline-files.js, aumentare ?v= qui e in index.html: così non si mescolano versioni.
var CACHE = 'giappone-app-v5';
var LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/';
var FILES = ['./', 'index.html', 'config.js', 'logic.js?v=3', 'offline-files.js?v=3', 'manifest.json', 'icon.svg', 'vendor/pdfjs/pdf.min.js', 'vendor/pdfjs/pdf.worker.min.js', LEAFLET + 'leaflet.js', LEAFLET + 'leaflet.css']
  .map(function (f) { return new URL(f, self.location).href; });

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(FILES.map(function (u) { return c.add(u).catch(function () {}); }));
  }));
});
// Le copie delle versioni precedenti si cancellano: altrimenti restano sul telefono per sempre.
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('giappone-app-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = req.url.split('#')[0];
  if (FILES.indexOf(url) < 0 && !/\.js\?v=\d+$/.test(url)) url = url.split('?')[0];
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
