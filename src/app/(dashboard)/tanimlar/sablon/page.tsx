import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import SablonSayfaClient from '@/components/tanimlar/SablonSayfaClient'

export default async function SablonSayfaPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) notFound()
  const erisim = await getAppAccess(supabase, user.id)
  if (erisim.mode !== 'full' && erisim.mode !== 'admin') notFound()
  return <SablonSayfaClient />
}
