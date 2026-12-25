import { bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import SaglikTaramasiListeClient, { type SaglikTaramasiListeKayit } from '@/components/bildirim/SaglikTaramasiListeClient'
import { saglikTaramasiSil } from './actions'

export default async function SaglikTaramasiPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)
  const kullaniciSicil =
    !bildirimYoneticiMi(access) && access.mode === 'kullanici' ? (access.sicilNo.trim() || '__yok__') : null

  let q = supabase
    .from('saglik_taramasi_bildirimleri')
    .select('id, sicil_no, ad_soyad, tckn, rapor_tarihi')
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
    .limit(300)

  if (kullaniciSicil) q = q.eq('sicil_no', kullaniciSicil)
  if (!bildirimYoneticiMi(access) && access.mode !== 'kullanici') {
    q = q.eq('sicil_no', '__yok__')
  }

  const { data: kayitlarRaw, error } = await q

  const kayitlar: SaglikTaramasiListeKayit[] = ((kayitlarRaw ?? []) as SaglikTaramasiListeKayit[]).map(k => ({
    id: k.id,
    sicil_no: k.sicil_no,
    ad_soyad: k.ad_soyad,
    tckn: k.tckn ?? null,
    rapor_tarihi: k.rapor_tarihi ?? null,
  }))

  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'saglik_taramasi_bildirimleri',
    kayitlar.map(k => String(k.id)),
  )

  const tabloHatasi = error
    ? 'Sağlık taraması tablosu henüz yok. supabase/migrations/20261207173000_saglik_taramasi_kontrol_formu.sql dosyasını çalıştırın.'
    : null

  return (
    <div className="space-y-6">
      <SaglikTaramasiListeClient
        kayitlar={kayitlar}
        auditLoglarByRefId={auditLoglarByRefId}
        yeniKayitGoster
        adminMi={bildirimYoneticiMi(access)}
        onSil={saglikTaramasiSil}
        tabloHatasi={tabloHatasi}
      />
    </div>
  )
}
