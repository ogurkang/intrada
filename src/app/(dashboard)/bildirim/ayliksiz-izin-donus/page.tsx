import { bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import AyliksizIzinDonusListeClient, {
  type AyliksizIzinDonusListeKayit,
} from '@/components/bildirim/AyliksizIzinDonusListeClient'

export default async function AyliksizIzinDonusPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)
  const kullaniciSicil =
    !bildirimYoneticiMi(access) && access.mode === 'kullanici' ? (access.sicilNo.trim() || '__yok__') : null

  let q = supabase
    .from('ayliksiz_izin_donus_bildirimleri')
    .select(
      'id, sicil_no, ad_soyad, tckn, unvan, mudurluk, izin_baslangic_tarihi, izin_bitis_tarihi, ise_donus_tarihi',
    )
    .order('created_at', { ascending: false })
    .limit(300)

  if (kullaniciSicil) q = q.eq('sicil_no', kullaniciSicil)
  if (!bildirimYoneticiMi(access) && access.mode !== 'kullanici') {
    q = q.eq('sicil_no', '__yok__')
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: kayitlarRaw } = await (q as any)
  const kayitlar: AyliksizIzinDonusListeKayit[] = (
    (kayitlarRaw ?? []) as AyliksizIzinDonusListeKayit[]
  ).map(k => ({
    id: k.id,
    sicil_no: k.sicil_no,
    ad_soyad: k.ad_soyad,
    tckn: k.tckn ?? null,
    unvan: k.unvan,
    mudurluk: k.mudurluk,
    izin_baslangic_tarihi: k.izin_baslangic_tarihi,
    izin_bitis_tarihi: k.izin_bitis_tarihi,
    ise_donus_tarihi: k.ise_donus_tarihi,
  }))

  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'ayliksiz_izin_donus_bildirimleri',
    kayitlar.map(k => String(k.id)),
  )

  return (
    <div className="space-y-6">
      <AyliksizIzinDonusListeClient
        kayitlar={kayitlar}
        auditLoglarByRefId={auditLoglarByRefId}
        yeniKayitGoster
      />
    </div>
  )
}
