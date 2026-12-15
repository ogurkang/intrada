import { createClient } from '@/lib/supabase/server'
import MudurlukBirimFormClient from '@/components/tanimlar/MudurlukBirimFormClient'
import { mudurlukBirimMudurlukSecenekleriYukle } from '@/lib/tanim-mudurluk-birim-yukle'

export const dynamic = 'force-dynamic'

export default async function MudurlukBirimEklePage() {
  const supabase = await createClient()
  const mudurlukler = await mudurlukBirimMudurlukSecenekleriYukle(supabase)

  return <MudurlukBirimFormClient mod="ekle" mudurlukler={mudurlukler} />
}
