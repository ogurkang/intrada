-- ACİL-01 sınırlı RLS: yalnız aile_bildirimi, mal_bildirimi,
-- calisan_ogrenim, tasinir_gorev_bildirimleri.
-- A01–A16 kapsamındaki diğer tablolar değiştirilmez.
-- is_admin_like değiştirilmez.
-- Eski migration dosyaları değiştirilmez.
-- Bölüm B (calisan / kadro / personel hareketleri) yoktur.
--
-- Canlı uygulama öncesi authenticated_full_access kaldırılır.
-- PostgreSQL permissive politikaları OR ile birleşir; geniş politika
-- bırakılırsa dar politikalar etkisiz kalır.

BEGIN;

CREATE OR REPLACE FUNCTION public.acil01_aktif_kendi_sicil(p_sicil text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.app_profiles ap
    WHERE ap.id = auth.uid()
      AND coalesce(ap.hesap_aktif, true) = true
      AND ap.sicil_no IS NOT NULL
      AND btrim(ap.sicil_no) <> ''
      AND btrim(ap.sicil_no) = btrim(coalesce(p_sicil, ''))
  );
$$;

REVOKE ALL ON FUNCTION public.acil01_aktif_kendi_sicil(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.acil01_aktif_kendi_sicil(text) TO authenticated, service_role;

-- Aile: kullanıcı kendi sicili okur/oluşturur/düzenler. Silme yalnız yönetici.
DROP POLICY IF EXISTS authenticated_full_access ON public.aile_bildirimi;
DROP POLICY IF EXISTS aile_bildirimi_select ON public.aile_bildirimi;
DROP POLICY IF EXISTS aile_bildirimi_insert ON public.aile_bildirimi;
DROP POLICY IF EXISTS aile_bildirimi_update ON public.aile_bildirimi;
DROP POLICY IF EXISTS aile_bildirimi_delete ON public.aile_bildirimi;

CREATE POLICY aile_bildirimi_select ON public.aile_bildirimi
  FOR SELECT TO authenticated
  USING (public.is_admin_like(auth.uid()) OR public.acil01_aktif_kendi_sicil(sicil_no));

CREATE POLICY aile_bildirimi_insert ON public.aile_bildirimi
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_like(auth.uid()) OR public.acil01_aktif_kendi_sicil(sicil_no));

CREATE POLICY aile_bildirimi_update ON public.aile_bildirimi
  FOR UPDATE TO authenticated
  USING (public.is_admin_like(auth.uid()) OR public.acil01_aktif_kendi_sicil(sicil_no))
  WITH CHECK (public.is_admin_like(auth.uid()) OR public.acil01_aktif_kendi_sicil(sicil_no));

CREATE POLICY aile_bildirimi_delete ON public.aile_bildirimi
  FOR DELETE TO authenticated
  USING (public.is_admin_like(auth.uid()));

-- Mal: aynı sınır.
DROP POLICY IF EXISTS authenticated_full_access ON public.mal_bildirimi;
DROP POLICY IF EXISTS mal_bildirimi_select ON public.mal_bildirimi;
DROP POLICY IF EXISTS mal_bildirimi_insert ON public.mal_bildirimi;
DROP POLICY IF EXISTS mal_bildirimi_update ON public.mal_bildirimi;
DROP POLICY IF EXISTS mal_bildirimi_delete ON public.mal_bildirimi;

CREATE POLICY mal_bildirimi_select ON public.mal_bildirimi
  FOR SELECT TO authenticated
  USING (public.is_admin_like(auth.uid()) OR public.acil01_aktif_kendi_sicil(sicil_no));

CREATE POLICY mal_bildirimi_insert ON public.mal_bildirimi
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_like(auth.uid()) OR public.acil01_aktif_kendi_sicil(sicil_no));

CREATE POLICY mal_bildirimi_update ON public.mal_bildirimi
  FOR UPDATE TO authenticated
  USING (public.is_admin_like(auth.uid()) OR public.acil01_aktif_kendi_sicil(sicil_no))
  WITH CHECK (public.is_admin_like(auth.uid()) OR public.acil01_aktif_kendi_sicil(sicil_no));

CREATE POLICY mal_bildirimi_delete ON public.mal_bildirimi
  FOR DELETE TO authenticated
  USING (public.is_admin_like(auth.uid()));

-- Öğrenim: okuma korunur. Kullanıcı yazması kapanır. Yönetici yazması durur.
DROP POLICY IF EXISTS authenticated_full_access ON public.calisan_ogrenim;
DROP POLICY IF EXISTS calisan_ogrenim_select ON public.calisan_ogrenim;
DROP POLICY IF EXISTS calisan_ogrenim_insert ON public.calisan_ogrenim;
DROP POLICY IF EXISTS calisan_ogrenim_update ON public.calisan_ogrenim;
DROP POLICY IF EXISTS calisan_ogrenim_delete ON public.calisan_ogrenim;

CREATE POLICY calisan_ogrenim_select ON public.calisan_ogrenim
  FOR SELECT TO authenticated
  USING (auth.role() = 'authenticated'::text);

CREATE POLICY calisan_ogrenim_insert ON public.calisan_ogrenim
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_like(auth.uid()));

CREATE POLICY calisan_ogrenim_update ON public.calisan_ogrenim
  FOR UPDATE TO authenticated
  USING (public.is_admin_like(auth.uid()))
  WITH CHECK (public.is_admin_like(auth.uid()));

CREATE POLICY calisan_ogrenim_delete ON public.calisan_ogrenim
  FOR DELETE TO authenticated
  USING (public.is_admin_like(auth.uid()));

-- Taşınır görev: okuma korunur. Kullanıcı yazması kapanır. Yönetici yazması durur.
DROP POLICY IF EXISTS authenticated_full_access ON public.tasinir_gorev_bildirimleri;
DROP POLICY IF EXISTS tasinir_gorev_bildirimleri_select ON public.tasinir_gorev_bildirimleri;
DROP POLICY IF EXISTS tasinir_gorev_bildirimleri_insert ON public.tasinir_gorev_bildirimleri;
DROP POLICY IF EXISTS tasinir_gorev_bildirimleri_update ON public.tasinir_gorev_bildirimleri;
DROP POLICY IF EXISTS tasinir_gorev_bildirimleri_delete ON public.tasinir_gorev_bildirimleri;

CREATE POLICY tasinir_gorev_bildirimleri_select ON public.tasinir_gorev_bildirimleri
  FOR SELECT TO authenticated
  USING (auth.role() = 'authenticated'::text);

CREATE POLICY tasinir_gorev_bildirimleri_insert ON public.tasinir_gorev_bildirimleri
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_like(auth.uid()));

CREATE POLICY tasinir_gorev_bildirimleri_update ON public.tasinir_gorev_bildirimleri
  FOR UPDATE TO authenticated
  USING (public.is_admin_like(auth.uid()))
  WITH CHECK (public.is_admin_like(auth.uid()));

CREATE POLICY tasinir_gorev_bildirimleri_delete ON public.tasinir_gorev_bildirimleri
  FOR DELETE TO authenticated
  USING (public.is_admin_like(auth.uid()));

COMMIT;
