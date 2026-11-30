import type { SupabaseClient } from '@supabase/supabase-js'
import { ppNorm } from '@/lib/pp-erisim'
import { ppFaaliyetKodu, ppGostergeKodu, ppKodSirala, ppKodTemiz, ppPerformansYol } from '@/lib/pp-iliski'
import { ppPfOdenekSatirlariYukle } from '@/lib/pp-pf-odenek'

export type PpRaporSayi = number | null

export type PpPerformansGosterge = {
  kod: string
  ad: string
  birim: string
  degerler: PpRaporSayi[]
  aciklama: string
  hesaplama: string
  sorumlu: string
}

export type PpPerformansFaaliyet = {
  kod: string
  ad: string
  tutarlar: PpRaporSayi[]
  /** Ödenek yerine «Kurum İçi» yazılır */
  kurumIci?: boolean
}

/** Ödenek teklifinin 1. düzey ekonomik sınıflandırmaya göre satırı. */
export type PpFaaliyetMaliyetSatir = {
  ekonomikKod: string
  ekonomikAd: string
  tutarlar: PpRaporSayi[]
}

/** Alt program hedefine bağlı her PF faaliyet için maliyet tablosu. */
export type PpFaaliyetMaliyetTablo = {
  kod: string
  ad: string
  aciklama: string
  /** Bu faaliyete bağlı müdürlük(ler); PH birleşiminde tüm birimler değil. */
  idareAdi: string
  satirlar: PpFaaliyetMaliyetSatir[]
}

export type PpPerformansBlok = {
  /** İdare raporunda tek hedef tablosu anahtarı: `{altProgramId}_{altHedefId}` */
  tabloKey?: string
  altProgramId?: number
  altHedefId?: number
  hedefKod?: string
  hedefAd?: string
  programAdi: string
  altProgramAdi: string
  gerekce: string
  hedef: string
  /** Alt program hedefi (bag) serbest açıklama metni */
  hedefAciklama?: string
  veriKaynagi: string
  gostergeler: PpPerformansGosterge[]
  faaliyetler: PpPerformansFaaliyet[]
  /** İdare: faaliyet başına 1. düzey ekonomik maliyet tabloları */
  maliyetTablolari?: PpFaaliyetMaliyetTablo[]
}

/** Analitik bütçe ekonomik sınıflandırma 1. düzey adları. */
export const PP_EKONOMIK_1_AD: Record<string, string> = {
  '01': 'Personel Giderleri',
  '02': 'Sosyal Güvenlik Kurumlarına Devlet Primi Giderleri',
  '03': 'Mal ve Hizmet Alım Giderleri',
  '04': 'Faiz Giderleri',
  '05': 'Cari Transferler',
  '06': 'Sermaye Giderleri',
  '07': 'Sermaye Transferleri',
  '08': 'Borç Verme',
  '09': 'Yedek Ödenekler',
}

export function ppEkonomik1Kod(adim1: string | null | undefined): string {
  const t = String(adim1 ?? '').trim()
  if (!t) return ''
  if (/^\d+$/.test(t)) return t.padStart(2, '0')
  return t
}

export function ppEkonomik1Ad(adim1: string | null | undefined): string {
  const kod = ppEkonomik1Kod(adim1)
  return PP_EKONOMIK_1_AD[kod] ?? (kod ? `Ekonomik ${kod}` : 'Diğer')
}

export function ppIdareTabloKey(altProgramId: number, altHedefId: number): string {
  return `${altProgramId}_${altHedefId}`
}

export function ppIdareTabloKeyCoz(key: string): { altProgramId: number; altHedefId: number } | null {
  const [a, b] = key.split('_')
  const altProgramId = Number(a)
  const altHedefId = Number(b)
  if (!Number.isFinite(altProgramId) || !Number.isFinite(altHedefId)) return null
  return { altProgramId, altHedefId }
}

export type PpPerformansSekme = {
  mudurluk: string
  bloklar: PpPerformansBlok[]
}

export type PpPerformansRaporYil = {
  yil: number
  yillar: number[]
  sekmeler: PpPerformansSekme[]
}

/** alt_hedef: SP alt hedefin müdürlüğü · secilen: PP hedef bağındaki secilen_mudurluk */
export type PpRaporMudurlukKaynak = 'alt_hedef' | 'secilen'

const BIRIM: Record<string, string> = {
  Yuzde: 'Yüzde (%)',
  Adet: 'Adet',
  Kisi: 'Kişi',
  Gun: 'Gün',
  Hektar: 'Hektar',
  Ton: 'Ton',
  Metre: 'Metre',
  Metrekare: 'Metrekare',
  Saat: 'Saat',
}

function sayiParcasi(kodu: string | null | undefined, sira: number | null | undefined): string {
  const son = String(kodu ?? '').split('.').map(s => s.trim()).filter(Boolean).pop() ?? ''
  const sayi = son.replace(/sa|sh/gi, '').trim()
  if (sayi) return sayi
  return sira != null && Number.isFinite(Number(sira)) ? String(sira) : ''
}

