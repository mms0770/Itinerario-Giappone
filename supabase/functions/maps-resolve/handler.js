/* Risolve i link di Google Maps (anche quelli corti di «Condividi») in coordinate e nome. Senza dipendenze: testato con node --test. */
const HOST = /^(maps\.app\.goo\.gl|goo\.gl|([a-z0-9-]+\.)*google\.(com|co\.[a-z]{2}|[a-z]{2}))$/;
const MAX_HOPS = 6;
const NUM = '(-?\\d{1,3}(?:\\.\\d+)?)';
const PATTERNS = [
  new RegExp('!3d' + NUM + '!4d' + NUM),
  new RegExp('@' + NUM + ',' + NUM),
  new RegExp('\\b(?:q|ll|center|destination)=' + NUM + '(?:,|%2C)' + NUM, 'i'),
];

export function allowed(u) {
  try { const x = new URL(u); return x.protocol === 'https:' && HOST.test(x.hostname); } catch (_e) { return false; }
}

/* Coordinate dentro un testo (indirizzo o pagina). Il segnaposto preciso (!3d!4d) vale più del centro mappa (@). */
export function coordsIn(t) {
  for (const re of PATTERNS) {
    const m = String(t || '').match(re);
    if (!m) continue;
    const lat = parseFloat(m[1]), lng = parseFloat(m[2]);
    if (!isNaN(lat) && !isNaN(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  }
  return null;
}

export function nameIn(u) {
  const m = String(u || '').match(/\/maps\/place\/([^/@?]+)/);
  if (!m) return '';
  try { return decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch (_e) { return ''; }
}

/* get(url) → { status, location, body }: ogni passaggio resta su host di Google, mai altrove. */
export async function resolve(link, get) {
  let url = String(link || '').trim();
  if (!allowed(url)) return { ok: false, error: 'bad_link' };
  let name = '';
  for (let i = 0; i < MAX_HOPS; i++) {
    const c = coordsIn(url);
    name = nameIn(url) || name;
    if (c) return { ok: true, lat: c.lat, lng: c.lng, name };
    /* /maps?q=Nome, indirizzo: il testo basta all'app, e la pagina non ha coordinate (a volte rimanda alla pagina di consenso). */
    const u = new URL(url), q = (u.searchParams.get('q') || '').slice(0, 200);
    if (u.pathname === '/maps' && q) return { ok: true, name: q.split(',')[0].trim(), q };
    const r = await get(url);
    if (r.status >= 300 && r.status < 400 && r.location) {
      let next;
      try { next = new URL(r.location, url).href; } catch (_e) { return { ok: false, error: 'bad_redirect' }; }
      const cont = new URL(next).searchParams.get('continue');
      if (cont && /^https:\/\/consent\.google\./.test(next) && allowed(cont)) next = cont;
      if (!allowed(next)) return { ok: false, error: 'bad_redirect', host: new URL(next).hostname };
      url = next;
      continue;
    }
    const c2 = coordsIn(r.body);
    if (c2) return { ok: true, lat: c2.lat, lng: c2.lng, name };
    return { ok: false, error: 'no_coords' };
  }
  return { ok: false, error: 'too_many_redirects' };
}
