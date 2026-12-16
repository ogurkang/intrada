import { anketKisaAdDogrula, anketKodTemizle } from '@/lib/anket'

export const SMS_BELGE_KISA_AD_ACIKLAMA =
  'Kısa ad linkin sonuna yazılır. Yalnızca küçük İngilizce harf (a-z), rakam ve tire. Örnek: izin-kilavuzu'

export type SmsBelgeDurum = 'yayinda' | 'durduruldu'

export type SmsBelgeSatir = {
  id: string
  baslik: string
  kod: string
  dosya_adi: string
  mime_type: string
  durum: SmsBelgeDurum
  created_at: string
}

export type SmsBelgeLinkSecenek = {
  id: string
  baslik: string
  kod: string
}

export function smsBelgeKodTemizle(ham: string): string {
  return anketKodTemizle(ham)
}

export function smsBelgeKisaAdDogrula(ham: string): { hata: string } | { kod: string } {
  return anketKisaAdDogrula(ham)
}

export function smsBelgeDurumEtiket(durum: string): string {
  return durum === 'yayinda' ? 'Yayında' : 'Durduruldu'
}
