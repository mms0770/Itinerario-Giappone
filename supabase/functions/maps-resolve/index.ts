// Trasforma un link di Google Maps (anche corto) in coordinate. Accetta solo host di Google; non salva né registra nulla.
import { resolve } from './handler.js';

const ORIGIN = 'https://mms0770.github.io';
const headers = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Headers': 'content-type, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};

const get = async (url: string) => {
  const r = await fetch(url, {
    redirect: 'manual',
    headers: { 'user-agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36', 'accept-language': 'en' },
    signal: AbortSignal.timeout(8000),
  });
  const location = r.headers.get('location') || '';
  const body = r.status >= 300 && r.status < 400 ? '' : (await r.text()).slice(0, 600000);
  return { status: r.status, location, body };
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return new Response('{"ok":false,"error":"bad_method"}', { status: 405, headers });
  try {
    const b = await req.json().catch(() => null);
    const r = await resolve(b && b.u, get);
    return new Response(JSON.stringify(r), { status: 200, headers });
  } catch (_e) {
    return new Response('{"ok":false,"error":"server"}', { status: 200, headers });
  }
});
