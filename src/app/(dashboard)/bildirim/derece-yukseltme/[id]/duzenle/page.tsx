import { requireBildirimAdminSayfa } from '@/lib/bildirim-erisim'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import DereceYukseltmeFormClient from '@/components/bildirim/DereceYukseltmeFormClient'
import { listMemurPersonelForMal } from '@/lib/bildirim-personel'
import type { HedefKadro, HizmetTuru, OgrenimKayit } from '@/lib/derece-yukseltme-68b'
export default async function DereceYukseltmeDuzenlePage({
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
    .select('id, sicil_no, hedef_kadro, aciklama, calisan(ad_soyad)')
    .eq('id', id)
    .maybeSingle()
  if (!hesap) notFound()

  const [{ data: hizmetler }, memurlar, { data: ogrenimler }, { data: calisanAsk }, { data: ozet }] =
    await Promise.all([
      supabase
        .from('derece_yukseltme_hizmet')
        .select('*')
        .eq('hesap_id', id)
        .order('sira_no'),
      listMemurPersonelForMal(supabase),
      supabase
        .from('calisan_ogrenim')
        .select('ogrenim_turu, mezuniyet_tarihi, mezuniyet_yili, okul_adi, bolum')
        .eq('sicil_no', hesap.sicil_no),
      supabase
        .from('calisan')
        .select(
          'askerlik_durumu, askerlik_baslama_tarihi, askerlik_terhis_tarihi, hizmet_suresi_yil, hizmet_suresi_ay, hizmet_suresi_gun',
        )
        .eq('sicil_no', hesap.sicil_no)
        .maybeSingle(),
      supabase
        .from('personel_kadro_ozet')
        .select('sicil_no, kadro_mudurlugu, gorev_mudurlugu')
        .eq('sicil_no', hesap.sicil_no)
        .limit(1)
        .maybeSingle(),
    ])

  const mudurluk = ozet?.gorev_mudurlugu || ozet?.kadro_mudurlugu || null
  const calisan = hesap.calisan as { ad_soyad: string | null } | null
  const personeller = memurlar.map(p => ({
    sicil_no: p.sicil_no,
    ad_soyad: p.ad_soyad,
    mudurluk: p.sicil_no === hesap.sicil_no ? mudurluk : null,
  }))
  const ogrenimKayit: OgrenimKayit[] = (ogrenimler ?? []).map(o => ({
    ogrenim_turu: o.ogrenim_turu,
    mezuniyet_tarihi: o.mezuniyet_tarihi,
    mezuniyet_yili: o.mezuniyet_yili,
    okul_adi: o.okul_adi,
    bolum: o.bolum,
  }))

  return (
    <div className="w-full p-4 md:p-6">
      <DereceYukseltmeFormClient
        mode="duzenle"
        hesapId={hesap.id}
        personeller={personeller}
        personelOnizlemeBySicil={{
          [hesap.sicil_no]: {
            ogrenimler: ogrenimKayit,
            askerlik_durumu: calisanAsk?.askerlik_durumu ?? null,
            askerlik_baslama: calisanAsk?.askerlik_baslama_tarihi ?? null,
            askerlik_terhis: calisanAsk?.askerlik_terhis_tarihi ?? null,
            mudurluk,
            kidem_yil: calisanAsk?.hizmet_suresi_yil ?? 0,
            kidem_ay: calisanAsk?.hizmet_suresi_ay ?? 0,
            kidem_gun: calisanAsk?.hizmet_suresi_gun ?? 0,
          },
        }}
        baslangic={{
          sicil_no: hesap.sicil_no,
          ad_soyad: calisan?.ad_soyad ?? hesap.sicil_no,
          hedef_kadro: hesap.hedef_kadro as HedefKadro,
          aciklama: hesap.aciklama ?? '',
          satirlar: (hizmetler ?? []).map(h => ({
            sira_no: h.sira_no,
            hizmet_turu: h.hizmet_turu as HizmetTuru,
            ise_giris_tarihi: h.ise_giris_tarihi,
            isten_cikis_tarihi: h.isten_cikis_tarihi,
            aciklama: h.aciklama,
            elle_giris: Boolean((h as { elle_giris?: boolean }).elle_giris),
            pgs_gun: (h as { pgs_gun?: number | null }).pgs_gun ?? null,
          })),
        }}
      />
    </div>
  )
}
