import { bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import SaglikTaramasiFormClient from '@/components/bildirim/SaglikTaramasiFormClient'
import { getAppAccess } from '@/lib/app-access'
import {
  getBildirimFormPersonel,
  listBildirimFormPersonel,
  type BildirimFormPersonel,
} from '@/lib/bildirim-form-personel'
import { bosSaglikTaramasiForm } from '@/lib/saglik-taramasi'
import { saglikTaramasiPersonelDoldur } from '@/lib/saglik-taramasi-on-doldur'
import { saglikTaramasiEkle } from '../actions'

export default async function SaglikTaramasiYeniPage() {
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
    const baslangic = (await saglikTaramasiPersonelDoldur(supabase, sicil)) ?? bosSaglikTaramasiForm()
    return (
      <SaglikTaramasiFormClient
        personeller={personeller}
        sabitSicil={sicil}
        baslangic={baslangic}
        onKaydet={saglikTaramasiEkle}
      />
    )
  }

  const personeller = await listBildirimFormPersonel(supabase)
  return (
    <SaglikTaramasiFormClient
      personeller={personeller}
      baslangic={bosSaglikTaramasiForm()}
      onKaydet={saglikTaramasiEkle}
    />
  )
}
