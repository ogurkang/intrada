-- Ana sayfa görünüm tercihi: detayli | ozet (oturumlar arası kalıcı)
alter table public.app_profiles
  add column if not exists ana_sayfa_gorunum text not null default 'detayli';

alter table public.app_profiles
  drop constraint if exists app_profiles_ana_sayfa_gorunum_check;

alter table public.app_profiles
  add constraint app_profiles_ana_sayfa_gorunum_check
  check (ana_sayfa_gorunum in ('detayli', 'ozet'));

comment on column public.app_profiles.ana_sayfa_gorunum is
  'Ana sayfa: detayli = mevcut pano/kartlar; ozet = widget özet görünümü';
