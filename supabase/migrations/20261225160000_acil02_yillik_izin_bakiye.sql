-- ACİL-02: memur yıllık izni — bakiye işlem (onay) tarihine göre düşülür.
-- Kaynak: doğrulanmış A11.2-EK / EK3 yıllık izin bakiye çözümü. Eski A11 migration dosyası değiştirilmez.
--
--   * Yeterlilik ve düşüm, iznin başlangıç yılına değil işlem günündeki geçerli bakiyeye göredir.
--     İşlem günü sunucudan alınır; istemci tarih veremez.
--   * Kullanım yılı satırında önce devreden (eski yıl) günler tükenir.
--   * Yıl geçişinde yeni yıl satırı yoksa yalnız önceki yılın kendi hakkından kalanı kullanılabilir.
--   * İptal / azaltma, süresi dolmuş yılın günlerini yeniden kullanılabilir yapmaz.
--   * Excel geçmiş izin aktarımı ayrılış yılından düşer; onaylı kaydın başka yoldan eklenmesi
--     (doğrudan API dahil) işlem günündeki bakiyeye tabidir.
--   * Bakiye, izin kaydıyla aynı işlemde veritabanında güncellenir.
--   * Memur dışı statülerde yeterlilik kuralı değişmez.
--   * Geçmiş kayıtlar değiştirilmez ve silinmez.
-- Uygulama sırası: ÖNCE bu migration, SONRA uygulama kodu.

begin;

-- Doğrulanamayan canlı şema özellikleri varsayılmaz; eksikse migration durur.
do $on$
begin
  if to_regclass('public.izin_hareketleri') is null or to_regclass('public.izin_haklari') is null
     or to_regclass('public.personel_kadro_ozet') is null then
    raise exception 'ACIL-02: izin_hareketleri, izin_haklari veya personel_kadro_ozet tablosu yok';
  end if;
  if not exists (
    select 1 from pg_attribute a join pg_index i on i.indrelid = a.attrelid
     where a.attrelid = 'public.izin_hareketleri'::regclass and a.attname = 'id'
       and a.atttypid in ('int2'::regtype, 'int4'::regtype, 'int8'::regtype)
       and i.indisunique and i.indnkeyatts = 1 and i.indkey[0] = a.attnum and i.indpred is null) then
    raise exception 'ACIL-02: izin_hareketleri.id tam sayi turunde tekil anahtar degil';
  end if;
  if not exists (
    select 1 from pg_index i
     where i.indrelid = 'public.izin_haklari'::regclass and i.indisunique and i.indpred is null and i.indnkeyatts = 2
       and (select array_agg(a.attname::text order by a.attname) from pg_attribute a
             where a.attrelid = i.indrelid and a.attnum = any (i.indkey::int2[])) = array['sicil_no', 'yil']) then
    raise exception 'ACIL-02: izin_haklari (yil, sicil_no) tekil anahtari yok';
  end if;
  if not exists (select 1 from pg_attribute where attrelid = 'public.personel_kadro_ozet'::regclass and attname = 'statu') then
    raise exception 'ACIL-02: personel_kadro_ozet.statu yok';
  end if;
  if to_regprocedure('public.is_admin_like(uuid)') is null then
    raise exception 'ACIL-02: is_admin_like(uuid) yok';
  end if;
end
$on$;

-- Hangi izin hareketi hangi hak yılından kaç gün kullandı. Yalnız tetikleyici yazar.
create table if not exists public.izin_hak_kullanim (
  hareket_id   bigint  not null references public.izin_hareketleri(id) on delete cascade,
  yil          integer not null,
  sicil_no     text    not null,
  gun          integer not null check (gun > 0),
  islem_tarihi date    not null,
  created_at   timestamptz not null default now(),
  primary key (hareket_id, yil)
);
create index if not exists izin_hak_kullanim_sicil_yil_idx on public.izin_hak_kullanim (sicil_no, yil);

alter table public.izin_hak_kullanim enable row level security;
-- Okuma, izin hareketini okuyabilene açıktır (ayrı bir yetki tanımlanmaz). Yazma politikası yoktur.
drop policy if exists izin_hak_kullanim_select on public.izin_hak_kullanim;
create policy izin_hak_kullanim_select on public.izin_hak_kullanim
  for select to authenticated
  using (exists (select 1 from public.izin_hareketleri h where h.id = hareket_id));
revoke all on public.izin_hak_kullanim from public, anon, authenticated;
grant select on public.izin_hak_kullanim to authenticated;

