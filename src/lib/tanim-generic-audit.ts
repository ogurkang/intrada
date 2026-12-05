import { auditJsonKayit } from '@/lib/personel-audit'

/** Basit tanım satırları için ortak değer gösterimi. */
export function tanimGenericAuditDegerGoster(alan: string, deger: unknown): string {
  if (deger == null || deger === '') return '—'
  if (alan === 'aktif' || alan === 'durum') return deger === true || deger === '1' || deger === 1 ? 'Aktif' : 'Pasif'
  if (typeof deger === 'boolean') return deger ? 'Evet' : 'Hayır'
  return String(deger)
}

/** Etiket haritasına göre onceki/sonraki fark satırları üretir. */
export function tanimGenericAuditDiffSatirlari(etiketler: Record<string, string>) {
  return (onceki: unknown, sonraki: unknown) => {
    const o = auditJsonKayit(onceki)
    const s = auditJsonKayit(sonraki)
    const alanlar = new Set([...Object.keys(etiketler), ...Object.keys(o), ...Object.keys(s)])
    const out: { alan: string; etiket: string; onceki: unknown; sonraki: unknown }[] = []
    const norm = (v: unknown) => {
      if (typeof v === 'boolean') return v ? '1' : '0'
      return v == null ? '' : String(v).trim()
    }
    const oBos = !Object.keys(o).some(k => norm(o[k]))
    for (const alan of alanlar) {
      if (!(alan in etiketler) && !(alan in o) && !(alan in s)) continue
      const etiket = etiketler[alan] ?? alan
      const eski = o[alan] ?? null
      const yeni = s[alan] ?? null
      if (norm(eski) === norm(yeni)) continue
      out.push({
        alan,
        etiket,
        onceki: oBos && norm(yeni) ? '—' : eski,
        sonraki: yeni,
      })
    }
    return out.sort((a, b) => a.etiket.localeCompare(b.etiket, 'tr'))
  }
}

/** Snapshot: yalnızca verilen alanlar. `aktif` yoksa atlanır. */
export function tanimGenericAuditSnapshot(
  row: Record<string, unknown>,
  alanlar: string[],
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const alan of alanlar) {
    if (alan === 'aktif') {
      out.aktif = row.aktif !== false
      continue
    }
    if (alan === 'durum') {
      out.durum = row.durum !== false
      continue
    }
    const v = row[alan]
    out[alan] = v == null ? '' : v
  }
  return out
}
