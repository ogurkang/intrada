import { bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import OkulaUyumIzniListeClient, {
  type OkulaUyumIzniListeKayit,
} from '@/components/bildirim/OkulaUyumIzniListeClient'
import { okulaUyumIzniSil } from './actions'

export default async function OkulaUyumIzniPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)
  const canDelete = bildirimYoneticiMi(access)
  const kullaniciSicil =
    !bildirimYoneticiMi(access) && access.mode === 'kullanici' ? (access.sicilNo.trim() || '__yok__') : null

  let q = supabase
    .from('okula_uyum_izni_bildirimleri')
    .select('id, sicil_no, ad_soyad, tckn, unvan, mudurluk, ogrenci_ad_soyad, baslayacagi_sinif')
    .order('created_at', { ascending: false })
    .limit(300)

  if (kullaniciSicil) q = q.eq('sicil_no', kullaniciSicil)
  if (!bildirimYoneticiMi(access) && access.mode !== 'kullanici') {
    q = q.eq('sicil_no', '__yok__')
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: kayitlarRaw } = await (q as any)
  const kayitlar: OkulaUyumIzniListeKayit[] = ((kayitlarRaw ?? []) as OkulaUyumIzniListeKayit[]).map(
    k => ({
      id: k.id,
      sicil_no: k.sicil_no,
      ad_soyad: k.ad_soyad,
      tckn: k.tckn ?? null,
      unvan: k.unvan,
      mudurluk: k.mudurluk,
      ogrenci_ad_soyad: k.ogrenci_ad_soyad,
      baslayacagi_sinif: k.baslayacagi_sinif,
    }),
  )

  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'okula_uyum_izni_bildirimleri',
    kayitlar.map(k => String(k.id)),
  )

  return (
    <div className="space-y-6">
      <OkulaUyumIzniListeClient
        kayitlar={kayitlar}
        auditLoglarByRefId={auditLoglarByRefId}
        canDelete={canDelete}
        onSil={canDelete ? okulaUyumIzniSil : undefined}
        yeniKayitGoster
      />
    </div>
  )
}