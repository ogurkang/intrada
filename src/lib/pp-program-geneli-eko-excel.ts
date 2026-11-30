import ExcelJS from 'exceljs'
import {
  PP_PROGRAM_GENELI_EKO_SUTUNLAR,
  ppProgramGeneliEkoSatirToplam,
  type PpProgramGeneliEkoRapor,
  type PpProgramGeneliEkoSatirTur,
} from './pp-program-geneli-eko-rapor'
import type { PpRaporSayi } from './pp-mudurluk-rapor'

const TUTAR_FORMAT = '#,##0.00'
const MAVI = 'FF9DC3E6'
const YESIL = 'FFC6EFCE'
const ARA = 'FFE2F0D9'
const GRI = 'FFF2F2F2'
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

const MAVI_ACIK = 'FFBDD7EE'

function zemin(tur: PpProgramGeneliEkoSatirTur): string {
  if (tur === 'program') return YESIL
  if (tur === 'mudurluk') return MAVI_ACIK
  if (tur === 'gosterge') return ARA
  return GRI
}

export async function ppProgramGeneliEkoExcelOlustur(
  rapor: PpProgramGeneliEkoRapor,
): Promise<Uint8Array> {
  const sutunlar = [...(rapor.sutunlar.length ? rapor.sutunlar : PP_PROGRAM_GENELI_EKO_SUTUNLAR)]
  const sonCol = 3 + sutunlar.length + 1 // Türü, Kod, Ad, eko…, TOPLAM

  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('Program Geneli Eko', {
    views: [{ state: 'frozen', ySplit: 3, xSplit: 3 }],
  })
  ws.getColumn(1).width = 12
  ws.getColumn(2).width = 16
  ws.getColumn(3).width = 42
  for (let i = 0; i < sutunlar.length; i++) ws.getColumn(4 + i).width = 14
  ws.getColumn(sonCol).width = 14

  ws.mergeCells(1, 1, 1, sonCol)
  const baslik = ws.getCell(1, 1)
  baslik.value = `PROGRAM GENELİ EKONOMİK SINIFLANDIRMA TABLOSU — ${rapor.yil}`
  baslik.font = { bold: true, name: 'Calibri', size: 12 }
  baslik.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
  for (let c = 1; c <= sonCol; c++) {
    dolgu(ws.getCell(1, c), MAVI)
    kenar(ws.getCell(1, c))
  }
  ws.getRow(1).height = 28

  const h2 = ['Türü', 'Kod', 'Ad', ...sutunlar.map(k => k), 'TOPLAM']
  for (let c = 0; c < h2.length; c++) {
    const h = ws.getCell(2, c + 1)
    h.value = h2[c]
    h.font = { bold: true, name: 'Calibri', size: 10 }
    h.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
    dolgu(h, MAVI)
    kenar(h)
  }
  ws.getRow(2).height = 20

  for (let i = 0; i < sutunlar.length; i++) {
    const h = ws.getCell(3, 4 + i)
    h.value = rapor.sutunAdlari[sutunlar[i]!] ?? sutunlar[i]
    h.font = { bold: true, name: 'Calibri', size: 9 }
    h.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
    dolgu(h, MAVI)
    kenar(h)
  }
  for (const c of [1, 2, 3, sonCol]) {
    dolgu(ws.getCell(3, c), MAVI)
    kenar(ws.getCell(3, c))
  }
  ws.mergeCells(2, 1, 3, 1)
  ws.mergeCells(2, 2, 3, 2)
  ws.mergeCells(2, 3, 3, 3)
  ws.mergeCells(2, sonCol, 3, sonCol)
  ws.getRow(3).height = 36

  let r = 4
  for (const s of rapor.satirlar) {
    const z = zemin(s.tur)
    const bold = s.tur === 'program'
    ws.getCell(r, 1).value = s.etiket
    ws.getCell(r, 2).value = s.kod || null
    ws.getCell(r, 3).value = s.ad
    for (let i = 0; i < sutunlar.length; i++) {
      tutarYaz(ws.getCell(r, 4 + i), s.tutarlar[sutunlar[i]!])
    }
    tutarYaz(ws.getCell(r, sonCol), ppProgramGeneliEkoSatirToplam(s.tutarlar))
    for (let c = 1; c <= sonCol; c++) {
      const h = ws.getCell(r, c)
      h.font = { name: 'Calibri', size: 10, bold }
      dolgu(h, z)
      kenar(h)
      if (c <= 3) {
        h.alignment = {
          horizontal: c === 3 ? 'left' : 'center',
          vertical: 'middle',
          wrapText: c === 3,
        }
      }
    }
    r += 1
  }

  if (rapor.satirlar.length) {
    const programlar = rapor.satirlar.filter(s => s.tur === 'program')
    const genel = bosTopla(programlar.map(s => s.tutarlar), sutunlar)
    ws.getCell(r, 1).value = ''
    ws.getCell(r, 2).value = ''
    ws.getCell(r, 3).value = 'GENEL TOPLAM'
    for (let i = 0; i < sutunlar.length; i++) {
      tutarYaz(ws.getCell(r, 4 + i), genel[sutunlar[i]!])
    }
    tutarYaz(ws.getCell(r, sonCol), ppProgramGeneliEkoSatirToplam(genel))
    for (let c = 1; c <= sonCol; c++) {
      const h = ws.getCell(r, c)
      h.font = { name: 'Calibri', size: 10, bold: true }
      dolgu(h, MAVI)
      kenar(h)
      if (c === 3) h.alignment = { horizontal: 'right', vertical: 'middle' }
    }
    r += 1
  }

  ws.pageSetup.printArea = `A1:${colHarf(sonCol)}${Math.max(r - 1, 3)}`
  const buf = await wb.xlsx.writeBuffer()
  return new Uint8Array(buf)
}

function bosTopla(
  listeler: Record<string, PpRaporSayi>[],
  sutunlar: string[],
): Record<string, PpRaporSayi> {
  const out: Record<string, PpRaporSayi> = {}
  for (const k of sutunlar) out[k] = null
  for (const t of listeler) {
    for (const k of sutunlar) {
      const v = t[k]
      if (v == null) continue
      out[k] = (out[k] ?? 0) + v
    }
  }
  return out as Record<(typeof PP_PROGRAM_GENELI_EKO_SUTUNLAR)[number], PpRaporSayi>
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
