import { bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import MehilIzniListeClient, { type MehilIzniListeKayit } from '@/components/bildirim/MehilIzniListeClient'

export default async function MehilIzniPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)
  const kullaniciSicil =
    !bildirimYoneticiMi(access) && access.mode === 'kullanici' ? (access.sicilNo.trim() || '__yok__') : null

  let q = supabase
    .from('mehil_izni_bildirimleri')
    .select(
      'id, sicil_no, ad_soyad, tckn, geldigi_kurum, nakil_tarihi, mehil_baslangic_tarihi, mehil_bitis_tarihi',
    )
    .order('created_at', { ascending: false })
    .limit(300)

  if (kullaniciSicil) q = q.eq('sicil_no', kullaniciSicil)
  if (!bildirimYoneticiMi(access) && access.mode !== 'kullanici') {
    q = q.eq('sicil_no', '__yok__')
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: kayitlarRaw } = await (q as any)

  const kayitlar: MehilIzniListeKayit[] = ((kayitlarRaw ?? []) as MehilIzniListeKayit[]).map(k => ({
    id: k.id,
    sicil_no: k.sicil_no,
    ad_soyad: k.ad_soyad,
    tckn: k.tckn ?? null,
    geldigi_kurum: k.geldigi_kurum,
    nakil_tarihi: k.nakil_tarihi,
    mehil_baslangic_tarihi: k.mehil_baslangic_tarihi,
    mehil_bitis_tarihi: k.mehil_bitis_tarihi,
  }))

  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'mehil_izni_bildirimleri',
    kayitlar.map(k => String(k.id)),
  )

  return (
    <MehilIzniListeClient
      kayitlar={kayitlar}
      auditLoglarByRefId={auditLoglarByRefId}
      yeniKayitGoster
    />
  )
}