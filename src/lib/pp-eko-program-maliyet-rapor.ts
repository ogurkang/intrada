import type { SupabaseClient } from '@supabase/supabase-js'
import {
  PP_EKONOMIK_1_AD,
  ppEkonomik1Kod,
  ppRaporPara,
  ppRaporVarsayilanYil,
  type PpRaporSayi,
} from './pp-mudurluk-rapor'
import { ppPfOdenekSatirlariYukle } from '@/lib/pp-pf-odenek'
import { ppKodSirala } from '@/lib/pp-iliski'

export const PP_EKO_PROGRAM_SUTUNLAR = [
  '01', '02', '03', '04', '05', '06', '07', '08', '09',
] as const

export type PpEkoProgramSutun = (typeof PP_EKO_PROGRAM_SUTUNLAR)[number]

export type PpEkoProgramKolon = {
  id: number
  kod: string
  ad: string
}

export type PpEkoProgramSatir = {
  ekoKod: PpEkoProgramSutun
  ekoAd: string
  /** programId → t_butce */
  tutarlar: Record<number, PpRaporSayi>
}

export type PpEkoProgramMaliyetRapor = {
  yil: number
  yillar: number[]
  programlar: PpEkoProgramKolon[]
  satirlar: PpEkoProgramSatir[]
}

