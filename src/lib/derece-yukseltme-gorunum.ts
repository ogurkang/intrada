import {
  gunToYag,
  hedefKadroEtiket,
  hedefOgrenimBandi,
  gerekenHizmetGun,
  type HedefKadro,
  type HesapSonuc,
  type OgrenimKayit,
} from '@/lib/derece-yukseltme-68b'

const HEDEFLER: HedefKadro[] = ['derece_1_2', 'derece_3_4']

export function yagMetin(gun: number): string {
  const y = gunToYag(gun)
  return `${y.yil} yıl ${y.ay} ay ${y.gun} gün (${y.toplamGun} gün)`
}

export type HedefSartSatir = {
  sira: number
  degerlendirilen: string
  askerlik: string
  gereken: string
  eksik: string
  aciklama: string
}

export type DegerlendirmeSatir = {
  sira: number
  kalem: string
  sure: string
  aciklama: string
}

function sartSatiri(toplamGun: number, gerekenGun: number) {
  const saglaniyor = toplamGun + 1e-9 >= gerekenGun
  const eksikGun = Math.max(0, gerekenGun - toplamGun)
  return {
    saglaniyor,
    gerekenEtiket: yagMetin(gerekenGun),
    eksikEtiket: saglaniyor ? '—' : yagMetin(eksikGun),
    aciklama: saglaniyor ? 'Hizmet süresi şartı sağlanıyor.' : 'Hizmet süresi şartı sağlanmıyor.',
  }
}

/**
 * Öğrenime göre bant süzülür:
 * - lisans+ → yalnız «4 yıl ve üzeri»
 * - önlisans → yalnız «4 yıldan az»
 * Lisans+ ve 8 ≤ toplam < 10 yıl: 3–4 sağlanır, 1–2 eksik süreyle sağlanmaz.
 */
export function hedefSartSatirlari(
  sonuc: HesapSonuc,
  askerlikEtiket: string,
  ogrenimler: OgrenimKayit[] = [],
): HedefSartSatir[] {
  const band = hedefOgrenimBandi(ogrenimler)
  const satirlar: HedefSartSatir[] = []
  const deger = yagMetin(sonuc.toplamGun)
  let sira = 1
  for (const h of HEDEFLER) {
    for (const dortYil of [false, true] as const) {
      if (band === 'dort_yil_uzeri' && !dortYil) continue
      if (band === 'dort_yil_az' && dortYil) continue
      const s = sartSatiri(sonuc.toplamGun, gerekenHizmetGun(h, dortYil))
      const ogrenimEtiket = dortYil
        ? '4 yıl ve üzeri yükseköğrenim'
        : '4 yıldan az yükseköğrenim'
      const aciklamaBase = `${ogrenimEtiket} — ${hedefKadroEtiket(h)}. ${s.aciklama}`
      satirlar.push({
        sira: sira++,
        degerlendirilen: deger,
        askerlik: askerlikEtiket,
        gereken: s.gerekenEtiket,
        eksik: s.eksikEtiket,
        aciklama: s.saglaniyor
          ? aciklamaBase
          : `${aciklamaBase} Eksik hizmet süresi: ${s.eksikEtiket}.`,
      })
    }
  }
  return satirlar
}

export function degerlendirmeSatirlari(
  sonuc: HesapSonuc,
  /** askerlikGun 0 iken gösterilecek yedek süre metni (Hitap vb.) */
  askerlikSureEtiket?: string,
): DegerlendirmeSatir[] {
  const askerlikSure =
    sonuc.askerlikGun > 0
      ? yagMetin(sonuc.askerlikGun)
      : String(askerlikSureEtiket ?? '').trim() || '—'
  return [
    {
      sira: 1,
      kalem: 'Kamu (çakışmasız)',
      sure: yagMetin(sonuc.kamuGun),
      aciklama: '4/4 oranında değerlendirilir',
    },
    {
      sira: 2,
      kalem: 'Özel (ham)',
      sure: yagMetin(sonuc.ozelHamGun),
      aciklama: 'Oran öncesi süre',
    },
    {
      sira: 3,
      kalem: 'Özel (3/4 sonrası)',
      sure: yagMetin(sonuc.ozelOranliGun),
      aciklama: sonuc.ozelTavanKesildi
        ? '6 yıl sınırına tabi (2.160 gün tavanı uygulandı)'
        : '6 yıl sınırına tabi',
    },
    {
      sira: 4,
      kalem: 'Askerlik (hesaba dahil)',
      sure: askerlikSure,
      aciklama: 'Kamu ile birlikte 4/4',
    },
    {
      sira: 5,
      kalem: 'Toplam hesaplanan süre',
      sure: yagMetin(sonuc.toplamGun),
      aciklama: 'Kamu + özel (oranlı, tavanlı) + askerlik',
    },
  ]
}
