const test = require('node:test');
const assert = require('node:assert');
const L = require('../logic.js');
const slot = () => ({ stops: [{ id: 'A' }, { id: 'B' }, { id: 'C' }] });
const get = (s, id) => s.stops.find(x => x.id === id);

test('vecchio link di conferma diventa un allegato, anche senza prenotazione', () => {
  assert.deepStrictEqual(L.attachments({ bu: 'https://x.test/a' }), [{ id: 'bu', label: 'Conferma', url: 'https://x.test/a' }]);
  assert.strictEqual(L.attachments({ bu: 'https://x.test/a', att: [{ id: '1', label: 'n', url: 'https://x.test/b' }] }).length, 2);
  assert.deepStrictEqual(L.attachments({}), []);
});
test('safeUrl accetta solo http e https', () => {
  assert.strictEqual(L.safeUrl('javascript:alert(1)'), null);
  assert.strictEqual(L.safeUrl(' https://x.test '), 'https://x.test');
  assert.strictEqual(L.safeUrl('ftp://x.test'), null);
  assert.strictEqual(L.safeUrl(''), null);
});
test('link mette le tappe nello stesso gruppo', () => {
  const s = slot();
  L.link(s, 'A', 'B', 'g1'); L.link(s, 'C', 'A', 'g2');
  assert.deepStrictEqual(s.stops.map(x => x.alt), ['g1', 'g1', 'g1']);
});
test('link unisce due gruppi e ignora id inesistenti', () => {
  const s = { stops: [{ id: 'A' }, { id: 'B' }, { id: 'C' }, { id: 'D' }] };
  L.link(s, 'A', 'B', 'g1'); L.link(s, 'C', 'D', 'g2'); L.link(s, 'A', 'C', 'g3');
  assert.strictEqual(new Set(s.stops.map(x => x.alt)).size, 1);
  const t = slot(); L.link(t, 'A', 'Z', 'g'); assert.strictEqual(get(t, 'A').alt, undefined);
});
test('choose sceglie una sola voce e richiamata annulla', () => {
  const s = slot(); L.link(s, 'A', 'B', 'g');
  L.choose(s, 'A'); L.choose(s, 'B');
  assert.deepStrictEqual(s.stops.map(x => !!x.pick), [false, true, false]);
  L.choose(s, 'B');
  assert.deepStrictEqual(s.stops.map(x => !!x.pick), [false, false, false]);
  L.choose(s, 'C'); assert.strictEqual(get(s, 'C').pick, undefined);
});
test('un gruppo con una sola voce si scioglie', () => {
  const s = slot(); L.link(s, 'A', 'B', 'g'); L.choose(s, 'A');
  s.stops.splice(1, 1); L.normalize(s);
  assert.deepStrictEqual(get(s, 'A'), { id: 'A' });
});
test('unlink toglie la voce e scioglie il gruppo rimasto solo', () => {
  const s = slot(); L.link(s, 'A', 'B', 'g'); L.unlink(s, 'B');
  assert.deepStrictEqual(s.stops, [{ id: 'A' }, { id: 'B' }, { id: 'C' }]);
});
test('il percorso usa la scelta, altrimenti la prima voce', () => {
  const s = slot(); L.link(s, 'A', 'B', 'g');
  assert.deepStrictEqual(L.routeStops(s.stops).map(x => x.id), ['A', 'C']);
  L.choose(s, 'B');
  assert.deepStrictEqual(L.routeStops(s.stops).map(x => x.id), ['B', 'C']);
});
test('normalize tiene vicine le voci dello stesso gruppo', () => {
  const s = slot(); L.link(s, 'A', 'C', 'g'); L.normalize(s);
  assert.deepStrictEqual(s.stops.map(x => x.id), ['A', 'C', 'B']);
});
test('move scambia dentro il gruppo e scavalca il gruppo intero da fuori', () => {
  const ids = s => s.stops.map(x => x.id).join('');
  const s = slot(); L.link(s, 'A', 'B', 'g');
  L.move(s, 'C', -1); assert.strictEqual(ids(s), 'CAB');
  L.move(s, 'C', 1); assert.strictEqual(ids(s), 'ABC');
  L.move(s, 'B', -1); assert.strictEqual(ids(s), 'BAC');
  L.move(s, 'A', 1); assert.strictEqual(ids(s), 'CBA');
  L.move(s, 'C', -1); assert.strictEqual(ids(s), 'CBA');
});
test('link vecchi senza https diventano apribili', () => {
  assert.strictEqual(L.safeUrl('www.x.test/conf/1'), 'https://www.x.test/conf/1');
  assert.strictEqual(L.safeUrl('x.test/conf'), 'https://x.test/conf');
  assert.strictEqual(L.safeUrl('codice 123'), null);
  assert.strictEqual(L.safeUrl('javascript:alert(1)//x.test/'), null);
});
test('applyAtt riapplica aggiunte e rimozioni sulla versione del server', () => {
  const st = { bu: 'https://x.test/a', att: [{ id: '1', label: 'uno', url: 'https://x.test/1' }] };
  const ch = { add: [{ id: '2', label: 'due', path: 'p.pdf' }], rm: ['1'] };
  L.applyAtt(st, ch); L.applyAtt(st, ch);
  assert.deepStrictEqual(st.att.map(a => a.id), ['bu', '2']);
  assert.strictEqual(st.bu, undefined);
  const empty = {}; L.applyAtt(empty, { add: [], rm: ['9'] }); assert.deepStrictEqual(empty, {});
});
test('due link di conferma non hanno lo stesso id', () => {
  const ids = L.attachments({ bu: 'https://x.test/nuovo', att: [{ id: 'bu', label: 'Conferma', url: 'https://x.test/vecchio' }] }).map(a => a.id);
  assert.strictEqual(new Set(ids).size, 2);
});
test('cleanIds sostituisce solo gli id non sicuri', () => {
  const t = { days: [{ id: 'd1', slots: [{ id: 's"1', stops: [{ id: 'u-ok_1' }, { id: 'x"><img>' }, { id: 'a b' }] }] }] };
  L.cleanIds(t);
  const sl = t.days[0].slots[0];
  assert.strictEqual(t.days[0].id, 'd1');
  assert.strictEqual(sl.stops[0].id, 'u-ok_1');
  const all = [sl.id, ...sl.stops.map(s => s.id)];
  all.forEach(id => assert.match(id, /^[A-Za-z0-9_-]+$/));
  assert.strictEqual(new Set(all).size, 4);
});
