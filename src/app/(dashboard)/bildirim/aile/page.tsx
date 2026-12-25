import { bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import { createClient } from '@/lib/supabase/server'
import AileClient, { type AileBilgisi, type Cocuk } from '@/components/bildirim/AileClient'
import { aileSil } from './actions'
import { getAppAccess } from '@/lib/app-access'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'

export default async function AilePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)

  let q = supabase.from('aile_bildirimi').select('*, calisan(ad_soyad)')
  if (!bildirimYoneticiMi(access) && access.mode === 'kullanici') {
    q = q.eq('sicil_no', access.sicilNo.trim() || '__yok__')
  } else if (!bildirimYoneticiMi(access)) {
    q = q.eq('sicil_no', '__yok__')
  }
  const { data: raw } = await q.order('sicil_no', { ascending: true })

  const kayitlar: AileBilgisi[] = (raw ?? [])
    .map(r => ({
    id:            r.id,
    sicil_no:      r.sicil_no,
    ad_soyad:      (r.calisan as { ad_soyad: string | null } | null)?.ad_soyad ?? null,
    medeni_hal:    r.medeni_hal,
    esin_ad_soyad: r.esin_ad_soyad,
    esin_tckn:     r.esin_tckn,
    is_durumu:     r.is_durumu,
    gelir_durumu:  r.gelir_durumu,
    cocuklar_json: Array.isArray(r.cocuklar_json) ? (r.cocuklar_json as unknown as Cocuk[]) : [],
    kayit_zamani:  r.kayit_zamani,
  }))
    .sort((a, b) => String(a.sicil_no).localeCompare(String(b.sicil_no), undefined, { numeric: true }))

  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'aile_bildirimi',
    kayitlar.map(k => k.sicil_no),
  )

  return (
    <AileClient
      kayitlar={kayitlar}
      onSil={aileSil}
      kullaniciModu={access.mode === 'kullanici'}
      auditLoglarByRefId={auditLoglarByRefId}
    />
  )
}
