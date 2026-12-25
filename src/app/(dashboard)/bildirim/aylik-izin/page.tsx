import { bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import AylikIzinListeClient, { type AylikIzinListeKayit } from '@/components/bildirim/AylikIzinListeClient'

export default async function AylikIzinPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)
  const kullaniciSicil =
    !bildirimYoneticiMi(access) && access.mode === 'kullanici' ? (access.sicilNo.trim() || '__yok__') : null

  let q = supabase
    .from('aylik_izin_bildirimleri')
    .select('id, sicil_no, ad_soyad, tckn, unvan, mudurluk, baslangic_tarihi, bitis_tarihi')
    .order('created_at', { ascending: false })
    .limit(300)

  if (kullaniciSicil) q = q.eq('sicil_no', kullaniciSicil)
  if (!bildirimYoneticiMi(access) && access.mode !== 'kullanici') {
    q = q.eq('sicil_no', '__yok__')
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: kayitlarRaw } = await (q as any)
  const kayitlar: AylikIzinListeKayit[] = ((kayitlarRaw ?? []) as AylikIzinListeKayit[]).map(k => ({
    id: k.id,
    sicil_no: k.sicil_no,
    ad_soyad: k.ad_soyad,
    tckn: k.tckn ?? null,
    unvan: k.unvan,
    mudurluk: k.mudurluk,
    baslangic_tarihi: k.baslangic_tarihi,
    bitis_tarihi: k.bitis_tarihi,
  }))

  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'aylik_izin_bildirimleri',
    kayitlar.map(k => String(k.id)),
  )

  return (
    <div className="space-y-6">
      <AylikIzinListeClient
        kayitlar={kayitlar}
        auditLoglarByRefId={auditLoglarByRefId}
        yeniKayitGoster
      />
    </div>
  )
}