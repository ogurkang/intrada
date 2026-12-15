/** Liste ekranı Excel / yazdır kısayolları (şablon düğmeleri). */

import { raporExcelStandartWorkbook } from '@/lib/rapor-excel-standart-core'

export function listeYazdir() {
  if (typeof window !== 'undefined') window.print()
}

function dosyaAdiXlsx(dosyaAdi: string): string {
  const ham = String(dosyaAdi ?? '')
    .trim()
    .replace(/\.csv$/i, '')
    .replace(/\.xlsx$/i, '')
  return `${ham || 'liste'}.xlsx`
}

function baslikMetni(dosyaAdi: string, ozel?: string): string {
  if (ozel?.trim()) return ozel.trim()
  const ham = String(dosyaAdi ?? '')
    .replace(/\.csv$/i, '')
    .replace(/\.xlsx$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim()
  if (!ham) return 'Liste'
  return ham.replace(/\b\w/g, c => c.toLocaleUpperCase('tr-TR'))
}

/**
 * Liste Excel indirme — Rapor Yönetimi standardında gerçek .xlsx.
 * Eski adı `listeCsvIndir` (geriye uyumluluk); artık CSV üretmez.
 */
export async function listeExcelIndir(
  dosyaAdi: string,
  kolonlar: string[],
  satirlar: (string | number)[][],
  opts?: {
    baslik?: string
    donemEtiket?: string
    sheetName?: string
  },
) {
  if (typeof window === 'undefined') return

  const XLSX = await import('xlsx-js-style')
  const bugun = new Date().toLocaleDateString('tr-TR')
  const wb = raporExcelStandartWorkbook({
    baslik: baslikMetni(dosyaAdi, opts?.baslik),
    donemEtiket: opts?.donemEtiket?.trim() || 'Liste aktarımı',
    anlikTarihEtiket: `Anlık görüntü tarihi: ${bugun}`,
    kolonlar,
    satirlar,
    sheetName: opts?.sheetName?.trim() || 'Liste',
    downloadFileName: dosyaAdiXlsx(dosyaAdi),
    totalLabel: 'Toplam',
    totalValue: satirlar.length,
  })

  XLSX.writeFile(wb, dosyaAdiXlsx(dosyaAdi))
}

/** @deprecated CSV üretmez; `listeExcelIndir` ile aynı .xlsx standardını kullanır. */
export async function listeCsvIndir(
  dosyaAdi: string,
  kolonlar: string[],
  satirlar: (string | number)[][],
  opts?: {
    baslik?: string
    donemEtiket?: string
    sheetName?: string
  },
) {
  return listeExcelIndir(dosyaAdi, kolonlar, satirlar, opts)
}
