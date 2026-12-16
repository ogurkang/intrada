import { createClient } from '@/lib/supabase/server'
import AyliksizIzinDonusFormClient from '@/components/bildirim/AyliksizIzinDonusFormClient'
import { getAppAccess } from '@/lib/app-access'
import {
  getBildirimFormPersonel,
  listBildirimFormPersonel,
  type BildirimFormPersonel,
} from '@/lib/bildirim-form-personel'
import { ayliksizIzinDonusEkle } from '../actions'

export default async function AyliksizIzinDonusYeniPage() {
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
      <AyliksizIzinDonusFormClient
        personeller={personeller}
        sabitSicil={sicil}
        onKaydet={ayliksizIzinDonusEkle}
      />
    )
  }

  const personeller = await listBildirimFormPersonel(supabase)
  return <AyliksizIzinDonusFormClient personeller={personeller} onKaydet={ayliksizIzinDonusEkle} />
}
