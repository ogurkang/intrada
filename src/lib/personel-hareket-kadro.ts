import type { Tables } from '@/types/database'
import type { SupabaseClient } from '@supabase/supabase-js'

type KH = Tables<'kadro_hareketleri'>
type PH = Tables<'personel_hareketleri'>

/** Kadro satırından görüntüleme için sentetik personel hareketi (form kaydı yoksa). */
export function sentetikHareketKadrodan(
  kadro: KH,
  sicil_no: string,
  kadroRol: 'asil' | 'vekil',
): PH {
  const mud = kadro.gorev_mudurlugu ?? kadro.kadro_mudurlugu ?? ''
  const unvan = kadro.gorev_unvani ?? kadro.kadro_unvani ?? ''
  const now = new Date(0).toISOString()
  return {
    id: 0,
    public_id: '',
    sicil_no,
    hareket_tipi: kadroRol === 'vekil' ? 'Vekalet' : (kadro.gelis_nedeni ?? null),
    kadro_sira_no: kadro.kadro_sira_no ?? null,
    kadro_id: kadro.id,
    kadro_rol: kadroRol,
    yururluk_tarihi: kadro.memuriyet_tarihi ?? kadro.kuruma_giris_tarihi ?? null,
    adaylik_suresi: null,
    asli_memuriyete_atanma_tarihi: kadro.memuriyet_tarihi ?? null,
    eski_gorev_yeri: kadro.geldigi_yer ?? null,
    eski_unvan: null,
    eski_sinif: null,
    eski_kadro_derecesi: null,
    eski_kha_derece: null,
    eski_kha_kademe: null,
    eski_ekea_derece: null,
    eski_ekea_kademe: null,
    eski_kidem_yili: null,
    eski_oht: null,
    eski_igz: null,
    eski_ek_odeme: null,
    eski_ek_gosterge: null,
    yeni_gorev_yeri: mud || null,
    yeni_unvan: unvan || null,
    yeni_sinif: null,
    yeni_kadro_derecesi: kadro.kadro_derecesi ?? null,
    yeni_kha_derece: null,
    yeni_kha_kademe: null,
    yeni_ekea_derece: null,
    yeni_ekea_kademe: null,
    yeni_kidem_yili: null,
    yeni_oht: null,
    yeni_igz: null,
    yeni_ek_odeme: null,
    yeni_ek_gosterge: null,
    eski_sds_orani: null,
    yeni_sds_orani: null,
    dayanak: null,
    aciklama: kadro.aciklama ?? null,
    teklif_eden: null,
    onaylayan: null,
    ise_baslama_tarihi: kadro.memuriyet_tarihi ?? null,
    ayrilis_tarihi: kadro.ayrilis_tarihi ?? null,
    ayrilis_nedeni: null,
    kayit_tarihi: null,
    kayit_no: null,
    dagitim_mudurlukleri: null,
    kayit_zamani: kadro.created_at ?? kadro.updated_at ?? now,
  }
}

/** Aktif kadroda bu sicilin seçilen ilişki tipindeki (asil/vekil) kaydı. */
export async function aktifKadroAtamasiAyniTip(
  supabase: SupabaseClient,
  sicil_no: string,
  rol: 'asil' | 'vekil',
): Promise<{ kadro_id: number; kadro_rol: 'asil' | 'vekil' } | null> {
  const sicil = sicil_no.trim()
  if (!sicil) return null
  const kolon = rol === 'vekil' ? 'vekil' : 'asil'
  const { data } = await supabase
    .from('kadro_hareketleri')
    .select('id')
    .eq(kolon, sicil)
    .is('ayrilis_tarihi', null)
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle()
  const id = Number((data as { id?: number } | null)?.id ?? 0)
  if (!Number.isFinite(id) || id <= 0) return null
  return { kadro_id: id, kadro_rol: rol }
}

export function kadroRolDogrula(
  kadro: Pick<KH, 'asil' | 'vekil'>,
  sicil_no: string,
  rol: string,
): 'asil' | 'vekil' | null {
  const s = sicil_no.trim()
  if (rol === 'vekil' && (kadro.vekil ?? '').trim() === s) return 'vekil'
  if (rol === 'asil' && (kadro.asil ?? '').trim() === s) return 'asil'
  if ((kadro.vekil ?? '').trim() === s) return 'vekil'
  if ((kadro.asil ?? '').trim() === s) return 'asil'
  return null
}

/**
 * Müdürlük değişiminde kadro_hareketleri satırında hem kadro_mudurlugu
 * hem gorev_mudurlugu yeni görev yerine çekilir.
 */
export async function kadroMudurlukleriniEsitle(
  supabase: SupabaseClient,
  sicil_no: string | null | undefined,
  kadro_sira_no: string | null | undefined,
  yeni_gorev_yeri: string | null | undefined,
): Promise<{ hata?: string }> {
  if (!sicil_no || !kadro_sira_no || !yeni_gorev_yeri) return {}
  const sicil = sicil_no.trim()
  const kadroNo = kadro_sira_no.trim()
  const mudurluk = yeni_gorev_yeri.trim()
  if (!sicil || !kadroNo || !mudurluk) return {}

  const patch = {
    kadro_mudurlugu: mudurluk,
    gorev_mudurlugu: mudurluk,
  }

  const { data: byKadroNo, error: byKadroNoErr } = await supabase
    .from('kadro_hareketleri')
    .update(patch)
    .eq('kadro_sira_no', kadroNo)
    .or(`asil.eq.${sicil},vekil.eq.${sicil}`)
    .is('ayrilis_tarihi', null)
    .select('id')
  if (byKadroNoErr) return { hata: byKadroNoErr.message }
  if ((byKadroNo ?? []).length > 0) return {}

  // Kadro sıra no birebir eşleşmezse (eski/boş/format farkı), personelin aktif kadrolarını güncelle.
  const { data: byAktif, error: byAktifErr } = await supabase
    .from('kadro_hareketleri')
    .update(patch)
    .or(`asil.eq.${sicil},vekil.eq.${sicil}`)
    .is('ayrilis_tarihi', null)
    .select('id')
  if (byAktifErr) return { hata: byAktifErr.message }
  if ((byAktif ?? []).length > 0) return {}

  // Son çare: ayrılışlı eski satırlar dahil personelin tüm kadrolarında aynı sıra no varsa güncelle.
  const { data: byAll, error: byAllErr } = await supabase
    .from('kadro_hareketleri')
    .update(patch)
    .eq('kadro_sira_no', kadroNo)
    .or(`asil.eq.${sicil},vekil.eq.${sicil}`)
    .select('id')
  if (byAllErr) return { hata: byAllErr.message }
  if ((byAll ?? []).length > 0) return {}

  return {
    hata:
      'Kadro müdürlüğü güncellenemedi: personel için eşleşen kadro satırı bulunamadı. (Sicil/Kadro Sıra No kontrol edin.)',
  }
}
