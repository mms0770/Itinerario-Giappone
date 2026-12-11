/* Logica pura di allegati e alternative: usata da index.html e dai test (node --test). */
(function (root) {
  'use strict';
  function safeUrl(text) {
    var u = String(text == null ? '' : text).trim();
    if (/^https?:\/\/[^\s]+$/i.test(u)) return u;
    /* Link scritto senza https:// (es. www.sito.it/conferma). */
    return /^(www\.[a-z0-9-]+(\.[a-z0-9-]+)+|[a-z0-9-]+(\.[a-z0-9-]+)+\/)\S*$/i.test(u) ? 'https://' + u : null;
  }
  /* Elenco allegati; il vecchio campo bu («Link alla conferma») è il primo. */
  function attachments(stop) {
    var list = (stop.att || []).slice();
    if (stop.bu) list.unshift({ id: list.some(function (a) { return a.id === 'bu'; }) ? 'bu' + list.length : 'bu', label: 'Conferma', url: stop.bu });
    return list;
  }
  /* Gli id finiscono negli attributi della pagina: quelli con caratteri strani si sostituiscono. */
  function cleanIds(trip) {
    var n = 0;
    function fix(o) { if (!/^[A-Za-z0-9_-]+$/.test(o.id)) o.id = 'id-' + Date.now().toString(36) + '-' + (n++); }
    trip.days.forEach(function (d) { fix(d); d.slots.forEach(function (sl) { fix(sl); sl.stops.forEach(fix); }); });
  }
  /* Riapplica aggiunte e rimozioni di allegati dopo un conflitto di salvataggio. */
  function applyAtt(stop, change) {
    var list = attachments(stop).filter(function (a) { return change.rm.indexOf(a.id) < 0; });
    change.add.forEach(function (a) { if (!list.some(function (x) { return x.id === a.id; })) list.push(a); });
    if (list.length) stop.att = list; else delete stop.att;
    delete stop.bu;
  }
  function find(slot, id) { return slot.stops.filter(function (s) { return s.id === id; })[0]; }
  function drop(s) { delete s.alt; delete s.pick; }
  /* Blocchi consecutivi: una tappa sola oppure tutte le voci di un gruppo. */
  function blocks(stops) {
    var out = [], by = {};
    stops.forEach(function (s) {
      if (s.alt && by[s.alt]) by[s.alt].push(s);
      else { var b = [s]; out.push(b); if (s.alt) by[s.alt] = b; }
    });
    return out;
  }
  function flat(list) { return [].concat.apply([], list); }
  function move(slot, id, dir) {
    var t = find(slot, id);
    if (!t) return;
    var list = blocks(slot.stops), i = 0;
    while (list[i].indexOf(t) < 0) i++;
    var b = list[i], k = b.indexOf(t);
    if (b[k + dir]) { b[k] = b[k + dir]; b[k + dir] = t; }
    else if (list[i + dir]) { list[i] = list[i + dir]; list[i + dir] = b; }
    slot.stops.splice.apply(slot.stops, [0, slot.stops.length].concat(flat(list)));
  }
  /* Scioglie i gruppi con meno di 2 voci e tiene vicine le voci rimaste. */
  function normalize(slot) {
    var n = {};
    slot.stops.forEach(function (s) { if (s.alt) n[s.alt] = (n[s.alt] || 0) + 1; });
    slot.stops.forEach(function (s) { if (!s.alt || n[s.alt] < 2) drop(s); });
    slot.stops.splice.apply(slot.stops, [0, slot.stops.length].concat(flat(blocks(slot.stops))));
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

  /* Dal testo di un luogo di Maps («Nome, edificio 13-4 Via, Quartiere, Città CAP, Paese») ricava ricerche di indirizzo,
     dalla più precisa alla più generica: i nomi dei locali spesso non sono su OpenStreetMap, gli indirizzi sì. */
  function geoCandidates(q) {
    var text = String(q == null ? '' : q).replace(/\s+/g, ' ').trim();
    if (!text) return [];
    var out = [];
    function add(t) { t = t.replace(/\s+/g, ' ').replace(/^[,\s]+|[,\s]+$/g, ''); if (t && out.indexOf(t) < 0) out.push(t); }
    var parts = text.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    var tail = parts.slice(1).filter(function (x) { return !/^(giappone|japan|日本)$/i.test(x); })
      .map(function (x) { return x.replace(/\b\d{3}-\d{4}\b/, '').trim(); }).filter(Boolean);
    add(text);
    if (tail.length) {
      var joined = tail.join(', ');
      var m = joined.match(/(\d+(?:-\d+)+)\s+([A-Za-z][A-Za-z-]+)/);
      var rest = tail.filter(function (x) { return /^[A-Za-z .'-]+$/.test(x); });
      if (m) {
        add(m[1] + ' ' + m[2] + ', ' + rest.join(', '));
        add(m[2] + ', ' + rest.join(', '));
      }
      add(rest.join(', '));
    }
    return out;
  }
  var api = { geoCandidates: geoCandidates, cleanIds: cleanIds, applyAtt: applyAtt, safeUrl: safeUrl, attachments: attachments, normalize: normalize, link: link, unlink: unlink, choose: choose, routeStops: routeStops, blocks: blocks, move: move };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TripLogic = api;
})(this);
