import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchAllCalisan, fetchAllKadroHareketleri } from '@/lib/supabase-sayfala'
import { kadroSatirAktifMi, type KadroRaporRow } from '@/lib/rapor-statuye-gore-cinsiyet'

export type PerformansSonucMesajPersonelSatir = {
  kayit_key: string
  sicil_no: string
  ad_soyad: string
  mudurluk: string
  telefon: string
}

function istanbulGun(): string {
  const parca = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const al = (tip: string) => parca.find(p => p.type === tip)?.value ?? ''
  return `${al('year')}-${al('month')}-${al('day')}`
}

/**
 * Aktif kadrodaki personeller — Sonuç Mesajı Tanımı sol liste kaynağı.
 */
export async function performansSonucMesajPersonelAdaylari(
  supabase: SupabaseClient,
): Promise<PerformansSonucMesajPersonelSatir[]> {
  const bugun = istanbulGun()
  const [kadroSonuc, calisanSonuc] = await Promise.all([
    fetchAllKadroHareketleri<
      KadroRaporRow & {
        gorev_mudurlugu?: string | null
        kadro_mudurlugu?: string | null
        vekil?: string | null
      }
    >(
      supabase,
      'asil, vekil, durumu, kuruma_giris_tarihi, memuriyet_tarihi, ayrilis_tarihi, gorev_mudurlugu, kadro_mudurlugu',
    ),
    fetchAllCalisan<{ sicil_no: string; ad_soyad: string | null; telefon: string | null; gorev_yeri: string | null }>(
      supabase,
      'sicil_no, ad_soyad, telefon, gorev_yeri',
    ),
  ])

  if (kadroSonuc.error || calisanSonuc.error) return []

  const calBySicil = new Map(calisanSonuc.data.map(c => [c.sicil_no, c] as const))
  const mudBySicil = new Map<string, string>()

  for (const row of kadroSonuc.data) {
    if (!kadroSatirAktifMi(row, bugun)) continue
    const mud =
      String(row.gorev_mudurlugu ?? '').trim() ||
      String(row.kadro_mudurlugu ?? '').trim() ||
      ''
    for (const raw of [row.asil, row.vekil]) {
      const sicil = String(raw ?? '').trim()
      if (!sicil) continue
      if (!mudBySicil.has(sicil) && mud) mudBySicil.set(sicil, mud)
      else if (!mudBySicil.has(sicil)) mudBySicil.set(sicil, '')
    }
  }

  const list: PerformansSonucMesajPersonelSatir[] = []
  for (const [sicil, mud] of mudBySicil) {
    const cal = calBySicil.get(sicil)
    list.push({
      kayit_key: sicil,
      sicil_no: sicil,
      ad_soyad: cal?.ad_soyad?.trim() || sicil,
      mudurluk: mud || cal?.gorev_yeri?.trim() || '—',
      telefon: String(cal?.telefon ?? '').trim() || '—',
    })
  }

  list.sort((a, b) => {
    const ad = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
    if (ad !== 0) return ad
    return a.sicil_no.localeCompare(b.sicil_no, 'tr')
  })
  return list
}
