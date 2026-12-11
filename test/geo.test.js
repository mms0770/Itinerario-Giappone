const test = require('node:test');
const assert = require('node:assert');
const { geoCandidates } = require('../logic.js');
test('indirizzo di Maps: dal testo intero alle ricerche per via e quartiere', () => {
  const q = 'Okamo Club, コクサイビルC館 1F 13-4 Udagawacho, Shibuya, Tokyo 150-0042, Giappone';
  const c = geoCandidates(q);
  assert.strictEqual(c[0], q);
  assert.ok(c.includes('13-4 Udagawacho, Shibuya, Tokyo'));
  assert.ok(c.includes('Udagawacho, Shibuya, Tokyo'));
  assert.ok(c.indexOf('13-4 Udagawacho, Shibuya, Tokyo') < c.indexOf('Udagawacho, Shibuya, Tokyo'));
});
test('testo vuoto o solo nome: nessuna ricerca inventata', () => {
  assert.deepStrictEqual(geoCandidates(''), []);
  assert.deepStrictEqual(geoCandidates(null), []);
  assert.deepStrictEqual(geoCandidates('Okamo Club'), ['Okamo Club']);
});
