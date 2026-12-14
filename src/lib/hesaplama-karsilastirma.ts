import { EN_YUKSEK_DEVLET_MEMURU_GOSTERGE } from '@/lib/ayliktan-kesme-katsayi'
import { KAZANC_ALANLARI, type KazancAlanKey, type KazancSapmaSatir } from '@/lib/kazanc-sapma'
import { parseKazancPuan } from '@/lib/kazanc-tasinir-yetkili'
import { donemEtiketi, memurKatsayiDonemi, type MemurKatsayiDonem } from '@/lib/memur-katsayi'

function excelRound2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

/** Mevcut − tanım; artış pozitif, düşüş − ile. */
export function farkGoster(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return '—'
  if (Object.is(n, -0) || n === 0) return '0'
  return String(n)
}

export function tlGoster(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return '—'
  const isaret = n < 0 ? '-' : ''
  const abs = Math.abs(n)
  const metin = abs.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${isaret}${metin}`
}

/** Alan puanını güncel memur katsayısı ile TL’ye çevirir. */
export function kazancPuanTl(
  key: KazancAlanKey,
  puanHam: string | null | undefined,
  donem: MemurKatsayiDonem,
): number | null {
  const puan = parseKazancPuan(puanHam)
  if (puan == null) return null
  const eydma = EN_YUKSEK_DEVLET_MEMURU_GOSTERGE * donem.aylik
  switch (key) {
    case 'ek_gosterge':
      return excelRound2(puan * donem.aylik)
    case 'yan_odeme':
      return excelRound2(puan * donem.yanOdeme)
    case 'oht':
    case 'ek_odeme':
    case 'sds_orani':
      return excelRound2((eydma * puan) / 100)
    default:
      return null
  }
}

export type KarsilastirmaAlan = {
  key: KazancAlanKey
  etiket: string
  mevcut: string | null
  tanim: string | null
  puanFark: number | null
  mevcutTl: number | null
  tanimTl: number | null
  tlFark: number | null
}

export type KarsilastirmaSatir = {
  sicil_no: string
  ad_soyad: string | null
  unvan_adi: string | null
  kadro_derecesi: string | null
  derece: number | null
  alanlar: KarsilastirmaAlan[]
  /** Tüm TL farklarının toplamı (mevcut − tanım) */
  tlToplamFark: number | null
  uyarilar: string[]
}

export type KarsilastirmaSonuc = {
  satirlar: KarsilastirmaSatir[]
  donemEtiket: string
  katsayi: { aylik: number; taban: number; yanOdeme: number }
  kaynak: string
}

export function sapmadanKarsilastirmaSatirlari(
  sapanVeUyusan: KazancSapmaSatir[],
  tarihIso?: string | null,
): KarsilastirmaSonuc {
  const donem = memurKatsayiDonemi(tarihIso)
  const satirlar: KarsilastirmaSatir[] = []

  for (const s of sapanVeUyusan) {
    const alanlar: KarsilastirmaAlan[] = []
    let tlToplam = 0
    let tlVar = false
    const uyarilar: string[] = []

    for (const a of KAZANC_ALANLARI) {
      const hücre = s.alanlar[a.key]
      const mevcut = hücre?.mevcut ?? null
      const tanim = hücre?.tanim ?? null
      const nM = parseKazancPuan(mevcut)
      const nT = parseKazancPuan(tanim)
      const puanFark = nM != null && nT != null ? excelRound2(nM - nT) : null
      const mevcutTl = kazancPuanTl(a.key, mevcut, donem)
      const tanimTl = kazancPuanTl(a.key, tanim, donem)
      const tlFark =
        mevcutTl != null && tanimTl != null ? excelRound2(mevcutTl - tanimTl) : null
      if (tlFark != null) {
        tlToplam += tlFark
        tlVar = true
      }
      if (hücre?.aciklama) uyarilar.push(`${a.etiket}: ${hücre.aciklama}`)
      alanlar.push({
        key: a.key,
        etiket: a.etiket,
        mevcut,
        tanim,
        puanFark,
        mevcutTl,
        tanimTl,
        tlFark,
      })
    }

    satirlar.push({
      sicil_no: s.sicil_no,
      ad_soyad: s.ad_soyad,
      unvan_adi: s.unvan_adi,
      kadro_derecesi: s.kadro_derecesi,
      derece: s.derece,
      alanlar,
      tlToplamFark: tlVar ? excelRound2(tlToplam) : null,
      uyarilar,
    })
  }

  return {
    satirlar,
    donemEtiket: donemEtiketi(donem),
    katsayi: { aylik: donem.aylik, taban: donem.taban, yanOdeme: donem.yanOdeme },
    kaynak: donem.kaynak,
  }
}
