import KarsilastirmaClient from '@/components/hesaplama/KarsilastirmaClient'
import { createClient } from '@/lib/supabase/server'
import { listMemurPersonelForMal } from '@/lib/bildirim-personel'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export default async function HesaplamaKarsilastirmaPage() {
  const supabase = await createClient()
  const personeller = await listMemurPersonelForMal(supabase)
  return <KarsilastirmaClient personeller={personeller} />
}
