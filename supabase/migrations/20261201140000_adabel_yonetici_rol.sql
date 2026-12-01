-- ADABEL Süreç Yönetimi: adabel_yonetici rolü
alter table public.app_profiles
  drop constraint if exists app_profiles_rol_check;

alter table public.app_profiles
  add constraint app_profiles_rol_check
  check (rol in ('admin', 'kullanici', 'dis_denetci', 'adabel_yonetici'));
