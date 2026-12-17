import type { SupabaseClient } from '@supabase/supabase-js'
import { ppFaaliyetKodu, ppKodSirala, ppPerformansYol } from '@/lib/pp-iliski'
import { ppRaporVarsayilanYil, type PpRaporSayi } from '@/lib/pp-mudurluk-rapor'

export type PpMudurlukPfButceSatir = {
  mudurluk: string
  faaliyetKodu: string
  faaliyetAdi: string
  butceKodu: string
  butceAciklama: string
  tutar: PpRaporSayi
}

export type PpMudurlukPfButceRapor = {
  yil: number
  yillar: number[]
  satirlar: PpMudurlukPfButceSatir[]
}

function sayi(v: unknown): PpRaporSayi {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

function sayiParcasi(kodu: string | null | undefined, sira: number | null | undefined): string {
  const son = String(kodu ?? '').split('.').map(s => s.trim()).filter(Boolean).pop() ?? ''
  const s = son.replace(/sa|sh/gi, '').trim()
  if (s) return s
  return sira != null && Number.isFinite(Number(sira)) ? String(sira) : ''
}

/**
 * Müdürlüğe göre performans faaliyeti bütçesi: her ödenek kalemi ayrı satır (4A).
 */
export async function ppMudurlukPfButceRaporYili(
  supabase: SupabaseClient,
  istenenYil: number | null,
): Promise<PpMudurlukPfButceRapor> {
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
    .select('id')
    .eq('yil', yil)
  const programIds = ((programRaw ?? []) as { id: number }[]).map(p => p.id)
  if (!programIds.length) return { yil, yillar, satirlar: [] }

  const { data: altRaw } = await sb
    .from('performans_programi_alt_program')
    .select('id')
    .in('program_id', programIds)
  const altIds = ((altRaw ?? []) as { id: number }[]).map(a => a.id)
  if (!altIds.length) return { yil, yillar, satirlar: [] }

  type Bag = {
    id: number
    alt_program_id: number
    alt_hedef_id: number
    faaliyet_id: number | null
    secilen_mudurluk: string | null
  }
  const { data: bagRaw } = await sb
    .from('performans_programi_alt_program_hedef')
    .select('id, alt_program_id, alt_hedef_id, faaliyet_id, secilen_mudurluk')
    .in('alt_program_id', altIds)
  const baglar = ((bagRaw ?? []) as Bag[]).filter(
    b => b.faaliyet_id != null && String(b.secilen_mudurluk ?? '').trim() !== '',
  )
  const bagIds = baglar.map(b => b.id)
  if (!bagIds.length) return { yil, yillar, satirlar: [] }

  const hedefIds = [...new Set(baglar.map(b => b.alt_hedef_id))]
  const { data: amacRaw } = await sb.from('stratejik_plan_amac').select('id, kodu, sira_no').eq('donem_id', donem.id)
  const amaclar = (amacRaw ?? []) as { id: number; kodu: string | null; sira_no: number | null }[]
  const amacIds = amaclar.map(a => a.id)
  const { data: hedefRaw } = amacIds.length
    ? await sb.from('stratejik_plan_hedef').select('id, amac_id, kodu, sira_no').in('amac_id', amacIds)
    : { data: [] }
  const hedefler = (hedefRaw ?? []) as { id: number; amac_id: number; kodu: string | null; sira_no: number | null }[]
  const spHedefIds = hedefler.map(h => h.id)
  const { data: altHedefRaw } = hedefIds.length && spHedefIds.length
    ? await sb
      .from('stratejik_plan_alt_hedef')
      .select('id, hedef_id, kodu, sira_no')
      .in('id', hedefIds)
      .in('hedef_id', spHedefIds)
      .eq('aktif', true)
    : { data: [] }
  const altHedefler = (altHedefRaw ?? []) as {
    id: number
    hedef_id: number
    kodu: string | null
    sira_no: number | null
  }[]
  const altHedefById = new Map(altHedefler.map(h => [h.id, h]))
  const amacById = new Map(amaclar.map(a => [a.id, a]))
  const hedefById = new Map(hedefler.map(h => [h.id, h]))

  function phKod(h: (typeof altHedefler)[0]): string {
    const hedef = hedefById.get(h.hedef_id)
    const amac = hedef ? amacById.get(hedef.amac_id) : undefined
    const yol = ppPerformansYol(amac?.kodu ?? '', hedef?.kodu ?? '', h.kodu ?? '')
    if (yol) return yol
    return [
      sayiParcasi(amac?.kodu, amac?.sira_no),
      sayiParcasi(hedef?.kodu, hedef?.sira_no),
      sayiParcasi(h.kodu, h.sira_no),
    ]
      .filter(Boolean)
      .join('.')
  }

  const { data: pfRaw } = await sb
    .from('performans_programi_pf_faaliyet')
    .select('id, bag_id, sira_no, faaliyet_adi, kurum_ici')
    .in('bag_id', bagIds)
  const pfListe = ((pfRaw ?? []) as {
    id: number
    bag_id: number
    sira_no: number | null
    faaliyet_adi: string
    kurum_ici?: boolean
  }[]).filter(f => !f.kurum_ici)

  const pfIds = pfListe.map(f => f.id)
  if (!pfIds.length) return { yil, yillar, satirlar: [] }

  const { data: gRaw } = await sb
    .from('performans_programi_pf_gosterge')
    .select('id, faaliyet_id, kurum_ici')
    .in('faaliyet_id', pfIds)
  const gostergeler = ((gRaw ?? []) as { id: number; faaliyet_id: number; kurum_ici?: boolean }[])
    .filter(g => !g.kurum_ici)
  const gIds = gostergeler.map(g => g.id)
  const gToF = new Map(gostergeler.map(g => [g.id, g.faaliyet_id]))

  const { data: oRaw } = gIds.length
    ? await sb
      .from('performans_programi_pf_odenek')
      .select('pf_gosterge_id, butce_kodu_id, t_butce')
      .in('pf_gosterge_id', gIds)
    : { data: [] }
  const odenekler = (oRaw ?? []) as {
    pf_gosterge_id: number
    butce_kodu_id: number | null
    t_butce: number | null
  }[]

  const butceIds = [...new Set(odenekler.map(o => o.butce_kodu_id).filter((id): id is number => id != null))]
  const { data: bkRaw } = butceIds.length
    ? await sb.from('performans_programi_butce_kodu').select('id, ekonomik_kod, hesap_adi, adim_4').in('id', butceIds)
    : { data: [] }
  const butceById = new Map(
    ((bkRaw ?? []) as {
      id: number
      ekonomik_kod: string | null
      hesap_adi: string | null
      adim_4: string | null
    }[]).map(b => [b.id, b]),
  )

  const bagById = new Map(baglar.map(b => [b.id, b]))
  const pfById = new Map(pfListe.map(f => [f.id, f]))

  const satirlar: PpMudurlukPfButceSatir[] = []
  for (const o of odenekler) {
    const fid = gToF.get(o.pf_gosterge_id)
    if (fid == null) continue
    const pf = pfById.get(fid)
    if (!pf) continue
    const bag = bagById.get(pf.bag_id)
    if (!bag) continue
    const h = altHedefById.get(bag.alt_hedef_id)
    if (!h) continue
    const ph = phKod(h)
    const faaliyetKodu = ppFaaliyetKodu(ph, Number(pf.sira_no ?? 0) || 0)
    const bk = o.butce_kodu_id != null ? butceById.get(o.butce_kodu_id) : undefined
    const butceKodu =
      String(bk?.ekonomik_kod ?? '').trim() ||
      (bk?.adim_4 != null ? String(bk.adim_4).trim() : '') ||
      '—'
    const butceAciklama = String(bk?.hesap_adi ?? '').trim() || '—'
    satirlar.push({
      mudurluk: String(bag.secilen_mudurluk ?? '').trim(),
      faaliyetKodu,
      faaliyetAdi: pf.faaliyet_adi,
      butceKodu,
      butceAciklama,
      tutar: sayi(o.t_butce),
    })
  }

  // Varsayılan: faaliyet koduna göre
  satirlar.sort(
    (a, b) =>
      ppKodSirala(a.faaliyetKodu, b.faaliyetKodu) ||
      a.mudurluk.localeCompare(b.mudurluk, 'tr') ||
      a.butceKodu.localeCompare(b.butceKodu, 'tr') ||
      a.faaliyetAdi.localeCompare(b.faaliyetAdi, 'tr'),
  )

  return { yil, yillar, satirlar }
}