create or replace function public.izin_bugun()
returns date language sql stable set search_path = public
as $$ select (now() at time zone 'Europe/Istanbul')::date $$;

create or replace function public.izin_memur_mu(p_sicil text)
returns boolean language sql stable set search_path = public
as $$ select exists (select 1 from public.personel_kadro_ozet k where k.sicil_no = p_sicil and k.statu = 'Memur') $$;

create or replace function public.izin_hareket_yili(p_ayrilis text, p_yil integer)
returns integer language sql immutable set search_path = public
as $$ select coalesce(substring(p_ayrilis from '^\d{4}')::integer, p_yil) $$;

create or replace function public.izin_hak_dusen_tur(p_tur text)
returns boolean language sql stable set search_path = public
as $$ select exists (select 1 from public.tanim_izin_tur t
                      where t.tur_adi = p_tur and t.izin_hakki_kullanimi in ('Evet', 'Yıllık İzin')) $$;

-- Hak yılına yazılan kullanım: tahsisler + tahsisi olmayan (eski) hareketlerin ayrılış yılı.
create or replace function public.izin_hak_kullanilan_hesapla(p_sicil text, p_yil integer, p_haric bigint default null)
returns integer language sql stable set search_path = public
as $$
  select (
    coalesce((select sum(a.gun) from public.izin_hak_kullanim a
               where a.sicil_no = p_sicil and a.yil = p_yil), 0)
    + coalesce((select sum(h.gun) from public.izin_hareketleri h
                 where h.sicil_no = p_sicil
                   and h.durum in ('Onaylandı', 'Değiştirildi')
                   and public.izin_hak_dusen_tur(h.tur)
                   and public.izin_hareket_yili(h.ayrilis::text, h.yil) = p_yil
                   and (p_haric is null or h.id <> p_haric)
                   and not exists (select 1 from public.izin_hak_kullanim a2 where a2.hareket_id = h.id)), 0)
  )::integer
$$;

-- Bir yıl satırından sonraki yıla geçebilecek gün: yalnız o yılın kendi hakkından kalan.
create or replace function public.izin_devredebilir_gun(p_sicil text, p_yil integer)
returns integer language sql stable set search_path = public
as $$
  select coalesce((
    select greatest(0, least(
             coalesce(h.devreden_gun, 0) + coalesce(h.hak_edilen_gun, 0) - coalesce(h.kullanilan_gun, 0),
             coalesce(h.hak_edilen_gun, 0)))::integer
      from public.izin_haklari h
     where h.sicil_no = p_sicil and h.yil = p_yil
     limit 1), 0)
$$;

create or replace function public.izin_kullanilabilir_hesapla(p_sicil text, p_tarih date, p_haric bigint default null)
returns integer language sql stable set search_path = public
as $$
  select greatest(0, coalesce(
    (select coalesce(h.devreden_gun, 0) + coalesce(h.hak_edilen_gun, 0) - coalesce(h.kullanilan_gun, 0)
       from public.izin_haklari h
      where h.sicil_no = p_sicil and h.yil = extract(year from p_tarih)::integer
      limit 1),
    public.izin_devredebilir_gun(p_sicil, extract(year from p_tarih)::integer - 1)
      - public.izin_hak_kullanilan_hesapla(p_sicil, extract(year from p_tarih)::integer, p_haric)
  ))::integer
$$;

-- Uygulamanın okuduğu değer. Memur değilse NULL (mevcut kural uygulanır).
create or replace function public.izin_kullanilabilir_gun(p_sicil text)
returns integer language sql stable set search_path = public
as $$
  select case when public.izin_memur_mu(p_sicil)
              then public.izin_kullanilabilir_hesapla(p_sicil, public.izin_bugun()) end
$$;

create or replace function public.izin_kullanilabilir_liste()
returns table (sicil_no text, gun integer) language sql stable set search_path = public
as $$
  select k.sicil_no::text, public.izin_kullanilabilir_hesapla(k.sicil_no, public.izin_bugun())
    from (select distinct o.sicil_no from public.personel_kadro_ozet o where o.statu = 'Memur') k
   where k.sicil_no is not null
   order by 1
$$;

-- Kullanım değişikliğini, varsa sonraki (cari veya ileri) yıl satırının devrine yansıtır.
create or replace function public.izin_devir_yansit(p_sicil text, p_yil integer, p_fark integer, p_bugun date)
returns void language plpgsql set search_path = public
as $$
declare
  v_once integer;
