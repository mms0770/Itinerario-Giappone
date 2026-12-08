/* Logica pura di allegati e alternative: usata da index.html e dai test (node --test). */
(function (root) {
  'use strict';
  function safeUrl(text) {
    var u = String(text == null ? '' : text).trim();
    return /^https?:\/\/[^\s]+$/i.test(u) ? u : null;
  }
  /* Elenco allegati; il vecchio campo bu («Link alla conferma») è il primo. */
  function attachments(stop) {
    var list = (stop.att || []).slice();
    if (stop.bu) list.unshift({ id: 'bu', label: 'Conferma', url: stop.bu });
    return list;
  }
  function find(slot, id) { return slot.stops.filter(function (s) { return s.id === id; })[0]; }
  function drop(s) { delete s.alt; delete s.pick; }
  /* Scioglie i gruppi con meno di 2 voci. */
  function normalize(slot) {
    var n = {};
    slot.stops.forEach(function (s) { if (s.alt) n[s.alt] = (n[s.alt] || 0) + 1; });
    slot.stops.forEach(function (s) { if (!s.alt || n[s.alt] < 2) drop(s); });
  }
  function link(slot, idA, idB, newId) {
    var a = find(slot, idA), b = find(slot, idB);
    if (!a || !b || a === b) return;
    var group = b.alt || a.alt || newId, old = a.alt;
    slot.stops.forEach(function (s) { if (s === a || s === b || (old && s.alt === old)) s.alt = group; });
    var picked = false;
    slot.stops.forEach(function (s) {
      if (s.alt !== group || !s.pick) return;
      if (picked) delete s.pick; else picked = true;
    });
  }
  function unlink(slot, id) {
    var s = find(slot, id);
    if (s) drop(s);
    normalize(slot);
  }
  /* Sceglie una voce del gruppo; richiamata sulla voce già scelta, annulla. */
  function choose(slot, id) {
    var t = find(slot, id);
    if (!t || !t.alt) return;
    var was = !!t.pick;
    slot.stops.forEach(function (s) { if (s.alt === t.alt) delete s.pick; });
    if (!was) t.pick = true;
  }
  /* Per ogni gruppo tiene la scelta, altrimenti la prima voce. */
  function routeStops(stops) {
    var keep = {};
    stops.forEach(function (s) { if (s.alt && (!keep[s.alt] || s.pick)) keep[s.alt] = s; });
    return stops.filter(function (s) { return !s.alt || keep[s.alt] === s; });
  }
  var api = { safeUrl: safeUrl, attachments: attachments, normalize: normalize, link: link, unlink: unlink, choose: choose, routeStops: routeStops };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TripLogic = api;
})(this);
