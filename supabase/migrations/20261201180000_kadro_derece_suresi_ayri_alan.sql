-- Kadro derecesine sayılan süre, hizmet süresinden ayrı alanlardır
alter table public.calisan
  add column if not exists kadro_derece_suresi_yil integer not null default 0,
  add column if not exists kadro_derece_suresi_ay integer not null default 0,
  add column if not exists kadro_derece_suresi_gun integer not null default 0,
  add column if not exists kadro_derece_suresi_giris_tamam boolean not null default false;

comment on column public.calisan.kadro_derece_suresi_yil is
  'Kadro derecesine sayılan süre (68/B) — yıl';
comment on column public.calisan.kadro_derece_suresi_ay is
  'Kadro derecesine sayılan süre (68/B) — ay';
comment on column public.calisan.kadro_derece_suresi_gun is
  'Kadro derecesine sayılan süre (68/B) — gün';
comment on column public.calisan.kadro_derece_suresi_giris_tamam is
  'Geçici «Kadro Derecesine Sayılan Süre» toplu giriş tamamlandı mı';

comment on column public.calisan.hizmet_suresi_giris_tamam is
  'Eski geçici bayrak; hizmet süresi alanıyla ilişkilidir';
