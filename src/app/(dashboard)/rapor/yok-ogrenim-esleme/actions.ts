'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { writePersonelAuditLogSafe } from '@/lib/personel-audit'
import { fetchAllCalisanOgrenim, fetchAllPaged } from '@/lib/supabase-sayfala'
import { filterOutGodmodeCalisan } from '@/lib/godmode-calisan'
import { ogrenimYeriGoster } from '@/lib/ogrenim-yeri-goster'
import { atlasDuzeyFiltre, lisansustuMu } from '@/lib/yok-duzey'
import {
  yokFuzzyOnerileri,
  type YokFuzzyGuven,
  type YokFuzzyOneri,
  type YokProgramRef,
  type YokUniRef,
} from '@/lib/yok-fuzzy-esleme'

export type YokEslemeSatir = {
  ogrenim_id: number
  sicil_no: string
  ad_soyad: string
  ogrenim_turu: string
  yer: string
  okul_adi: string | null
  bolum: string | null
  oneri: YokFuzzyOneri | null
  alternatifler: YokFuzzyOneri[]
}

async function personelAyrilmisMi(
  supabase: Awaited<ReturnType<typeof createClient>>,
  sicil_no: string,
): Promise<boolean> {
  const { data } = await supabase
    .from('personel_hareketleri')
    .select('id')
    .eq('sicil_no', sicil_no)
    .not('ayrilis_tarihi', 'is', null)
    .limit(1)
  return (data?.length ?? 0) > 0
}

async function katalogYukle(supabase: Awaited<ReturnType<typeof createClient>>) {
  const [{ data: uniRaw }, { data: progRaw }] = await Promise.all([
    fetchAllPaged<YokUniRef>((from, to) =>
      supabase.from('yok_universite').select('id, adi').eq('aktif', true).order('id').range(from, to),
    ),
    fetchAllPaged<
      YokProgramRef & { yok_akademik_birim?: { adi?: string | null } | null }
    >((from, to) =>
      supabase
        .from('yok_program')
        .select('id, adi, duzey, universite_id, akademik_birim_id, ogrenim_suresi_yil, yok_akademik_birim(adi)')
        .eq('aktif', true)
        .order('id')
        .range(from, to),
    ),
  ])

  const universiteler: YokUniRef[] = uniRaw ?? []
  const programlar: YokProgramRef[] = (progRaw ?? []).map(p => ({
    id: p.id,
    adi: p.adi,
    duzey: p.duzey,
    universite_id: p.universite_id,
    akademik_birim_id: p.akademik_birim_id,
    ogrenim_suresi_yil: p.ogrenim_suresi_yil,
    birim_adi: p.yok_akademik_birim?.adi ?? null,
  }))
  return { universiteler, programlar }
}

/** YÖK FK’siz önlisans/lisans (ve YL üniversite) adayları + fuzzy öneri. */
export async function yokOgrenimEslemeListele(opts?: {
  minGuven?: YokFuzzyGuven
  limit?: number
}): Promise<{ satirlar: YokEslemeSatir[]; hata?: string }> {
  const supabase = await createClient()
  const minGuven = opts?.minGuven ?? 'dusuk'
  const limit = opts?.limit ?? 200
  const guvenSira: YokFuzzyGuven[] = ['yuksek', 'orta', 'dusuk', 'yok']
  const minIdx = guvenSira.indexOf(minGuven)

  try {
    const [{ data: ogrenimRaw }, { data: calisanRaw }, { data: ayrilanPh }, katalog] = await Promise.all([
      fetchAllCalisanOgrenim(
        supabase,
        'id, sicil_no, ogrenim_turu, okul_adi, bolum, yok_program_id, yok_universite_id, yok_akademik_birim(adi)',
      ),
      supabase.from('calisan').select('sicil_no, ad_soyad'),
      supabase
        .from('personel_hareketleri')
        .select('sicil_no, ayrilis_tarihi')
        .not('ayrilis_tarihi', 'is', null),
      katalogYukle(supabase),
    ])

    const ayrilan = new Set((ayrilanPh ?? []).map(r => r.sicil_no))
    const adBySicil = new Map(
      filterOutGodmodeCalisan(calisanRaw ?? [])
        .filter(c => !ayrilan.has(c.sicil_no))
        .map(c => [c.sicil_no, c.ad_soyad ?? c.sicil_no]),
    )

    const satirlar: YokEslemeSatir[] = []
    for (const o of ogrenimRaw ?? []) {
      if (ayrilan.has(o.sicil_no) || !adBySicil.has(o.sicil_no)) continue
      const modu = atlasDuzeyFiltre(o.ogrenim_turu)
      if (!modu) continue
      const ls = lisansustuMu(modu)
      // Lisans/önlisans: program FK yoksa aday. YL/doktora: üniversite FK yoksa aday.
      if (!ls && o.yok_program_id != null) continue
      if (ls && o.yok_universite_id != null) continue
      if (!String(o.okul_adi ?? '').trim() && !String(o.bolum ?? '').trim()) continue

      const alternatifler = yokFuzzyOnerileri({
        okul_adi: o.okul_adi,
        bolum: o.bolum,
        ogrenim_turu: o.ogrenim_turu,
        universiteler: katalog.universiteler,
        programlar: katalog.programlar,
        limit: 4,
      }).filter(x => guvenSira.indexOf(x.guven) <= minIdx && x.guven !== 'yok')

      const oneri = alternatifler[0] ?? null
      satirlar.push({
        ogrenim_id: o.id,
        sicil_no: o.sicil_no,
        ad_soyad: adBySicil.get(o.sicil_no) ?? '—',
        ogrenim_turu: o.ogrenim_turu ?? '—',
        yer: ogrenimYeriGoster({
          okul_adi: o.okul_adi,
          akademik_birim_adi: (o.yok_akademik_birim as { adi?: string } | null)?.adi ?? null,
          bolum: o.bolum,
        }),
        okul_adi: o.okul_adi,
        bolum: o.bolum,
        oneri,
        alternatifler,
      })
      if (satirlar.length >= limit) break
    }

    satirlar.sort((a, b) => {
      const ga = a.oneri ? guvenSira.indexOf(a.oneri.guven) : 99
      const gb = b.oneri ? guvenSira.indexOf(b.oneri.guven) : 99
      if (ga !== gb) return ga - gb
      return (b.oneri?.toplam_skor ?? 0) - (a.oneri?.toplam_skor ?? 0)
    })

    return { satirlar }
  } catch (e) {
    return { satirlar: [], hata: e instanceof Error ? e.message : 'Liste yüklenemedi.' }
  }
}

