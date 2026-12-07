import { auditJsonKayit } from '@/lib/personel-audit'

export const TANIM_KUNYE_SGK_ALAN_ETIKETLERI: Record<string, string> = {
  sgk_sicil_no: 'SGK Sicil No',
  mudurluk_id: 'Müdürlük',
  mudurluk_ids: 'Müdürlükler',
  mudurluk_adi: 'Müdürlük',
}

export function tanimKunyeSgkAuditDegerGoster(alan: string, deger: unknown): string {
  if (deger == null || deger === '') return '—'
  if (Array.isArray(deger)) return deger.map(String).join(', ') || '—'
  return String(deger)
}

export function tanimKunyeSgkAuditDiffSatirlari(onceki: unknown, sonraki: unknown) {
  const o = auditJsonKayit(onceki)
  const s = auditJsonKayit(sonraki)
  const alanlar = new Set([...Object.keys(o), ...Object.keys(s)])
  const out: { alan: string; etiket: string; onceki: unknown; sonraki: unknown }[] = []
  const norm = (v: unknown) => {
    if (Array.isArray(v)) return v.map(String).sort().join(',')
    return v == null ? '' : String(v).trim()
  }
  const oBos = !Object.keys(o).some(k => norm(o[k]))
  for (const alan of alanlar) {
    const etiket = TANIM_KUNYE_SGK_ALAN_ETIKETLERI[alan] ?? alan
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