begin
  if p_fark = 0 or p_yil + 1 < extract(year from p_bugun)::integer
     or not exists (select 1 from public.izin_haklari where sicil_no = p_sicil and yil = p_yil + 1) then
    return;
  end if;
  v_once := public.izin_devredebilir_gun(p_sicil, p_yil + 1);
  update public.izin_haklari
     set devreden_gun = greatest(0, coalesce(devreden_gun, 0) + p_fark), updated_at = now()
   where sicil_no = p_sicil and yil = p_yil + 1;
  if not found then raise exception 'IZIN_BAKIYE_GUNCELLENEMEDI'; end if;
  perform public.izin_devir_yansit(p_sicil, p_yil + 1, public.izin_devredebilir_gun(p_sicil, p_yil + 1) - v_once, p_bugun);
end
$$;

-- İzin kaydı yazıldığı işlem içinde bakiyeyi günceller (ekleme, değiştirme, silme).
create or replace function public.izin_hak_kullanim_uygula()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_id         bigint;
  v_sicil      text;
  v_bugun      date := public.izin_bugun();
  v_memur      boolean;
  v_aktarim    boolean := false;
  v_tahsis_yol boolean;
  v_tahsisli   boolean;
  v_eski       boolean := false;  -- haktan düşen yıllık izin (tahsis yolu)
  v_yeni       boolean := false;
  v_eski_dusen boolean := false;  -- haktan düşen herhangi bir tür
  v_yeni_dusen boolean := false;
  v_eski_gun   integer := 0;
  v_yeni_gun   integer := 0;
  v_eski_yil   integer;
  v_yeni_yil   integer;
  v_yillar     integer[];
  v_fark       integer;
  v_birak      integer;
  v_al         integer;
  v_once       integer;
  v_sonraki    integer;
  v_haric      bigint := null;
  r            record;
  v_yil        integer;
