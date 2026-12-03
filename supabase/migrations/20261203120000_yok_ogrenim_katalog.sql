-- YÖK Atlas / YBYS tabanlı öğrenim kataloğu (üniversite → akademik birim → program + süre).
-- Görevde yükselme / unvan değişikliği çalışmalarında altlık olarak kullanılacak.

CREATE TABLE IF NOT EXISTS public.yok_universite (
  id              SERIAL PRIMARY KEY,
  yok_id          BIGINT       NOT NULL,
  adi             TEXT         NOT NULL,
  turu            TEXT,
  il_kodu         INTEGER,
  il_adi          TEXT,
  aktif           BOOLEAN      NOT NULL DEFAULT true,
  kayit_zamani    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  guncelleme_zamani TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT yok_universite_yok_id_key UNIQUE (yok_id)
);

CREATE INDEX IF NOT EXISTS yok_universite_adi_idx
  ON public.yok_universite (adi);

COMMENT ON TABLE public.yok_universite IS
  'YÖK Atlas üniversite listesi; öğrenim bildirimi ve ileride görevde yükselme / unvan değişikliği altlığı';

CREATE TABLE IF NOT EXISTS public.yok_akademik_birim (
  id                SERIAL PRIMARY KEY,
  yok_fymk_id       BIGINT       NOT NULL,
  universite_id     INTEGER      NOT NULL REFERENCES public.yok_universite(id) ON DELETE CASCADE,
  adi               TEXT         NOT NULL,
  turu              TEXT,
  il_kodu           INTEGER,
  il_adi            TEXT,
  ilce_kodu         INTEGER,
  ilce_adi          TEXT,
  aktif             BOOLEAN      NOT NULL DEFAULT true,
  kayit_zamani      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  guncelleme_zamani TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT yok_akademik_birim_fymk_key UNIQUE (yok_fymk_id)
);

CREATE INDEX IF NOT EXISTS yok_akademik_birim_uni_idx
  ON public.yok_akademik_birim (universite_id);

CREATE INDEX IF NOT EXISTS yok_akademik_birim_adi_idx
  ON public.yok_akademik_birim (adi);

COMMENT ON TABLE public.yok_akademik_birim IS
  'YÖK Atlas FYMK (fakülte / yüksekokul / MYO vb.) akademik birimleri';

CREATE TABLE IF NOT EXISTS public.yok_program (
  id                  SERIAL PRIMARY KEY,
  yok_birim_id        BIGINT,
  kilavuz_kodu        BIGINT,
  universite_id       INTEGER      NOT NULL REFERENCES public.yok_universite(id) ON DELETE CASCADE,
  akademik_birim_id   INTEGER      REFERENCES public.yok_akademik_birim(id) ON DELETE SET NULL,
  adi                 TEXT         NOT NULL,
  birim_grup_id       BIGINT,
  birim_grup_adi      TEXT,
  duzey               TEXT,
  ogrenim_suresi_yil  INTEGER,
  puan_turu           TEXT,
  ogrenim_turu_adi    TEXT,
  ogrenim_dili_adi    TEXT,
  burs_orani_adi      TEXT,
  universite_turu     TEXT,
  aktif               BOOLEAN      NOT NULL DEFAULT true,
  ham_json            JSONB,
  kayit_zamani        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  guncelleme_zamani   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT yok_program_kilavuz_kodu_key UNIQUE (kilavuz_kodu),
  CONSTRAINT yok_program_yok_birim_id_key UNIQUE (yok_birim_id)
);

CREATE INDEX IF NOT EXISTS yok_program_uni_idx
  ON public.yok_program (universite_id);

CREATE INDEX IF NOT EXISTS yok_program_birim_idx
  ON public.yok_program (akademik_birim_id);

CREATE INDEX IF NOT EXISTS yok_program_adi_idx
  ON public.yok_program (adi);

CREATE INDEX IF NOT EXISTS yok_program_duzey_idx
  ON public.yok_program (duzey);

COMMENT ON TABLE public.yok_program IS
  'YÖK Atlas program (ÖSYM kılavuz) satırları; ogrenim_suresi_yil öğrenim süresi';
COMMENT ON COLUMN public.yok_program.ogrenim_suresi_yil IS
  'Program normal öğrenim süresi (yıl); görevde yükselme / unvan değişikliği için altlık';

CREATE TABLE IF NOT EXISTS public.yok_katalog_sync (
  id                 SERIAL PRIMARY KEY,
  kaynak             TEXT         NOT NULL DEFAULT 'yok_atlas',
  baslangic          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  bitis              TIMESTAMPTZ,
  universite_sayisi  INTEGER,
  birim_sayisi       INTEGER,
  program_sayisi     INTEGER,
  hata               TEXT,
  ozet               JSONB,
  kayit_zamani       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.yok_katalog_sync IS
  'YÖK katalog senkron geçmişi';

ALTER TABLE public.calisan_ogrenim
  ADD COLUMN IF NOT EXISTS yok_universite_id INTEGER REFERENCES public.yok_universite(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS yok_akademik_birim_id INTEGER REFERENCES public.yok_akademik_birim(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS yok_program_id INTEGER REFERENCES public.yok_program(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS ogrenim_suresi_yil INTEGER;

COMMENT ON COLUMN public.calisan_ogrenim.yok_universite_id IS
  'Opsiyonel YÖK üniversite kataloğu bağlantısı';
COMMENT ON COLUMN public.calisan_ogrenim.yok_akademik_birim_id IS
  'Opsiyonel YÖK akademik birim (FYMK) bağlantısı';
COMMENT ON COLUMN public.calisan_ogrenim.yok_program_id IS
  'Opsiyonel YÖK program bağlantısı; görevde yükselme / unvan değişikliği altlığı';
COMMENT ON COLUMN public.calisan_ogrenim.ogrenim_suresi_yil IS
  'Seçilen programdan gelen veya elle girilen öğrenim süresi (yıl)';

CREATE INDEX IF NOT EXISTS calisan_ogrenim_yok_program_idx
  ON public.calisan_ogrenim (yok_program_id);

ALTER TABLE public.yok_universite ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yok_akademik_birim ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yok_program ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yok_katalog_sync ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'yok_universite' AND policyname = 'authenticated_full_access'
  ) THEN
    CREATE POLICY "authenticated_full_access" ON public.yok_universite
      FOR ALL USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'yok_akademik_birim' AND policyname = 'authenticated_full_access'
  ) THEN
    CREATE POLICY "authenticated_full_access" ON public.yok_akademik_birim
      FOR ALL USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'yok_program' AND policyname = 'authenticated_full_access'
  ) THEN
    CREATE POLICY "authenticated_full_access" ON public.yok_program
      FOR ALL USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'yok_katalog_sync' AND policyname = 'authenticated_full_access'
  ) THEN
    CREATE POLICY "authenticated_full_access" ON public.yok_katalog_sync
      FOR ALL USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');
  END IF;
END $$;
