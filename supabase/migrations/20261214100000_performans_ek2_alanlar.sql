-- Ek-2: düşük performans (≤59) sonuç formu alanları — 2. amir / tek amir doldurur
alter table public.performans_degerlendirme
  add column if not exists ek2_guclu_yonler text null,
  add column if not exists ek2_gelistirilmesi_gereken text null,
  add column if not exists ek2_egitim_is_basinda boolean not null default false,
  add column if not exists ek2_egitim_rotasyon boolean not null default false,
  add column if not exists ek2_egitim_is_zenginlestirme boolean not null default false,
  add column if not exists ek2_egitim_is_disinda boolean not null default false,
  add column if not exists ek2_egitim_diger boolean not null default false,
  add column if not exists ek2_egitim_diger_metin text null,
  add column if not exists ek2_egitim_notlar text null;

comment on column public.performans_degerlendirme.ek2_guclu_yonler is 'Ek-2: çalışanın güçlü yönleri';
comment on column public.performans_degerlendirme.ek2_gelistirilmesi_gereken is 'Ek-2: geliştirilmesi gereken yönleri';
comment on column public.performans_degerlendirme.ek2_egitim_is_basinda is 'Ek-2 eğitim: iş başında eğitim';
comment on column public.performans_degerlendirme.ek2_egitim_rotasyon is 'Ek-2 eğitim: rotasyon';
comment on column public.performans_degerlendirme.ek2_egitim_is_zenginlestirme is 'Ek-2 eğitim: iş zenginleştirme';
comment on column public.performans_degerlendirme.ek2_egitim_is_disinda is 'Ek-2 eğitim: iş dışında eğitim';
comment on column public.performans_degerlendirme.ek2_egitim_diger is 'Ek-2 eğitim: diğer';
comment on column public.performans_degerlendirme.ek2_egitim_diger_metin is 'Ek-2 eğitim: diğer açıklama';
comment on column public.performans_degerlendirme.ek2_egitim_notlar is 'Ek-2: eğitimle ilgili diğer önemli noktalar';
