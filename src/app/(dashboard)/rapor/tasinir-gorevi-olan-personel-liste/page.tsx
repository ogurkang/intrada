import TasinirGoreviOlanPersonelListeClient from '@/components/rapor/TasinirGoreviOlanPersonelListeClient'
import { fetchAllKadroHareketleri } from '@/lib/supabase-sayfala'
import { createClient } from '@/lib/supabase/server'
import { periyotSonGunu, type KadroRaporRow } from '@/lib/rapor-statuye-gore-cinsiyet'
import { tasinirGoreviListeFiltrele, tasinirGoreviListeSnapshot } from '@/lib/rapor-tasinir-gorevi-liste'
import { tasinirGoreviNormalize } from '@/lib/tasinir-gorevi'

const MIN_YIL = 2000
const MAX_YIL = 2035

export default async function TasinirGoreviOlanPersonelListePage({
  searchParams,
}: {
  searchParams: Promise<{ y?: string; p?: string; g?: string }>
}) {
  const sp = await searchParams
  const yParsed = parseInt(sp.y ?? '', 10)
  const yil = Number.isFinite(yParsed) ? Math.min(MAX_YIL, Math.max(MIN_YIL, yParsed)) : new Date().getFullYear()
  const p = sp.p === 'yillik' || !sp.p ? 'yillik' : String(Math.min(12, Math.max(1, parseInt(sp.p, 10) || 1)))
  const periyot = p === 'yillik' ? 'yillik' : Number(p)
  const D = periyotSonGunu(yil, periyot as never)
  const g = tasinirGoreviNormalize(sp.g) ?? ''

  const supabase = await createClient()
  const [{ data: kadroRaw }, { data: calisanRaw }] = await Promise.all([
    fetchAllKadroHareketleri(
      supabase,
      'asil, statu, kuruma_giris_tarihi, memuriyet_tarihi, ayrilis_tarihi, durumu, kadro_unvani, gorev_unvani, gorev_mudurlugu, kadro_mudurlugu',
      q => q.not('asil', 'is', null),
    ),
    supabase.from('calisan').select('sicil_no, ad_soyad, tasinir_gorevi'),
  ])

  const satirlar = tasinirGoreviListeFiltrele(
    tasinirGoreviListeSnapshot({
      D,
      kadro: (kadroRaw ?? []) as KadroRaporRow[],
      calisanlar: calisanRaw ?? [],
    }),
    g,
  )

  return (
    <TasinirGoreviOlanPersonelListeClient
      key={`${yil}-${p}-${g}`}
      yil={yil}
      periyot={p}
      minYil={MIN_YIL}
      maxYil={MAX_YIL}
      satirlar={satirlar}
      seciliGorev={g}
    />
  )
}