import TehlikeliSinifMudurlukListesiClient, {
  type TehlikeliSinifMudurlukSatir,
} from '@/components/rapor/TehlikeliSinifMudurlukListesiClient'
import { createClient } from '@/lib/supabase/server'
import {
  fetchMudurlukYerleskeKonumTanimlari,
  mudurlukKonumMetniHaritasi,
} from '@/lib/mudurluk-konum'
import { parseRaporPeriyot, type TehlikeSinifi } from '@/lib/rapor-tehlike-sinifi'

const MIN_YIL = 2000
const MAX_YIL = 2035

function normMud(v: string | null | undefined): string {
  return String(v ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr-TR')
}

export default async function TehlikeliSinifMudurlukListesiPage({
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
  const [{ data: mudRaw }, konumTanimlar] = await Promise.all([
    supabase.from('tanim_mudurluk').select('mudurluk_adi, tehlike_sinifi').eq('aktif', true),
    fetchMudurlukYerleskeKonumTanimlari(supabase),
  ])
  const konumByMud = mudurlukKonumMetniHaritasi(konumTanimlar)

  const tehlikeSira: Record<TehlikeSinifi, number> = {
    'Az Tehlikeli': 1,
    Tehlikeli: 2,
    'Çok Tehlikeli': 3,
  }
  const satirlar: TehlikeliSinifMudurlukSatir[] = (mudRaw ?? [])
    .map(r => ({
      mudurluk: r.mudurluk_adi,
      tehlike_sinifi: ((r.tehlike_sinifi as TehlikeSinifi) ?? 'Az Tehlikeli') as TehlikeSinifi,
      konum: konumByMud.get(normMud(r.mudurluk_adi)) ?? '—',
    }))
    .sort(
      (a, b) =>
        tehlikeSira[a.tehlike_sinifi] - tehlikeSira[b.tehlike_sinifi] ||
        a.mudurluk.localeCompare(b.mudurluk, 'tr'),
    )

  return (
    <TehlikeliSinifMudurlukListesiClient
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