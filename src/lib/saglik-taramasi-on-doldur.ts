import type { SupabaseClient } from '@supabase/supabase-js'
import { getBildirimFormPersonel } from '@/lib/bildirim-form-personel'
import { bosSaglikTaramasiForm, type SaglikTaramasiForm } from '@/lib/saglik-taramasi'
import { fetchAllKadroHareketleri } from '@/lib/supabase-sayfala'
import { kunyeIsyeriBul } from '@/lib/tanim-kunye'

function metin(v: unknown): string {
  return String(v ?? '').trim()
}

function tarihGirdi(v: unknown): string {
  const s = metin(v)
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : ''
}

function kadroUnvan(row: { gorev_unvani: string | null; kadro_unvani: string | null }): string {
  return metin(row.gorev_unvani) || metin(row.kadro_unvani)
}

function kadroMudurluk(row: { gorev_mudurlugu: string | null; kadro_mudurlugu: string | null }): string {
  return metin(row.gorev_mudurlugu) || metin(row.kadro_mudurlugu)
}

/**
 * Yaptığı iş: vekil kadro varsa o unvan, yoksa asil kadro unvanı.
 * Müdürlük de aynı kadro satırından alınır.
 */
async function kadroGorevi(
  supabase: SupabaseClient,
  sicil: string,
): Promise<{ unvan: string; mudurluk: string }> {
  const { data } = await fetchAllKadroHareketleri<{
    asil: string | null
    vekil: string | null
    gorev_unvani: string | null
    kadro_unvani: string | null
    gorev_mudurlugu: string | null
    kadro_mudurlugu: string | null
  }>(
    supabase,
    'asil, vekil, gorev_unvani, kadro_unvani, gorev_mudurlugu, kadro_mudurlugu',
    q => q.is('ayrilis_tarihi', null),
  )

  const satirlar = data ?? []
  const vekil = satirlar.find(r => metin(r.vekil) === sicil && kadroUnvan(r))
  if (vekil) return { unvan: kadroUnvan(vekil), mudurluk: kadroMudurluk(vekil) }

  const asil = satirlar.find(r => metin(r.asil) === sicil && kadroUnvan(r))
  if (asil) return { unvan: kadroUnvan(asil), mudurluk: kadroMudurluk(asil) }

  return { unvan: '', mudurluk: '' }
}

/** Personel, aile, öğrenim, kadro ve künye kaydından formun kimlik bölümünü doldurur. */
export async function saglikTaramasiPersonelDoldur(
  supabase: SupabaseClient,
  sicil: string,
): Promise<SaglikTaramasiForm | null> {
  const personel = await getBildirimFormPersonel(supabase, sicil)
  if (!personel) return null

  const form = bosSaglikTaramasiForm()
  form.ad_soyad = personel.ad_soyad
  form.tckn = metin(personel.tckn)
  form.meslek = ''
  form.yaptigi_is = ''
  form.calistigi_bolum = metin(personel.mudurluk)

  const gorev = await kadroGorevi(supabase, sicil)
  if (gorev.unvan) form.yaptigi_is = gorev.unvan
  if (gorev.mudurluk) form.calistigi_bolum = gorev.mudurluk

  const { data: calisan } = await supabase
    .from('calisan')
    .select('dogum_tarihi, dogum_yeri, cinsiyet, kan_grubu, telefon, adresi, adres_detay, gorev_yeri')
    .eq('sicil_no', sicil)
    .maybeSingle()

  if (calisan) {
    form.dogum_tarihi = tarihGirdi(calisan.dogum_tarihi)
    form.dogum_yeri = metin(calisan.dogum_yeri)
    form.cinsiyet = metin(calisan.cinsiyet)
    form.kan_grubu = metin(calisan.kan_grubu)
    form.tel = metin(calisan.telefon)
    form.ev_adresi = [metin(calisan.adresi), metin(calisan.adres_detay)].filter(Boolean).join(' ')
    if (!form.calistigi_bolum) form.calistigi_bolum = metin(calisan.gorev_yeri)
  }

  const { data: aile } = await supabase
    .from('aile_bildirimi')
    .select('medeni_hal, cocuklar_json')
    .eq('sicil_no', sicil)
    .order('kayit_zamani', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (aile) {
    form.medeni = metin(aile.medeni_hal)
    form.cocuk_sayisi = Array.isArray(aile.cocuklar_json) ? String(aile.cocuklar_json.length) : ''
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: ogrenimler } = await (supabase as any)
    .from('calisan_ogrenim')
    .select('ogrenim_turu, okul_adi, bolum, meslegi, varsayilan, aktif, mezuniyet_yili, yok_universite_id, yok_universite ( adi )')
    .eq('sicil_no', sicil)
    .eq('aktif', true)
    .order('varsayilan', { ascending: false })
    .order('mezuniyet_yili', { ascending: false })
    .limit(1)

  const ogrenim = (ogrenimler?.[0] ?? null) as {
    ogrenim_turu?: string | null
    okul_adi?: string | null
    bolum?: string | null
    meslegi?: string | null
    yok_universite?: { adi?: string | null } | { adi?: string | null }[] | null
  } | null
  if (ogrenim) {
    const yok = ogrenim.yok_universite
    const yokAd = Array.isArray(yok) ? metin(yok[0]?.adi) : metin(yok?.adi)
    const okulAdi = metin(ogrenim.okul_adi)
    // Okul adı öncelikli; YÖK üniversite adı farklıysa eklenir.
    const okulParcalari = [okulAdi]
    if (yokAd && yokAd.toLocaleLowerCase('tr-TR') !== okulAdi.toLocaleLowerCase('tr-TR')) {
      okulParcalari.push(yokAd)
    }
    const okul = okulParcalari.filter(Boolean).join(' — ')
    form.egitim = [metin(ogrenim.ogrenim_turu), okul, metin(ogrenim.bolum)].filter(Boolean).join(' / ')
    form.meslek = metin(ogrenim.meslegi)
  }

  const isyeri = await kunyeIsyeriBul(supabase, form.calistigi_bolum)
  form.isyeri_unvan = isyeri.unvan
  form.isyeri_sgk = isyeri.sgk
  form.isyeri_adres = isyeri.adres
  form.isyeri_tel = isyeri.tel
  form.isyeri_faks = isyeri.faks
  form.isyeri_eposta = isyeri.eposta

  return form
}

export const SAGLIK_SALT_OKUNUR_ALANLAR = [
  'isyeri_unvan',
  'isyeri_sgk',
  'isyeri_adres',
  'isyeri_tel',
  'isyeri_faks',
  'isyeri_eposta',
  'ad_soyad',
  'tckn',
  'dogum_yeri',
  'dogum_tarihi',
  'cinsiyet',
  'egitim',
  'medeni',
  'cocuk_sayisi',
  'ev_adresi',
  'tel',
  'meslek',
  'yaptigi_is',
  'calistigi_bolum',
  'kan_grubu',
] as const

export function saglikSaltOkunurAlanlariYaz(hedef: SaglikTaramasiForm, kaynak: SaglikTaramasiForm) {
  for (const alan of SAGLIK_SALT_OKUNUR_ALANLAR) {
    hedef[alan] = kaynak[alan]
  }
}
