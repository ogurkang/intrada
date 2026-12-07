-- Künye test / geçici verilerini temizle (SGK eşlemeleri + temel alanlar).

delete from public.tanim_kunye_sgk;

update public.tanim_kunye
set
  unvan = '',
  adres = '',
  tel = '',
  faks = '',
  eposta = '',
  updated_at = now()
where id = 1;
