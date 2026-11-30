import type { SupabaseClient } from '@supabase/supabase-js'
import { ppRaporPara, ppRaporVarsayilanYil, type PpRaporSayi } from './pp-mudurluk-rapor'
import { ppPfOdenekSatirlariYukle } from '@/lib/pp-pf-odenek'

export type PpProgramGeneliMaliyetSatir = {
  siraNo: number
  kodu: string
  programAdi: string
  yilTutar: PpRaporSayi
  sonrakiTutar: PpRaporSayi
  sonraki2Tutar: PpRaporSayi
}

export type PpProgramGeneliMaliyetRapor = {
  yil: number
  yillar: number[]
  satirlar: PpProgramGeneliMaliyetSatir[]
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

export { ppRaporPara, ppRaporVarsayilanYil }

type UcTutar = { yil: PpRaporSayi; sonraki: PpRaporSayi; sonraki2: PpRaporSayi }

/**
 * Program geneli maliyet: her program bir satır;
 * Sıra No, Kodu, Program Adı + yıl / yıl+1 / yıl+2 BÜTÇE İÇİ.
 */
export async function ppProgramGeneliMaliyetRaporYili(
  supabase: SupabaseClient,
  istenenYil: number | null,
): Promise<PpProgramGeneliMaliyetRapor> {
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
  if (!donem || !yillar.length) return { yil, yillar, satirlar: [] }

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
    ? await sb
      .from('performans_programi_alt_program')
      .select('id, program_id')
      .in('program_id', programIds)
    : { data: [] }
  const altlar = (altRaw ?? []) as { id: number; program_id: number }[]
  const altIds = altlar.map(a => a.id)
  const programByAlt = new Map(altlar.map(a => [a.id, a.program_id]))

  const { data: faaliyetRaw } = altIds.length
    ? await sb
      .from('performans_programi_pf_faaliyet')
      .select('id, alt_program_id')
      .in('alt_program_id', altIds)
    : { data: [] }
  const faaliyetler = (faaliyetRaw ?? []) as { id: number; alt_program_id: number }[]
  const faaliyetIds = faaliyetler.map(f => f.id)

  const { data: bagRaw } = faaliyetIds.length
    ? await sb
      .from('performans_programi_alt_program_hedef')
      .select('id, faaliyet_id')
      .in('faaliyet_id', faaliyetIds)
    : { data: [] }
  const baglar = (bagRaw ?? []) as { id: number; faaliyet_id: number }[]
  const bagIds = baglar.map(b => b.id)
  const bagByFaaliyet = new Map<number, number[]>()
  for (const b of baglar) {
    const liste = bagByFaaliyet.get(b.faaliyet_id) ?? []
    liste.push(b.id)
    bagByFaaliyet.set(b.faaliyet_id, liste)
  }

  const { data: pfRaw } = bagIds.length
    ? await sb
      .from('performans_programi_pf_faaliyet')
      .select('id, bag_id')
      .in('bag_id', bagIds)
    : { data: [] }
  const pfListe = (pfRaw ?? []) as { id: number; bag_id: number }[]
  const pfIds = pfListe.map(f => f.id)
  const pfByBag = new Map<number, number[]>()
  for (const f of pfListe) {
    const liste = pfByBag.get(f.bag_id) ?? []
    liste.push(f.id)
    pfByBag.set(f.bag_id, liste)
  }

  const odenekPfIds = [...new Set([...pfIds, ...faaliyetIds])]
  const { data: odenekler } = await ppPfOdenekSatirlariYukle(
    sb as never,
    odenekPfIds,
    't_butce, t1_tahmin, t2_tahmin',
  )
  const odenekByPf = new Map<number, UcTutar>()
  for (const o of odenekler) {
    const once = odenekByPf.get(o.pf_faaliyet_id) ?? { yil: null, sonraki: null, sonraki2: null }
    once.yil = topla(once.yil, sayi(o.t_butce))
    once.sonraki = topla(once.sonraki, sayi(o.t1_tahmin))
    once.sonraki2 = topla(once.sonraki2, sayi(o.t2_tahmin))
    odenekByPf.set(o.pf_faaliyet_id, once)
  }

  function pfToplam(ids: number[]): UcTutar {
    let y: PpRaporSayi = null
    let s: PpRaporSayi = null
    let s2: PpRaporSayi = null
    for (const id of ids) {
      const o = odenekByPf.get(id)
      if (!o) continue
      y = topla(y, o.yil)
      s = topla(s, o.sonraki)
      s2 = topla(s2, o.sonraki2)
    }
    return { yil: y, sonraki: s, sonraki2: s2 }
  }

  const programToplam = new Map<number, UcTutar>()
  for (const f of faaliyetler) {
    const programId = programByAlt.get(f.alt_program_id)
    if (programId == null) continue
    const bagIdleri = bagByFaaliyet.get(f.id) ?? []
    const cocukPfIds = bagIdleri.flatMap(bid => pfByBag.get(bid) ?? [])
    const maliyet = pfToplam([f.id, ...cocukPfIds])
    const once = programToplam.get(programId) ?? { yil: null, sonraki: null, sonraki2: null }
    once.yil = topla(once.yil, maliyet.yil)
    once.sonraki = topla(once.sonraki, maliyet.sonraki)
    once.sonraki2 = topla(once.sonraki2, maliyet.sonraki2)
    programToplam.set(programId, once)
  }

  const satirlar: PpProgramGeneliMaliyetSatir[] = programlar.map((program, i) => {
    const t = programToplam.get(program.id) ?? { yil: null, sonraki: null, sonraki2: null }
    return {
      siraNo: program.sira_no ?? i + 1,
      kodu: String(program.kodu ?? '').trim(),
      programAdi: program.program_adi,
      yilTutar: t.yil,
      sonrakiTutar: t.sonraki,
      sonraki2Tutar: t.sonraki2,
    }
  })

  return { yil, yillar, satirlar }
}
