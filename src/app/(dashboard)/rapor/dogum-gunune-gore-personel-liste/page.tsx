import DogumGununeGorePersonelListeClient from '@/components/rapor/DogumGununeGorePersonelListeClient'
import { fetchAllKadroHareketleri } from '@/lib/supabase-sayfala'
import { createClient } from '@/lib/supabase/server'
import { secilenKadroSatirAsil } from '@/lib/kadro-statu-sec'
import type { KadroRaporRow } from '@/lib/rapor-statuye-gore-cinsiyet'

const MIN_YIL = 2000
const MAX_YIL = 2035

function parseYil(v: string | undefined): number {
  const n = Number.parseInt(v ?? '', 10)
  if (!Number.isFinite(n)) return new Date().getFullYear()
  return Math.min(MAX_YIL, Math.max(MIN_YIL, n))
}

function parseAy(v: string | undefined): number {
  const n = Number.parseInt(v ?? '', 10)
  if (!Number.isFinite(n) || n < 1 || n > 12) return new Date().getMonth() + 1
  return n
}

function formatDogumGunu(tarih: string | null): string {
  const s = String(tarih ?? '')
  if (s.length < 10) return '—'
  const ay = s.slice(5, 7)
  const gun = s.slice(8, 10)
  if (!gun || !ay) return '—'
  return `${gun}.${ay}`
}

export default async function DogumGununeGorePersonelListePage({
  searchParams,
}: {
  searchParams: Promise<{ y?: string; m?: string }>
}) {
  const sp = await searchParams
  const yil = parseYil(sp.y)
  const ay = parseAy(sp.m)
  const periyotTarih = new Date(yil, ay, 0).toISOString().slice(0, 10)
  const supabase = await createClient()
  const [{ data: calisanRaw }, { data: kadroRaw }] = await Promise.all([
    supabase.from('calisan').select('sicil_no, ad_soyad, dogum_tarihi'),
    fetchAllKadroHareketleri(supabase, 'asil, statu, kuruma_giris_tarihi, memuriyet_tarihi, ayrilis_tarihi, durumu', q => q.not('asil', 'is', null)),
  ])
  const kadroByAsil = new Map<string, KadroRaporRow[]>()
  for (const k of (kadroRaw ?? []) as KadroRaporRow[]) {
    if (!k.asil) continue
    const list = kadroByAsil.get(k.asil) ?? []
    list.push(k)
    kadroByAsil.set(k.asil, list)
  }

  const satirlar = (calisanRaw ?? [])
    .filter(c => {
      const dt = String(c.dogum_tarihi ?? '')
      if (!dt || dt.length < 7) return false
      const dogumAy = Number.parseInt(dt.slice(5, 7), 10)
      if (dogumAy !== ay) return false
      const sec = secilenKadroSatirAsil(kadroByAsil.get(c.sicil_no) ?? [], periyotTarih)
      return !!sec
    })
    .sort((a, b) => a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true }))
    .map(c => ({
      sicil_no: c.sicil_no,
      ad_soyad: c.ad_soyad ?? c.sicil_no,
      dogum_gunu: formatDogumGunu(c.dogum_tarihi),
    }))

  return (
    <DogumGununeGorePersonelListeClient yil={yil} ay={ay} minYil={MIN_YIL} maxYil={MAX_YIL} satirlar={satirlar} />
  )
}