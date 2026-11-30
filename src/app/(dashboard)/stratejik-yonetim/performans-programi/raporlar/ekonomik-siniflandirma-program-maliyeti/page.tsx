import { createClient } from '@/lib/supabase/server'
import PpEkoProgramMaliyetClient from '@/components/stratejik/PpEkoProgramMaliyetClient'
import { ppEkoProgramMaliyetRaporYili } from '@/lib/pp-eko-program-maliyet-rapor'

export default async function EkonomikSiniflandirmaProgramMaliyetiPage({
  searchParams,
}: {
  searchParams: Promise<{ y?: string }>
}) {
  const sp = await searchParams
  const y = Number.parseInt(sp.y ?? '', 10)
  const supabase = await createClient()
  const rapor = await ppEkoProgramMaliyetRaporYili(supabase, Number.isFinite(y) ? y : null)
  return <PpEkoProgramMaliyetClient key={rapor.yil} rapor={rapor} />
}