/** Tek kayıt için öneri (düzenleme ekranı). */
export async function yokOgrenimEslemeOneriTek(opts: {
  okul_adi: string | null
  bolum: string | null
  ogrenim_turu: string | null
}): Promise<{ oneriler: YokFuzzyOneri[]; hata?: string }> {
  try {
    const supabase = await createClient()
    const katalog = await katalogYukle(supabase)
    const oneriler = yokFuzzyOnerileri({
      okul_adi: opts.okul_adi,
      bolum: opts.bolum,
      ogrenim_turu: opts.ogrenim_turu,
      universiteler: katalog.universiteler,
      programlar: katalog.programlar,
      limit: 5,
    }).filter(x => x.guven !== 'yok')
    return { oneriler }
  } catch (e) {
    return { oneriler: [], hata: e instanceof Error ? e.message : 'Öneri alınamadı.' }
  }
}

/** Seçilen YÖK önerisini mevcut öğrenim satırına bağlar (metin alanları korunur). */
export async function yokOgrenimEslemeUygula(opts: {
  ogrenim_id: number
  universite_id: number
  akademik_birim_id?: number | null
  program_id?: number | null
  ogrenim_suresi_yil?: number | null
  /** true ise okul/bölüm katalog adlarıyla güncellenir */
  metniGuncelle?: boolean
  universite_adi?: string | null
  program_adi?: string | null
  akademik_birim_adi?: string | null
}): Promise<{ hata?: string }> {
  const id = opts.ogrenim_id
  if (!Number.isFinite(id) || id <= 0) return { hata: 'Geçersiz kayıt.' }
  const supabase = await createClient()
  const { data: row } = await supabase
    .from('calisan_ogrenim')
    .select(
      'sicil_no, ogrenim_turu, okul_adi, bolum, meslegi, mezuniyet_tarihi, mezuniyet_yili, varsayilan, kadrosu_ile_ilgili, teknik_ogrenim, aktif, yok_universite_id, yok_akademik_birim_id, yok_program_id, ogrenim_suresi_yil',
    )
    .eq('id', id)
    .maybeSingle()
  if (!row?.sicil_no) return { hata: 'Kayıt bulunamadı.' }
  if (await personelAyrilmisMi(supabase, row.sicil_no)) {
    return { hata: 'Personel kurumdan ayrıldığı için güncellenemez.' }
  }

  const payload: Record<string, unknown> = {
    yok_universite_id: opts.universite_id,
    yok_akademik_birim_id: opts.akademik_birim_id ?? null,
    yok_program_id: opts.program_id ?? null,
    ogrenim_suresi_yil: opts.ogrenim_suresi_yil ?? row.ogrenim_suresi_yil,
  }
  if (opts.metniGuncelle) {
    if (opts.universite_adi) {
      const birim = opts.akademik_birim_adi?.trim()
      payload.okul_adi = birim ? `${opts.universite_adi} / ${birim}` : opts.universite_adi
    }
    if (opts.program_adi) {
      payload.bolum = opts.program_adi.replace(/\s*\([^)]*\)\s*$/, '').trim()
    }
  }

  const { error } = await supabase.from('calisan_ogrenim').update(payload).eq('id', id)
  if (error) return { hata: error.message }

  await writePersonelAuditLogSafe(supabase, {
    sicil_no: row.sicil_no,
    modul: 'öğrenim',
    islem: 'Güncelle',
    ozet: 'YÖK katalog eşlemesi uygulandı.',
    ref_table: 'calisan_ogrenim',
    ref_id: String(id),
    onceki: row,
    sonraki: { ...row, ...payload },
  })
  revalidatePath('/bildirim/ogrenim')
  revalidatePath(`/bildirim/ogrenim/${id}/duzenle`)
  revalidatePath('/rapor/yok-ogrenim-esleme')
  revalidatePath('/rapor/ogrenim-isaret-tutarlilik')
  revalidatePath(`/personel/${row.sicil_no}`)
  return {}
}

export async function yokOgrenimEslemeTopluUygula(
  satirlar: Array<{
    ogrenim_id: number
    universite_id: number
    akademik_birim_id?: number | null
    program_id?: number | null
    ogrenim_suresi_yil?: number | null
    universite_adi?: string | null
    program_adi?: string | null
    akademik_birim_adi?: string | null
  }>,
  metniGuncelle = false,
): Promise<{ hata?: string; basarili?: number }> {
  let basarili = 0
  for (const s of satirlar) {
    const res = await yokOgrenimEslemeUygula({ ...s, metniGuncelle })
    if (res.hata) return { hata: res.hata, basarili }
    basarili++
  }
  return { basarili }
}