function sayi(v: unknown): PpRaporSayi {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

function topla(...degerler: PpRaporSayi[]): PpRaporSayi {
  const dolu = degerler.filter((n): n is number => n != null)
  return dolu.length ? dolu.reduce((a, b) => a + b, 0) : null
}

export function ppEkoProgramSatirToplam(s: PpEkoProgramSatir, programIds: number[]): PpRaporSayi {
  return topla(...programIds.map(id => s.tutarlar[id] ?? null))
}

export { ppRaporPara, ppRaporVarsayilanYil, PP_EKONOMIK_1_AD }

/**
 * Ekonomik Sınıflandırma Program Maliyeti — yalnızca t yılı (t_butce).
 * Dikey: ekonomik 1. düzey; yatay: tüm program adları.
 */
export async function ppEkoProgramMaliyetRaporYili(
  supabase: SupabaseClient,
  istenenYil: number | null,
): Promise<PpEkoProgramMaliyetRapor> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any

  const { data: donemRaw } = await sb
    .from('stratejik_plan_donem')
    .select('id, baslangic_tarihi, bitis_tarihi, aktif')
    .eq('aktif', true)
    .order('id', { ascending: false })
    .limit(1)
  const donem = (donemRaw ?? [])[0] as { id: number; baslangic_tarihi: string; bitis_tarihi: string } | undefined
  const ilk = donem ? Number(String(donem.baslangic_tarihi).slice(0, 4)) : NaN
  const son = donem ? Number(String(donem.bitis_tarihi).slice(0, 4)) : NaN
  const yillar: number[] = []
  if (Number.isFinite(ilk) && Number.isFinite(son) && son >= ilk) {
    for (let y = ilk; y <= son; y += 1) yillar.push(y)
  }
  const yil = ppRaporVarsayilanYil(yillar, istenenYil)
  if (!donem || !yillar.length) return { yil, yillar, programlar: [], satirlar: [] }

  const { data: programRaw } = await sb
    .from('performans_programi_program')
    .select('id, program_adi, kodu, sira_no')
    .eq('yil', yil)
    .order('sira_no', { ascending: true, nullsFirst: false })
  const programlarHam = ((programRaw ?? []) as {
    id: number
    program_adi: string
    kodu: string | null
    sira_no: number | null
  }[])
    .slice()
    .sort((a, b) =>
      ppKodSirala(a.kodu, b.kodu)
      || (a.sira_no ?? 0) - (b.sira_no ?? 0)
      || a.program_adi.localeCompare(b.program_adi, 'tr'),
    )
  const programIds = programlarHam.map(p => p.id)

  const { data: altRaw } = programIds.length
    ? await sb.from('performans_programi_alt_program').select('id, program_id').in('program_id', programIds)
    : { data: [] }
  const altlar = (altRaw ?? []) as { id: number; program_id: number }[]
  const altById = new Map(altlar.map(a => [a.id, a]))
  const altIds = altlar.map(a => a.id)

  const { data: bagRaw } = altIds.length
    ? await sb.from('performans_programi_alt_program_hedef').select('id, alt_program_id').in('alt_program_id', altIds)
    : { data: [] }
  const baglar = (bagRaw ?? []) as { id: number; alt_program_id: number }[]
  const bagById = new Map(baglar.map(b => [b.id, b]))
  const bagIds = baglar.map(b => b.id)

  const { data: pfAltRaw } = altIds.length
    ? await sb.from('performans_programi_pf_faaliyet').select('id, bag_id, alt_program_id').in('alt_program_id', altIds)
    : { data: [] }
  const { data: pfBagRaw } = bagIds.length
    ? await sb.from('performans_programi_pf_faaliyet').select('id, bag_id, alt_program_id').in('bag_id', bagIds)
    : { data: [] }
  const pfMap = new Map<number, { id: number; bag_id: number | null; alt_program_id: number | null }>()
  for (const f of [...(pfAltRaw ?? []), ...(pfBagRaw ?? [])] as {
    id: number
    bag_id: number | null
    alt_program_id: number | null
  }[]) {
    pfMap.set(f.id, f)
  }
  const pfIds = [...pfMap.keys()]

  function programIdOfPf(pfId: number): number | null {
    const pf = pfMap.get(pfId)
    if (!pf) return null
    if (pf.alt_program_id != null) return altById.get(pf.alt_program_id)?.program_id ?? null
    if (pf.bag_id != null) {
      const bag = bagById.get(pf.bag_id)
      if (bag) return altById.get(bag.alt_program_id)?.program_id ?? null
    }
    return null
  }

  const { data: odenekHam } = await ppPfOdenekSatirlariYukle(sb as never, pfIds, 't_butce')
  const odenekler = odenekHam.filter(o => o.butce_kodu_id != null)
  const kodIds = [...new Set(odenekler.map(o => o.butce_kodu_id!).filter(Number.isFinite))]
  const { data: kodRaw } = kodIds.length
    ? await sb.from('performans_programi_butce_kodu').select('id, adim_1').in('id', kodIds)
    : { data: [] }
  const butceKodById = new Map(
    ((kodRaw ?? []) as { id: number; adim_1: string }[]).map(k => [k.id, k]),
  )

  const grid = new Map<string, Map<number, number>>()
  for (const kod of PP_EKO_PROGRAM_SUTUNLAR) grid.set(kod, new Map())

  const programHasTutar = new Set<number>()
  for (const o of odenekler) {
    const programId = programIdOfPf(o.pf_faaliyet_id)
    if (programId == null) continue
    const adim = ppEkonomik1Kod(butceKodById.get(o.butce_kodu_id!)?.adim_1)
    if (!grid.has(adim)) continue
    const tutar = sayi(o.t_butce)
    if (tutar == null) continue
    const row = grid.get(adim)!
    row.set(programId, (row.get(programId) ?? 0) + tutar)
    programHasTutar.add(programId)
  }

  const programlar: PpEkoProgramKolon[] = programlarHam
    .filter(p => programHasTutar.has(p.id))
    .map(p => ({
      id: p.id,
      kod: String(p.kodu ?? '').trim(),
      ad: p.program_adi,
    }))

  const satirlar: PpEkoProgramSatir[] = PP_EKO_PROGRAM_SUTUNLAR.map(ekoKod => {
    const row = grid.get(ekoKod)!
    const tutarlar: Record<number, PpRaporSayi> = {}
    for (const p of programlar) {
      tutarlar[p.id] = row.has(p.id) ? row.get(p.id)! : null
    }
    return {
      ekoKod,
      ekoAd: PP_EKONOMIK_1_AD[ekoKod] ?? `Ekonomik ${ekoKod}`,
      tutarlar,
    }
  })

  return { yil, yillar, programlar, satirlar }
}
