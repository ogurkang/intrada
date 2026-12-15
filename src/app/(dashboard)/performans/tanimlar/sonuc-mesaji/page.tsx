import { createClient } from '@/lib/supabase/server'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import { performansSonucMesajPersonelAdaylari } from '@/lib/performans-sonuc-mesaj-alici'
import PerformansSonucMesajiClient from '@/components/performans/PerformansSonucMesajiClient'

const VARSAYILAN_METIN =
  'Sayın {ad_soyad}, {hedef} değerlendirmesi tamamlanmıştır. Değerlendirme Formuna ait Müdürlüğünüzce yapılacak işlemleri tamamlayabilirsiniz.'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export default async function PerformansSonucMesajiPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = user ? await getAppAccess(supabase, user.id) : null
  const isAdmin = access ? isAdminLike(access) : false

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any

  const [{ data: sms }, { data: aliciRows }, tumSatirlar] = await Promise.all([
    db.from('performans_sms_ayar').select('ik_tamamlanma_metin').eq('id', 1).maybeSingle(),
    db
      .from('performans_sonuc_mesaj_alici')
      .select('sicil_no, sira_no')
      .order('sira_no', { ascending: true })
      .order('sicil_no', { ascending: true }),
    performansSonucMesajPersonelAdaylari(supabase),
  ])

  const seciliSiciller = ((aliciRows ?? []) as Array<{ sicil_no: string }>)
    .map(r => String(r.sicil_no ?? '').trim())
    .filter(Boolean)

  return (
    <PerformansSonucMesajiClient
      smsMetin={sms?.ik_tamamlanma_metin?.trim() || VARSAYILAN_METIN}
      tumSatirlar={tumSatirlar}
      seciliSiciller={seciliSiciller}
      isAdmin={isAdmin}
    />
  )
}
