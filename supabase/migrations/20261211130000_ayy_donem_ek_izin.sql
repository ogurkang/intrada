-- AYY: kapanmış döneme kapanış sonrası elle eklenen izinler (yalnızca admin, uygulama üzerinden).
-- İzin kaydı izin_hareketleri'nde kalır; bu tablo yalnızca "şu izin şu döneme de sayılsın" bilgisini tutar.
-- Hesap: ayy-donem-havuz.ts (havuz E), devir özeti: ayy-ek-izin-devir.ts.

CREATE TABLE IF NOT EXISTS public.ayy_donem_ek_izin (
  id              BIGSERIAL PRIMARY KEY,
  donem_id        INTEGER NOT NULL REFERENCES public.aylik_yemek_yeni_donem(id) ON DELETE CASCADE,
  izin_sira_no    TEXT    NOT NULL,
  gerekce         TEXT    NOT NULL,
  ekleyen_user_id UUID,
  ekleyen_ad      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (donem_id, izin_sira_no)
);

COMMENT ON TABLE public.ayy_donem_ek_izin IS
  'AYY: kapalı döneme kapanış sonrası elle eklenen izinler (düzeltme). Sadece admin ekler; hesapta dönem havuzuna katılır.';

CREATE INDEX IF NOT EXISTS ayy_donem_ek_izin_donem_idx ON public.ayy_donem_ek_izin (donem_id);

ALTER TABLE public.ayy_donem_ek_izin ENABLE ROW LEVEL SECURITY;

-- Okuma: giriş yapmış herkes (hesap ekranları kullanıcı oturumuyla çalışır).
-- Yazma politikası yok: ekleme yalnızca sunucuda servis anahtarıyla, admin doğrulamasından sonra yapılır.
DROP POLICY IF EXISTS ayy_donem_ek_izin_select ON public.ayy_donem_ek_izin;
CREATE POLICY ayy_donem_ek_izin_select ON public.ayy_donem_ek_izin
  FOR SELECT TO authenticated USING (true);
