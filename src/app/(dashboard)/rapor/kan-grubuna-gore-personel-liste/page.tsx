import KanGrubunaGorePersonelListeClient, {
  type KanGrubuPersonelSatir,
} from '@/components/rapor/KanGrubunaGorePersonelListeClient'
import { secilenKadroSatirAsil } from '@/lib/kadro-statu-sec'
import { periyotSonGunu, type KadroRaporRow } from '@/lib/rapor-statuye-gore-cinsiyet'
import { fetchAllKadroHareketleri } from '@/lib/supabase-sayfala'
import { createClient } from '@/lib/supabase/server'

const MIN_YIL = 2000
const MAX_YIL = 2035

export default async function KanGrubunaGorePersonelListePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const sp = await searchParams
  const yParam = Array.isArray(sp.y) ? sp.y[0] : sp.y
  const pParam = Array.isArray(sp.p) ? sp.p[0] : sp.p
  const yParsed = parseInt(yParam ?? '', 10)
  const yil = Number.isFinite(yParsed) ? Math.min(MAX_YIL, Math.max(MIN_YIL, yParsed)) : new Date().getFullYear()
  const p = pParam === 'yillik' || !pParam ? 'yillik' : String(Math.min(12, Math.max(1, parseInt(pParam, 10) || 1)))
  const periyot = p === 'yillik' ? 'yillik' : Number(p)
  const D = periyotSonGunu(yil, periyot as never)
  const kParam = sp.k
  const seciliKanlar = Array.isArray(kParam)
    ? kParam.map(s => String(s).trim()).filter(Boolean)
    : String(kParam ?? '')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
  const seciliSet = new Set(seciliKanlar)
  const supabase = await createClient()
  const [{ data: kadroRaw }, { data: calisanRaw }] = await Promise.all([
    fetchAllKadroHareketleri(supabase, 'asil, statu, kuruma_giris_tarihi, memuriyet_tarihi, ayrilis_tarihi, durumu', q =>
      q.not('asil', 'is', null),
    ),
    supabase.from('calisan').select('sicil_no, ad_soyad, kan_grubu, telefon'),
  ])
  const byAsil = new Map<string, KadroRaporRow[]>()
  for (const k of (kadroRaw ?? []) as KadroRaporRow[]) {
    if (!k.asil) continue
    const list = byAsil.get(k.asil) ?? []
    list.push(k)
    byAsil.set(k.asil, list)
  }
  const calisanBySicil = new Map((calisanRaw ?? []).map(c => [c.sicil_no, c] as const))
  const satirlar = [...byAsil.entries()]
    .map(([sicil, rows]) => {
      const sec = secilenKadroSatirAsil(rows, D)
      if (!sec) return null
      const c = calisanBySicil.get(sicil)
      if (!c) return null
      const kg = c.kan_grubu?.trim() || 'Belirtilmemiş'
      if (seciliSet.size > 0 && !seciliSet.has(kg)) return null
      return { sicil_no: sicil, ad_soyad: c.ad_soyad, telefon: c.telefon?.trim() || '—', kan_grubu: kg }
    })
    .filter(Boolean)
    .sort((a, b) => a!.sicil_no.localeCompare(b!.sicil_no, 'tr', { numeric: true })) as KanGrubuPersonelSatir[]

  return (
    <KanGrubunaGorePersonelListeClient
      key={`${yil}-${p}-${seciliKanlar.join(',')}`}
      yil={yil}
      minYil={MIN_YIL}
      maxYil={MAX_YIL}
      periyot={p}
      satirlar={satirlar}
      seciliKanlar={seciliKanlar}
    />
  )
}