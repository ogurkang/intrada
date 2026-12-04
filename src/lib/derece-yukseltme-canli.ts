import type { SupabaseClient } from '@supabase/supabase-js'
import {
  hesapla68B,
  hesapSonucToKadroAlanlari,
  type HedefKadro,
  type HizmetTuru,
} from '@/lib/derece-yukseltme-68b'

/** Personelin en güncel 68/B hesaplamasını bugüne göre yeniden hesaplar. */
export async function canliKadroDereceSuresi68B(
  supabase: SupabaseClient,
  sicil_no: string,
): Promise<{ yil: number; ay: number; gun: number; toplamEtiket: string } | null> {
  const { data: hesap } = await supabase
    .from('derece_yukseltme_hesap')
    .select('id, hedef_kadro')
    .eq('sicil_no', sicil_no)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (!hesap) return null

  const [{ data: hizmetler }, { data: ogrenimler }, { data: calisan }] = await Promise.all([
    supabase
      .from('derece_yukseltme_hizmet')
      .select('sira_no, hizmet_turu, ise_giris_tarihi, isten_cikis_tarihi, aciklama, elle_giris, pgs_gun')
      .eq('hesap_id', hesap.id)
      .order('sira_no'),
    supabase
      .from('calisan_ogrenim')
      .select('ogrenim_turu, mezuniyet_tarihi, mezuniyet_yili, okul_adi, bolum')
      .eq('sicil_no', sicil_no),
    supabase
      .from('calisan')
      .select('askerlik_baslama_tarihi, askerlik_terhis_tarihi')
      .eq('sicil_no', sicil_no)
      .maybeSingle(),
  ])

  if (!hizmetler?.length) return null

  const sonuc = hesapla68B({
    donemler: hizmetler.map(h => ({
      sira_no: h.sira_no,
      hizmet_turu: h.hizmet_turu as HizmetTuru,
      ise_giris_tarihi: h.ise_giris_tarihi,
      isten_cikis_tarihi: h.isten_cikis_tarihi,
      aciklama: h.aciklama,
      elle_giris: Boolean((h as { elle_giris?: boolean }).elle_giris),
      pgs_gun: (h as { pgs_gun?: number | null }).pgs_gun ?? null,
    })),
    ogrenimler: ogrenimler ?? [],
    hedefKadro: hesap.hedef_kadro as HedefKadro,
    askerlikBaslama: calisan?.askerlik_baslama_tarihi,
    askerlikTerhis: calisan?.askerlik_terhis_tarihi,
  })
  const alan = hesapSonucToKadroAlanlari(sonuc)
  return {
    yil: alan.kadro_derece_suresi_yil,
    ay: alan.kadro_derece_suresi_ay,
    gun: alan.kadro_derece_suresi_gun,
    toplamEtiket: sonuc.toplamEtiket,
  }
}
