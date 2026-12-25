import { bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import KimlikKartiTalepListeClient, {
  type KimlikKartiTalepListeKayit,
} from '@/components/bildirim/KimlikKartiTalepListeClient'

export default async function KimlikKartiTalepPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)
  const kullaniciSicil =
    !bildirimYoneticiMi(access) && access.mode === 'kullanici' ? (access.sicilNo.trim() || '__yok__') : null

  let q = supabase
    .from('kimlik_karti_talep_bildirimleri')
    .select('id, sicil_no, ad_soyad, tckn, unvan, mudurluk')
    .order('created_at', { ascending: false })
    .limit(300)

  if (kullaniciSicil) q = q.eq('sicil_no', kullaniciSicil)
  if (!bildirimYoneticiMi(access) && access.mode !== 'kullanici') {
    q = q.eq('sicil_no', '__yok__')
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: kayitlarRaw, error } = await (q as any)

  const kayitlar: KimlikKartiTalepListeKayit[] = ((kayitlarRaw ?? []) as KimlikKartiTalepListeKayit[]).map(
    k => ({
      id: k.id,
      sicil_no: k.sicil_no,
      ad_soyad: k.ad_soyad,
      tckn: k.tckn ?? null,
      unvan: k.unvan,
      mudurluk: k.mudurluk,
    }),
  )

  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'kimlik_karti_talep_bildirimleri',
    kayitlar.map(k => String(k.id)),
  )

  const tabloHatasi = error
    ? 'Kimlik kartı talep tablosu henüz yok. supabase/migrations/20261208143000_bildirim_kimlik_karti_talep.sql dosyasını çalıştırın.'
    : null

  return (
    <div className="space-y-6">
      <KimlikKartiTalepListeClient
        kayitlar={kayitlar}
        auditLoglarByRefId={auditLoglarByRefId}
        yeniKayitGoster
        tabloHatasi={tabloHatasi}
      />
    </div>
  )
}
