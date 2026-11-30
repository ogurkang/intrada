import type { SupabaseClient } from '@supabase/supabase-js'
import {
  PP_EKONOMIK_1_AD,
  ppEkonomik1Kod,
  ppRaporPara,
  ppRaporVarsayilanYil,
  type PpRaporSayi,
} from './pp-mudurluk-rapor'
import { ppPfOdenekSatirlariYukle } from '@/lib/pp-pf-odenek'

/** Ekonomik sınıflandırma 1. düzey sütun sırası. */
export const PP_PROGRAM_GENELI_EKO_SUTUNLAR = [
  '01', '02', '03', '04', '05', '06', '07', '08', '09',
] as const

export type PpProgramGeneliEkoSutun = (typeof PP_PROGRAM_GENELI_EKO_SUTUNLAR)[number]

export type PpProgramGeneliEkoSatirTur = 'program' | 'gosterge' | 'odenek'

export type PpProgramGeneliEkoSatir = {
  tur: PpProgramGeneliEkoSatirTur
  etiket: string
  kod: string
  ad: string
  /** 01…09 tutarları (t_butce) */
  tutarlar: Record<PpProgramGeneliEkoSutun, PpRaporSayi>
}

export type PpProgramGeneliEkoRapor = {
  yil: number
  yillar: number[]
  sutunlar: readonly PpProgramGeneliEkoSutun[]
  sutunAdlari: Record<string, string>
  satirlar: PpProgramGeneliEkoSatir[]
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

function bosTutarlar(): Record<PpProgramGeneliEkoSutun, PpRaporSayi> {
  const o = {} as Record<PpProgramGeneliEkoSutun, PpRaporSayi>
  for (const k of PP_PROGRAM_GENELI_EKO_SUTUNLAR) o[k] = null
  return o
}

function tutarEkle(
  hedef: Record<PpProgramGeneliEkoSutun, PpRaporSayi>,
  kod: string,
  v: PpRaporSayi,
) {
  if (v == null) return
  if (!(PP_PROGRAM_GENELI_EKO_SUTUNLAR as readonly string[]).includes(kod)) return
  const k = kod as PpProgramGeneliEkoSutun
  hedef[k] = (hedef[k] ?? 0) + v
}

function tutarlariTopla(
  ...listeler: Record<PpProgramGeneliEkoSutun, PpRaporSayi>[]
): Record<PpProgramGeneliEkoSutun, PpRaporSayi> {
  const out = bosTutarlar()
  for (const t of listeler) {
    for (const k of PP_PROGRAM_GENELI_EKO_SUTUNLAR) {
      out[k] = topla(out[k], t[k])
    }
  }
  return out
}

export function ppProgramGeneliEkoSatirToplam(
  t: Record<PpProgramGeneliEkoSutun, PpRaporSayi>,
): PpRaporSayi {
  return topla(...PP_PROGRAM_GENELI_EKO_SUTUNLAR.map(k => t[k]))
}

export { ppRaporPara, ppRaporVarsayilanYil, PP_EKONOMIK_1_AD }

/**
 * Program → Gösterge → Ödenek (kod/ad) kırılımı;
 * yatayda ekonomik sınıflandırma 1. düzey (t_butce).
 */
export async function ppProgramGeneliEkoRaporYili(
  supabase: SupabaseClient,
  istenenYil: number | null,
): Promise<PpProgramGeneliEkoRapor> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any
  const sutunAdlari: Record<string, string> = { ...PP_EKONOMIK_1_AD }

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
  if (!donem || !yillar.length) {
    return { yil, yillar, sutunlar: PP_PROGRAM_GENELI_EKO_SUTUNLAR, sutunAdlari, satirlar: [] }
  }

  const { data: programRaw } = await sb
    .from('performans_programi_program')
    .select('id, program_adi, kodu, sira_no')
    .eq('yil', yil)
    .order('sira_no', { ascending: true, nullsFirst: false })
  const programlar = ((programRaw ?? []) as {
    id: number
    program_adi: string
    kodu: string | null
    sira_no: number | null
  }[])
    .slice()
    .sort((a, b) => (a.sira_no ?? 0) - (b.sira_no ?? 0) || a.program_adi.localeCompare(b.program_adi, 'tr'))
  const programIds = programlar.map(p => p.id)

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

  const { data: gRaw } = pfIds.length
    ? await sb
      .from('performans_programi_pf_gosterge')
      .select('id, faaliyet_id, sira_no, gosterge_adi')
      .in('faaliyet_id', pfIds)
      .order('sira_no', { ascending: true, nullsFirst: false })
    : { data: [] }
  const gostergeler = (gRaw ?? []) as {
    id: number
    faaliyet_id: number
    sira_no: number | null
    gosterge_adi: string
  }[]
  const gostergeById = new Map(gostergeler.map(g => [g.id, g]))

  const { data: odenekler } = await ppPfOdenekSatirlariYukle(sb as never, pfIds, 't_butce')
  const odenekSatir = odenekler.filter(o => o.butce_kodu_id != null && o.pf_gosterge_id != null)

  const kodIds = [...new Set(odenekSatir.map(o => o.butce_kodu_id!).filter(Number.isFinite))]
  const { data: kodRaw } = kodIds.length
    ? await sb
      .from('performans_programi_butce_kodu')
      .select('id, adim_1, ekonomik_kod, hesap_adi')
      .in('id', kodIds)
    : { data: [] }
  const butceKodById = new Map(
    ((kodRaw ?? []) as {
      id: number
      adim_1: string | null
      ekonomik_kod: string | null
      hesap_adi: string | null
    }[]).map(k => [k.id, k]),
  )

  type OdenekKalem = {
    ekonomikKod: string
    ekonomikAd: string
    eko1: PpProgramGeneliEkoSutun
    tutar: PpRaporSayi
  }
  type GostergeBlok = {
    id: number
    ad: string
    sira: number
    odenekler: OdenekKalem[]
    tutarlar: Record<PpProgramGeneliEkoSutun, PpRaporSayi>
  }

  const byProgram = new Map<number, Map<number, GostergeBlok>>()

  for (const o of odenekSatir) {
    const g = gostergeById.get(o.pf_gosterge_id)
    if (!g) continue
    const programId = programIdOfPf(g.faaliyet_id)
    if (programId == null) continue
    const bk = butceKodById.get(o.butce_kodu_id!)
    const eko1 = ppEkonomik1Kod(bk?.adim_1)
    if (!(PP_PROGRAM_GENELI_EKO_SUTUNLAR as readonly string[]).includes(eko1)) continue
    const tutar = sayi(o.t_butce)
    if (tutar == null) continue

    let gMap = byProgram.get(programId)
    if (!gMap) {
      gMap = new Map()
      byProgram.set(programId, gMap)
    }
    let blok = gMap.get(g.id)
    if (!blok) {
      blok = {
        id: g.id,
        ad: g.gosterge_adi,
        sira: Number(g.sira_no ?? 0) || 0,
        odenekler: [],
        tutarlar: bosTutarlar(),
      }
      gMap.set(g.id, blok)
    }

    const ekonomikKod = String(bk?.ekonomik_kod ?? '').trim() || eko1
    const ekonomikAd = String(bk?.hesap_adi ?? '').trim() || (sutunAdlari[eko1] ?? eko1)
    const mevcut = blok.odenekler.find(
      x => x.ekonomikKod === ekonomikKod && x.eko1 === eko1,
    )
    if (mevcut) {
      mevcut.tutar = topla(mevcut.tutar, tutar)
    } else {
      blok.odenekler.push({
        ekonomikKod,
        ekonomikAd,
        eko1: eko1 as PpProgramGeneliEkoSutun,
        tutar,
      })
    }
    tutarEkle(blok.tutarlar, eko1, tutar)
  }

  const satirlar: PpProgramGeneliEkoSatir[] = []
  for (const program of programlar) {
    const gMap = byProgram.get(program.id)
    if (!gMap || !gMap.size) continue
    const gListe = [...gMap.values()]
      .filter(g => g.odenekler.length > 0)
      .sort((a, b) => a.sira - b.sira || a.ad.localeCompare(b.ad, 'tr'))
    if (!gListe.length) continue

    const programTutarlar = tutarlariTopla(...gListe.map(g => g.tutarlar))
    satirlar.push({
      tur: 'program',
      etiket: 'Program',
      kod: String(program.kodu ?? '').trim(),
      ad: program.program_adi,
      tutarlar: programTutarlar,
    })

    for (const g of gListe) {
      satirlar.push({
        tur: 'gosterge',
        etiket: 'Gösterge',
        kod: '',
        ad: g.ad,
        tutarlar: g.tutarlar,
      })
      const odenekSirali = g.odenekler.slice().sort((a, b) =>
        a.ekonomikKod.localeCompare(b.ekonomikKod, 'tr')
        || a.ekonomikAd.localeCompare(b.ekonomikAd, 'tr'),
      )
      for (const o of odenekSirali) {
        const tutarlar = bosTutarlar()
        tutarEkle(tutarlar, o.eko1, o.tutar)
        satirlar.push({
          tur: 'odenek',
          etiket: 'Ödenek',
          kod: o.ekonomikKod,
          ad: o.ekonomikAd,
          tutarlar,
        })
      }
    }
  }

  return {
    yil,
    yillar,
    sutunlar: PP_PROGRAM_GENELI_EKO_SUTUNLAR,
    sutunAdlari,
    satirlar,
  }
}
