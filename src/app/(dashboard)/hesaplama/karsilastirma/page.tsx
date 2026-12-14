import KarsilastirmaClient from '@/components/hesaplama/KarsilastirmaClient'
import { createClient } from '@/lib/supabase/server'
import { listMemurPersonelForMal } from '@/lib/bildirim-personel'
import { karsilastirmaUnvanListesi } from './actions'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export default async function HesaplamaKarsilastirmaPage() {
  const supabase = await createClient()
  const [personeller, unvanRes] = await Promise.all([
    listMemurPersonelForMal(supabase),
    karsilastirmaUnvanListesi(),
  ])
  return (
    <KarsilastirmaClient personeller={personeller} unvanlar={unvanRes.unvanlar ?? []} />
  )
}
