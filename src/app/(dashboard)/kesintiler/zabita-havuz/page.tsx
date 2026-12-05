import { createClient } from '@/lib/supabase/server'
import ZabitaHavuzuClient from '@/components/kesintiler/ZabitaHavuzuClient'
import { ayyZabitaHavuzSatirlari } from '@/lib/ayy-zabita-havuz'

export default async function ZabitaHavuzuPage() {
  const supabase = await createClient()
  const satirlar = await ayyZabitaHavuzSatirlari(supabase)

  return <ZabitaHavuzuClient satirlar={satirlar} closeAfterSave />
}