import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import MudurlukBirimFormClient from '@/components/tanimlar/MudurlukBirimFormClient'
import { mudurlukBirimMudurlukSecenekleriYukle } from '@/lib/tanim-mudurluk-birim-yukle'

export const dynamic = 'force-dynamic'

export default async function MudurlukBirimGoruntulePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: idHam } = await params
  const id = Number(idHam)
  if (!Number.isFinite(id) || id <= 0) notFound()

  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any

  const [{ data: birim }, mudurlukler, { data: yerLink }] = await Promise.all([
    sb
      .from('tanim_mudurluk_birim')
      .select('id, birim_adi, mudurluk_id')
      .eq('id', id)
      .maybeSingle(),
    mudurlukBirimMudurlukSecenekleriYukle(supabase),
    sb.from('tanim_mudurluk_birim_yerleske').select('yerleske_adresi_id').eq('birim_id', id),
  ])

  if (!birim) notFound()

  return (
    <MudurlukBirimFormClient
      mod="goruntule"
      mudurlukler={mudurlukler}
      kayitId={id}
      baslangic={{
        birim_adi: String(birim.birim_adi),
        mudurluk_id: Number(birim.mudurluk_id),
        yerleske_adresi_idler: (yerLink ?? []).map(
          (r: { yerleske_adresi_id: number }) => Number(r.yerleske_adresi_id),
        ),
      }}
      saltOkunur
    />
  )
}
