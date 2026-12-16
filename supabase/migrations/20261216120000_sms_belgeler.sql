-- SMS ile paylaşılacak belgeler: anket gibi kısa kod + herkese açık /b/{kod} linki.

create table if not exists public.sms_belgeler (
  id uuid primary key default gen_random_uuid(),
  baslik text not null,
  kod text not null,
  storage_path text not null,
  dosya_adi text not null,
  mime_type text not null default 'application/octet-stream',
  durum text not null default 'yayinda',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sms_belgeler_kod_tekil unique (kod),
  constraint sms_belgeler_durum check (durum in ('yayinda', 'durduruldu')),
  constraint sms_belgeler_baslik_bos check (char_length(trim(baslik)) > 0),
  constraint sms_belgeler_kod_bos check (char_length(trim(kod)) > 0)
);

create index if not exists sms_belgeler_durum_idx on public.sms_belgeler (durum, created_at desc);

comment on table public.sms_belgeler is
  'SMS metnine eklenebilen kısa /b/{kod} linkleri; dosya sms-belgeler kovasında.';

alter table public.sms_belgeler enable row level security;

drop policy if exists sms_belgeler_admin_all on public.sms_belgeler;
create policy sms_belgeler_admin_all on public.sms_belgeler
  for all to authenticated
  using (public.is_admin_like(auth.uid()))
  with check (public.is_admin_like(auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit)
values ('sms-belgeler', 'sms-belgeler', false, 20971520)
on conflict (id) do update set file_size_limit = excluded.file_size_limit;

drop policy if exists sms_belgeler_admin_select on storage.objects;
create policy sms_belgeler_admin_select on storage.objects
  for select to authenticated
  using (bucket_id = 'sms-belgeler' and public.is_admin_like(auth.uid()));

drop policy if exists sms_belgeler_admin_insert on storage.objects;
create policy sms_belgeler_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'sms-belgeler' and public.is_admin_like(auth.uid()));

drop policy if exists sms_belgeler_admin_delete on storage.objects;
create policy sms_belgeler_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'sms-belgeler' and public.is_admin_like(auth.uid()));
