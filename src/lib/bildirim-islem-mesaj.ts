/** Kullanıcıya gösterilen genel işlem sonucu. Teknik ayrıntı içermez. */
export const BILDIRIM_ISLEM_TAMAMLANAMADI_BASLIK = 'İşlem Tamamlanamadı'
export const BILDIRIM_ISLEM_TAMAMLANAMADI_METIN =
  'İşleminiz gerçekleştirilememiştir.\n\nLütfen İnsan Kaynakları ve Eğitim Müdürlüğüne başvurunuz.'

export type BildirimIslemTamamlanamadiSonuc = {
  hata: string
  islemTamamlanamadi: true
}

export function bildirimIslemTamamlanamadi(): BildirimIslemTamamlanamadiSonuc {
  return {
    hata: 'İşleminiz gerçekleştirilememiştir.',
    islemTamamlanamadi: true,
  }
}

export function bildirimIslemTamamlanamadiMi(
  sonuc: { hata?: string; islemTamamlanamadi?: boolean } | null | undefined,
): boolean {
  return Boolean(sonuc?.islemTamamlanamadi)
}
