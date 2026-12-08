-- Bucket privato per i biglietti. Nessuna policy: con la chiave pubblica non si legge né si scrive.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tickets', 'tickets', false, 10485760, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;
