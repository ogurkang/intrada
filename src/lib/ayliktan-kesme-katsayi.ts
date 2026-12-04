import { donemEtiketi, katsayiMetin, memurKatsayiDonemi } from '@/lib/memur-katsayi'

const guncel = memurKatsayiDonemi()

/** Bugünün dönemine ait katsayılar (kaynak: `src/lib/memur-katsayi.ts`). Ekranda değiştirilebilir. */
export const AYLIKTAN_KESME_KATSAYI = {
  donem: donemEtiketi(guncel),
  kaynak: guncel.kaynak,
  url: guncel.url ?? 'https://www.hmb.gov.tr',
  maas: katsayiMetin(guncel.aylik),
  tabanAylik: katsayiMetin(guncel.taban),
  yanOdeme: katsayiMetin(guncel.yanOdeme),
  tabloGuncelDegil: guncel.tabloGuncelDegil,
} as const

/** 657 md. 43: 1/4 derece göstergesi 1500 + en yüksek ek gösterge 8000. ÖHT ve ek ödeme tabanı. */
export const EN_YUKSEK_DEVLET_MEMURU_GOSTERGE = 9500

/** 7456 sayılı Kanun: seyyanen ilave ödeme = bu gösterge × aylık katsayı. */
export const SEYYANEN_ILAVE_GOSTERGE = 15965

/** Yerel yönetim toplu sözleşmesi: sosyal denge aylık tavanı, en yüksek devlet memuru aylığının bu yüzdesi. */
export const SDS_TAVAN_YUZDE = 120
