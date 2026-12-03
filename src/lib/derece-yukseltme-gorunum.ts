import {
  gunToYag,
  hedefKadroEtiket,
  gerekenHizmetGun,
  type HedefKadro,
  type HesapSonuc,
} from '@/lib/derece-yukseltme-68b'

const HEDEFLER: HedefKadro[] = ['derece_1_2', 'derece_3_4']

export function yagMetin(gun: number): string {
  const y = gunToYag(gun)
  return `${y.yil} yıl ${y.ay} ay ${y.gun} gün`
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

export function hedefSartSatirlari(sonuc: HesapSonuc, askerlikEtiket: string): HedefSartSatir[] {
  const satirlar: HedefSartSatir[] = []
  const deger = yagMetin(sonuc.toplamGun)
  let sira = 1
  for (const h of HEDEFLER) {
    for (const dortYil of [false, true] as const) {
      const s = sartSatiri(sonuc.toplamGun, gerekenHizmetGun(h, dortYil))
      const ogrenimEtiket = dortYil
        ? '4 yıl ve üzeri yükseköğrenim'
        : '4 yıldan az yükseköğrenim'
      satirlar.push({
        sira: sira++,
        degerlendirilen: deger,
        askerlik: askerlikEtiket,
        gereken: s.gerekenEtiket,
        eksik: s.eksikEtiket,
        aciklama: `${ogrenimEtiket} — ${hedefKadroEtiket(h)}. ${s.aciklama}`,
      })
    }
  }
  return satirlar
}

export function degerlendirmeSatirlari(sonuc: HesapSonuc): DegerlendirmeSatir[] {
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
      sure: sonuc.askerlikGun > 0 ? yagMetin(sonuc.askerlikGun) : '—',
      aciklama: 'Kamu ile birlikte 4/4',
    },
    {
      sira: 5,
      kalem: 'Toplam hesaplanan süre',
      sure: yagMetin(sonuc.toplamGun),
      aciklama: 'Kamu + özel (oranlı, tavanlı)',
    },
  ]
}
