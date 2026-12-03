import { trNormalize } from '@/lib/turkce-search'

/**
 * Sık kullanılan üniversite kısaltmaları → arama anahtarları (normalize edilmiş).
 * Tam eşleşme veya anahtarların üniversite adında geçmesi skorlanır.
 */
const ALIAS_HAM: Array<{ alias: string[]; anahtar: string[] }> = [
  { alias: ['sau', 'saü', 'sakarya uni', 'sakarya unv'], anahtar: ['sakarya'] },
  { alias: ['subu'], anahtar: ['sakarya', 'uygulamali'] },
  { alias: ['odtu', 'odtü', 'metu'], anahtar: ['orta', 'dogu', 'teknik'] },
  { alias: ['itu', 'itü'], anahtar: ['istanbul', 'teknik'] },
  { alias: ['iu', 'iü', 'istanbul uni', 'istanbul unv'], anahtar: ['istanbul'] },
  { alias: ['boun', 'bogazici', 'boğaziçi'], anahtar: ['bogazici'] },
  { alias: ['hacettepe', 'hu'], anahtar: ['hacettepe'] },
  { alias: ['gazi'], anahtar: ['gazi'] },
  { alias: ['marmara'], anahtar: ['marmara'] },
  { alias: ['ytü', 'ytu', 'yildiz', 'yıldız'], anahtar: ['yildiz', 'teknik'] },
  { alias: ['anadolu', 'aof', 'açıköğretim'], anahtar: ['anadolu'] },
  { alias: ['ege'], anahtar: ['ege'] },
  { alias: ['dokuz eylul', 'deu', 'dokuzeylul'], anahtar: ['dokuz', 'eylul'] },
  { alias: ['akdeniz'], anahtar: ['akdeniz'] },
  { alias: ['uludag', 'uludağ', 'buu'], anahtar: ['uludag', 'bursa'] },
  { alias: ['selcuk', 'selçuk'], anahtar: ['selcuk'] },
  { alias: ['erciyes'], anahtar: ['erciyes'] },
  { alias: ['ktu', 'ktü', 'karadeniz teknik'], anahtar: ['karadeniz', 'teknik'] },
  { alias: ['omu', 'ondokuz mayis', 'ondokuz mayıs'], anahtar: ['ondokuz', 'mayis'] },
  { alias: ['pau', 'pamukkale'], anahtar: ['pamukkale'] },
  { alias: ['cumhuriyet', 'scu'], anahtar: ['cumhuriyet', 'sivas'] },
  { alias: ['fırat', 'firat'], anahtar: ['firat'] },
  { alias: ['inonu', 'inönü'], anahtar: ['inonu'] },
  { alias: ['atauni', 'ataturk', 'atatürk'], anahtar: ['ataturk'] },
  { alias: ['kou', 'kocaeli'], anahtar: ['kocaeli'] },
  { alias: ['gtu', 'gebze teknik'], anahtar: ['gebze', 'teknik'] },
  { alias: ['bilkent'], anahtar: ['bilkent'] },
  { alias: ['koc', 'koç'], anahtar: ['koc'] },
  { alias: ['sabanci', 'sabancı'], anahtar: ['sabanci'] },
  { alias: ['ted'], anahtar: ['ted'] },
  { alias: ['tobb'], anahtar: ['tobb'] },
  { alias: ['bahcesehir', 'bahçeşehir', 'bau'], anahtar: ['bahcesehir'] },
  { alias: ['medipol'], anahtar: ['medipol'] },
  { alias: ['uskudar', 'üsküdar'], anahtar: ['uskudar'] },
  { alias: ['isparta', 'sdu', 'sdü'], anahtar: ['isparta', 'suleyman', 'demirel'] },
  { alias: ['trakya'], anahtar: ['trakya'] },
  { alias: ['namik kemal', 'nku', 'tekirdag'], anahtar: ['namik', 'kemal'] },
  { alias: ['dicle'], anahtar: ['dicle'] },
  { alias: ['van yyü', 'yyu', 'yuzuncu yil'], anahtar: ['yuzuncu', 'yil', 'van'] },
]

function normAlias(s: string): string {
  return trNormalize(s)
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Sorgu metninden alias ile eşleşen anahtar kümeleri. */
export function uniAliasAnahtarlari(okulSorgusu: string): string[][] {
  const q = normAlias(okulSorgusu)
  if (!q) return []
  const out: string[][] = []
  for (const row of ALIAS_HAM) {
    for (const a of row.alias) {
      const na = normAlias(a)
      if (q === na || q.includes(na) || na.includes(q)) {
        out.push(row.anahtar.map(normAlias))
        break
      }
    }
  }
  return out
}

/** Üniversite adından kısaltma (SAU, ODTU…). */
export function uniKisaltma(universiteAdi: string): string {
  const stop = new Set(['ve', 'of', 'the', 'uni', 'universite', 'universitesi'])
  return trNormalize(universiteAdi)
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .split(/[\s()/.-]+/)
    .filter(t => t.length > 1 && !stop.has(t))
    .map(t => t[0]!)
    .join('')
}

/**
 * Alias / kısaltma skoru 0–1.
 * Örn. "SAÜ" ↔ "SAKARYA ÜNİVERSİTESİ", "ODTÜ" ↔ "ORTA DOĞU TEKNİK…"
 */
export function uniAliasSkor(okulSorgusu: string, universiteAdi: string): number {
  const q = normAlias(okulSorgusu).replace(/\s+/g, '')
  if (!q) return 0
  const kisaltma = uniKisaltma(universiteAdi)
  if (kisaltma && (q === kisaltma || q.includes(kisaltma) || kisaltma.includes(q))) {
    return q === kisaltma ? 0.98 : 0.9
  }

  const uniNorm = normAlias(universiteAdi)
  const anahtarlar = uniAliasAnahtarlari(okulSorgusu)
  let best = 0
  for (const keys of anahtarlar) {
    if (!keys.length) continue
    const hit = keys.filter(k => uniNorm.includes(k)).length
    const ratio = hit / keys.length
    if (ratio >= 1) best = Math.max(best, 0.95)
    else if (ratio >= 0.66) best = Math.max(best, 0.8)
    else if (ratio >= 0.5) best = Math.max(best, 0.65)
  }
  return best
}
