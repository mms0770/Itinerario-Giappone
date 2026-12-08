const test = require('node:test');
const assert = require('node:assert');
const load = () => import('../supabase/functions/ticket-files/handler.js');
const PATH = '0f0e0d0c-1111-2222-3333-444455556666.pdf';
function deps() {
  const calls = [];
  return { calls,
    checkPw: async pw => pw === 'giusta',
    signUpload: async p => { calls.push(['up', p]); return 'u:' + p; },
    signDownload: async (p, s) => { calls.push(['down', p, s]); return 'd:' + p; },
    remove: async p => { calls.push(['rm', p]); },
    newId: () => '0f0e0d0c-1111-2222-3333-444455556666' };
}
test('parola errata: 401 per ogni azione e archivio mai toccato', async () => {
  const { handle } = await load();
  for (const action of ['upload', 'open', 'delete']) {
    const d = deps();
    const r = await handle({ pw: 'no', action, path: PATH, mime: 'application/pdf', size: 1 }, d);
    assert.deepStrictEqual(r, { status: 401, json: { error: 'wrong_password' } });
    assert.strictEqual(d.calls.length, 0);
  }
  assert.strictEqual((await handle(null, deps())).status, 401);
});
test('upload: il percorso lo decide il server', async () => {
  const { handle } = await load();
  const r = await handle({ pw: 'giusta', action: 'upload', mime: 'application/pdf', size: 10485760, path: 'x' }, deps());
  assert.deepStrictEqual(r, { status: 200, json: { path: PATH, uploadUrl: 'u:' + PATH } });
});
test('upload rifiuta dimensione e tipo non ammessi', async () => {
  const { handle } = await load();
  const up = o => handle(Object.assign({ pw: 'giusta', action: 'upload', mime: 'application/pdf', size: 5 }, o), deps());
  assert.strictEqual((await up({ size: 10485761 })).json.error, 'too_big');
  assert.strictEqual((await up({ size: 0 })).json.error, 'too_big');
  assert.strictEqual((await up({ mime: 'text/html' })).json.error, 'bad_type');
  assert.strictEqual((await up({ mime: 'toString' })).json.error, 'bad_type');
});
test('open e delete: percorso valido, link di 60 secondi', async () => {
  const { handle } = await load();
  const d = deps();
  assert.strictEqual((await handle({ pw: 'giusta', action: 'open', path: PATH }, d)).json.url, 'd:' + PATH);
  assert.deepStrictEqual(d.calls[0], ['down', PATH, 60]);
  assert.deepStrictEqual((await handle({ pw: 'giusta', action: 'delete', path: PATH }, d)).json, { ok: true });
  for (const path of ['../x', 'a/b.pdf', '', undefined])
    assert.strictEqual((await handle({ pw: 'giusta', action: 'open', path }, d)).json.error, 'bad_path');
  assert.strictEqual((await handle({ pw: 'giusta', action: 'boh', path: PATH }, d)).json.error, 'bad_action');
});
