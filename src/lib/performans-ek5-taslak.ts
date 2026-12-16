import type { PerformansEk5OnizleVeri } from '@/app/(dashboard)/performans/actions'
import { performansOrtalamaYuvarla } from '@/lib/performans'

export type Ek5TaslakKriter = {
  kod: number
  baslik: string
  aciklama: string | null
}

export type Ek5TaslakAmir = {
  sicil_no: string
  ad_soyad: string
  unvan: string | null
  imza_url: string | null
}

/** İmza tanımları ekranı için örnek Ek-5 verisi */
export function performansEk5TaslakVeri(girdi: {
  kriterler: Ek5TaslakKriter[]
  amir1: Ek5TaslakAmir | null
  amir2: Ek5TaslakAmir | null
  yil?: number
}): PerformansEk5OnizleVeri {
  const yil = girdi.yil ?? new Date().getFullYear()
  const tekAmir = !girdi.amir2
  const kriterler = girdi.kriterler.map((k, i) => {
    const p1 = 3 + (i % 3) // 3–5 arası örnek
    const p2 = tekAmir ? null : 3 + ((i + 1) % 3)
    return {
      kod: k.kod,
      baslik: k.baslik,
      aciklama: k.aciklama,
      puan_amir1: p1,
      puan_amir2: p2,
    }
  })
  // Gerçek formda genel toplam = kriter puanları toplamı (1–5)
  const ort1 = kriterler.reduce((s, k) => s + (k.puan_amir1 ?? 0), 0)
  const ort2 = tekAmir ? null : kriterler.reduce((s, k) => s + (k.puan_amir2 ?? 0), 0)
  const ortalama = performansOrtalamaYuvarla(ort1, ort2)

  return {
    ad_soyad: 'Örnek Personel',
    sicil_no: '000',
    tckn: '11111111111',
    kadro_unvani: 'Örnek Kadro Ünvanı',
    gorev_unvani: 'Örnek Görev Ünvanı',
    gorev_yeri: 'Örnek Müdürlük',
    islem_tarihi: `01.01.${yil}`,
    donem_yil: yil,
    form_tipi: 'yonetici',
    tek_amir: tekAmir,
    puan_amir1: ort1,
    puan_amir2: ort2,
    ortalama,
    amir1_ad: girdi.amir1?.ad_soyad ?? null,
    amir2_ad: girdi.amir2?.ad_soyad ?? null,
    amir1_unvan: girdi.amir1?.unvan ?? null,
    amir2_unvan: girdi.amir2?.unvan ?? null,
    amir1_tarih: `01.01.${yil}`,
    amir2_tarih: tekAmir ? null : `02.01.${yil}`,
    amir1_imza_url: girdi.amir1?.imza_url ?? null,
    amir2_imza_url: girdi.amir2?.imza_url ?? null,
    kriterler,
  }
}