begin
  if tg_op = 'INSERT' then
    v_id := new.id; v_sicil := new.sicil_no;
    v_aktarim := coalesce(current_setting('intrada.izin_aktarim', true), '') = '1';
  else
    v_id := old.id; v_sicil := old.sicil_no;
    v_eski_dusen := coalesce(old.durum in ('Onaylandı', 'Değiştirildi'), false) and public.izin_hak_dusen_tur(old.tur);
    v_eski := v_eski_dusen and old.tur like '%Yıllık%';
    if v_eski then v_eski_gun := greatest(0, coalesce(old.gun, 0)); end if;
    v_eski_yil := public.izin_hareket_yili(old.ayrilis::text, old.yil);
  end if;
  if tg_op <> 'DELETE' then
    v_yeni_dusen := coalesce(new.durum in ('Onaylandı', 'Değiştirildi'), false) and public.izin_hak_dusen_tur(new.tur);
    v_yeni := v_yeni_dusen and new.tur like '%Yıllık%';
    if v_yeni then v_yeni_gun := greatest(0, coalesce(new.gun, 0)); end if;
    v_yeni_yil := public.izin_hareket_yili(new.ayrilis::text, new.yil);
  end if;

  select exists (select 1 from public.izin_hak_kullanim a where a.hareket_id = v_id) into v_tahsisli;
  if not (v_eski_dusen or v_yeni_dusen or v_tahsisli) then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  -- Sicil değişimi: eski ve yeni personelin bakiyesi birlikte korunur.
  if tg_op = 'UPDATE' and new.sicil_no is distinct from old.sicil_no then
    for r in select s from unnest(array[old.sicil_no, new.sicil_no]) as s where s is not null order by s loop
      perform pg_advisory_xact_lock(hashtextextended('izin_hak:' || r.s, 0));
    end loop;
    -- İşlem tarihi kuralına bağlı (memur / tahsisli) kayıtta sicil değiştirilemez.
    if exists (select 1 from public.izin_hak_kullanim a where a.hareket_id = v_id)
       or public.izin_memur_mu(old.sicil_no) or public.izin_memur_mu(new.sicil_no) then
      raise exception 'IZIN_SICIL_DEGISTIRILEMEZ';
    end if;
    -- Memur dışı: mevcut ayrılış yılı kuralı; iki personelin satırı aynı işlemde yazılır.
    for r in select t.s, t.y from (values (old.sicil_no, case when v_eski_dusen then v_eski_yil end),
                                          (new.sicil_no, case when v_yeni_dusen then v_yeni_yil end)) as t(s, y)
              where t.y is not null loop
      if exists (select 1 from public.izin_haklari where sicil_no = r.s and yil = r.y) then
        update public.izin_haklari
           set kullanilan_gun = public.izin_hak_kullanilan_hesapla(r.s, r.y), updated_at = now()
         where sicil_no = r.s and yil = r.y;
        if not found then raise exception 'IZIN_BAKIYE_GUNCELLENEMEDI'; end if;
      end if;
    end loop;
    return new;
  end if;

  -- Aynı personelin eşzamanlı işlemleri sıraya girer; aşağıdaki okumalar kilitten sonra yapılır.
  perform pg_advisory_xact_lock(hashtextextended('izin_hak:' || v_sicil, 0));
  select exists (select 1 from public.izin_hak_kullanim a where a.hareket_id = v_id) into v_tahsisli;
  v_memur := public.izin_memur_mu(v_sicil);
  v_tahsis_yol := not v_aktarim and (v_tahsisli or (v_memur and (v_eski or v_yeni)));
  if tg_op = 'DELETE' then v_haric := v_id; end if;

  if v_tahsis_yol then
    -- Eski (tahsissiz) kayıt değişiyorsa mevcut düşüm ayrılış yılında sabitlenir.
    if not v_tahsisli and v_eski_gun > 0 and v_eski_yil is not null
       and (v_eski_gun <> v_yeni_gun or v_eski_yil is distinct from v_yeni_yil) then
      insert into public.izin_hak_kullanim (hareket_id, yil, sicil_no, gun, islem_tarihi)
      values (v_id, v_eski_yil, v_sicil, v_eski_gun, v_bugun);
      v_tahsisli := true;
    end if;
    if not v_tahsisli and v_eski_gun > 0 then
      if tg_op = 'DELETE' then return old; end if;
      return new;  -- gün ve yıl değişmedi
    end if;

    select v_yeni_gun - coalesce(sum(a.gun), 0) into v_fark
      from public.izin_hak_kullanim a where a.hareket_id = v_id;

    select array(select distinct y from unnest(
             array(select a.yil from public.izin_hak_kullanim a where a.hareket_id = v_id)
             || array[v_eski_yil, v_yeni_yil, extract(year from v_bugun)::integer]) as y
           where y is not null order by y)
      into v_yillar;

    if v_fark > 0 then
      if v_fark > public.izin_kullanilabilir_hesapla(v_sicil, v_bugun, v_id) then
        raise exception 'IZIN_HAKKI_YETERSIZ';
      end if;
      insert into public.izin_hak_kullanim (hareket_id, yil, sicil_no, gun, islem_tarihi)
      values (v_id, extract(year from v_bugun)::integer, v_sicil, v_fark, v_bugun)
      on conflict (hareket_id, yil) do update
        set gun = public.izin_hak_kullanim.gun + excluded.gun, islem_tarihi = excluded.islem_tarihi;
    elsif v_fark < 0 then
      v_birak := -v_fark;
      -- En son yılın hakkından kullanılan günler önce geri verilir.
      for r in select a.yil, a.gun from public.izin_hak_kullanim a where a.hareket_id = v_id order by a.yil desc loop
        exit when v_birak <= 0;
        v_al := least(v_birak, r.gun);
        if v_al = r.gun then
          delete from public.izin_hak_kullanim where hareket_id = v_id and yil = r.yil;
        else
          update public.izin_hak_kullanim set gun = gun - v_al where hareket_id = v_id and yil = r.yil;
        end if;
        v_birak := v_birak - v_al;
      end loop;
    end if;
  else
    -- Memur dışı, yıllık dışı tür ve geçmiş izin aktarımı: ayrılış yılından düşülür.
    select array(select distinct y from unnest(array[
             case when v_eski_dusen then v_eski_yil end,
             case when v_yeni_dusen then v_yeni_yil end]) as y
           where y is not null order by y)
      into v_yillar;
  end if;

  foreach v_yil in array v_yillar loop
    if exists (select 1 from public.izin_haklari where sicil_no = v_sicil and yil = v_yil) then
      v_once := public.izin_devredebilir_gun(v_sicil, v_yil);
      update public.izin_haklari
         set kullanilan_gun = public.izin_hak_kullanilan_hesapla(v_sicil, v_yil, v_haric), updated_at = now()
       where sicil_no = v_sicil and yil = v_yil;
      -- Bakiye yazılamadıysa izin işlemi de geri alınır.
      if not found then raise exception 'IZIN_BAKIYE_GUNCELLENEMEDI'; end if;
      if v_memur or v_tahsis_yol then
        select devreden_gun into v_sonraki from public.izin_haklari where sicil_no = v_sicil and yil = v_yil + 1;
        if v_aktarim and found and coalesce(v_sonraki, 0) <> v_once then
          -- Sonraki yılın devri sistem değerinden farklı (elle girilmiş): aktarım üzerine yazmaz.
          perform set_config('intrada.devir_atlandi', '1', true);
        else
          perform public.izin_devir_yansit(v_sicil, v_yil, public.izin_devredebilir_gun(v_sicil, v_yil) - v_once, v_bugun);
        end if;
      end if;
    end if;
  end loop;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end
