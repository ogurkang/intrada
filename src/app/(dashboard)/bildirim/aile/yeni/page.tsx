import { bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import AileYeniClient from '@/components/bildirim/AileYeniClient'
import { aileKaydet } from '../actions'
import { getAppAccess } from '@/lib/app-access'
export default async function AileYeniPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)
  if (!bildirimYoneticiMi(access) && access.mode !== 'kullanici') notFound()

  const sicilSaltOkunur = access.mode === 'kullanici' ? access.sicilNo.trim() : undefined
  if (access.mode === 'kullanici' && !sicilSaltOkunur) notFound()

  let personeller: { sicil_no: string; ad_soyad: string }[] = []
  if (access.mode === 'kullanici' && sicilSaltOkunur) {
    const { data: kendi } = await supabase
      .from('calisan')
      .select('sicil_no, ad_soyad')
      .eq('sicil_no', sicilSaltOkunur)
      .maybeSingle()
    personeller = kendi
      ? [{ sicil_no: kendi.sicil_no, ad_soyad: kendi.ad_soyad ?? kendi.sicil_no }]
      : [{ sicil_no: sicilSaltOkunur, ad_soyad: sicilSaltOkunur }]
  } else {
    const { data: calisanlar } = await supabase
      .from('calisan')
      .select('sicil_no, ad_soyad')
      .order('ad_soyad', { ascending: true })
    personeller = (calisanlar ?? []).map(c => ({
      sicil_no: c.sicil_no,
      ad_soyad: c.ad_soyad ?? c.sicil_no,
    }))
  }

  return (
    <AileYeniClient
      personeller={personeller}
      onKaydet={aileKaydet}
      sicilSaltOkunur={sicilSaltOkunur}
    />
  )
}
