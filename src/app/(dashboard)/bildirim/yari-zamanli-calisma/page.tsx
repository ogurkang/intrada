import { bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import YariZamanliCalismaListeClient, {
  type YzcListeKayit,
} from '@/components/bildirim/YariZamanliCalismaListeClient'
import { yariZamanliCalismaSil } from './actions'

export default async function YariZamanliCalismaPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)
  const adminMi = bildirimYoneticiMi(access)
  const kullaniciSicil =
    !adminMi && access.mode === 'kullanici' ? (access.sicilNo.trim() || '__yok__') : null

  let q = supabase
    .from('yari_zamanli_calisma_bildirimleri')
    .select(
      'id, sicil_no, ad_soyad, tckn, unvan, mudurluk, cocuk_dogum_tarihi, yari_zamanli_baslangic_tarihi, normal_zamanli_donus_tarihi',
    )
    .order('created_at', { ascending: false })
    .limit(300)

  if (kullaniciSicil) q = q.eq('sicil_no', kullaniciSicil)
  if (!bildirimYoneticiMi(access) && access.mode !== 'kullanici') {
    q = q.eq('sicil_no', '__yok__')
  }

  const { data: kayitlarRaw } = await q

  const kayitlar: YzcListeKayit[] = ((kayitlarRaw ?? []) as YzcListeKayit[]).map(k => ({
    id: k.id,
    sicil_no: k.sicil_no,
    ad_soyad: k.ad_soyad,
    tckn: k.tckn ?? null,
    unvan: k.unvan,
    mudurluk: k.mudurluk,
    cocuk_dogum_tarihi: k.cocuk_dogum_tarihi,
    yari_zamanli_baslangic_tarihi: k.yari_zamanli_baslangic_tarihi,
    normal_zamanli_donus_tarihi: k.normal_zamanli_donus_tarihi,
  }))

  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'yari_zamanli_calisma_bildirimleri',
    kayitlar.map(k => String(k.id)),
  )

  return (
    <div className="space-y-6">
      <YariZamanliCalismaListeClient
        kayitlar={kayitlar}
        auditLoglarByRefId={auditLoglarByRefId}
        adminMi={adminMi}
        onSil={adminMi ? yariZamanliCalismaSil : undefined}
        yeniKayitGoster
      />
    </div>
  )
}