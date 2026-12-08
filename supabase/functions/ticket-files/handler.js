/* Regole della funzione ticket-files, senza dipendenze: testate con node --test. */
const TYPES = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };
const MAX = 10485760;
const PATH = /^[0-9a-f-]{36}\.(pdf|jpg|png)$/;
const out = (status, json) => ({ status, json });

export async function handle(body, deps) {
  const b = body || {};
  if (typeof b.pw !== 'string' || !b.pw || !(await deps.checkPw(b.pw))) return out(401, { error: 'wrong_password' });
  if (b.action === 'upload') {
    if (!Object.hasOwn(TYPES, b.mime)) return out(400, { error: 'bad_type' });
    if (!Number.isInteger(b.size) || b.size < 1 || b.size > MAX) return out(400, { error: 'too_big' });
    const path = deps.newId() + '.' + TYPES[b.mime];
    return out(200, { path, uploadUrl: await deps.signUpload(path) });
  }
  if (b.action !== 'open' && b.action !== 'delete') return out(400, { error: 'bad_action' });
  if (typeof b.path !== 'string' || !PATH.test(b.path)) return out(400, { error: 'bad_path' });
  if (b.action === 'open') return out(200, { url: await deps.signDownload(b.path, 60) });
  await deps.remove(b.path);
  return out(200, { ok: true });
}
