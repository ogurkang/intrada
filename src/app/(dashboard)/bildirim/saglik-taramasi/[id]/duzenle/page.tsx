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
import { saglikTaramasiFormOku } from '@/lib/saglik-taramasi'
import { saglikTaramasiGuncelle } from '../../actions'

interface Props {
  params: Promise<{ id: string }>
}

export default async function SaglikTaramasiDuzenlePage({ params }: Props) {
  const { id: idStr } = await params
  const id = parseInt(idStr, 10)
  if (!Number.isFinite(id)) notFound()

  const supabase = await createClient()
  const { data: kayit } = await supabase
    .from('saglik_taramasi_bildirimleri')
    .select('id, sicil_no, form_json')
    .eq('id', id)
    .maybeSingle()

  if (!kayit) notFound()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)

  if (!bildirimYoneticiMi(access)) {
    if (access.mode !== 'kullanici') notFound()
    if (String(access.sicilNo).trim() !== String(kayit.sicil_no ?? '').trim()) notFound()
  }

  const kendi = await getBildirimFormPersonel(supabase, String(kayit.sicil_no))
  const personeller: BildirimFormPersonel[] =
    access.mode === 'kullanici'
      ? kendi ? [kendi] : []
      : await listBildirimFormPersonel(supabase)

  async function onKaydet(fd: FormData) {
    'use server'
    return saglikTaramasiGuncelle(id, fd)
  }

  return (
    <SaglikTaramasiFormClient
      personeller={personeller}
      sabitSicil={String(kayit.sicil_no)}
      baslangic={saglikTaramasiFormOku(kayit.form_json)}
      kayitId={id}
      onKaydet={onKaydet}
    />
  )
}
