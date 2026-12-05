/** Yerleşke eşleme satırlarını audit snapshot metnine dönüştürür. */
export function yerleskeEslemeAuditMetni(
  links: {
    konum: string | null
    tanim_yerleske_adresi: { yerleske_adi: string | null } | null
  }[],
): string {
  if (!links.length) return ''
  return links
    .map(l => {
      const ad = l.tanim_yerleske_adresi?.yerleske_adi
      if (!ad) return null
      const konum = l.konum === 'Dış' ? 'Dış' : l.konum === 'İç' ? 'İç' : (l.konum ?? '')
      return `${ad} (${konum})`
    })
    .filter((s): s is string => !!s)
    .join(', ')
}