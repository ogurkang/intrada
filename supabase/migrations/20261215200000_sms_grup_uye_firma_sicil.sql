-- SMS grup üyeleri: ADABEL (firma_calisanlar) sicilleri de eklenebilsin.
-- Önceki FK yalnızca calisan'a bağlıydı; seçilen firma personeli sessizce eleniyor
-- veya insert FK hatası veriyordu.

alter table public.iletisim_sms_grup_uye
  drop constraint if exists iletisim_sms_grup_uye_sicil_no_fkey;

comment on column public.iletisim_sms_grup_uye.sicil_no is
  'Belediye (calisan) veya ADABEL (firma_calisanlar) sicil numarası.';
