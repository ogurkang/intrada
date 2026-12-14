import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { listMemurPersonelForMal } from '@/lib/bildirim-personel'
import KarsilastirmaClient from '@/components/hesaplama/KarsilastirmaClient'
import type { KarsilastirmaSnapshot } from '../actions'
import { karsilastirmaUnvanListesi } from '../actions'
import type { KarsilastirmaSatir, KarsilastirmaSonucMeta } from '@/lib/hesaplama-karsilastirma'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export default async function HesaplamaKarsilastirmaDetayPage({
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
  const { data: kayit, error } = await sb
    .from('hesaplama_karsilastirma_kayit')
    .select('id, ad')
    .eq('id', id)
    .maybeSingle()

  if (error || !kayit) notFound()

  const [{ data: satirRows }, personeller, unvanRes] = await Promise.all([
    sb
      .from('hesaplama_karsilastirma_satir')
      .select('sicil_no, ad_soyad, snapshot, created_at')
      .eq('kayit_id', id)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true }),
    listMemurPersonelForMal(supabase),
    karsilastirmaUnvanListesi(),
  ])

  const satirlar: KarsilastirmaSatir[] = []
  let meta: KarsilastirmaSonucMeta | null = null
  for (const row of (satirRows ?? []) as Array<{
    sicil_no: string
    snapshot: KarsilastirmaSnapshot | null
  }>) {
    const snap = row.snapshot
    if (!snap?.satir) continue
    satirlar.push(snap.satir)
    if (!meta && snap.meta) meta = snap.meta
  }
  satirlar.sort((a, b) => {
    const ad = (a.ad_soyad ?? '').localeCompare(b.ad_soyad ?? '', 'tr')
    if (ad !== 0) return ad
    return a.sicil_no.localeCompare(b.sicil_no, 'tr')
  })

  return (
    <KarsilastirmaClient
      key={`${kayit.id}-${satirlar.length}`}
      kayitId={kayit.id}
      kayitAd={String(kayit.ad)}
      personeller={personeller}
      unvanlar={unvanRes.unvanlar ?? []}
      initialSatirlar={satirlar}
      initialMeta={meta}
    />
  )
}
