import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import YokKatalogClient, {
  type YokBirimSatir,
  type YokKatalogSekme,
  type YokProgramSatir,
  type YokUniSatir,
} from '@/components/tanimlar/YokKatalogClient'

export const dynamic = 'force-dynamic'

const SAYFA_BOYUTU = 40

type SP = { sekme?: string; q?: string; sayfa?: string }

function sekmeAl(v: string | undefined): YokKatalogSekme {
  if (v === 'birim' || v === 'program' || v === 'universite') return v
  return 'program'
}

async function YokKatalogIcerik({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  const sekme = sekmeAl(sp.sekme)
  const q = (sp.q ?? '').trim()
  const sayfa = Math.max(1, parseInt(sp.sayfa ?? '1', 10) || 1)
  const from = (sayfa - 1) * SAYFA_BOYUTU
  const to = from + SAYFA_BOYUTU - 1

  const supabase = await createClient()

  const [
    { count: uniCount },
    { count: birimCount },
    { count: progCount },
    { data: syncRows },
  ] = await Promise.all([
    supabase.from('yok_universite').select('*', { count: 'exact', head: true }),
    supabase.from('yok_akademik_birim').select('*', { count: 'exact', head: true }),
    supabase.from('yok_program').select('*', { count: 'exact', head: true }),
    supabase
      .from('yok_katalog_sync')
      .select('id, kaynak, baslangic, bitis, universite_sayisi, birim_sayisi, program_sayisi, hata')
      .order('id', { ascending: false })
      .limit(1),
  ])

  const sayilar = {
    universite: uniCount ?? 0,
    birim: birimCount ?? 0,
    program: progCount ?? 0,
  }
  const sonSync = syncRows?.[0] ?? null

  let toplam = 0
  let universiteler: YokUniSatir[] = []
  let birimler: YokBirimSatir[] = []
  let programlar: YokProgramSatir[] = []

  if (sekme === 'universite') {
    let query = supabase
      .from('yok_universite')
      .select('id, yok_id, adi, turu, il_adi, aktif', { count: 'exact' })
      .order('adi')
      .range(from, to)
    if (q) query = query.ilike('adi', `%${q}%`)
    const { data, count, error } = await query
    if (error) throw new Error(error.message)
    toplam = count ?? 0
    universiteler = (data ?? []) as YokUniSatir[]
  } else if (sekme === 'birim') {
    let query = supabase
      .from('yok_akademik_birim')
      .select('id, yok_fymk_id, adi, turu, il_adi, aktif, yok_universite(adi)', { count: 'exact' })
      .order('adi')
      .range(from, to)
    if (q) query = query.ilike('adi', `%${q}%`)
    const { data, count, error } = await query
    if (error) throw new Error(error.message)
    toplam = count ?? 0
    birimler = (data ?? []).map(b => ({
      id: b.id,
      yok_fymk_id: b.yok_fymk_id,
      adi: b.adi,
      turu: b.turu,
      il_adi: b.il_adi,
      aktif: b.aktif,
      universite_adi: (b.yok_universite as { adi: string } | null)?.adi ?? null,
    }))
  } else {
    let query = supabase
      .from('yok_program')
      .select(
        'id, kilavuz_kodu, adi, birim_grup_adi, duzey, ogrenim_suresi_yil, puan_turu, ogrenim_dili_adi, aktif, yok_universite(adi), yok_akademik_birim(adi)',
        { count: 'exact' },
      )
      .order('adi')
      .range(from, to)
    if (q) query = query.ilike('adi', `%${q}%`)
    const { data, count, error } = await query
    if (error) throw new Error(error.message)
    toplam = count ?? 0
    programlar = (data ?? []).map(p => ({
      id: p.id,
      kilavuz_kodu: p.kilavuz_kodu,
      adi: p.adi,
      birim_grup_adi: p.birim_grup_adi,
      duzey: p.duzey,
      ogrenim_suresi_yil: p.ogrenim_suresi_yil,
      puan_turu: p.puan_turu,
      ogrenim_dili_adi: p.ogrenim_dili_adi,
      aktif: p.aktif,
      universite_adi: (p.yok_universite as { adi: string } | null)?.adi ?? null,
      birim_adi: (p.yok_akademik_birim as { adi: string } | null)?.adi ?? null,
    })) as YokProgramSatir[]
  }

  return (
    <YokKatalogClient
      sekme={sekme}
      q={q}
      sayfa={sayfa}
      sayfaBoyutu={SAYFA_BOYUTU}
      toplam={toplam}
      sayilar={sayilar}
      sonSync={sonSync}
      universiteler={universiteler}
      birimler={birimler}
      programlar={programlar}
    />
  )
}

export default function YokKatalogPage({ searchParams }: { searchParams: Promise<SP> }) {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">YÖK kataloğu yükleniyor…</div>}>
      <YokKatalogIcerik searchParams={searchParams} />
    </Suspense>
  )
}
