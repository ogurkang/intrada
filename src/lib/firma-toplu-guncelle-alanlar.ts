/**
 * ADABEL Toplu Güncelleme: /firma-calisanlar/yeni alanlarından (Ad Soyad hariç)
 * seçilebilir başlıklar. Varsayılan: Hakediş Müdürlüğü + Görevi.
 */

export type FirmaTopluAlanTur = 'text' | 'date' | 'select' | 'email' | 'tel' | 'tckn'

export type FirmaTopluAlanTanım = {
  key: string
  etiket: string
  tur: FirmaTopluAlanTur
  /** select seçenek kaynağı */
  secenekKaynak?: 'mudurluk' | 'gorev' | 'ogrenim' | 'cinsiyet' | 'gorev_turu' | 'gorev_durumu' | 'evet_hayir'
  baslikYazim?: boolean
}

/** Varsayılan açık başlıklar (düzenlenebilir). */
export const FIRMA_TOPLU_VARSAYILAN_ALANLAR = ['hakedis_mudurlugu', 'gorevi'] as const

/** Ad Soyad / Sıra No hariç seçilebilir başlık havuzu. */
export const FIRMA_TOPLU_ALANLAR: FirmaTopluAlanTanım[] = [
  { key: 'sicil_no', etiket: 'Sicil No', tur: 'text' },
  { key: 'tckn', etiket: 'TCKN', tur: 'tckn' },
  { key: 'cinsiyet', etiket: 'Cinsiyet', tur: 'select', secenekKaynak: 'cinsiyet' },
  { key: 'dogum_tarihi', etiket: 'Doğum Tarihi', tur: 'date' },
  { key: 'ogrenim', etiket: 'Öğrenim', tur: 'select', secenekKaynak: 'ogrenim' },
  { key: 'telefon', etiket: 'Telefon', tur: 'tel' },
  { key: 'e_posta', etiket: 'E-posta', tur: 'email' },
  { key: 'kuruma_giris_tarihi', etiket: 'Kuruma Giriş Tarihi', tur: 'date' },
  { key: 'gorevi', etiket: 'Görevi', tur: 'select', secenekKaynak: 'gorev' },
  { key: 'meslegi', etiket: 'Mesleği', tur: 'text', baslikYazim: true },
  { key: 'gorev_mudurlugu', etiket: 'Görev yeri', tur: 'select', secenekKaynak: 'mudurluk' },
  { key: 'hakedis_mudurlugu', etiket: 'Hakediş Müdürlüğü', tur: 'select', secenekKaynak: 'mudurluk' },
  { key: 'gorev_turu', etiket: 'Görev türü', tur: 'select', secenekKaynak: 'gorev_turu' },
  { key: 'gorev_turu_tarihi', etiket: 'Görev türü tarihi', tur: 'date' },
  { key: 'gorev_turu_bitis_tarihi', etiket: 'Görev türü bitiş tarihi', tur: 'date' },
  { key: 'gorev_turu_aciklama', etiket: 'Görevlendirme açıklaması', tur: 'text', baslikYazim: true },
  { key: 'gorev_turu_yemek_hakki', etiket: 'Yemek hakkı', tur: 'select', secenekKaynak: 'evet_hayir' },
  { key: 'gorev_durumu', etiket: 'Görev durumu', tur: 'select', secenekKaynak: 'gorev_durumu' },
]

export function firmaTopluAlan(key: string): FirmaTopluAlanTanım | undefined {
  return FIRMA_TOPLU_ALANLAR.find(a => a.key === key)
}

export type FirmaTopluSatir = {
  id: number
  public_id: string
  sira_no: string | null
  ad_soyad: string
  degerler: Record<string, string | null>
}
