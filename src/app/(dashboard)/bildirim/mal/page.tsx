import { bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import { createClient } from '@/lib/supabase/server'
import MalClient, { type MalBildirimi } from '@/components/bildirim/MalClient'
import { malBildirimSil } from './actions'
import { getAppAccess } from '@/lib/app-access'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'

export default async function MalPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)

  let q = supabase
    .from('mal_bildirimi')
    .select('id, public_id, sicil_no, beyan_turu, onay_tarihi, son_net_maas, kayit_zamani, calisan(ad_soyad)')
  if (!bildirimYoneticiMi(access) && access.mode === 'kullanici') {
    q = q.eq('sicil_no', access.sicilNo.trim() || '__yok__')
  } else if (!bildirimYoneticiMi(access)) {
    q = q.eq('sicil_no', '__yok__')
  }
  const { data: raw } = await q.order('kayit_zamani', { ascending: false })

  const kayitlar: MalBildirimi[] = (raw ?? []).map(r => ({
    id:           r.id,
    public_id:    r.public_id,
    sicil_no:     r.sicil_no,
    ad_soyad:     (r.calisan as { ad_soyad: string | null } | null)?.ad_soyad ?? null,
    beyan_turu:   r.beyan_turu,
    onay_tarihi:  r.onay_tarihi,
    son_net_maas: r.son_net_maas,
    kayit_zamani: r.kayit_zamani,
  }))

  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'mal_bildirimi',
    kayitlar.map(k => String(k.id)),
  )

  return (
    <MalClient
      kayitlar={kayitlar}
      onSil={malBildirimSil}
      kullaniciModu={access.mode === 'kullanici'}
      auditLoglarByRefId={auditLoglarByRefId}
    />
  )
}
