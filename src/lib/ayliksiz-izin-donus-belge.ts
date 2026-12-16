import {
  BILDIRIM_BIRIM,
  BILDIRIM_MAKAM,
  bildirimTarihFormat,
  bildirimTarihParse,
} from '@/lib/bildirim-belge-ortak'
import { trNormalize } from '@/lib/turkce-search'

export const AYLIKSIZ_IZIN_DONUS_MAKAM = BILDIRIM_MAKAM
export const AYLIKSIZ_IZIN_DONUS_BIRIM = BILDIRIM_BIRIM

export function ayliksizIzinDonusTarihFormat(d: Date = new Date()): string {
  return bildirimTarihFormat(d)
}

export function ayliksizIzinDonusTarihGoster(raw: string | Date | null | undefined): string {
  if (raw instanceof Date) return ayliksizIzinDonusTarihFormat(raw)
  const s = String(raw ?? '').trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = bildirimTarihParse(s)
    return d ? ayliksizIzinDonusTarihFormat(d) : s
  }
  return s
}

function mudurlukBelgede(mudurluk: string): string {
  const ad = mudurluk.trim()
  if (!ad) return 'Belediyenizde'
  const n = trNormalize(ad)
  if (n.includes('mudurlugu') || n.endsWith('mudurluk')) return `${ad}'nde`
  return `${ad} Müdürlüğü'nde`
}

export function ayliksizIzinDonusMetinOlustur(p: {
  sicil_no: string
  unvan: string
  mudurluk: string
  izin_baslangic_tarihi: string
  izin_bitis_tarihi: string
  ise_donus_tarihi: string
}): string {
  const sicil = String(p.sicil_no ?? '').trim()
  const unvan = String(p.unvan ?? '').trim()
  const mud = mudurlukBelgede(p.mudurluk)
  const bas = ayliksizIzinDonusTarihGoster(p.izin_baslangic_tarihi)
  const bit = ayliksizIzinDonusTarihGoster(p.izin_bitis_tarihi)
  const donus = ayliksizIzinDonusTarihGoster(p.ise_donus_tarihi)

  return (
    `Belediyenizde ${sicil} sicil numarası ile ${unvan} olarak ${mud} çalışmaktayım. ` +
    `657 sayılı Devlet Memurları Kanunu'nun 108. Maddesine istinaden ${bas} – ${bit} ` +
    `tarihleri arasında kullandığım aylıksız iznim sona ermiştir. ` +
    `${donus} tarihinde görevime başlamak istiyorum. Gereğini arz ederim.`
  )
}

export interface AyliksizIzinDonusBelgeAlanlari {
  tarih: string
  ad_soyad: string
  tckn: string
  sicil_no: string
  unvan: string
  mudurluk: string
  izin_baslangic_tarihi: string
  izin_bitis_tarihi: string
  ise_donus_tarihi: string
  metin: string
}

export function ayliksizIzinDonusBelgeAlanlari(
  p: {
    sicil_no?: string | null
    ad_soyad: string
    tckn?: string | null
    unvan: string
    mudurluk: string
    izin_baslangic_tarihi: string
    izin_bitis_tarihi: string
    ise_donus_tarihi: string
  },
  tarih: string = ayliksizIzinDonusTarihFormat(),
): AyliksizIzinDonusBelgeAlanlari {
  const sicil_no = String(p.sicil_no ?? '').trim()
  const unvan = String(p.unvan ?? '').trim()
  const mudurluk = String(p.mudurluk ?? '').trim()

  return {
    tarih,
    ad_soyad: String(p.ad_soyad ?? '').trim(),
    tckn: String(p.tckn ?? '').trim(),
    sicil_no,
    unvan,
    mudurluk,
    izin_baslangic_tarihi: ayliksizIzinDonusTarihGoster(p.izin_baslangic_tarihi),
    izin_bitis_tarihi: ayliksizIzinDonusTarihGoster(p.izin_bitis_tarihi),
    ise_donus_tarihi: ayliksizIzinDonusTarihGoster(p.ise_donus_tarihi),
    metin: ayliksizIzinDonusMetinOlustur({
      sicil_no,
      unvan,
      mudurluk,
      izin_baslangic_tarihi: p.izin_baslangic_tarihi,
      izin_bitis_tarihi: p.izin_bitis_tarihi,
      ise_donus_tarihi: p.ise_donus_tarihi,
    }),
  }
}
