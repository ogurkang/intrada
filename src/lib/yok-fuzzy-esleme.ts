import { trNormalize } from '@/lib/turkce-search'
import { atlasDuzeyFiltre, lisansustuMu, programDuzeyUyumluMu, type AtlasKatalogModu } from '@/lib/yok-duzey'
import { uniAliasSkor } from '@/lib/yok-uni-alias'

/** Serbest okul/bölüm → YÖK üniversite/program fuzzy eşleme. */

export type YokUniRef = { id: number; adi: string }
export type YokProgramRef = {
  id: number
  adi: string
  duzey: string | null
  universite_id: number
  akademik_birim_id: number | null
  ogrenim_suresi_yil: number | null
  birim_adi?: string | null
}

export type YokFuzzyGuven = 'yuksek' | 'orta' | 'dusuk' | 'yok'

export type YokFuzzyOneri = {
  universite_id: number
  universite_adi: string
  universite_skor: number
  program_id: number | null
  program_adi: string | null
  akademik_birim_id: number | null
  akademik_birim_adi: string | null
  program_skor: number
  ogrenim_suresi_yil: number | null
  guven: YokFuzzyGuven
  toplam_skor: number
}

const STOP = /\b(universitesi|universite|uni|fakultesi|fakulte|meslek|yuksekokulu|yuksekokul|myo|enstitusu|enstitu|bolumu|bolum|programi|program|burslu|ucretli|ingilizce|turkce|uzaktan|ogretim|i\.?\s*o\.?|ikinci)\b/g

