/** Liste ekranı Excel / yazdır kısayolları (şablon düğmeleri). */

export function listeYazdir() {
  if (typeof window !== 'undefined') window.print()
}

export function listeCsvIndir(dosyaAdi: string, basliklar: string[], satirlar: string[][]) {
  if (typeof document === 'undefined') return
  const sep = ';'
  const hucre = (c: string) => `"${String(c).replace(/"/g, '""')}"`
  const satir = (cells: string[]) => cells.map(hucre).join(sep)
  const body = [satir(basliklar), ...satirlar.map(r => satir(r))].join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff' + body], { type: 'text/csv;charset=utf-8' }))
  a.download = dosyaAdi.endsWith('.csv') ? dosyaAdi : `${dosyaAdi}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}