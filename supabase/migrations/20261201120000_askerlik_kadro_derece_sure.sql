-- Geçici «Kadro Derecesine Sayılan Süre» toplu girişi: kaydedilenler listeden düşer
alter table public.calisan
  add column if not exists hizmet_suresi_giris_tamam boolean not null default false;

comment on column public.calisan.hizmet_suresi_giris_tamam is
  'Kadro derecesine sayılan süre (68/B) geçici toplu giriş tamamlandı mı';

-- Daha önce süre girilmiş kayıtları tamamlanmış say (yeniden listelenmesin)
update public.calisan
set hizmet_suresi_giris_tamam = true
where hizmet_suresi_giris_tamam = false
  and (
    coalesce(hizmet_suresi_yil, 0) > 0
    or coalesce(hizmet_suresi_ay, 0) > 0
    or coalesce(hizmet_suresi_gun, 0) > 0
  );
