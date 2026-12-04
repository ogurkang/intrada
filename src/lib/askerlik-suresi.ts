/** Askerlik süresi hesap ve görünüm yardımcıları. */

export const ASKERLIK_DURUMU_OPTIONS = [
  'Tecilli',
  'Er, Erbaş',
  'Yedek Subay',
  'Bedelli',
  'Muaf',
  'Yedek Subay Öğretmen',
  'Er Öğretmen',
  'Erlikten Yedek Subaylığa Geçenler',
  'Yedek Subaylıktan Erliğe Geçenler',
  'İhtiyati Askerlik',
  'Eksik Süre Tamamlama',
  'Yedek Astsubay',
] as const
export type AskerlikDurumu = (typeof ASKERLIK_DURUMU_OPTIONS)[number]

/** Tarih alanları Muaf / boş dışında gösterilir. */
export function askerlikTarihGoster(durum: string | null | undefined): boolean {
  const d = String(durum ?? '').trim()
  if (!d || d === '—' || d === 'Muaf') return false
  return true
}

export function askerlikSecenekleriCinsiyet(cinsiyet: string | null | undefined): string[] {
  const c = String(cinsiyet ?? '').trim()
  if (c === 'Kadın') return ['Muaf']
  return [...ASKERLIK_DURUMU_OPTIONS]
}

function parseIso(s: string | null | undefined): { y: number; m: number; d: number } | null {
  const t = String(s ?? '').trim().slice(0, 10)
  const m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) }
}

/** Terhis gününden bir gün önce (askerlik süresi terhis gününü kapsamaz; izin işe başlama gibi). */
function terhisSonrasiHaricBitis(terhis: { y: number; m: number; d: number }): {
  y: number
  m: number
  d: number
} {
  const dt = new Date(terhis.y, terhis.m - 1, terhis.d)
  dt.setDate(dt.getDate() - 1)
  return { y: dt.getFullYear(), m: dt.getMonth() + 1, d: dt.getDate() }
}

/**
 * Başlama–terhis arası süre: "x yıl, y ay, z gün".
 * Terhis tarihi süreye dahil edilmez (izin’de işe başlama tarihi gibi).
 */
export function askerlikSuresiMetni(
  baslama: string | null | undefined,
  terhis: string | null | undefined,
): string {
  const a = parseIso(baslama)
  const t = parseIso(terhis)
  if (!a || !t) return ''

  const b = terhisSonrasiHaricBitis(t)
  let y = b.y - a.y
  let m = b.m - a.m
  let d = b.d - a.d

  if (d < 0) {
    m -= 1
    const oncekiAy = b.m === 1 ? 12 : b.m - 1
    const oncekiYil = b.m === 1 ? b.y - 1 : b.y
    const gunSayisi = new Date(oncekiYil, oncekiAy, 0).getDate()
    d += gunSayisi
  }
  if (m < 0) {
    y -= 1
    m += 12
  }
  if (y < 0) return ''

  const parcalar: string[] = []
  if (y > 0) parcalar.push(`${y} yıl`)
  if (m > 0) parcalar.push(`${m} ay`)
  if (d > 0 || parcalar.length === 0) parcalar.push(`${d} gün`)
  return parcalar.join(', ')
}

function tarihKisa(s: string | null | undefined): string {
  const t = String(s ?? '').trim().slice(0, 10)
  const m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (m) return `${m[3]}.${m[2]}.${m[1]}`
  return String(s ?? '').trim()
}

/**
 * Askerlik durumu + tarihler + süre.
 * Varsayılan: «Başlama Tarihi / Terhis Tarihi».
 * `kisaltma: true` → yalnızca Personel Hareketleri Excel’inde «BT: / TT:».
 */
export function askerlikDurumuGoster(
  durum: string | null | undefined,
  baslama?: string | null,
  terhis?: string | null,
  opts?: { kisaltma?: boolean; sureParantez?: boolean },
): string {
  const d = String(durum ?? '').trim()
  if (!d) return ''
  if (!askerlikTarihGoster(d)) return d
  const bt = tarihKisa(baslama)
  const tt = tarihKisa(terhis)
  const sure = askerlikSuresiMetni(baslama, terhis)
  const tarihSatir = opts?.kisaltma
    ? `BT: ${bt} TT: ${tt}`.replace(/\s+/g, ' ').trim()
    : `Başlama Tarihi: ${bt} Terhis Tarihi: ${tt}`.replace(/\s+/g, ' ').trim()
  const parantez = opts?.sureParantez !== false
  return parantez && sure ? `${d} ${tarihSatir} (${sure})` : `${d} ${tarihSatir}`
}
