-- 68/B hizmet satırına PGS (360 gün) ve elle giriş

alter table public.derece_yukseltme_hizmet
  add column if not exists elle_giris boolean not null default false;

alter table public.derece_yukseltme_hizmet
  add column if not exists pgs_gun integer null;

comment on column public.derece_yukseltme_hizmet.elle_giris is
  'true ise pgs_gun tarih farkı yerine kullanılır';
comment on column public.derece_yukseltme_hizmet.pgs_gun is
  'Personel/geçmiş hizmet süresi (360 gün yılı toplam gün); elle_giris ile anlamlı';
