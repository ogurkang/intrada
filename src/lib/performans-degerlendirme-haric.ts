/**
 * Performans değerlendirme kapsamı dışında tutulacak siciller.
 * Aktif dönem listesi, Kaydet Devam Et sırası ve senkron ekleme bu kümeyi yok sayar.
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
