import { notFound, redirect } from 'next/navigation'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Tables } from '@/types/database'
import { isUuidSegment } from '@/lib/personel-link'
import { sortCalisanOgrenimByTuru } from '@/lib/ogrenim-sira'
import { fetchAllPaged } from '@/lib/supabase-sayfala'
import { tasinirGoreviNormalize } from '@/lib/tasinir-gorevi'
import { uygulaVekilMudurFarkSicil } from '@/lib/kazanc-vekil-mudur-fark-uygula'
import type { Database } from '@/types/database'

export type PersonelDetayMalRow = {
  id: number
  public_id: string | null
  sicil_no: string
  ad_soyad: string | null
  beyan_turu: string | null
  onay_tarihi: string | null
  son_net_maas: number | null
  kayit_zamani: string
}

export type PersonelDetayLoadResult = {
  calisan: Tables<'calisan'>
  kaynak: string
  kadrolar: Tables<'kadro_hareketleri'>[]
  hareketler: Tables<'personel_hareketleri'>[]
  auditLoglar: Tables<'personel_audit_log'>[]
  izinHaklari: Tables<'izin_haklari'>[]
  izinHareketleri: Tables<'izin_hareketleri'>[]
  terfiKayitlari: Tables<'terfi_hareketleri'>[]
  ogrenimler: Tables<'calisan_ogrenim'>[]
  sendikalar: {
    id: number
    kisa_ad: string
    uzun_ad: string
    statu: string
    baslangic_tarihi: string
    bitis_tarihi: string | null
    aktif: boolean
  }[]
  aileBildirimi: Tables<'aile_bildirimi'> | null
  malKayitlari: PersonelDetayMalRow[]
  egitimKatilimlari: { egitim_adi: string; program: 'Evet' | 'Hayır'; donem_adi?: string }[]
  yevmiyeFazlaMesaiAylik: { ay: string; saat: number }[]
  tanimGostergeKha: string | null
  terfiOncesiTarihce: {
    islem_tarihi: string
    kha_dk: string
    ekea_dk: string
    kidem_yili: string
    notu: string | null
  }[]
  tasinirTutarByGorev: Record<string, string>
  yuruttuguUnvanAdi: string | null
}

/**
 * `/personel/[param]` segmenti: UUID ise canonical `/link/{uuid}` adresine yönlendirir.
 * Aksi halde sicil_no olarak kullanılır.
 */
export async function resolvePersonelRouteSegment(
  supabase: SupabaseClient,
  rawSegment: string,
): Promise<{ sicil_no: string } | { redirect: string }> {
  const decoded = decodeURIComponent(rawSegment.trim())
  if (isUuidSegment(decoded)) {
    const { data } = await supabase
      .from('calisan')
      .select('sicil_no, public_id')
      .eq('public_id', decoded)
      .maybeSingle()
    if (data?.public_id) {
      return { redirect: `/link/${data.public_id}` }
    }
    notFound()
  }
  return { sicil_no: decoded }
}

/** Düzenle vb. sayfalar: UUID segmentini sicil_no’ya çevirir (yönlendirme yok). */
export async function resolvePersonelSegmentToSicil(
  supabase: SupabaseClient,
  rawSegment: string,
): Promise<string> {
  const decoded = decodeURIComponent(rawSegment.trim())
  if (isUuidSegment(decoded)) {
    const { data } = await supabase.from('calisan').select('sicil_no').eq('public_id', decoded).maybeSingle()
    if (data?.sicil_no) return data.sicil_no
    notFound()
  }
  return decoded
}

