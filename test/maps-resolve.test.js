const test = require('node:test');
const assert = require('node:assert');
const load = () => import('../supabase/functions/maps-resolve/handler.js');
const LUNGO = 'https://www.google.com/maps/place/Okamo+Club/@35.6595,139.7005,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d35.65912!4d139.69944';
const mkGet = routes => async u => routes[u] || { status: 404, location: '', body: '' };

test('link lungo: coordinate del segnaposto e nome, senza rete', async () => {
  const { resolve } = await load();
  const r = await resolve(LUNGO, async () => { throw new Error('rete'); });
  assert.deepStrictEqual(r, { ok: true, lat: 35.65912, lng: 139.69944, name: 'Okamo Club' });
});
test('link corto: segue il redirect fino al link lungo', async () => {
  const { resolve } = await load();
  const r = await resolve('https://maps.app.goo.gl/AbC123', mkGet({ 'https://maps.app.goo.gl/AbC123': { status: 302, location: LUNGO, body: '' } }));
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.lat, 35.65912);
});
test('pagina di consenso: usa l\'indirizzo in continue', async () => {
  const { resolve } = await load();
  const consent = 'https://consent.google.com/m?continue=' + encodeURIComponent(LUNGO);
  const r = await resolve('https://maps.app.goo.gl/x', mkGet({ 'https://maps.app.goo.gl/x': { status: 302, location: consent, body: '' } }));
  assert.strictEqual(r.ok, true);
});
test('nessuna coordinata nell\'indirizzo: le cerca nella pagina', async () => {
  const { resolve } = await load();
  const u = 'https://www.google.com/maps/place/Foo';
  const r = await resolve(u, mkGet({ [u]: { status: 200, location: '', body: 'x center=35.1%2C139.2&y' } }));
  assert.deepStrictEqual([r.ok, r.lat, r.lng], [true, 35.1, 139.2]);
});
test('host non Google o redirect fuori da Google: rifiutati senza fetch', async () => {
  const { resolve } = await load();
  let n = 0;
  const get = async () => { n++; return { status: 302, location: 'https://evil.example/x', body: '' }; };
  assert.strictEqual((await resolve('https://evil.example/maps', get)).error, 'bad_link');
  assert.strictEqual((await resolve('http://maps.app.goo.gl/a', get)).error, 'bad_link');
  assert.strictEqual((await resolve('https://maps.app.goo.gl.evil.example/a', get)).error, 'bad_link');
  assert.strictEqual((await resolve('https://google.evil.com/maps', get)).error, 'bad_link');
  assert.strictEqual((await resolve('https://evilgoogle.com/maps', get)).error, 'bad_link');
  assert.strictEqual(n, 0);
  assert.strictEqual((await resolve('https://maps.app.goo.gl/a', get)).error, 'bad_redirect');
  assert.strictEqual(n, 1);
});
test('catena di redirect infinita: si ferma', async () => {
  const { resolve } = await load();
  const get = async u => ({ status: 302, location: u + 'a', body: '' });
  assert.strictEqual((await resolve('https://goo.gl/maps/a', get)).error, 'too_many_redirects');
});
test('maps.google.com e google.co.jp sono accettati', async () => {
  const { allowed } = await load();
  assert.ok(allowed('https://maps.google.com/maps?q=35.1,139.2'));
  assert.ok(allowed('https://www.google.co.jp/maps/place/x'));
});
test('link corto senza coordinate: restituisce nome e testo dell\'indirizzo', async () => {
  const { resolve } = await load();
  const fin = 'https://www.google.com/maps?q=' + encodeURIComponent('Okamo Club, 13-4 Udagawacho, Shibuya') + '&ftid=0x1:0x2';
  const get = mkGet({ 'https://maps.app.goo.gl/z': { status: 302, location: fin, body: '' } });
  assert.deepStrictEqual(await resolve('https://maps.app.goo.gl/z', get), { ok: true, name: 'Okamo Club', q: 'Okamo Club, 13-4 Udagawacho, Shibuya' });
});
test('Google rimanda alla pagina di consenso in cerchio: basta il testo di q', async () => {
  const { resolve } = await load();
  const fin = 'https://www.google.com/maps?q=' + encodeURIComponent('Okamo Club, 13-4 Udagawacho, Shibuya') + '&ftid=0x1:0x2';
  const consent = 'https://consent.google.com/m?continue=' + encodeURIComponent(fin);
  let n = 0;
  const get = async u => { n++; return u.startsWith('https://maps.app.goo.gl') ? { status: 302, location: fin, body: '' } : { status: 302, location: consent, body: '' }; };
  const r = await resolve('https://maps.app.goo.gl/z', get);
  assert.deepStrictEqual([r.ok, r.name], [true, 'Okamo Club']);
  assert.strictEqual(n, 1);
});
