-- Askerlik tarihleri (çalışan) + PH yan ödeme SDS alanları
alter table public.calisan
  add column if not exists askerlik_baslama_tarihi date,
  add column if not exists askerlik_terhis_tarihi date;

comment on column public.calisan.askerlik_baslama_tarihi is
  'Askerlik başlama tarihi (Muaf / Yapılmadı dışında)';
comment on column public.calisan.askerlik_terhis_tarihi is
  'Askerlik terhis tarihi; süre bu iki tarihten hesaplanır';

alter table public.personel_hareketleri
  add column if not exists eski_sds_orani text,
  add column if not exists yeni_sds_orani text;

comment on column public.personel_hareketleri.eski_sds_orani is
  'Eski durum SDS oranı (onay formu / Excel)';
comment on column public.personel_hareketleri.yeni_sds_orani is
  'Yeni durum SDS oranı (onay formu / Excel)';
