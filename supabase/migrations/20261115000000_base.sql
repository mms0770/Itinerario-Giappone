-- Schema di base dell'itinerario, ricostruito dal database il 10 dicembre 2026.
-- È già applicato sul progetto: questo file serve a documentarlo e a ricrearlo su un progetto nuovo.
-- La parola d'ordine NON è qui: dopo la creazione si imposta a mano, una volta sola, con
--   insert into public.trip_secret (id, pw_hash) values (1, crypt('<parola>', gen_salt('bf')));
-- eseguito dall'editor SQL di Supabase, mai salvato nel repository.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.trip (
  id int primary key default 1 check (id = 1),
  data jsonb,
  version int not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists public.trip_secret (
  id int primary key default 1 check (id = 1),
  pw_hash text not null
);
-- RLS attiva senza policy: con la chiave pubblica non si leggono né si scrivono le tabelle.
-- L'unico accesso è tramite le due funzioni qui sotto, che controllano la parola d'ordine.
alter table public.trip enable row level security;
alter table public.trip_secret enable row level security;
insert into public.trip (id) values (1) on conflict (id) do nothing;

create or replace function public.get_trip(pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare h text; r record;
begin
  select pw_hash into h from public.trip_secret where id = 1;
  if h is null or crypt(coalesce(pw, ''), h) <> h then
    perform pg_sleep(0.5);
    raise exception 'wrong_password' using errcode = '28000';
  end if;
  select data, version into r from public.trip where id = 1;
  return jsonb_build_object('data', r.data, 'version', r.version);
end;
$$;

-- Salvataggio con controllo di versione: se base_version non è l'ultima, errore 'conflict'.
create or replace function public.save_trip(pw text, new_data jsonb, base_version int) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare h text; v int;
begin
  select pw_hash into h from public.trip_secret where id = 1;
  if h is null or crypt(coalesce(pw, ''), h) <> h then
    perform pg_sleep(0.5);
    raise exception 'wrong_password' using errcode = '28000';
  end if;
  if new_data is null or jsonb_typeof(new_data) <> 'object' then
    raise exception 'bad_data';
  end if;
  update public.trip set data = new_data, version = version + 1, updated_at = now()
   where id = 1 and version = base_version
  returning version into v;
  if v is null then raise exception 'conflict'; end if;
  return jsonb_build_object('version', v);
end;
$$;

-- Le funzioni sono pubbliche di proposito (gli avvisi 0028/0029 del linter sono attesi).
grant execute on function public.get_trip(text) to anon, authenticated;
grant execute on function public.save_trip(text, jsonb, int) to anon, authenticated;
