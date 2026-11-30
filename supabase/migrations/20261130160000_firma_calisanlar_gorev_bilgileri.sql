-- ADABEL personeline Personel kartındaki Görev Bilgileri alanlarını ekle
alter table public.firma_calisanlar
  add column if not exists gorev_turu text not null default 'Çalışan',
  add column if not exists gorev_turu_tarihi date,
  add column if not exists gorev_turu_bitis_tarihi date,
  add column if not exists gorev_turu_aciklama text,
  add column if not exists gorev_turu_yemek_hakki boolean,
  add column if not exists gorev_durumu text default 'Diğer';

update public.firma_calisanlar set gorev_turu = 'Çalışan' where gorev_turu is null;
update public.firma_calisanlar set gorev_durumu = 'Diğer' where gorev_durumu is null;

alter table public.firma_calisanlar drop constraint if exists firma_calisanlar_gorev_turu_check;
alter table public.firma_calisanlar add constraint firma_calisanlar_gorev_turu_check
  check (gorev_turu in (
    'Çalışan',
    'Aylıksız İzin',
    'Geçici Görevlendirme',
    'Kurum Görevlendirme',
    'Yarı Zamanlı'
  ));

alter table public.firma_calisanlar drop constraint if exists firma_calisanlar_gorev_durumu_check;
alter table public.firma_calisanlar add constraint firma_calisanlar_gorev_durumu_check
  check (gorev_durumu is null or gorev_durumu in ('Diğer', 'Engelli', 'Eski Hükümlü'));

comment on column public.firma_calisanlar.gorev_turu is
  'Çalışan | Aylıksız İzin | Geçici Görevlendirme | Kurum Görevlendirme | Yarı Zamanlı';
comment on column public.firma_calisanlar.gorev_turu_tarihi is
  'Görev türü başlangıç tarihi; Çalışan iken boş';
comment on column public.firma_calisanlar.gorev_turu_bitis_tarihi is
  'Görev türü bitiş tarihi';
comment on column public.firma_calisanlar.gorev_turu_aciklama is
  'Geçici / Kurum görevlendirme açıklaması';
comment on column public.firma_calisanlar.gorev_turu_yemek_hakki is
  'Görevlendirmede yemek hakkı (true/false)';
comment on column public.firma_calisanlar.gorev_durumu is
  'Görev durumu (Diğer | Engelli | Eski Hükümlü)';
