import { bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import PasaportListeClient, {
  type PasaportListeKayit,
} from '@/components/bildirim/PasaportListeClient'

export default async function PasaportIslemleriPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)
  const kullaniciSicil =
    !bildirimYoneticiMi(access) && access.mode === 'kullanici' ? (access.sicilNo.trim() || '__yok__') : null

  let q = supabase
    .from('pasaport_islemleri')
    .select('id, sicil_no, ad_soyad, unvan, mudurluk, personel_durum, created_at')
    .order('created_at', { ascending: false })
    .limit(300)

  if (kullaniciSicil) q = q.eq('sicil_no', kullaniciSicil)
  if (!bildirimYoneticiMi(access) && access.mode !== 'kullanici') {
    q = q.eq('sicil_no', '__yok__')
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: kayitlarRaw } = await (q as any)

  const kayitlar: PasaportListeKayit[] = (
    (kayitlarRaw ?? []) as Array<{
      id: number
      sicil_no: string | null
      ad_soyad: string
      mudurluk: string | null
      unvan: string | null
      personel_durum: string | null
    }>
  ).map(k => ({
    id: k.id,
    sicil_no: k.sicil_no ?? null,
    ad_soyad: k.ad_soyad,
    mudurluk: k.mudurluk,
    unvan: k.unvan,
    personel_durum: k.personel_durum === 'ayrilan' ? 'ayrilan' : 'calisan',
  }))

  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'pasaport_islemleri',
    kayitlar.map(k => String(k.id)),
  )

  return (
    <PasaportListeClient
      kayitlar={kayitlar}
      auditLoglarByRefId={auditLoglarByRefId}
      yeniKayitGoster
    />
  )
}