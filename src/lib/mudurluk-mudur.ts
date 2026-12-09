import { mudurlukEslesmeBaz } from '@/lib/organizasyon-birim'
import { mudurSicilForBaz } from '@/lib/performans-amir'

export type MudurlukMudurBilgi = {
  sicil_no: string
  ad_soyad: string
}

type KadroMudurSatir = {
  asil?: string | null
  vekil?: string | null
  kadro_unvani?: string | null
  gorev_unvani?: string | null
  kadro_mudurlugu?: string | null
  gorev_mudurlugu?: string | null
}

/**
 * Her müdürlük için kadrodaki «… Müdürü» unvanından müdür sicil/ad eşlemesi.
 * Vekil varsa vekil, yoksa asil tercih edilir (mudurSicilForBaz).
 */
export function mudurlukMudurHaritasi(
  mudurlukler: string[],
  kadroRows: KadroMudurSatir[],
  adBySicil: Record<string, string> = {},
): Record<string, MudurlukMudurBilgi> {
  const out: Record<string, MudurlukMudurBilgi> = {}
  for (const m of mudurlukler) {
    const adi = String(m ?? '').trim()
    if (!adi) continue
    const sicil = mudurSicilForBaz(mudurlukEslesmeBaz(adi), kadroRows)
    if (!sicil) continue
    out[adi] = {
      sicil_no: sicil,
      ad_soyad: String(adBySicil[sicil] ?? '').trim() || sicil,
    }
  }
  return out
}
