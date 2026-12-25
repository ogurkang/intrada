import { requireBildirimAdminSayfa } from '@/lib/bildirim-erisim'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import DereceYukseltmeGoruntuleClient from '@/components/bildirim/DereceYukseltmeGoruntuleClient'
import {
  hesapla68B,
  type HedefKadro,
  type HizmetTuru,
} from '@/lib/derece-yukseltme-68b'
export default async function DereceYukseltmeDetayPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: idStr } = await params
  const id = Number(idStr)
  if (!Number.isFinite(id) || id < 1) notFound()
  await requireBildirimAdminSayfa()

  const supabase = await createClient()
  const { data: hesap } = await supabase
    .from('derece_yukseltme_hesap')
    .select('id, sicil_no, hedef_kadro')
    .eq('id', id)
    .maybeSingle()
  if (!hesap) notFound()

  const [{ data: hizmetler }, { data: calisan }, { data: ogrenimler }, { data: ozet }] =
    await Promise.all([
      supabase
        .from('derece_yukseltme_hizmet')
        .select('*')
        .eq('hesap_id', id)
        .order('sira_no'),
      supabase
        .from('calisan')
        .select(
          'ad_soyad, askerlik_durumu, askerlik_baslama_tarihi, askerlik_terhis_tarihi, hizmet_suresi_yil, hizmet_suresi_ay, hizmet_suresi_gun',
        )
        .eq('sicil_no', hesap.sicil_no)
        .maybeSingle(),
      supabase
        .from('calisan_ogrenim')
        .select('ogrenim_turu, mezuniyet_tarihi, mezuniyet_yili, okul_adi, bolum')
        .eq('sicil_no', hesap.sicil_no),
      supabase
        .from('personel_kadro_ozet')
        .select('kadro_mudurlugu, gorev_mudurlugu')
        .eq('sicil_no', hesap.sicil_no)
        .limit(1)
        .maybeSingle(),
    ])

  const ogrenimKayit = ogrenimler ?? []
  const sonuc = hesapla68B({
    donemler: (hizmetler ?? []).map(h => ({
      sira_no: h.sira_no,
      hizmet_turu: h.hizmet_turu as HizmetTuru,
      ise_giris_tarihi: h.ise_giris_tarihi,
      isten_cikis_tarihi: h.isten_cikis_tarihi,
      aciklama: h.aciklama,
      elle_giris: Boolean((h as { elle_giris?: boolean }).elle_giris),
      pgs_gun: (h as { pgs_gun?: number | null }).pgs_gun ?? null,
    })),
    ogrenimler: ogrenimKayit,
    hedefKadro: hesap.hedef_kadro as HedefKadro,
    askerlikBaslama: calisan?.askerlik_baslama_tarihi,
    askerlikTerhis: calisan?.askerlik_terhis_tarihi,
  })

  return (
    <div className="w-full p-4 md:p-6">
      <DereceYukseltmeGoruntuleClient
        hesapId={hesap.id}
        sicil_no={hesap.sicil_no}
        ad_soyad={calisan?.ad_soyad ?? hesap.sicil_no}
        mudurluk={ozet?.gorev_mudurlugu || ozet?.kadro_mudurlugu || null}
        askerlik_durumu={calisan?.askerlik_durumu ?? null}
        askerlik_baslama={calisan?.askerlik_baslama_tarihi ?? null}
        askerlik_terhis={calisan?.askerlik_terhis_tarihi ?? null}
        kidemYil={calisan?.hizmet_suresi_yil ?? 0}
        kidemAy={calisan?.hizmet_suresi_ay ?? 0}
        kidemGun={calisan?.hizmet_suresi_gun ?? 0}
        ogrenimler={ogrenimKayit}
        sonuc={sonuc}
      />
    </div>
  )
}