export function yokMetinNorm(input: string | null | undefined): string {
  return trNormalize(input)
    .replace(STOP, ' ')
    .replace(/[()[\]{}.,;:'"/\\_+-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tokenler(s: string): string[] {
  return yokMetinNorm(s)
    .split(' ')
    .filter(t => t.length >= 2)
}

function jaccard(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0
  const A = new Set(a)
  const B = new Set(b)
  let inter = 0
  for (const t of A) if (B.has(t)) inter++
  const union = A.size + B.size - inter
  return union ? inter / union : 0
}

function kapsama(query: string, cand: string): number {
  const q = yokMetinNorm(query)
  const c = yokMetinNorm(cand)
  if (!q || !c) return 0
  if (q === c) return 1
  if (c.includes(q) || q.includes(c)) return 0.92
  const qt = tokenler(q)
  const ct = tokenler(c)
  if (!qt.length) return 0
  let hit = 0
  for (const t of qt) if (ct.some(x => x === t || x.includes(t) || t.includes(x))) hit++
  return hit / qt.length
}

export function skorMetin(query: string | null | undefined, candidate: string | null | undefined): number {
  const q = String(query ?? '').trim()
  const c = String(candidate ?? '').trim()
  if (!q || !c) return 0
  const jac = jaccard(tokenler(q), tokenler(c))
  const kap = kapsama(q, c)
  return Math.max(jac * 0.55 + kap * 0.45, jac, kap * 0.9)
}

export function skorUniversite(okulSorgusu: string, universiteAdi: string): number {
  return Math.max(skorMetin(okulSorgusu, universiteAdi), uniAliasSkor(okulSorgusu, universiteAdi))
}

/** Bölüm metninden parantez / burs / dil soneklerini temizle. */
export function programAdiSade(adi: string | null | undefined): string {
  return String(adi ?? '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function guvenHesap(uniSkor: number, progSkor: number, programVar: boolean): YokFuzzyGuven {
  if (!programVar) {
    if (uniSkor >= 0.9) return 'orta'
    if (uniSkor >= 0.7) return 'dusuk'
    return 'yok'
  }
  const t = uniSkor * 0.45 + progSkor * 0.55
  if (uniSkor >= 0.85 && progSkor >= 0.8 && t >= 0.82) return 'yuksek'
  if (uniSkor >= 0.7 && progSkor >= 0.55 && t >= 0.62) return 'orta'
  if (t >= 0.45) return 'dusuk'
  return 'yok'
}

/**
 * Tek öğrenim satırı için en iyi YÖK önerileri.
 * Lisansüstü: yalnız üniversite (program Atlas’ta yok).
 */
export function yokFuzzyOnerileri(opts: {
  okul_adi: string | null | undefined
  bolum: string | null | undefined
  ogrenim_turu: string | null | undefined
  universiteler: YokUniRef[]
  programlar: YokProgramRef[]
  limit?: number
}): YokFuzzyOneri[] {
  const modu = atlasDuzeyFiltre(opts.ogrenim_turu)
  const ls = lisansustuMu(modu)
  const okul = String(opts.okul_adi ?? '').trim()
  const bolum = String(opts.bolum ?? '').trim()
  if (!okul && !bolum) return []

  // okul "Üni / Enstitü" ise ilk parça üniversite
  const okulUni = okul.includes(' / ') ? okul.split(' / ')[0]!.trim() : okul

  const uniSorgu = okulUni || okul
  const uniSkorlar = opts.universiteler
    .map(u => ({ u, skor: skorUniversite(uniSorgu, u.adi) }))
    .filter(x => x.skor >= 0.45)
    .sort((a, b) => b.skor - a.skor)
    .slice(0, 8)

  if (!uniSkorlar.length) return []

  const out: YokFuzzyOneri[] = []
  const limit = opts.limit ?? 5

  for (const { u, skor: uniSkor } of uniSkorlar) {
    if (ls || !bolum) {
      const guven = guvenHesap(uniSkor, 0, false)
      if (guven === 'yok') continue
      out.push({
        universite_id: u.id,
        universite_adi: u.adi,
        universite_skor: round2(uniSkor),
        program_id: null,
        program_adi: null,
        akademik_birim_id: null,
        akademik_birim_adi: null,
        program_skor: 0,
        ogrenim_suresi_yil: null,
        guven,
        toplam_skor: round2(uniSkor * 0.9),
      })
      continue
    }

    const progAday = opts.programlar
      .filter(p => p.universite_id === u.id)
      .filter(p => programDuzeyUyumluMu(p.duzey, modu))
      .map(p => ({
        p,
        skor: Math.max(skorMetin(bolum, p.adi), skorMetin(bolum, programAdiSade(p.adi))),
      }))
      .filter(x => x.skor >= 0.4)
      .sort((a, b) => b.skor - a.skor)
      .slice(0, 3)

    if (!progAday.length) {
      const guven = guvenHesap(uniSkor, 0, false)
      if (guven === 'yok') continue
      out.push({
        universite_id: u.id,
        universite_adi: u.adi,
        universite_skor: round2(uniSkor),
        program_id: null,
        program_adi: null,
        akademik_birim_id: null,
        akademik_birim_adi: null,
        program_skor: 0,
        ogrenim_suresi_yil: null,
        guven,
        toplam_skor: round2(uniSkor * 0.75),
      })
      continue
    }

    for (const { p, skor: progSkor } of progAday) {
      const guven = guvenHesap(uniSkor, progSkor, true)
      if (guven === 'yok') continue
      out.push({
        universite_id: u.id,
        universite_adi: u.adi,
        universite_skor: round2(uniSkor),
        program_id: p.id,
        program_adi: p.adi,
        akademik_birim_id: p.akademik_birim_id,
        akademik_birim_adi: p.birim_adi ?? null,
        program_skor: round2(progSkor),
        ogrenim_suresi_yil: p.ogrenim_suresi_yil,
        guven,
        toplam_skor: round2(uniSkor * 0.45 + progSkor * 0.55),
      })
    }
  }

  return out.sort((a, b) => b.toplam_skor - a.toplam_skor).slice(0, limit)
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export function atlasModuEtiket(modu: AtlasKatalogModu | null): string {
  if (modu === 'LISANS') return 'Lisans'
  if (modu === 'ÖNLISANS') return 'Önlisans'
  if (modu === 'YUKSEK_LISANS') return 'Yüksek Lisans'
  if (modu === 'DOKTORA') return 'Doktora'
  return '—'
}
