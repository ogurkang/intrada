import { bildirimKayitErisimVar, bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import { createClient } from '@/lib/supabase/server'
import MalYeniClient from '@/components/bildirim/MalYeniClient'
import { listMemurPersonelForMal } from '@/lib/bildirim-personel'
import {
  fetchMalBildirimFormInitial,
  malBildirimKopyalaInitial,
} from '@/lib/mal-bildirim-detail-load'
import { parseMalBildirimRouteParam } from '@/lib/mal-bildirim-route'
import { malBildirimEkle } from '../actions'
import { getAppAccess } from '@/lib/app-access'
import { notFound } from 'next/navigation'
interface Props {
  searchParams: Promise<{ kopyala?: string }>
}

export default async function MalYeniPage({ searchParams }: Props) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)
  if (!bildirimYoneticiMi(access) && access.mode !== 'kullanici') notFound()
  const kullaniciKendiSicil = access.mode === 'kullanici' ? access.sicilNo.trim() : undefined
  if (access.mode === 'kullanici' && !kullaniciKendiSicil) notFound()

  const sp = await searchParams
  const kopyalaParam = sp.kopyala?.trim()
  let kopyalaInitial = undefined
  if (kopyalaParam) {
    const parsed = parseMalBildirimRouteParam(kopyalaParam)
    if (parsed.ok) {
      const kaynak = await fetchMalBildirimFormInitial(supabase, parsed)
      if (kaynak && bildirimKayitErisimVar(access, kaynak.sicil_no)) {
        kopyalaInitial = malBildirimKopyalaInitial(kaynak)
      }
    }
  }

  const memurlarHam = await listMemurPersonelForMal(supabase)
  const memurlar = kullaniciKendiSicil
    ? memurlarHam.filter(p => p.sicil_no === kullaniciKendiSicil)
    : memurlarHam

  return (
    <MalYeniClient
      memurlar={memurlar}
      onKaydet={malBildirimEkle}
      kullaniciKendiSicil={kullaniciKendiSicil}
      kopyalaInitial={kopyalaInitial}
    />
  )
}
