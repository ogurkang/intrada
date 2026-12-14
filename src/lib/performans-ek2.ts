/** Ek-2 Personel Performans Değerlendirme Sonuçları Formu */

export type PerformansEk2Form = {
  guclu_yonler: string
  gelistirilmesi_gereken: string
  egitim_is_basinda: boolean
  egitim_rotasyon: boolean
  egitim_is_zenginlestirme: boolean
  egitim_is_disinda: boolean
  egitim_diger: boolean
  egitim_diger_metin: string
  egitim_notlar: string
}

export const PERFORMANS_EK2_BOS: PerformansEk2Form = {
  guclu_yonler: '',
  gelistirilmesi_gereken: '',
  egitim_is_basinda: false,
  egitim_rotasyon: false,
  egitim_is_zenginlestirme: false,
  egitim_is_disinda: false,
  egitim_diger: false,
  egitim_diger_metin: '',
  egitim_notlar: '',
}

export function performansEk2FormNormalize(
  raw: Partial<PerformansEk2Form> | null | undefined,
): PerformansEk2Form {
  return {
    guclu_yonler: String(raw?.guclu_yonler ?? '').trim(),
    gelistirilmesi_gereken: String(raw?.gelistirilmesi_gereken ?? '').trim(),
    egitim_is_basinda: Boolean(raw?.egitim_is_basinda),
    egitim_rotasyon: Boolean(raw?.egitim_rotasyon),
    egitim_is_zenginlestirme: Boolean(raw?.egitim_is_zenginlestirme),
    egitim_is_disinda: Boolean(raw?.egitim_is_disinda),
    egitim_diger: Boolean(raw?.egitim_diger),
    egitim_diger_metin: String(raw?.egitim_diger_metin ?? '').trim(),
    egitim_notlar: String(raw?.egitim_notlar ?? '').trim(),
  }
}

/** Ortalama ≤59 ise Ek-2 zorunlu */
export function performansEk2ZorunluMu(ortalama: number | null | undefined): boolean {
  return ortalama != null && Number.isFinite(ortalama) && ortalama <= 59
}

export function performansEk2FormDogrula(
  form: PerformansEk2Form,
): { hata?: string } {
  if (!form.guclu_yonler) {
    return { hata: 'Ek-2: Çalışanın güçlü yönleri zorunludur.' }
  }
  if (!form.gelistirilmesi_gereken) {
    return { hata: 'Ek-2: Geliştirilmesi gereken yönleri zorunludur.' }
  }
  const egitimSecili =
    form.egitim_is_basinda ||
    form.egitim_rotasyon ||
    form.egitim_is_zenginlestirme ||
    form.egitim_is_disinda ||
    form.egitim_diger
  if (!egitimSecili) {
    return { hata: 'Ek-2: En az bir eğitim ihtiyacı seçilmelidir.' }
  }
  if (form.egitim_diger && !form.egitim_diger_metin) {
    return { hata: 'Ek-2: Diğer eğitim seçildiğinde açıklama zorunludur.' }
  }
  return {}
}

/** DB patch alanları */
export function performansEk2DbPatch(form: PerformansEk2Form): Record<string, unknown> {
  return {
    ek2_guclu_yonler: form.guclu_yonler || null,
    ek2_gelistirilmesi_gereken: form.gelistirilmesi_gereken || null,
    ek2_egitim_is_basinda: form.egitim_is_basinda,
    ek2_egitim_rotasyon: form.egitim_rotasyon,
    ek2_egitim_is_zenginlestirme: form.egitim_is_zenginlestirme,
    ek2_egitim_is_disinda: form.egitim_is_disinda,
    ek2_egitim_diger: form.egitim_diger,
    ek2_egitim_diger_metin: form.egitim_diger ? form.egitim_diger_metin || null : null,
    ek2_egitim_notlar: form.egitim_notlar || null,
  }
}

export const PERFORMANS_EK2_SIFIR_PATCH: Record<string, unknown> = {
  ek2_guclu_yonler: null,
  ek2_gelistirilmesi_gereken: null,
  ek2_egitim_is_basinda: false,
  ek2_egitim_rotasyon: false,
  ek2_egitim_is_zenginlestirme: false,
  ek2_egitim_is_disinda: false,
  ek2_egitim_diger: false,
  ek2_egitim_diger_metin: null,
  ek2_egitim_notlar: null,
}

export function performansEk2FormFromRow(row: {
  ek2_guclu_yonler?: string | null
  ek2_gelistirilmesi_gereken?: string | null
  ek2_egitim_is_basinda?: boolean | null
  ek2_egitim_rotasyon?: boolean | null
  ek2_egitim_is_zenginlestirme?: boolean | null
  ek2_egitim_is_disinda?: boolean | null
  ek2_egitim_diger?: boolean | null
  ek2_egitim_diger_metin?: string | null
  ek2_egitim_notlar?: string | null
}): PerformansEk2Form {
  return performansEk2FormNormalize({
    guclu_yonler: row.ek2_guclu_yonler ?? '',
    gelistirilmesi_gereken: row.ek2_gelistirilmesi_gereken ?? '',
    egitim_is_basinda: row.ek2_egitim_is_basinda ?? false,
    egitim_rotasyon: row.ek2_egitim_rotasyon ?? false,
    egitim_is_zenginlestirme: row.ek2_egitim_is_zenginlestirme ?? false,
    egitim_is_disinda: row.ek2_egitim_is_disinda ?? false,
    egitim_diger: row.ek2_egitim_diger ?? false,
    egitim_diger_metin: row.ek2_egitim_diger_metin ?? '',
    egitim_notlar: row.ek2_egitim_notlar ?? '',
  })
}
