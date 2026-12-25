import { bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import HizmetBirlestirmeFormClient from '@/components/bildirim/HizmetBirlestirmeFormClient'
import { getAppAccess } from '@/lib/app-access'
import {
  getHizmetBirlestirmePersonel,
  listHizmetBirlestirmePersonel,
  type HizmetBirlestirmePersonel,
} from '@/lib/hizmet-birlestirme-personel'
import { hizmetBirlestirmeEkle } from '../actions'

export default async function HizmetBirlestirmeYeniPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)
  if (!bildirimYoneticiMi(access) && access.mode !== 'kullanici') notFound()
  if (access.mode === 'kullanici' && !access.sicilNo.trim()) notFound()

  if (access.mode === 'kullanici') {
    const sicil = access.sicilNo.trim()
    const kendi = await getHizmetBirlestirmePersonel(supabase, sicil)
    const personeller: HizmetBirlestirmePersonel[] = kendi ? [kendi] : []
    return (
      <HizmetBirlestirmeFormClient
        mode="create"
        personeller={personeller}
        sabitSicil={sicil}
        onKaydet={hizmetBirlestirmeEkle}
        ayrilanIzinli={false}
      />
    )
  }

  const personeller = await listHizmetBirlestirmePersonel(supabase)
  return (
    <HizmetBirlestirmeFormClient
      mode="create"
      personeller={personeller}
      onKaydet={hizmetBirlestirmeEkle}
      ayrilanIzinli
    />
  )
}
