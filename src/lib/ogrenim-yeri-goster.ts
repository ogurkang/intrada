/** Okul / akademik birim / bölüm birleşik gösterim (UI + Excel). */

export const OGRENIM_YERI_BASLIK = 'Okul / Akademik Birim / Bölüm'

export type OgrenimYeriGirdi = {
  okul_adi?: string | null
  /** YÖK akademik birim adı veya serbest enstitü */
  akademik_birim_adi?: string | null
  bolum?: string | null
  yok_universite_adi?: string | null
}

function normKey(s: string): string {
  return s.toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim()
}

/**
 * Parçaları sırayla toplar; `okul_adi` içinde ` / ` varsa (üniversite / enstitü) ayırır.
 * Aynı metin tekrarını atlar.
 */
export function ogrenimYeriParcalari(g: OgrenimYeriGirdi): string[] {
  const okulRaw = String(g.okul_adi ?? '').trim()
  const birim = String(g.akademik_birim_adi ?? '').trim()
  const bolum = String(g.bolum ?? '').trim()
  const uniHint = String(g.yok_universite_adi ?? '').trim()

  let okul = ''
  let okulIciBirim = ''
  if (okulRaw.includes(' / ')) {
    const parts = okulRaw
      .split(' / ')
      .map(s => s.trim())
      .filter(Boolean)
    okul = parts[0] ?? ''
    okulIciBirim = parts.slice(1).join(' / ')
  } else {
    okul = okulRaw || uniHint
  }

  const akademik = birim || okulIciBirim
  const out: string[] = []
  const seen = new Set<string>()
  for (const p of [okul, akademik, bolum]) {
    if (!p) continue
    const key = normKey(p)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(p)
  }
  return out
}

export function ogrenimYeriGoster(g: OgrenimYeriGirdi, bos = '—'): string {
  const p = ogrenimYeriParcalari(g)
  return p.length ? p.join(' / ') : bos
}

/** Supabase join satırından birim adı. */
export function yokBirimAdiFromJoin(
  row: { yok_akademik_birim?: { adi?: string | null } | null } | null | undefined,
): string | null {
  const adi = row?.yok_akademik_birim?.adi
  return adi != null && String(adi).trim() ? String(adi).trim() : null
}
