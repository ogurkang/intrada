/**
 * Memur katsayıları — tek kaynak.
 * Hazine ve Maliye Bakanlığı her yarıyıl (1 Ocak, 1 Temmuz) mali ve sosyal haklar genelgesi yayımlar.
 * Yeni genelge geldiğinde listenin başına bir satır eklenir; başka dosyaya katsayı yazılmaz.
 */

export type MemurKatsayiDonem = {
  /** Dönem başlangıcı (ISO). */
  baslangic: string
  /** Dönem bitişi (ISO, dahil). */
  bitis: string
  /** 657 md. 154: gösterge, ek gösterge ve kıdem aylığı göstergesine uygulanır. */
  aylik: number
  /** Memuriyet taban aylığı göstergesine (1000) uygulanır. */
  taban: number
  /** İş güçlüğü, iş riski, temininde güçlük, mali sorumluluk zamlarına uygulanır. */
  yanOdeme: number
  kaynak: string
  url?: string
}

/** Yeni → eski. */
export const MEMUR_KATSAYI_DONEMLERI: readonly MemurKatsayiDonem[] = [
  {
    baslangic: '2026-07-01',
    bitis: '2026-12-31',
    aylik: 1.575512,
    taban: 25.794915,
    yanOdeme: 0.499649,
    kaynak: 'Hazine ve Maliye Bakanlığı, 2026 Yılı Temmuz Ayına Ait Mali ve Sosyal Haklara İlişkin Genelge',
    url: 'https://www.hmb.gov.tr/duyuru/2026-yili-temmuz-ayina-ait-mali-ve-sosyal-haklara-iliskin-genelge',
  },
  {
    baslangic: '2026-01-01',
    bitis: '2026-06-30',
    aylik: 1.387871,
    taban: 22.722793,
    yanOdeme: 0.440141,
    kaynak: 'Hazine ve Maliye Bakanlığı, Mali ve Sosyal Haklar Genelgesi (Sıra No: 1), 06.01.2026',
  },
  {
    baslangic: '2025-07-01',
    bitis: '2025-12-31',
    aylik: 1.170211,
    taban: 18.316014,
    yanOdeme: 0.371113,
    kaynak: 'Hazine ve Maliye Bakanlığı, Mali ve Sosyal Haklar Genelgesi (Sıra No: 5), 07.07.2025',
  },
  {
    baslangic: '2025-01-01',
    bitis: '2025-06-30',
    aylik: 1.012556,
    taban: 15.848415,
    yanOdeme: 0.321115,
    kaynak: 'Hazine ve Maliye Bakanlığı, Mali ve Sosyal Haklar Genelgesi (Sıra No: 1), 06.01.2025',
  },
] as const

function bugunIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

/**
 * Tarihe ait dönem. Tarih tablodaki son dönemden sonraysa en yeni dönem döner
 * ve `tabloGuncelDegil` true olur (yeni genelge henüz girilmemiş demektir).
 */
export function memurKatsayiDonemi(tarihIso?: string | null): MemurKatsayiDonem & {
  tabloGuncelDegil: boolean
} {
  const t = String(tarihIso ?? '').slice(0, 10) || bugunIso()
  const bulunan = MEMUR_KATSAYI_DONEMLERI.find(d => t >= d.baslangic && t <= d.bitis)
  if (bulunan) return { ...bulunan, tabloGuncelDegil: false }
  const enYeni = MEMUR_KATSAYI_DONEMLERI[0]!
  if (t > enYeni.bitis) return { ...enYeni, tabloGuncelDegil: true }
  const enEski = MEMUR_KATSAYI_DONEMLERI[MEMUR_KATSAYI_DONEMLERI.length - 1]!
  return { ...enEski, tabloGuncelDegil: true }
}

/** 1,575512 biçimi (ekran girişleri virgüllü metin bekler). */
export function katsayiMetin(n: number): string {
  return n.toFixed(6).replace('.', ',')
}

function trTarih(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const aylar = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
  return `${d} ${aylar[(m ?? 1) - 1]} ${y}`
}

export function donemEtiketi(d: Pick<MemurKatsayiDonem, 'baslangic' | 'bitis'>): string {
  return `${trTarih(d.baslangic)} – ${trTarih(d.bitis)}`
}