function sayi(v: unknown): PpRaporSayi {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** Raporlarda varsayılan yıl: her zaman mevcut takvim yılının bir sonrası (dönemde varsa). */
export function ppRaporVarsayilanYil(yillar: number[], istenen: number | null): number {
  const bugun = new Date().getFullYear()
  const sonraki = bugun + 1
  if (istenen != null && Number.isFinite(istenen) && yillar.includes(istenen)) return istenen
  if (yillar.includes(sonraki)) return sonraki
  if (yillar.includes(bugun)) return bugun
  return yillar[yillar.length - 1] ?? sonraki
}

export function ppRaporPara(n: PpRaporSayi): string {
  if (n == null) return ''
  return n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Excel / boş tutar alanları için her zaman 2 küsür basamaklı TR biçimi. */
export function ppRaporParaVeyaSifir(n: PpRaporSayi): string {
  return (n ?? 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function ppRaporGosterge(n: PpRaporSayi): string {
  if (n == null) return ''
  return n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
}

/** Zengin metin gerekçeyi düz metne çevirir; boşsa boş string. */
export function ppGerekceMetin(html: string | null | undefined): string {
  const raw = String(html ?? '').trim()
  if (!raw) return ''
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export const PP_GEREKCE_BOS = 'Gerekçe ve Açıklama girişi yok.'

export function ppGerekceGoster(html: string | null | undefined): string {
  return ppGerekceMetin(html) || PP_GEREKCE_BOS
}

export function ppGostergeBaslik(yil: number): string[] {
  return [
    `${yil - 2} Gerçekleşme`,
    `${yil - 1} Planlanan`,
    `${yil - 1} Yıl Sonu Gerçekleşme Tahmini`,
    `${yil} Hedef`,
    `${yil + 1} Tahmin`,
    `${yil + 2} Tahmin`,
  ]
}

export function ppMaliyetBaslik(yil: number): string[] {
  return [
    `${yil - 1} Bütçe`,
    `${yil - 1} Haziran Sonu Harcama`,
    `${yil - 1} Yıl Sonu Har.Tah.`,
    `${yil} Bütçe`,
    `${yil + 1} Tahmin`,
    `${yil + 2} Tahmin`,
  ]
}

type Amac = { id: number; kodu: string; sira_no: number | null }
type Hedef = { id: number; amac_id: number; kodu: string; sira_no: number | null }
type AltHedef = { id: number; hedef_id: number; kodu: string; sira_no: number | null; alt_hedef_adi: string; mudurluk: string }
type PlanFaaliyet = { id: number; alt_hedef_id: number; sira_no: number | null; faaliyet_adi: string }
type Gosterge = {
  id: number
  alt_hedef_id: number
  faaliyet_id: number | null
  gosterge_adi: string
  birim: string
  yil_1: number | null
  yil_2: number | null
  yil_3: number | null
  yil_4: number | null
  yil_5: number | null
}
type Veri = {
  gosterge_id: number
  yil: number
  mudurluk: string
  planlanan_cari_yil?: number | null
  gerceklesme_tahmini_cari_yil?: number | null
  onceki_yil_gerceklesme?: number | null
  tahmin_sonraki_yil_1?: number | null
  tahmin_sonraki_yil_2?: number | null
  gosterge_aciklama?: string | null
  hesaplama_yontemi?: string | null
}

export async function ppPerformansRaporYili(
  supabase: SupabaseClient,
  istenenYil: number | null,
  opts?: { mudurlukKaynak?: PpRaporMudurlukKaynak },
): Promise<PpPerformansRaporYil> {
  const mudurlukKaynak: PpRaporMudurlukKaynak = opts?.mudurlukKaynak ?? 'alt_hedef'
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
  if (!donem || !yillar.length) return { yil, yillar, sekmeler: [] }

  const { data: programRaw } = await sb.from('performans_programi_program').select('id, program_adi').eq('yil', yil)
  const programlar = (programRaw ?? []) as { id: number; program_adi: string }[]
  const programIds = programlar.map(p => p.id)
  const { data: altRaw } = programIds.length
    ? await sb.from('performans_programi_alt_program').select('id, program_id, alt_program_adi, gerekce').in('program_id', programIds).order('sira_no', { ascending: true, nullsFirst: false })
    : { data: [] }
  const altlar = (altRaw ?? []) as { id: number; program_id: number; alt_program_adi: string; gerekce: string | null }[]
  const altIds = altlar.map(a => a.id)
  type Bag = {
    id: number
    alt_program_id: number
    alt_hedef_id: number
    secilen_mudurluk: string | null
    gerekce: string | null
    hedef_aciklama?: string | null
  }
  const bagSorgu = altIds.length
    ? await sb
        .from('performans_programi_alt_program_hedef')
        .select('id, alt_program_id, alt_hedef_id, secilen_mudurluk, gerekce, hedef_aciklama')
        .in('alt_program_id', altIds)
    : { data: [] as Bag[], error: null }
  const bagFallback = bagSorgu.error
    ? await sb
        .from('performans_programi_alt_program_hedef')
        .select('id, alt_program_id, alt_hedef_id, secilen_mudurluk, gerekce')
        .in('alt_program_id', altIds)
    : bagSorgu
  const baglar = (bagFallback.data ?? []) as Bag[]
  const hedefIdSet = [...new Set(baglar.map(b => b.alt_hedef_id))]
  /** İdare: her performans hedefi ayrı tablo; PF faaliyet/gösterge bag üzerinden. */
  const hedefBasinaBlok = mudurlukKaynak === 'secilen'
  const bagIds = baglar.map(b => b.id)

  const { data: amacRaw } = await sb.from('stratejik_plan_amac').select('id, kodu, sira_no').eq('donem_id', donem.id)
  const amaclar = (amacRaw ?? []) as Amac[]
  const amacIds = amaclar.map(a => a.id)
  const { data: hedefRaw } = amacIds.length
    ? await sb.from('stratejik_plan_hedef').select('id, amac_id, kodu, sira_no').in('amac_id', amacIds)
    : { data: [] }
  const hedefler = (hedefRaw ?? []) as Hedef[]
  const spHedefIds = hedefler.map(h => h.id)
  const { data: altHedefRaw } = spHedefIds.length && hedefIdSet.length
    ? await sb.from('stratejik_plan_alt_hedef').select('id, hedef_id, kodu, sira_no, alt_hedef_adi, mudurluk').in('id', hedefIdSet).in('hedef_id', spHedefIds).eq('aktif', true)
    : { data: [] }
  const altHedefler = (altHedefRaw ?? []) as AltHedef[]
  const altHedefById = new Map(altHedefler.map(h => [h.id, h]))
  const gecerliHedefIds = altHedefler.map(h => h.id)

  type PfFaaliyet = {
    id: number
    bag_id: number
    sira_no: number | null
    faaliyet_adi: string
    aciklama: string | null
    kurum_ici: boolean
  }
  type PfGosterge = {
    faaliyet_id: number
    sira_no: number | null
    gosterge_adi: string
    birim: string
    aciklama: string | null
    hesaplama_yontemi: string | null
    t2_gerceklesme: number | null
    t1_planlanan: number | null
    t1_yil_sonu: number | null
    t_hedef: number | null
    t1_tahmin: number | null
    t2_tahmin: number | null
  }
  type PfOdenek = {
    pf_faaliyet_id: number
    butce_kodu_id: number
    t1_butce: number | null
    t1_haziran: number | null
    t1_yil_sonu: number | null
    t_butce: number | null
    t1_tahmin: number | null
    t2_tahmin: number | null
  }
  type ButceKodu = { id: number; adim_1: string }

  let planFaaliyet: PlanFaaliyet[] = []
  let ozelFaaliyet: { id: number; alt_program_id: number; alt_hedef_id: number; sira_no: number | null; faaliyet_adi: string }[] = []
  let gostergeler: Gosterge[] = []
  let veriListe: Veri[] = []
  let butceListe: { faaliyet_id: number; mudurluk: string; tutar?: number | null; cari_yil_butce?: number | null; cari_yil_haziran_sonu?: number | null; cari_yil_yil_sonu_tahmin?: number | null; sonraki_yil_butce_2?: number | null; sonraki_yil_butce_3?: number | null }[] = []
  let ozelButceListe: { ozel_faaliyet_id: number; mudurluk: string; tutar?: number | null }[] = []
  let pfFaaliyetler: PfFaaliyet[] = []
  let pfGostergeler: PfGosterge[] = []
  let pfOdenekler: PfOdenek[] = []
  let butceKodById = new Map<number, ButceKodu>()

  if (hedefBasinaBlok) {
    const aciklamali = bagIds.length
      ? await sb.from('performans_programi_pf_faaliyet').select('id, bag_id, sira_no, faaliyet_adi, aciklama').in('bag_id', bagIds).order('sira_no')
      : { data: [], error: null }
    const pfRaw = aciklamali.error
      ? await sb.from('performans_programi_pf_faaliyet').select('id, bag_id, sira_no, faaliyet_adi').in('bag_id', bagIds).order('sira_no')
      : aciklamali
    pfFaaliyetler = ((pfRaw.data ?? []) as PfFaaliyet[]).map(f => ({
      ...f,
      aciklama: f.aciklama ?? null,
      kurum_ici: false,
    }))
    const pfIds = pfFaaliyetler.map(f => f.id)
    const [{ data: pfGRaw }, odenekYukle] = await Promise.all([
      pfIds.length
        ? sb.from('performans_programi_pf_gosterge').select('faaliyet_id, sira_no, gosterge_adi, birim, aciklama, hesaplama_yontemi, t2_gerceklesme, t1_planlanan, t1_yil_sonu, t_hedef, t1_tahmin, t2_tahmin').in('faaliyet_id', pfIds).order('sira_no')
        : Promise.resolve({ data: [] }),
      ppPfOdenekSatirlariYukle(
        sb as never,
        pfIds,
        't1_butce, t1_haziran, t1_yil_sonu, t_butce, t1_tahmin, t2_tahmin',
      ),
    ])
    const kurumIciSet = new Set(odenekYukle.kurumIciFaaliyetIds ?? [])
    pfFaaliyetler = pfFaaliyetler.map(f => ({ ...f, kurum_ici: kurumIciSet.has(f.id) }))
    pfGostergeler = (pfGRaw ?? []) as PfGosterge[]
    pfOdenekler = odenekYukle.data
      .filter(o => o.butce_kodu_id != null)
      .map(o => ({
        pf_faaliyet_id: o.pf_faaliyet_id,
        butce_kodu_id: o.butce_kodu_id as number,
        t1_butce: o.t1_butce,
        t1_haziran: o.t1_haziran,
        t1_yil_sonu: o.t1_yil_sonu,
        t_butce: o.t_butce,
        t1_tahmin: o.t1_tahmin,
        t2_tahmin: o.t2_tahmin,
      })) as PfOdenek[]
    const kodIds = [...new Set(pfOdenekler.map(o => o.butce_kodu_id).filter(Number.isFinite))]
    const { data: kodRaw } = kodIds.length
      ? await sb.from('performans_programi_butce_kodu').select('id, adim_1').in('id', kodIds)
      : { data: [] }
    butceKodById = new Map(((kodRaw ?? []) as ButceKodu[]).map(k => [k.id, k]))
  } else {
    const [{ data: faaliyetRaw }, { data: ozelRaw }, { data: gostergeRaw }] = await Promise.all([
      gecerliHedefIds.length
        ? sb.from('stratejik_plan_faaliyet').select('id, alt_hedef_id, sira_no, faaliyet_adi').in('alt_hedef_id', gecerliHedefIds).eq('aktif', true).order('sira_no')
        : Promise.resolve({ data: [] }),
      altIds.length
        ? sb.from('performans_programi_ozel_faaliyet').select('id, alt_program_id, alt_hedef_id, sira_no, faaliyet_adi').eq('yil', yil).in('alt_program_id', altIds)
        : Promise.resolve({ data: [] }),
      gecerliHedefIds.length
        ? sb.from('stratejik_plan_gosterge').select('id, alt_hedef_id, faaliyet_id, gosterge_adi, birim, yil_1, yil_2, yil_3, yil_4, yil_5').in('alt_hedef_id', gecerliHedefIds).eq('aktif', true).order('sira_no')
        : Promise.resolve({ data: [] }),
    ])
    planFaaliyet = (faaliyetRaw ?? []) as PlanFaaliyet[]
    ozelFaaliyet = (ozelRaw ?? []) as { id: number; alt_program_id: number; alt_hedef_id: number; sira_no: number | null; faaliyet_adi: string }[]
    gostergeler = (gostergeRaw ?? []) as Gosterge[]
    const gostergeIds = gostergeler.map(g => g.id)
    const planIds = planFaaliyet.map(f => f.id)
    const ozelIds = ozelFaaliyet.map(f => f.id)
    const [{ data: veriRaw }, { data: butceRaw }, { data: ozelButceRaw }] = await Promise.all([
      gostergeIds.length
        ? sb.from('performans_programi_veri_giris').select('gosterge_id, yil, mudurluk, planlanan_cari_yil, gerceklesme_tahmini_cari_yil, onceki_yil_gerceklesme, tahmin_sonraki_yil_1, tahmin_sonraki_yil_2, gosterge_aciklama, hesaplama_yontemi').in('gosterge_id', gostergeIds).in('yil', [yil - 1, yil])
        : Promise.resolve({ data: [] }),
      planIds.length
        ? sb.from('performans_programi_faaliyet_butce').select('faaliyet_id, mudurluk, tutar, cari_yil_butce, cari_yil_haziran_sonu, cari_yil_yil_sonu_tahmin, sonraki_yil_butce_2, sonraki_yil_butce_3').eq('yil', yil).in('faaliyet_id', planIds)
        : Promise.resolve({ data: [] }),
      ozelIds.length
        ? sb.from('performans_programi_ozel_faaliyet_butce').select('ozel_faaliyet_id, mudurluk, tutar').eq('yil', yil).in('ozel_faaliyet_id', ozelIds)
        : Promise.resolve({ data: [] }),
    ])
    veriListe = (veriRaw ?? []) as Veri[]
    butceListe = (butceRaw ?? []) as typeof butceListe
    ozelButceListe = (ozelButceRaw ?? []) as typeof ozelButceListe
  }

  const amacById = new Map(amaclar.map(a => [a.id, a]))
  const hedefById = new Map(hedefler.map(h => [h.id, h]))
  const donemBas = ilk

  function hedefKodu(h: AltHedef): string {
    const hedef = hedefById.get(h.hedef_id)
    const amac = hedef ? amacById.get(hedef.amac_id) : undefined
    const yol = ppPerformansYol(amac?.kodu ?? '', hedef?.kodu ?? '', h.kodu ?? '')
    if (yol) return yol
    return [sayiParcasi(amac?.kodu, amac?.sira_no), sayiParcasi(hedef?.kodu, hedef?.sira_no), sayiParcasi(h.kodu, h.sira_no)]
      .filter(Boolean)
      .join('.')
  }
  function planYil(g: Gosterge, hedefYil: number): PpRaporSayi {
    const i = hedefYil - donemBas
    if (i < 0 || i > 4) return null
    return sayi([g.yil_1, g.yil_2, g.yil_3, g.yil_4, g.yil_5][i])
  }

  function bagMudurluk(b: Bag): string {
    if (mudurlukKaynak === 'secilen') return String(b.secilen_mudurluk ?? '').trim()
    const h = altHedefById.get(b.alt_hedef_id)
    return String(h?.mudurluk ?? '').trim()
  }

  function blokOlusturIdare(
    alt: { id: number; program_id: number; alt_program_adi: string; gerekce: string | null },
    h: AltHedef,
  ): PpPerformansBlok {
    const program = programlar.find(p => p.id === alt.program_id)
    const phKod = hedefKodu(h)
    const ilgiliBags = baglar.filter(
      b => b.alt_program_id === alt.id && b.alt_hedef_id === h.id && String(bagMudurluk(b)).trim() !== '',
    )
    const mudurlukler = [...new Set(ilgiliBags.map(b => bagMudurluk(b).trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'tr'))
    const sorumluMetin = mudurlukler.join(', ')
    const ilgiliBagIds = new Set(ilgiliBags.map(b => b.id))
    const pfHam = pfFaaliyetler
      .filter(f => ilgiliBagIds.has(f.bag_id))
      .sort((a, b) => (a.sira_no ?? 0) - (b.sira_no ?? 0) || a.faaliyet_adi.localeCompare(b.faaliyet_adi, 'tr'))

    const bagById = new Map(ilgiliBags.map(b => [b.id, b]))

    /** Aynı hedefte birden fazla müdürlük bag’i varsa aynı adlı faaliyetleri tek satırda birleştir. */
    type PfGrup = {
      sira: number
      ad: string
      kurumIci: boolean
      aciklama: string
      ids: number[]
      mudurlukler: string[]
    }
    const pfGrupMap = new Map<string, PfGrup>()
    for (const f of pfHam) {
      const sira = Number(f.sira_no ?? 0) || 0
      const key = `${sira}|${ppNorm(f.faaliyet_adi)}`
      const bag = bagById.get(f.bag_id)
      const mud = bag ? bagMudurluk(bag).trim() : ''
      const once = pfGrupMap.get(key)
      if (once) {
        once.ids.push(f.id)
        once.kurumIci = once.kurumIci || f.kurum_ici
        if (!once.aciklama) once.aciklama = String(f.aciklama ?? '').trim()
        if (mud && !once.mudurlukler.some(m => ppNorm(m) === ppNorm(mud))) once.mudurlukler.push(mud)
      } else {
        pfGrupMap.set(key, {
          sira,
          ad: f.faaliyet_adi,
          kurumIci: f.kurum_ici,
          aciklama: String(f.aciklama ?? '').trim(),
          ids: [f.id],
          mudurlukler: mud ? [mud] : [],
        })
      }
    }
    const pfGruplar = [...pfGrupMap.values()]
      .sort((a, b) => a.sira - b.sira || a.ad.localeCompare(b.ad, 'tr'))

    const faaliyetler: PpPerformansFaaliyet[] = pfGruplar.map((f, idx) => {
      const kod = ppFaaliyetKodu(phKod, f.sira || idx + 1)
      const satirlar = pfOdenekler.filter(o => f.ids.includes(o.pf_faaliyet_id))
      const topla = (alan: keyof PfOdenek) => {
        if (alan === 'pf_faaliyet_id' || alan === 'butce_kodu_id') return null
        const dolu = satirlar.map(r => sayi(r[alan])).filter((n): n is number => n != null)
        return dolu.length ? dolu.reduce((x, y) => x + y, 0) : null
      }
      return {
        kod,
        ad: f.ad,
        kurumIci: f.kurumIci,
        tutarlar: f.kurumIci
          ? [null, null, null, null, null, null]
          : [
            topla('t1_butce'),
            topla('t1_haziran'),
            topla('t1_yil_sonu'),
            topla('t_butce'),
            topla('t1_tahmin'),
            topla('t2_tahmin'),
          ],
      }
    })

    const gostergeSatir: PpPerformansGosterge[] = []
    for (const [fi, f] of pfGruplar.entries()) {
      const fKod = ppFaaliyetKodu(phKod, f.sira || fi + 1)
      const gsHam = pfGostergeler
        .filter(g => f.ids.includes(g.faaliyet_id))
        .sort((a, b) => (a.sira_no ?? 0) - (b.sira_no ?? 0) || a.gosterge_adi.localeCompare(b.gosterge_adi, 'tr'))
      const gsGorulen = new Set<string>()
      gsHam.forEach((g, i) => {
        const gKey = `${Number(g.sira_no ?? 0)}|${ppNorm(g.gosterge_adi)}`
        if (gsGorulen.has(gKey)) return
        gsGorulen.add(gKey)
        const sira = Number(g.sira_no ?? 0) || i + 1
        gostergeSatir.push({
          kod: ppGostergeKodu(fKod, sira),
          ad: g.gosterge_adi,
          birim: BIRIM[g.birim] ?? g.birim,
          degerler: [
            sayi(g.t2_gerceklesme),
            sayi(g.t1_planlanan),
            sayi(g.t1_yil_sonu),
            sayi(g.t_hedef),
            sayi(g.t1_tahmin),
            sayi(g.t2_tahmin),
          ],
          aciklama: String(g.aciklama ?? '').trim(),
          hesaplama: String(g.hesaplama_yontemi ?? '').trim(),
          sorumlu: sorumluMetin,
        })
      })
    }

    faaliyetler.sort((a, b) => ppKodSirala(a.kod, b.kod) || a.ad.localeCompare(b.ad, 'tr'))
    gostergeSatir.sort((a, b) => ppKodSirala(a.kod, b.kod) || a.ad.localeCompare(b.ad, 'tr'))

    const maliyetTablolari: PpFaaliyetMaliyetTablo[] = pfGruplar
      .filter(f => !f.kurumIci)
      .map((f, idx) => {
        const kod = ppFaaliyetKodu(phKod, f.sira || idx + 1)
        const grup = new Map<string, PpRaporSayi[]>()
        for (const o of pfOdenekler.filter(r => f.ids.includes(r.pf_faaliyet_id))) {
          const adim = ppEkonomik1Kod(butceKodById.get(o.butce_kodu_id)?.adim_1)
          if (!adim) continue
          const once = grup.get(adim) ?? [null, null, null, null, null, null]
          const ekle = (i: number, v: PpRaporSayi) => {
            if (v == null) return
            once[i] = (once[i] ?? 0) + v
          }
          ekle(0, sayi(o.t1_butce))
          ekle(1, sayi(o.t1_haziran))
          ekle(2, sayi(o.t1_yil_sonu))
          ekle(3, sayi(o.t_butce))
          ekle(4, sayi(o.t1_tahmin))
          ekle(5, sayi(o.t2_tahmin))
          grup.set(adim, once)
        }
        const satirlar: PpFaaliyetMaliyetSatir[] = [...grup.entries()]
          .sort((a, b) => a[0].localeCompare(b[0], 'tr'))
          .map(([ekonomikKod, tutarlar]) => ({
            ekonomikKod,
            ekonomikAd: ppEkonomik1Ad(ekonomikKod),
            tutarlar,
          }))
        return {
          kod,
          ad: f.ad,
          aciklama: f.aciklama,
          idareAdi: [...f.mudurlukler].sort((a, b) => a.localeCompare(b, 'tr')).join(', '),
          satirlar,
        }
      })
      .filter(t => t.satirlar.length > 0)

    const bagGerekce = ilgiliBags
      .map(b => ppGerekceMetin(b.gerekce))
      .find(g => !!g)
    const altGerekce = ppGerekceMetin(alt.gerekce)
    const bagHedefAciklama = ilgiliBags
      .map(b => ppGerekceMetin(b.hedef_aciklama))
      .find(g => !!g) ?? ''

    return {
      tabloKey: ppIdareTabloKey(alt.id, h.id),
      altProgramId: alt.id,
      altHedefId: h.id,
      hedefKod: phKod,
      hedefAd: h.alt_hedef_adi,
      programAdi: program?.program_adi ?? '',
      altProgramAdi: alt.alt_program_adi,
      gerekce: bagGerekce || altGerekce || PP_GEREKCE_BOS,
      hedef: `PH ${phKod} ${h.alt_hedef_adi}`.trim(),
      hedefAciklama: bagHedefAciklama,
      veriKaynagi: sorumluMetin,
      gostergeler: gostergeSatir,
      faaliyetler,
      maliyetTablolari,
    }
  }

  function blokOlustur(
    alt: { id: number; program_id: number; alt_program_adi: string; gerekce: string | null },
    hedefSirali: AltHedef[],
    norm: string,
    ad: string,
  ): PpPerformansBlok {
    const hedefIdleri = new Set(hedefSirali.map(h => h.id))
    const program = programlar.find(p => p.id === alt.program_id)
    const plan = planFaaliyet.filter(f => hedefIdleri.has(f.alt_hedef_id))
    const ozel = ozelFaaliyet.filter(f => f.alt_program_id === alt.id && hedefIdleri.has(f.alt_hedef_id))
    const kodByPlan = new Map<number, string>()
    const faaliyetler: PpPerformansFaaliyet[] = [
      ...plan.map(f => ({ ...f, ozel: false as const })),
      ...ozel.map(f => ({ ...f, ozel: true as const })),
    ]
      .sort((a, b) => (a.sira_no ?? 0) - (b.sira_no ?? 0) || a.faaliyet_adi.localeCompare(b.faaliyet_adi, 'tr'))
      .map(f => {
        const sahip = altHedefById.get(f.alt_hedef_id)
        const kod = [sahip ? hedefKodu(sahip) : '', String(f.sira_no ?? '')].filter(Boolean).join('.')
        if (!f.ozel) kodByPlan.set(f.id, kod)
        const satirlar = f.ozel
          ? ozelButceListe.filter(r => r.ozel_faaliyet_id === f.id && ppNorm(r.mudurluk) === norm)
          : butceListe.filter(r => r.faaliyet_id === f.id && ppNorm(r.mudurluk) === norm)
        const topla = (alan: 'cari_yil_butce' | 'cari_yil_haziran_sonu' | 'cari_yil_yil_sonu_tahmin' | 'tutar' | 'sonraki_yil_butce_2' | 'sonraki_yil_butce_3') => {
          const dolu = satirlar.map(r => sayi((r as Record<string, unknown>)[alan])).filter((n): n is number => n != null)
          return dolu.length ? dolu.reduce((x, y) => x + y, 0) : null
        }
        return {
          kod,
          ad: f.faaliyet_adi,
          tutarlar: f.ozel
            ? [null, null, null, topla('tutar'), null, null]
            : [topla('cari_yil_butce'), topla('cari_yil_haziran_sonu'), topla('cari_yil_yil_sonu_tahmin'), topla('tutar'), topla('sonraki_yil_butce_2'), topla('sonraki_yil_butce_3')],
        }
      })
    const gostergeSatir: PpPerformansGosterge[] = gostergeler
      .filter(g => g.faaliyet_id != null && plan.some(f => f.id === g.faaliyet_id))
      .map(g => {
        const onceki = veriListe.find(v => v.gosterge_id === g.id && v.yil === yil - 1 && ppNorm(v.mudurluk) === norm)
        const cari = veriListe.find(v => v.gosterge_id === g.id && v.yil === yil && ppNorm(v.mudurluk) === norm)
        return {
          kod: kodByPlan.get(g.faaliyet_id!) ?? '',
          ad: g.gosterge_adi,
          birim: BIRIM[g.birim] ?? g.birim,
          degerler: [
            sayi(onceki?.onceki_yil_gerceklesme),
            sayi(onceki?.planlanan_cari_yil) ?? planYil(g, yil - 1),
            sayi(onceki?.gerceklesme_tahmini_cari_yil),
            sayi(cari?.planlanan_cari_yil) ?? planYil(g, yil),
            sayi(cari?.tahmin_sonraki_yil_1) ?? planYil(g, yil + 1),
            sayi(cari?.tahmin_sonraki_yil_2) ?? planYil(g, yil + 2),
          ],
          aciklama: String(cari?.gosterge_aciklama ?? onceki?.gosterge_aciklama ?? '').trim(),
          hesaplama: String(cari?.hesaplama_yontemi ?? onceki?.hesaplama_yontemi ?? '').trim(),
          sorumlu: ad,
        }
      })
    const tek = hedefSirali.length === 1 ? hedefSirali[0] : null
    const kodlar = hedefSirali.map(x => hedefKodu(x))
    return {
      tabloKey: tek ? ppIdareTabloKey(alt.id, tek.id) : undefined,
      altProgramId: alt.id,
      altHedefId: tek?.id,
      hedefKod: tek ? kodlar[0] : undefined,
      hedefAd: tek?.alt_hedef_adi,
      programAdi: program?.program_adi ?? '',
      altProgramAdi: alt.alt_program_adi,
      gerekce: ppGerekceMetin(alt.gerekce) || PP_GEREKCE_BOS,
      hedef: hedefSirali.map((x, i) => `PH ${kodlar[i]} ${x.alt_hedef_adi}`.trim()).join('\n'),
      veriKaynagi: ad,
      gostergeler: gostergeSatir,
      faaliyetler,
    }
  }

  const mudurlukAd = new Map<string, string>()
  for (const b of baglar) {
    if (!altHedefById.has(b.alt_hedef_id)) continue
    const ad = bagMudurluk(b)
    const n = ppNorm(ad)
    if (ad && !mudurlukAd.has(n)) mudurlukAd.set(n, ad)
  }

  const sekmeler: PpPerformansSekme[] = [...mudurlukAd.entries()]
    .sort((a, b) => a[1].localeCompare(b[1], 'tr'))
    .map(([norm, ad]) => {
      const bloklar: PpPerformansBlok[] = []
      for (const alt of altlar) {
        const bagli = baglar.filter(
          b => b.alt_program_id === alt.id && altHedefById.has(b.alt_hedef_id) && ppNorm(bagMudurluk(b)) === norm,
        )
        if (!bagli.length) continue
        const hedefSirali: AltHedef[] = []
        const gorulen = new Set<number>()
        for (const b of bagli) {
          if (gorulen.has(b.alt_hedef_id)) continue
          gorulen.add(b.alt_hedef_id)
          hedefSirali.push(altHedefById.get(b.alt_hedef_id)!)
        }
        if (hedefBasinaBlok) {
          for (const h of hedefSirali) {
            // Aynı hedef birden fazla müdürlükte olsa da tek tablo; tüm müdürlükler veri kaynağında.
            bloklar.push(blokOlusturIdare(alt, h))
          }
        } else {
          bloklar.push(blokOlustur(alt, hedefSirali, norm, ad))
        }
      }
      bloklar.sort((a, b) => ppKodSirala(a.hedefKod, b.hedefKod)
        || (a.hedefAd ?? a.hedef).localeCompare(b.hedefAd ?? b.hedef, 'tr'))
      return { mudurluk: ad, bloklar }
    })
    .filter(s => s.bloklar.length)

  return { yil, yillar, sekmeler }
}

function tutarlariTopla(a: PpRaporSayi[], b: PpRaporSayi[]): PpRaporSayi[] {
  const len = Math.max(a.length, b.length)
  const out: PpRaporSayi[] = []
  for (let i = 0; i < len; i++) {
    const x = a[i]
    const y = b[i]
    if (x == null && y == null) out.push(null)
    else out.push((x ?? 0) + (y ?? 0))
  }
  return out
}

/** Aynı PH koduna sahip blokları tek kayıtta birleştirir (müdürlük / çift alt_hedef kayıtları). */
function ppIdareBloklariBirlestir(bloklar: PpPerformansBlok[]): PpPerformansBlok {
  const sirali = [...bloklar].sort((a, b) =>
    (a.altHedefId ?? 0) - (b.altHedefId ?? 0)
    || (a.altProgramId ?? 0) - (b.altProgramId ?? 0),
  )
  const ilk = sirali[0]!
  if (sirali.length === 1) return ilk

  const mudSet = new Set<string>()
  for (const b of sirali) {
    for (const m of String(b.veriKaynagi ?? '').split(',').map(s => s.trim()).filter(Boolean)) {
      mudSet.add(m)
    }
  }
  const sorumlu = [...mudSet].sort((a, b) => a.localeCompare(b, 'tr')).join(', ')

  const programlar = [...new Set(sirali.map(b => b.programAdi).filter(Boolean))]
  const altProgramlar = [...new Set(sirali.map(b => b.altProgramAdi).filter(Boolean))]

  const fMap = new Map<string, PpPerformansFaaliyet>()
  for (const b of sirali) {
    for (const f of b.faaliyetler) {
      const k = `${f.kod}\0${ppNorm(f.ad)}`
      const once = fMap.get(k)
      if (!once) {
        fMap.set(k, { ...f, tutarlar: [...f.tutarlar] })
      } else {
        once.tutarlar = tutarlariTopla(once.tutarlar, f.tutarlar)
        once.kurumIci = Boolean(once.kurumIci || f.kurumIci)
      }
    }
  }
  const faaliyetler = [...fMap.values()].sort((a, b) => ppKodSirala(a.kod, b.kod)
    || a.ad.localeCompare(b.ad, 'tr'))

  const gMap = new Map<string, PpPerformansGosterge>()
  for (const b of sirali) {
    for (const g of b.gostergeler) {
      const k = `${g.kod}\0${ppNorm(g.ad)}`
      if (!gMap.has(k)) {
        // Gösterge satırındaki sorumlu birim kendi müdürlüğünde kalır; üst başlık birleşiktir.
        gMap.set(k, { ...g, degerler: [...g.degerler] })
      }
    }
  }
  const gostergeler = [...gMap.values()].sort((a, b) => ppKodSirala(a.kod, b.kod)
    || a.ad.localeCompare(b.ad, 'tr'))

  const mMap = new Map<string, PpFaaliyetMaliyetTablo>()
  for (const b of sirali) {
    for (const t of b.maliyetTablolari ?? []) {
      const k = `${t.kod}\0${ppNorm(t.ad)}`
      const once = mMap.get(k)
      if (!once) {
        mMap.set(k, {
          ...t,
          idareAdi: t.idareAdi || b.veriKaynagi,
          satirlar: t.satirlar.map(s => ({ ...s, tutarlar: [...s.tutarlar] })),
        })
      } else {
        const mudlar = new Set(
          [...String(once.idareAdi ?? '').split(','), ...String(t.idareAdi || b.veriKaynagi).split(',')]
            .map(s => s.trim())
            .filter(Boolean),
        )
        once.idareAdi = [...mudlar].sort((a, c) => a.localeCompare(c, 'tr')).join(', ')
        for (const s of t.satirlar) {
          const mevcut = once.satirlar.find(x => x.ekonomikKod === s.ekonomikKod)
          if (!mevcut) {
            once.satirlar.push({ ...s, tutarlar: [...s.tutarlar] })
          } else {
            mevcut.tutarlar = tutarlariTopla(mevcut.tutarlar, s.tutarlar)
          }
        }
      }
    }
  }
  const maliyetTablolari = [...mMap.values()]
    .map(t => ({
      ...t,
      satirlar: t.satirlar.slice().sort((a, b) => a.ekonomikKod.localeCompare(b.ekonomikKod, 'tr')),
    }))
    .sort((a, b) => ppKodSirala(a.kod, b.kod) || a.ad.localeCompare(b.ad, 'tr'))

  const gerekceler = [...new Set(
    sirali.map(b => b.gerekce).filter(g => g && g !== PP_GEREKCE_BOS),
  )]
  const gerekce = gerekceler.join('\n\n') || ilk.gerekce
  const hedefAciklamalar = [...new Set(
    sirali.map(b => String(b.hedefAciklama ?? '').trim()).filter(Boolean),
  )]
  const hedefAciklama = hedefAciklamalar.join('\n\n') || ilk.hedefAciklama || ''
  const hedefKod = ilk.hedefKod || sirali.find(b => b.hedefKod)?.hedefKod
  const hedefAd = ilk.hedefAd || sirali.find(b => b.hedefAd)?.hedefAd

  return {
    ...ilk,
    tabloKey: ilk.altHedefId != null
      ? ppIdareTabloKey(Number(ilk.altProgramId ?? 0), ilk.altHedefId)
      : ilk.tabloKey,
    hedefKod,
    hedefAd,
    hedef: hedefKod ? `PH ${hedefKod} ${hedefAd ?? ''}`.trim() : ilk.hedef,
    hedefAciklama,
    programAdi: programlar.join(', '),
    altProgramAdi: altProgramlar.join(', '),
    veriKaynagi: sorumlu,
    gerekce,
    faaliyetler,
    gostergeler,
    maliyetTablolari: maliyetTablolari.length ? maliyetTablolari : undefined,
  }
}

/**
 * İdare listesi: Alt Program Hedefi koduna (PH, örn. 2.5.1) göre tekilleştirir.
 * Aynı kod farklı alt_hedef id / müdürlük / alt program bağlarında olsa da bir satır.
 */
export function ppIdareBloklariTekil(rapor: PpPerformansRaporYil): PpPerformansBlok[] {
  const byTablo = new Map<string, PpPerformansBlok>()
  for (const s of rapor.sekmeler) {
    for (const b of s.bloklar) {
      const tk = b.tabloKey ?? `${b.altProgramId}_${b.altHedefId}`
      if (!byTablo.has(tk)) byTablo.set(tk, b)
    }
  }

  const grup = new Map<string, PpPerformansBlok[]>()
  for (const b of byTablo.values()) {
    const kod = ppKodTemiz(b.hedefKod ?? '')
    const key = kod
      ? `k:${kod}`
      : (b.altHedefId != null ? `h:${b.altHedefId}` : (b.tabloKey ?? `${b.altProgramId}`))
    const liste = grup.get(key) ?? []
    liste.push(b)
    grup.set(key, liste)
  }
  return [...grup.values()]
    .map(ppIdareBloklariBirlestir)
    .sort((a, b) => ppKodSirala(a.hedefKod, b.hedefKod)
      || (a.hedefAd ?? a.hedef).localeCompare(b.hedefAd ?? b.hedef, 'tr'))
}

/** Excel / detay: ah veya hedef kodu ile birleşik bloğu bulur. */
export function ppIdareBlokBul(
  rapor: PpPerformansRaporYil,
  opts: { tabloKey?: string; altProgramId?: number; altHedefId?: number },
): PpPerformansBlok | undefined {
  const tum = ppIdareBloklariTekil(rapor)
  const { tabloKey, altProgramId, altHedefId } = opts
  if (tabloKey) {
    const direkt = tum.find(b => b.tabloKey === tabloKey)
    if (direkt) return direkt
  }
  if (altHedefId != null && Number.isFinite(altHedefId)) {
    const direkt = tum.find(b => b.altHedefId === altHedefId)
    if (direkt) return direkt
    let kod = ''
    for (const s of rapor.sekmeler) {
      const ham = s.bloklar.find(b => b.altHedefId === altHedefId)
      if (ham?.hedefKod) {
        kod = ppKodTemiz(ham.hedefKod)
        break
      }
    }
    if (kod) {
      const kodla = tum.find(b => ppKodTemiz(b.hedefKod ?? '') === kod)
      if (kodla) return kodla
    }
  }
  if (altProgramId != null && altHedefId != null) {
    return tum.find(b => b.altProgramId === altProgramId && b.altHedefId === altHedefId)
  }
  return undefined
}
