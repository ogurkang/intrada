/** Aktif görev tanımları + mevcut değer (pasif/eski olsa da seçimde kalsın). */
export function adabelGorevSecenekleri(
  aktifGorevler: string[],
  mevcut?: string | null,
): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const ham of aktifGorevler) {
    const v = String(ham ?? '').trim()
    if (!v) continue
    const key = v.toLocaleLowerCase('tr-TR')
    if (seen.has(key)) continue
    seen.add(key)
    out.push(v)
  }
  const cur = String(mevcut ?? '').trim()
  if (cur) {
    const key = cur.toLocaleLowerCase('tr-TR')
    if (!seen.has(key)) {
      out.push(cur)
      seen.add(key)
    }
  }
  return out.sort((a, b) => a.localeCompare(b, 'tr'))
}
