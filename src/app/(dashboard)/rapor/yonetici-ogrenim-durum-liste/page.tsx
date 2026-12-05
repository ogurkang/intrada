import YoneticiOgrenimDurumListeClient from '@/components/rapor/YoneticiOgrenimDurumListeClient'
import { fetchAllCalisanOgrenim, fetchAllKadroHareketleri } from '@/lib/supabase-sayfala'
import { createClient } from '@/lib/supabase/server'
import { yoneticiOgrenimDurumListeSatirlari } from '@/lib/rapor-yonetici-ogrenim-durum-liste'

export default async function YoneticiOgrenimDurumListePage() {
  const supabase = await createClient()
  const D = new Date().toISOString().slice(0, 10)

  const [{ data: calisanRaw, error }, { data: kadroRaw }, { data: ogrenimRaw }] = await Promise.all([
    supabase.from('calisan').select('sicil_no, ad_soyad'),
    fetchAllKadroHareketleri(
      supabase,
      'asil, vekil, statu, kadro_unvani, gorev_unvani, kuruma_giris_tarihi, memuriyet_tarihi, ayrilis_tarihi, durumu',
    ),
    fetchAllCalisanOgrenim(
      supabase,
      'sicil_no, ogrenim_turu, okul_adi, bolum, mezuniyet_tarihi, meslegi, varsayilan, yok_akademik_birim(adi)',
    ),
  ])

  const satirlar = yoneticiOgrenimDurumListeSatirlari({
    D,
    calisanlar: calisanRaw ?? [],
    kadroRows: kadroRaw ?? [],
    ogrenimRows: ogrenimRaw ?? [],
  })

  return <YoneticiOgrenimDurumListeClient satirlar={satirlar} hata={error?.message} />
}