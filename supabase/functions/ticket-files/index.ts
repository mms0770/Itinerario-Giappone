// Accesso ai biglietti nel bucket privato: la parola d'ordine è quella dell'itinerario.
// La chiave di servizio arriva dall'ambiente di Supabase e non esce dal server. Il corpo non va mai nei log.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handle } from './handler.js';

const ORIGIN = 'https://mms0770.github.io';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const files = () => db.storage.from('tickets');
const must = <T>(r: { data: T; error: unknown }) => { if (r.error) throw r.error; return r.data as NonNullable<T>; };

const deps = {
  checkPw: async (pw: string) => {
    const { error } = await db.rpc('get_trip', { pw });
    if (!error) return true;
    if (error.message === 'wrong_password') return false;
    throw error;
  },
  signUpload: async (path: string) => must(await files().createSignedUploadUrl(path)).signedUrl,
  signDownload: async (path: string, seconds: number) => must(await files().createSignedUrl(path, seconds)).signedUrl,
  remove: async (path: string) => { must(await files().remove([path])); },
  newId: () => crypto.randomUUID(),
};

const headers = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Headers': 'content-type, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return new Response('{"error":"bad_method"}', { status: 405, headers });
  try {
    const r = await handle(await req.json().catch(() => null), deps);
    return new Response(JSON.stringify(r.json), { status: r.status, headers });
  } catch (_e) {
    console.error('ticket-files: errore interno');
    return new Response('{"error":"server"}', { status: 500, headers });
  }
});
