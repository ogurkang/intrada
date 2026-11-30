import ExcelJS from 'exceljs'
import {
  ppEkoProgramSatirToplam,
  type PpEkoProgramMaliyetRapor,
} from './pp-eko-program-maliyet-rapor'
import type { PpRaporSayi } from './pp-mudurluk-rapor'

const TUTAR_FORMAT = '#,##0.00'
const MAVI = 'FF9DC3E6'
const GRI = 'FFF2F2F2'
const YESIL = 'FFC6EFCE'
const CIZGI = { style: 'thin' as const, color: { argb: 'FF94A3B8' } }

function dolgu(h: ExcelJS.Cell, argb: string) {
  h.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb } }
}

function kenar(h: ExcelJS.Cell) {
  h.border = { top: CIZGI, left: CIZGI, bottom: CIZGI, right: CIZGI }
}

function tutarYaz(h: ExcelJS.Cell, v: PpRaporSayi) {
  h.value = v ?? 0
  h.numFmt = TUTAR_FORMAT
  h.alignment = { horizontal: 'right', vertical: 'middle' }
}

export async function ppEkoProgramMaliyetExcelOlustur(
  rapor: PpEkoProgramMaliyetRapor,
): Promise<Uint8Array> {
  const programlar = rapor.programlar
  const sonCol = 2 + programlar.length + 1 // kod, ad, programlar..., TOPLAM

  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('Eko Program Maliyeti', {
    views: [{ state: 'frozen', ySplit: 2, xSplit: 2 }],
  })
  ws.getColumn(1).width = 10
  ws.getColumn(2).width = 36
  for (let i = 0; i < programlar.length; i++) ws.getColumn(3 + i).width = 16
  ws.getColumn(sonCol).width = 14

  ws.mergeCells(1, 1, 1, sonCol)
  const baslik = ws.getCell(1, 1)
  baslik.value = `EKONOMİK SINIFLANDIRMA PROGRAM MALİYETİ — ${rapor.yil}`
  baslik.font = { bold: true, name: 'Calibri', size: 12 }
  baslik.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
  for (let c = 1; c <= sonCol; c++) {
    dolgu(ws.getCell(1, c), MAVI)
    kenar(ws.getCell(1, c))
  }
  ws.getRow(1).height = 28

  const hKod = ws.getCell(2, 1)
  hKod.value = 'Kod'
  const hAd = ws.getCell(2, 2)
  hAd.value = 'Ekonomik Sınıflandırma'
  for (let i = 0; i < programlar.length; i++) {
    const h = ws.getCell(2, 3 + i)
    h.value = programlar[i]!.ad
    h.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
  }
  const hTop = ws.getCell(2, sonCol)
  hTop.value = 'TOPLAM'
  for (let c = 1; c <= sonCol; c++) {
    const h = ws.getCell(2, c)
    h.font = { bold: true, name: 'Calibri', size: 10 }
    h.alignment = { ...(h.alignment ?? {}), horizontal: c <= 2 ? (c === 1 ? 'center' : 'left') : 'center', vertical: 'middle', wrapText: true }
    dolgu(h, MAVI)
    kenar(h)
  }
  ws.getRow(2).height = 48

  let r = 3
  const programIds = programlar.map(p => p.id)
  for (let i = 0; i < rapor.satirlar.length; i++) {
    const s = rapor.satirlar[i]!
    const zemin = i % 2 === 0 ? YESIL : GRI
    ws.getCell(r, 1).value = s.ekoKod
    ws.getCell(r, 2).value = s.ekoAd
    for (let j = 0; j < programlar.length; j++) {
      tutarYaz(ws.getCell(r, 3 + j), s.tutarlar[programlar[j]!.id] ?? null)
    }
    tutarYaz(ws.getCell(r, sonCol), ppEkoProgramSatirToplam(s, programIds))
    for (let c = 1; c <= sonCol; c++) {
      const h = ws.getCell(r, c)
      h.font = { name: 'Calibri', size: 10 }
      dolgu(h, zemin)
      kenar(h)
      if (c <= 2) {
        h.alignment = { horizontal: c === 1 ? 'center' : 'left', vertical: 'middle', wrapText: true }
      }
    }
    r += 1
  }

  if (rapor.satirlar.length && programlar.length) {
    ws.getCell(r, 1).value = ''
    ws.getCell(r, 2).value = 'TOPLAM'
    for (let j = 0; j < programlar.length; j++) {
      const pid = programlar[j]!.id
      const dolu = rapor.satirlar.map(s => s.tutarlar[pid]).filter((n): n is number => n != null)
      tutarYaz(ws.getCell(r, 3 + j), dolu.length ? dolu.reduce((a, b) => a + b, 0) : null)
    }
    const genel = rapor.satirlar.reduce<number | null>((acc, s) => {
      const t = ppEkoProgramSatirToplam(s, programIds)
      if (t == null) return acc
      return (acc ?? 0) + t
    }, null)
    tutarYaz(ws.getCell(r, sonCol), genel)
    for (let c = 1; c <= sonCol; c++) {
      const h = ws.getCell(r, c)
      h.font = { name: 'Calibri', size: 10, bold: true }
      dolgu(h, MAVI)
      kenar(h)
      if (c === 2) h.alignment = { horizontal: 'right', vertical: 'middle' }
    }
    r += 1
  }

  ws.pageSetup.printArea = `A1:${colHarf(sonCol)}${Math.max(r - 1, 2)}`
  const buf = await wb.xlsx.writeBuffer()
  return new Uint8Array(buf)
}

function colHarf(n: number): string {
  let s = ''
  let x = n
  while (x > 0) {
    const r = (x - 1) % 26
    s = String.fromCharCode(65 + r) + s
    x = Math.floor((x - 1) / 26)
  }
  return s
}
