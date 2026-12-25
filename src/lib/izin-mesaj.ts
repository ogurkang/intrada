/** Yıllık izin günü kalan hakkı aştığında gösterilen uyarı. */
export const IZIN_HAKKI_YETERSIZ_MESAJ = 'İzin Hakkı istenilen izin süresini karşılamıyor.'

export const IZIN_BAKIYE_OKUNAMADI_MESAJ =
  'İzin hakkı bilgisi okunamadığı için işlem gerçekleştirilmedi. Lütfen sistem yöneticinize başvurunuz.'
export const IZIN_KAYIT_HATA_MESAJ =
  'İzin kaydedilemedi. Lütfen tekrar deneyiniz; sorun sürerse sistem yöneticinize başvurunuz.'
export const IZIN_BAKIYE_GUNCELLENEMEDI_MESAJ =
  'İzin hakkı güncellenemedi. Lütfen sistem yöneticinize başvurunuz.'

export const IZIN_ALTYAPI_EKSIK_MESAJ =
  'İzin hakkı veritabanı altyapısı doğrulanamadığı için işlem gerçekleştirilmedi. Hiçbir kayıt değiştirilmedi. Lütfen sistem yöneticinize başvurunuz.'

export const IZIN_KAYNAK_OKUNAMADI_MESAJ =
  'İzin işlemi için gerekli bilgiler okunamadığı için işlem gerçekleştirilmedi. Lütfen tekrar deneyiniz.'

/** Belirgin popup ile gösterilmesi gereken izin mesajları. */
export function izinUyariMesajiMi(mesaj: string): boolean {
  return [
    IZIN_HAKKI_YETERSIZ_MESAJ,
    IZIN_BAKIYE_OKUNAMADI_MESAJ,
    IZIN_KAYIT_HATA_MESAJ,
    IZIN_BAKIYE_GUNCELLENEMEDI_MESAJ,
    IZIN_ALTYAPI_EKSIK_MESAJ,
    IZIN_KAYNAK_OKUNAMADI_MESAJ,
  ].some(m => mesaj.includes(m))
}
