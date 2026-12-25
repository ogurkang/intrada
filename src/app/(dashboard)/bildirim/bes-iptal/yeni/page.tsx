import { bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import BesIptalFormClient from '@/components/bildirim/BesIptalFormClient'
import { getAppAccess } from '@/lib/app-access'
import {
  getBildirimFormPersonel,
  listBildirimFormPersonel,
  type BildirimFormPersonel,
} from '@/lib/bildirim-form-personel'
import { besIptalEkle } from '../../calisma-belgesi/actions'

export default async function BesIptalYeniPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)
  if (!bildirimYoneticiMi(access) && access.mode !== 'kullanici') notFound()
  if (access.mode === 'kullanici' && !access.sicilNo.trim()) notFound()

  if (access.mode === 'kullanici') {
    const sicil = access.sicilNo.trim()
    const kendi = await getBildirimFormPersonel(supabase, sicil)
    const personeller: BildirimFormPersonel[] = kendi ? [kendi] : []
    return (
      <BesIptalFormClient personeller={personeller} sabitSicil={sicil} onKaydet={besIptalEkle} />
    )
  }

  const personeller = await listBildirimFormPersonel(supabase)
  return <BesIptalFormClient personeller={personeller} onKaydet={besIptalEkle} />
}
