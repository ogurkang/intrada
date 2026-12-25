import { requireBildirimAdminSayfa } from '@/lib/bildirim-erisim'
import { createClient } from '@/lib/supabase/server'
import { filterOutGodmodeCalisan } from '@/lib/godmode-calisan'
import { personelAktifMi, sonAyrilisHaritasiOlustur } from '@/lib/personel-ayrilis'
import { fetchAllCalisan, fetchAllPaged } from '@/lib/supabase-sayfala'
import GorevlendirmeBildirimClient from '@/components/bildirim/GorevlendirmeBildirimClient'
export default async function GorevlendirmeBildirimPage() {
  await requireBildirimAdminSayfa()
  const supabase = await createClient()
  const [{ data: calisanRaw }, { data: phRaw }] = await Promise.all([
    fetchAllCalisan<{
      sicil_no: string
      public_id: string
      ad_soyad: string
      tckn: string | null
      gorev_yeri: string | null
      gorev_turu: string | null
      gorev_durumu: string | null
    }>(supabase, 'sicil_no, public_id, ad_soyad, tckn, gorev_yeri, gorev_turu, gorev_durumu'),
    fetchAllPaged<{ sicil_no: string; ayrilis_tarihi: string | null; ayrilis_nedeni: string | null }>((from, to) =>
      supabase
        .from('personel_hareketleri')
        .select('sicil_no, ayrilis_tarihi, ayrilis_nedeni')
        .order('yururluk_tarihi', { ascending: false })
        .range(from, to),
    ),
  ])

  const sonAyrilis = sonAyrilisHaritasiOlustur(phRaw ?? [])
  const data = filterOutGodmodeCalisan(calisanRaw ?? [])
    .filter(c => personelAktifMi(sonAyrilis.get(c.sicil_no)))
    .map(c => ({
      sicil_no: c.sicil_no,
      public_id: c.public_id,
      ad_soyad: c.ad_soyad,
      tckn: c.tckn ?? null,
      gorev_yeri: c.gorev_yeri ?? null,
      gorev_turu: c.gorev_turu ?? null,
      gorev_durumu: c.gorev_durumu ?? null,
    }))
    .sort((a, b) => a.ad_soyad.localeCompare(b.ad_soyad, 'tr'))

  return <GorevlendirmeBildirimClient data={data} />
}