export async function fetchPersonelDetayPageData(
  supabase: SupabaseClient,
  sicil_no: string,
  kaynak: string,
): Promise<PersonelDetayLoadResult | null> {
  await uygulaVekilMudurFarkSicil(supabase as SupabaseClient<Database>, sicil_no)
  const [
    { data: calisan, error },
    { data: kadroHareketleriRaw },
    { data: hareketlerRaw },
    { data: auditLogRaw },
    { data: izinHaklariRaw },
    izinHareketleriPaged,
    { data: terfiRaw },
    { data: ogrenimRaw },
    { data: sendikaRaw },
    { data: aileRaw },
    { data: malKayitlariRaw },
    { data: katilimRaw },
    { data: yevmiyeFmRaw },
    { data: gostergeRaw },
    { data: terfiLogRaw },
    { data: tasinirTanimRaw },
  ] = await Promise.all([
    supabase.from('calisan').select('*').eq('sicil_no', sicil_no).single(),
    supabase
      .from('kadro_hareketleri')
      .select('*')
      .or(`asil.eq.${sicil_no},vekil.eq.${sicil_no}`)
      .is('ayrilis_tarihi', null),
    supabase
      .from('personel_hareketleri')
      .select('*')
      .eq('sicil_no', sicil_no)
      .order('yururluk_tarihi', { ascending: false }),
    supabase
      .from('personel_audit_log')
      .select('*')
      .eq('sicil_no', sicil_no)
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('izin_haklari')
      .select('*')
      .eq('sicil_no', sicil_no)
      .order('yil', { ascending: false }),
    fetchAllPaged<Tables<'izin_hareketleri'>>((from, to) =>
      supabase
        .from('izin_hareketleri')
        .select('*')
        .eq('sicil_no', sicil_no)
        .order('yil', { ascending: false })
        .order('sira_no', { ascending: false })
        .range(from, to),
    ),
    supabase
      .from('terfi_hareketleri')
      .select('*')
      .eq('sicil_no', sicil_no)
      .order('kayit_zamani', { ascending: false }),
    supabase
      .from('calisan_ogrenim')
      .select('*, yok_akademik_birim(adi), yok_universite(adi)')
      .eq('sicil_no', sicil_no)
      .order('mezuniyet_yili', { ascending: false }),
    supabase
      .from('personel_sendika')
      .select('id, baslangic_tarihi, bitis_tarihi, aktif, tanim_sendika(kisa_ad, uzun_ad, statu)')
      .eq('sicil_no', sicil_no)
      .order('baslangic_tarihi', { ascending: false }),
    supabase.from('aile_bildirimi').select('*').eq('sicil_no', sicil_no).maybeSingle(),
    supabase
      .from('mal_bildirimi')
      .select('id, public_id, sicil_no, beyan_turu, onay_tarihi, son_net_maas, kayit_zamani, calisan(ad_soyad)')
      .eq('sicil_no', sicil_no)
      .order('kayit_zamani', { ascending: false }),
    supabase.from('egitim_istatistik_katilim').select('egitim_id, donem_id').eq('sicil_no', sicil_no),
    supabase
      .from('yevmiye_puantaj_kayit')
      .select('tarih, fazla_mesai_saat')
      .eq('sicil_no', sicil_no)
      .gt('fazla_mesai_saat', 0),
    supabase.from('tanim_gosterge').select('derece, kademe, gosterge').eq('aktif', true),
    supabase
      .from('terfi_donem_islem_log')
      .select('islem_tarihi, onceki, sonraki')
      .eq('sicil_no', sicil_no)
      .order('islem_tarihi', { ascending: false })
      .limit(100),
    supabase.from('tanim_kazanc_tasinir_yetkili').select('gorev_adi, tutar'),
  ])

  if (error || !calisan) return null

  const kadrolar = (kadroHareketleriRaw ?? []) as Tables<'kadro_hareketleri'>[]
  const hareketler = (hareketlerRaw ?? []) as Tables<'personel_hareketleri'>[]
  const auditLoglar = (auditLogRaw ?? []) as Tables<'personel_audit_log'>[]
  const izinHaklari = (izinHaklariRaw ?? []) as Tables<'izin_haklari'>[]
  const izinHareketleri = (izinHareketleriPaged.data ?? []) as Tables<'izin_hareketleri'>[]
  const terfiKayitlari = (terfiRaw ?? []) as Tables<'terfi_hareketleri'>[]
  const ogrenimler = sortCalisanOgrenimByTuru(
    (ogrenimRaw ?? []).map(r => {
      const row = r as Tables<'calisan_ogrenim'> & {
        yok_akademik_birim?: { adi?: string | null } | null
        yok_universite?: { adi?: string | null } | null
        akademik_birim_adi?: string | null
        yok_universite_adi?: string | null
      }
      return {
        ...row,
        akademik_birim_adi: row.yok_akademik_birim?.adi ?? null,
        yok_universite_adi: row.yok_universite?.adi ?? null,
      }
    }) as Tables<'calisan_ogrenim'>[],
  )
  const sendikalar = (sendikaRaw ?? []).map(r => {
    const t = (r.tanim_sendika as unknown) as { kisa_ad: string; uzun_ad: string; statu: string } | null
    return {
      id: r.id as number,
      kisa_ad: t?.kisa_ad ?? '—',
      uzun_ad: t?.uzun_ad ?? '—',
      statu: t?.statu ?? '—',
      baslangic_tarihi: r.baslangic_tarihi as string,
      bitis_tarihi: (r.bitis_tarihi as string | null) ?? null,
      aktif: r.aktif as boolean,
    }
  })
  const aileBildirimi = (aileRaw ?? null) as Tables<'aile_bildirimi'> | null
  const malKayitlari = (malKayitlariRaw ?? []).map(r => ({
    id: r.id,
    public_id: r.public_id,
    sicil_no: r.sicil_no,
    ad_soyad: (r.calisan as unknown as { ad_soyad: string | null } | null)?.ad_soyad ?? null,
    beyan_turu: r.beyan_turu,
    onay_tarihi: r.onay_tarihi,
    son_net_maas: r.son_net_maas,
    kayit_zamani: r.kayit_zamani ?? '',
  }))

  let egitimKatilimlari: PersonelDetayLoadResult['egitimKatilimlari'] = []
  if ((katilimRaw ?? []).length > 0) {
    const egitimIds = [...new Set((katilimRaw ?? []).map((k: { egitim_id: number }) => k.egitim_id))]
    const donemIds = [...new Set((katilimRaw ?? []).map((k: { donem_id: number }) => k.donem_id))]
    const [{ data: egitimRaw }, { data: donemRaw }] = await Promise.all([
      supabase.from('egitim_takvimi_egitim').select('id, egitim_adi, program').in('id', egitimIds),
      supabase.from('egitim_takvimi_donem').select('id, donem_adi').in('id', donemIds),
    ])
    const egitimMap: Record<number, { egitim_adi: string; program: 'Evet' | 'Hayır' }> = {}
    ;(egitimRaw ?? []).forEach((e: { id: number; egitim_adi: string; program: 'Evet' | 'Hayır' }) => {
      egitimMap[e.id] = { egitim_adi: e.egitim_adi, program: e.program }
    })
    const donemMap: Record<number, string> = {}
    ;(donemRaw ?? []).forEach((d: { id: number; donem_adi: string }) => {
      donemMap[d.id] = d.donem_adi
    })
    egitimKatilimlari = (katilimRaw ?? []).map((k: { egitim_id: number; donem_id: number }) => ({
      egitim_adi: egitimMap[k.egitim_id]?.egitim_adi ?? '—',
      program: (egitimMap[k.egitim_id]?.program ?? 'Hayır') as 'Evet' | 'Hayır',
      donem_adi: donemMap[k.donem_id],
    }))
  }

  const yevmiyeFazlaMesaiAylik: { ay: string; saat: number }[] = []
  const fmByAy: Record<string, number> = {}
  ;(yevmiyeFmRaw ?? []).forEach((k: { tarih: string; fazla_mesai_saat: number | null }) => {
    const ay = k.tarih ? k.tarih.slice(0, 7) : ''
    if (!ay) return
    const saat = k.fazla_mesai_saat ?? 0
    fmByAy[ay] = (fmByAy[ay] ?? 0) + saat
  })
  const aylar = Object.keys(fmByAy).sort()
  const ayAdlari = [
    'Ocak',
    'Şubat',
    'Mart',
    'Nisan',
    'Mayıs',
    'Haziran',
    'Temmuz',
    'Ağustos',
    'Eylül',
    'Ekim',
    'Kasım',
    'Aralık',
  ]
  aylar.forEach(ayKey => {
    const [y, m] = ayKey.split('-')
    yevmiyeFazlaMesaiAylik.push({
      ay: `${ayAdlari[parseInt(m, 10) - 1]} ${y}`,
      saat: fmByAy[ayKey],
    })
  })

  const sonTerfi = terfiKayitlari[0]
  let tanimGostergeKha: string | null = null
  if (sonTerfi?.kha_derece && sonTerfi?.kha_kademe) {
    const d = parseInt(sonTerfi.kha_derece, 10)
    const k = parseInt(sonTerfi.kha_kademe, 10)
    const hit = (gostergeRaw ?? []).find(g => g.derece === d && g.kademe === k)
    if (hit?.gosterge != null) tanimGostergeKha = String(hit.gosterge)
  }

  const terfiOncesiTarihce = (terfiLogRaw ?? []).map((r: {
    islem_tarihi: string
    onceki: Record<string, string | null>
    sonraki: Record<string, string | null> | null
  }) => {
    const o = r.onceki ?? {}
    const notu = String(r.sonraki?.aciklama ?? '').trim()
    return {
      islem_tarihi: r.islem_tarihi,
      kha_dk: `${o.kha_derece ?? '—'}/${o.kha_kademe ?? '—'}`,
      ekea_dk: `${o.ekea_derece ?? '—'}/${o.ekea_kademe ?? '—'}`,
      kidem_yili: o.kidem_yili ?? '—',
      notu: notu || null,
    }
  })

  const tasinirTutarByGorev: Record<string, string> = {}
  for (const r of tasinirTanimRaw ?? []) {
    const gorev = tasinirGoreviNormalize(r.gorev_adi)
    const puan = String(r.tutar ?? '').trim()
    if (gorev && puan) tasinirTutarByGorev[gorev] = puan
  }

  let yuruttuguUnvanAdi: string | null = null
  const yurutId = (calisan as { yuruttugu_unvan_id?: number | null }).yuruttugu_unvan_id
  if (yurutId != null) {
    const { data: yurutUnvan } = await supabase
      .from('tanim_unvan')
      .select('unvan_adi')
      .eq('id', yurutId)
      .maybeSingle()
    yuruttuguUnvanAdi = yurutUnvan?.unvan_adi ?? null
  }

  return {
    calisan: calisan as Tables<'calisan'>,
    kaynak,
    kadrolar,
    hareketler,
    auditLoglar,
    izinHaklari,
    izinHareketleri,
    terfiKayitlari,
    ogrenimler,
    sendikalar,
    aileBildirimi,
    malKayitlari,
    egitimKatilimlari,
    yevmiyeFazlaMesaiAylik,
    tanimGostergeKha,
    terfiOncesiTarihce,
    tasinirTutarByGorev,
    yuruttuguUnvanAdi,
  }
}

/** Server component: segment çöz → gerekirse redirect → veri yükle. */
export async function loadPersonelDetayPageOrRedirect(
  supabase: SupabaseClient,
  rawSegment: string,
  kaynak: string,
): Promise<PersonelDetayLoadResult> {
  const resolved = await resolvePersonelRouteSegment(supabase, rawSegment)
  if ('redirect' in resolved) redirect(resolved.redirect)
  const data = await fetchPersonelDetayPageData(supabase, resolved.sicil_no, kaynak)
  if (!data) notFound()
  return data
}
