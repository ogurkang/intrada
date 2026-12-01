-- Personel profilinde adabel_yonetici rolüne izin ver
-- (app_profiles_dis_denetci_check yalnızca admin/kullanici kabul ediyordu)
alter table public.app_profiles
  drop constraint if exists app_profiles_dis_denetci_check;

alter table public.app_profiles
  add constraint app_profiles_dis_denetci_check
  check (
    (
      profil_turu = 'personel'
      and sicil_no is not null
      and rol in ('admin', 'kullanici', 'adabel_yonetici')
    )
    or
    (
      profil_turu = 'dis_denetci'
      and sicil_no is null
      and rol = 'dis_denetci'
      and nullif(btrim(kullanici_adi), '') is not null
      and nullif(btrim(ad_soyad), '') is not null
      and nullif(btrim(kurum_adi), '') is not null
    )
  );
