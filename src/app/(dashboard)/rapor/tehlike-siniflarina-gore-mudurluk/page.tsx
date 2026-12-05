import TehlikeSiniflarinaGoreMudurlukClient from '@/components/rapor/TehlikeSiniflarinaGoreMudurlukClient'
import { createClient } from '@/lib/supabase/server'
import { parseRaporPeriyot, type TehlikeSinifi } from '@/lib/rapor-tehlike-sinifi'

const MIN_YIL = 2000
const MAX_YIL = 2035

export default async function TehlikeSiniflarinaGoreMudurlukPage({
  searchParams,
}: {
  searchParams: Promise<{ y?: string; p?: string }>
}) {
  const sp = await searchParams
  const yParsed = parseInt(sp.y ?? '', 10)
  const yil = Number.isFinite(yParsed) ? Math.min(MAX_YIL, Math.max(MIN_YIL, yParsed)) : new Date().getFullYear()
  const { periyot, label } = parseRaporPeriyot(yil, sp.p)
  const p = periyot === 'yillik' ? 'yillik' : String(periyot)

  const supabase = await createClient()
  const { data: mudRaw } = await supabase.from('tanim_mudurluk').select('tehlike_sinifi').eq('aktif', true)

  const tehlikeSirasi: TehlikeSinifi[] = ['Az Tehlikeli', 'Tehlikeli', 'Çok Tehlikeli']
  const tehlikeSayilari = new Map<TehlikeSinifi, number>(tehlikeSirasi.map(k => [k, 0]))
  for (const m of mudRaw ?? []) {
    const sinif = (m.tehlike_sinifi as TehlikeSinifi) ?? 'Az Tehlikeli'
    tehlikeSayilari.set(sinif, (tehlikeSayilari.get(sinif) ?? 0) + 1)
  }
  const satirlar = tehlikeSirasi.map(sinif => ({
    tehlike_sinifi: sinif,
    mudurluk_sayisi: tehlikeSayilari.get(sinif) ?? 0,
  }))

  return (
    <TehlikeSiniflarinaGoreMudurlukClient
      key={`${yil}-${p}`}
      yil={yil}
      periyot={p}
      label={label}
      minYil={MIN_YIL}
      maxYil={MAX_YIL}
      satirlar={satirlar}
    />
  )
}