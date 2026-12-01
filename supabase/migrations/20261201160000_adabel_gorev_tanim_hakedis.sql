-- ADABEL Görev Tanımları + personelde Hakediş Müdürlüğü

create table if not exists public.tanim_adabel_gorev (
  id         serial primary key,
  isim       text        not null,
  aktif      boolean     not null default true,
  created_at timestamptz not null default now()
);

comment on table public.tanim_adabel_gorev is
  'ADABEL Süreç Yönetimi › Tanımlar › Görev Tanımları';

create unique index if not exists idx_tanim_adabel_gorev_isim_benzersiz
  on public.tanim_adabel_gorev (lower(trim(isim)));

alter table public.tanim_adabel_gorev enable row level security;

drop policy if exists "authenticated_full_access" on public.tanim_adabel_gorev;
create policy "authenticated_full_access" on public.tanim_adabel_gorev
  for all using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- Mevcut serbest metin görevleri tanıma aktar
insert into public.tanim_adabel_gorev (isim)
select distinct trim(f.gorevi)
from public.firma_calisanlar f
where nullif(trim(f.gorevi), '') is not null
  and not exists (
    select 1
    from public.tanim_adabel_gorev t
    where lower(trim(t.isim)) = lower(trim(f.gorevi))
  );

alter table public.firma_calisanlar
  add column if not exists hakedis_mudurlugu text;

comment on column public.firma_calisanlar.hakedis_mudurlugu is
  'Hakediş müdürlüğü; görev yeri (müdürlük/şirket) seçenekleriyle aynı listedir';
