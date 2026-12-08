import {
  BILDIRIM_MAKAM,
  bildirimTarihFormat,
} from '@/lib/bildirim-belge-ortak'
import { trNormalize } from '@/lib/turkce-search'

export const KIMLIK_KARTI_TALEP_MAKAM = BILDIRIM_MAKAM
export const KIMLIK_KARTI_TALEP_BIRIM = '(Basın Yayın ve Halkla İlişkiler Müdürlüğü)'

export function kimlikKartiTalepTarihFormat(d: Date = new Date()): string {
  return bildirimTarihFormat(d)
}

function mudurlukBelgede(mudurluk: string): string {
  const ad = mudurluk.trim()
  if (!ad) return 'Belediyenizde'
  const n = trNormalize(ad)
  if (n.includes('mudurlugu') || n.endsWith('mudurluk')) return `${ad}'nde`
  return `${ad} Müdürlüğü'nde`
}

export function kimlikKartiTalepMetinOlustur(p: {
  sicil_no: string
  unvan: string
  mudurluk: string
}): string {
  const sicil = String(p.sicil_no ?? '').trim()
  const unvan = String(p.unvan ?? '').trim()
  const mud = mudurlukBelgede(p.mudurluk)

  return (
    `Kurumunuzda ${sicil} sicil numarası ile ${unvan} olarak ${mud} çalışmaktayım. ` +
    `Kurumunuzun tarafıma teslim etmiş olduğu Personel Kimlik Kartımı kaybettim. ` +
    `Yenisinin hazırlanarak tarafıma teslim edilmesi hususunda gereğini arz ederim.`
  )
}

export interface KimlikKartiTalepBelgeAlanlari {
  tarih: string
  ad_soyad: string
  tckn: string
  sicil_no: string
  unvan: string
  mudurluk: string
  metin: string
}

export function kimlikKartiTalepBelgeAlanlari(
  p: {
    sicil_no?: string | null
    ad_soyad: string
    tckn?: string | null
    unvan: string
    mudurluk: string
  },
  tarih: string = kimlikKartiTalepTarihFormat(),
): KimlikKartiTalepBelgeAlanlari {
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
    metin: kimlikKartiTalepMetinOlustur({ sicil_no, unvan, mudurluk }),
  }
}
