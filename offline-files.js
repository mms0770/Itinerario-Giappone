/* Copie sul telefono dei file già aperti (IndexedDB). Se l'archivio non è disponibile, si usa solo la rete. */
(function (root) {
  'use strict';
  var NAME = 'giappone-file', STORE = 'file';
  function db() {
    return new Promise(function (ok, no) {
      var r = indexedDB.open(NAME, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(STORE); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { no(r.error); };
    });
  }
  function run(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (ok, no) {
        var t = d.transaction(STORE, mode), req = fn(t.objectStore(STORE));
        t.oncomplete = function () { d.close(); ok(req.result); };
        t.onerror = t.onabort = function () { d.close(); no(t.error); };
      });
    });
  }
  root.FileStore = {
    get: function (path) { return run('readonly', function (s) { return s.get(path); }).then(function (v) { return v ? new Blob([v.data], { type: v.type }) : null; }).catch(function () { return null; }); },
    /* Si salvano i byte e non il Blob: alcuni browser del telefono non conservano bene i Blob. */
    put: function (path, blob) { return blob.arrayBuffer().then(function (data) { return run('readwrite', function (s) { return s.put({ data: data, type: blob.type }, path); }); }).catch(function () {}); },
    clear: function () { return run('readwrite', function (s) { return s.clear(); }).then(function () {}); }
  };
})(this);
