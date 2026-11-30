import { createClient } from '@/lib/supabase/server'
import PpProgramGeneliMaliyetClient from '@/components/stratejik/PpProgramGeneliMaliyetClient'
import { ppProgramGeneliMaliyetRaporYili } from '@/lib/pp-program-geneli-maliyet-rapor'

export default async function ProgramGeneliMaliyetPage({
  searchParams,
}: {
  searchParams: Promise<{ y?: string }>
}) {
  const sp = await searchParams
  const y = Number.parseInt(sp.y ?? '', 10)
  const supabase = await createClient()
  const rapor = await ppProgramGeneliMaliyetRaporYili(supabase, Number.isFinite(y) ? y : null)
  return <PpProgramGeneliMaliyetClient key={rapor.yil} rapor={rapor} />
}
