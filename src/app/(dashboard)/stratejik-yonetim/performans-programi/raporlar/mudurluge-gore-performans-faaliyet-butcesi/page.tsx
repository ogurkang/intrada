import { createClient } from '@/lib/supabase/server'
import PpMudurlukPfButceClient from '@/components/stratejik/PpMudurlukPfButceClient'
import { ppMudurlukPfButceRaporYili } from '@/lib/pp-mudurluk-pf-butce-rapor'

export default async function MudurlugeGorePfButcePage({
  searchParams,
}: {
  searchParams: Promise<{ y?: string }>
}) {
  const sp = await searchParams
  const y = Number.parseInt(sp.y ?? '', 10)
  const supabase = await createClient()
  const rapor = await ppMudurlukPfButceRaporYili(supabase, Number.isFinite(y) ? y : null)
  return <PpMudurlukPfButceClient key={rapor.yil} rapor={rapor} />
}
