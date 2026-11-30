import { createClient } from '@/lib/supabase/server'
import PpProgramGeneliEkoClient from '@/components/stratejik/PpProgramGeneliEkoClient'
import { ppProgramGeneliEkoRaporYili } from '@/lib/pp-program-geneli-eko-rapor'

export default async function ProgramGeneliEkonomikSiniflandirmaPage({
  searchParams,
}: {
  searchParams: Promise<{ y?: string }>
}) {
  const sp = await searchParams
  const y = Number.parseInt(sp.y ?? '', 10)
  const supabase = await createClient()
  const rapor = await ppProgramGeneliEkoRaporYili(supabase, Number.isFinite(y) ? y : null)
  return <PpProgramGeneliEkoClient key={rapor.yil} rapor={rapor} />
}
