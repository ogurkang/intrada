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

/** Hitap askerlik süresi: 360 gün yılı, 30’ar günlük ay; ay günü 31 kırpılmaz. */
const HITAP_YIL_GUN = 360
const HITAP_AY_GUN = 30

function hitapOrdinal(p: { y: number; m: number; d: number }): number {
  return p.y * HITAP_YIL_GUN + (p.m - 1) * HITAP_AY_GUN + Math.max(p.d, 1)
}

/**
 * Başlama–terhis arası süre (Hitap): "x yıl, y ay, z gün".
 * 30’ar günlük ay; bitiş − başlangıç; 31. gün 30’a indirilmez.
 */
export function askerlikSuresiMetni(
  baslama: string | null | undefined,
  terhis: string | null | undefined,
): string {
  const a = parseIso(baslama)
  const t = parseIso(terhis)
  if (!a || !t) return ''

  const fark = hitapOrdinal(t) - hitapOrdinal(a)
  if (fark < 0) return ''

  const yil = Math.floor(fark / HITAP_YIL_GUN)
  const kalan = fark % HITAP_YIL_GUN
  const ay = Math.floor(kalan / HITAP_AY_GUN)
  const gun = kalan % HITAP_AY_GUN

  const parcalar: string[] = []
  if (yil > 0) parcalar.push(`${yil} yıl`)
  if (ay > 0) parcalar.push(`${ay} ay`)
  if (gun > 0 || parcalar.length === 0) parcalar.push(`${gun} gün`)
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