$$;

-- Yeni yıl satırı açılırken o yıla önceden yazılmış tahsisler kullanıma sayılır.
create or replace function public.izin_haklari_tahsis_yukle()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  -- Bekleyen bir onay varsa önce o biter; yeni satır eski kullanım değeriyle açılmaz.
  perform pg_advisory_xact_lock(hashtextextended('izin_hak:' || new.sicil_no, 0));
  if exists (select 1 from public.izin_hak_kullanim a where a.sicil_no = new.sicil_no and a.yil = new.yil) then
    new.kullanilan_gun := public.izin_hak_kullanilan_hesapla(new.sicil_no, new.yil);
  end if;
  return new;
end
$$;

drop trigger if exists trg_izin_hak_kullanim_ekle on public.izin_hareketleri;
create trigger trg_izin_hak_kullanim_ekle
  after insert on public.izin_hareketleri
  for each row execute function public.izin_hak_kullanim_uygula();

drop trigger if exists trg_izin_hak_kullanim_guncelle on public.izin_hareketleri;
create trigger trg_izin_hak_kullanim_guncelle
  after update of durum, gun, tur, ayrilis, yil, sicil_no on public.izin_hareketleri
  for each row execute function public.izin_hak_kullanim_uygula();

drop trigger if exists trg_izin_hak_kullanim_sil on public.izin_hareketleri;
create trigger trg_izin_hak_kullanim_sil
  before delete on public.izin_hareketleri
  for each row execute function public.izin_hak_kullanim_uygula();

drop trigger if exists trg_izin_haklari_tahsis on public.izin_haklari;
create trigger trg_izin_haklari_tahsis
  before insert on public.izin_haklari
  for each row execute function public.izin_haklari_tahsis_yukle();

-- Eski uygulama kullanilan_gun'u ayrılış yılı toplamıyla yazarsa tahsisli bakiyeyi bozmasın.
-- Tetikleyicinin kendi yazması pg_trigger_depth ile dışarıda kalır.
create or replace function public.izin_haklari_kullanilan_koru()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;
  if new.kullanilan_gun is distinct from old.kullanilan_gun then
    new.kullanilan_gun := public.izin_hak_kullanilan_hesapla(new.sicil_no, new.yil);
  end if;
  return new;
end
$$;

drop trigger if exists trg_izin_haklari_kullanilan_koru on public.izin_haklari;
create trigger trg_izin_haklari_kullanilan_koru
  before update of kullanilan_gun on public.izin_haklari
  for each row execute function public.izin_haklari_kullanilan_koru();

-- Yeniden hesaplama: kilit alındıktan sonra güncel kayıtlardan tek ifadede yazılır.
create or replace function public.izin_hak_yeniden_hesapla(p_sicil text, p_yil integer)
returns boolean language plpgsql set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('izin_hak:' || p_sicil, 0));
  update public.izin_haklari
     set kullanilan_gun = public.izin_hak_kullanilan_hesapla(p_sicil, p_yil), updated_at = now()
   where sicil_no = p_sicil and yil = p_yil;
  return found;
end
$$;

-- Toplu hak oluşturma: devir, personel kilidi altında güncel önceki yıldan hesaplanır.
-- Var olan (elle girilmiş) satıra dokunulmaz.
create or replace function public.izin_haklari_toplu_ekle(p_yil integer, p_kayitlar jsonb)
returns integer language plpgsql set search_path = public
as $$
declare
  r       record;
  v_adet  integer := 0;
  v_satir integer;
