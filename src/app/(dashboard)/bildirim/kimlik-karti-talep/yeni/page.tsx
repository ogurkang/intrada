import { createClient } from '@/lib/supabase/server'
import KimlikKartiTalepFormClient from '@/components/bildirim/KimlikKartiTalepFormClient'
import { getAppAccess } from '@/lib/app-access'
import {
  getBildirimFormPersonel,
  listBildirimFormPersonel,
  type BildirimFormPersonel,
} from '@/lib/bildirim-form-personel'
import { kimlikKartiTalepEkle } from '../actions'

export default async function KimlikKartiTalepYeniPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = user ? await getAppAccess(supabase, user.id) : { mode: 'full' as const }

  if (access.mode === 'kullanici') {
    const sicil = access.sicilNo.trim()
    const kendi = await getBildirimFormPersonel(supabase, sicil)
    const personeller: BildirimFormPersonel[] = kendi ? [kendi] : []
    return (
      <KimlikKartiTalepFormClient
        personeller={personeller}
        sabitSicil={sicil}
        onKaydet={kimlikKartiTalepEkle}
      />
    )
  }

  const personeller = await listBildirimFormPersonel(supabase)
  return <KimlikKartiTalepFormClient personeller={personeller} onKaydet={kimlikKartiTalepEkle} />
}
