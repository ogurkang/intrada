import { tatilYapisiHesapla, type TatilYapisi } from '@/lib/tatil-yapisi'

export type TatilEnsureKaynak = {
  tatil_adi: string
  tatil_turu: string | null
  tatil_yapisi: TatilYapisi | string | null
  tatil_baslangici: string
  tatil_bitisi: string
  durum: boolean | null
}

function yilDegeri(iso: string): number | null {
  const y = Number.parseInt(String(iso ?? '').slice(0, 4), 10)
  return Number.isFinite(y) ? y : null
}

function mmDd(iso: string): string {
  return String(iso ?? '').slice(5, 10)
}

function yilKaydir(iso: string, hedefYil: number): string {
  const md = mmDd(iso)
  if (!/^\d{2}-\d{2}$/.test(md)) return `${hedefYil}-01-01`
  return `${hedefYil}-${md}`
}

function sabitMi(t: TatilEnsureKaynak): boolean {
  const yapisi =
    (t.tatil_yapisi as TatilYapisi | null) ?? tatilYapisiHesapla(t.tatil_adi, t.tatil_turu)
  return yapisi === 'Sabit Tatil'
}

/** Aynı isim + ay-gün → hedef yılda zaten var sayılır. */
export function sabitTatilAnahtar(adi: string, baslangicIso: string): string {
  return `${String(adi).trim().toLocaleLowerCase('tr-TR')}|${mmDd(baslangicIso)}`
}

/**
 * Kaynak yıldaki aktif Sabit Tatil kayıtlarını hedef yıla tarih kaydırarak üretir.
 * Yıllık (dini) tatiller kopyalanmaz. Hedefte aynı anahtar varsa atlanır.
 */
export function sabitTatilInsertSatirlari(
  tumKayitlar: TatilEnsureKaynak[],
  hedefYil: number,
): Array<{
  tatil_adi: string
  tatil_turu: string | null
  tatil_yapisi: 'Sabit Tatil'
  tatil_baslangici: string
  tatil_bitisi: string
  durum: boolean
}> {
  const sabitler = tumKayitlar.filter(t => sabitMi(t) && t.durum !== false)
  if (sabitler.length === 0) return []

  const hedefAnahtarlar = new Set(
    sabitler
      .filter(t => yilDegeri(t.tatil_baslangici) === hedefYil)
      .map(t => sabitTatilAnahtar(t.tatil_adi, t.tatil_baslangici)),
  )

  const yillar = Array.from(
    new Set(
      sabitler
        .map(t => yilDegeri(t.tatil_baslangici))
        .filter((y): y is number => y != null && y !== hedefYil),
    ),
  ).sort((a, b) => a - b)

  const kaynakYil =
    [...yillar].filter(y => y < hedefYil).pop() ??
    [...yillar].filter(y => y > hedefYil).shift() ??
    null
  if (kaynakYil == null) return []

  const kaynak = sabitler.filter(t => yilDegeri(t.tatil_baslangici) === kaynakYil)
  const gorulen = new Set<string>()
  const out: Array<{
    tatil_adi: string
    tatil_turu: string | null
    tatil_yapisi: 'Sabit Tatil'
    tatil_baslangici: string
    tatil_bitisi: string
    durum: boolean
  }> = []

  for (const k of kaynak) {
    const key = sabitTatilAnahtar(k.tatil_adi, k.tatil_baslangici)
    if (hedefAnahtarlar.has(key) || gorulen.has(key)) continue
    gorulen.add(key)
    const bas = yilKaydir(k.tatil_baslangici, hedefYil)
    let bit = yilKaydir(k.tatil_bitisi, hedefYil)
    if (bit < bas) bit = bas
    out.push({
      tatil_adi: k.tatil_adi,
      tatil_turu: k.tatil_turu,
      tatil_yapisi: 'Sabit Tatil',
      tatil_baslangici: bas,
      tatil_bitisi: bit,
      durum: true,
    })
  }

  return out
}