begin
  for r in
    select e->>'sicil_no' as sicil, coalesce((e->>'hak_edilen_gun')::integer, 0) as hak
      from jsonb_array_elements(p_kayitlar) as e
     where nullif(e->>'sicil_no', '') is not null
     order by 1
  loop
    perform pg_advisory_xact_lock(hashtextextended('izin_hak:' || r.sicil, 0));
    insert into public.izin_haklari (yil, sicil_no, devreden_gun, hak_edilen_gun)
    values (p_yil, r.sicil,
      case when public.izin_memur_mu(r.sicil) then public.izin_devredebilir_gun(r.sicil, p_yil - 1)
           else coalesce((select greatest(0, coalesce(h.devreden_gun, 0) + coalesce(h.hak_edilen_gun, 0) - coalesce(h.kullanilan_gun, 0))
                            from public.izin_haklari h where h.sicil_no = r.sicil and h.yil = p_yil - 1), 0)
      end,
      r.hak)
    on conflict (yil, sicil_no) do nothing;
    get diagnostics v_satir = row_count;
    v_adet := v_adet + v_satir;
  end loop;
  return v_adet;
end
$$;

-- Geçmiş izin aktarımı: yalnız yönetici (hayalet bağlamı hariç). Yazma, çağıranın RLS yetkisiyle yapılır.
create or replace function public.izin_gecmis_aktar_ekle(p_kayit jsonb)
returns jsonb language plpgsql set search_path = public
as $$
declare
  v_id bigint;
begin
  if not coalesce(public.is_admin_like(auth.uid()), false) then
    raise exception 'IZIN_YETKI_YOK' using errcode = '42501';
  end if;
  perform set_config('intrada.izin_aktarim', '1', true);
  perform set_config('intrada.devir_atlandi', '0', true);
  insert into public.izin_hareketleri (yil, sira_no, sicil_no, tur, ayrilis, baslama, gun, vekalet, durum, kayit_tarihi, islem_yapan)
  select k.yil, k.sira_no, k.sicil_no, k.tur, k.ayrilis, k.baslama, k.gun, k.vekalet, k.durum, k.kayit_tarihi, k.islem_yapan
    from jsonb_populate_record(null::public.izin_hareketleri, p_kayit) as k
  returning id into v_id;
  perform set_config('intrada.izin_aktarim', '0', true);
  return jsonb_build_object('id', v_id, 'devir_atlandi', current_setting('intrada.devir_atlandi', true) = '1');
end
$$;

-- Uygulama, izin / hak yazmadan önce bakiye tetikleyicilerinin kurulu ve açık olduğunu bununla doğrular.
create or replace function public.izin_bakiye_hazir()
returns boolean language sql stable set search_path = public
as $$
  select (select count(*) from pg_catalog.pg_trigger t
           where not t.tgisinternal and t.tgenabled in ('O', 'A')
             and ((t.tgrelid = to_regclass('public.izin_hareketleri')
                   and t.tgname in ('trg_izin_hak_kullanim_ekle', 'trg_izin_hak_kullanim_guncelle', 'trg_izin_hak_kullanim_sil'))
               or (t.tgrelid = to_regclass('public.izin_haklari')
                   and t.tgname in ('trg_izin_haklari_tahsis', 'trg_izin_haklari_kullanilan_koru')))) = 5
$$;

-- Supabase varsayılan olarak her yeni fonksiyona anon dahil EXECUTE verir; tümü geri alınıp
-- yalnız gerekenler açılır. Tetikleyici ve devir yardımcıları hiçbir uygulama rolüne açılmaz.
do $yetki$
declare
  f text;
begin
  foreach f in array array[
    'izin_bugun()', 'izin_memur_mu(text)', 'izin_hareket_yili(text, integer)', 'izin_hak_dusen_tur(text)',
    'izin_hak_kullanilan_hesapla(text, integer, bigint)', 'izin_devredebilir_gun(text, integer)',
    'izin_kullanilabilir_hesapla(text, date, bigint)', 'izin_kullanilabilir_gun(text)', 'izin_kullanilabilir_liste()',
    'izin_hak_yeniden_hesapla(text, integer)', 'izin_haklari_toplu_ekle(integer, jsonb)', 'izin_gecmis_aktar_ekle(jsonb)',
    'izin_devir_yansit(text, integer, integer, date)', 'izin_hak_kullanim_uygula()', 'izin_haklari_tahsis_yukle()',
    'izin_haklari_kullanilan_koru()', 'izin_bakiye_hazir()'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated, service_role', f);
    if f not in ('izin_devir_yansit(text, integer, integer, date)', 'izin_hak_kullanim_uygula()', 'izin_haklari_tahsis_yukle()', 'izin_haklari_kullanilan_koru()') then
      execute format('grant execute on function public.%s to authenticated, service_role', f);
    end if;
  end loop;
end
$yetki$;
grant select on public.izin_hak_kullanim to service_role;

commit;
