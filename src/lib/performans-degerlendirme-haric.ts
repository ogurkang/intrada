/**
 * Performans değerlendirme kapsamı dışında tutulacak siciller.
 * Henüz kurum personeli sayılmayan / süreç dışı kayıtlar.
 */
const HARIC = new Set(['492']) // Burak Onurcan Otlaca

export function performansDegerlendirmeHaricSicilMi(sicil: string | null | undefined): boolean {
  const s = String(sicil ?? '').trim()
  return Boolean(s) && HARIC.has(s)
}

export function performansDegerlendirmeHaricSicilleri(): string[] {
  return [...HARIC]
}
