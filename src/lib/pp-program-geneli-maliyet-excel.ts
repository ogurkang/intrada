import ExcelJS from 'exceljs'
import type { PpProgramGeneliMaliyetRapor } from './pp-program-geneli-maliyet-rapor'
import type { PpRaporSayi } from './pp-mudurluk-rapor'

/** ExcelJS invariant: binlik `,` ondalık `.` — TR Excel’de 1.234,56 görünür. */
const TUTAR_FORMAT = '#,##0.00'
const MAVI = 'FF9DC3E6'
const YESIL = 'FFC6EFCE'
const GRI = 'FFF2F2F2'
const CIZGI = { style: 'thin' as const, color: { argb: 'FF94A3B8' } }

function dolgu(hucre: ExcelJS.Cell, argb: string) {
  hucre.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb } }
}

function kenar(hucre: ExcelJS.Cell) {
  hucre.border = { top: CIZGI, left: CIZGI, bottom: CIZGI, right: CIZGI }
}

function tutarYaz(hucre: ExcelJS.Cell, deger: PpRaporSayi) {
  hucre.value = deger ?? 0
  hucre.numFmt = TUTAR_FORMAT
  hucre.alignment = { horizontal: 'right', vertical: 'middle' }
}

export async function ppProgramGeneliMaliyetExcelOlustur(
  rapor: PpProgramGeneliMaliyetRapor,
): Promise<Uint8Array> {
  const y1 = rapor.yil
  const y2 = rapor.yil + 1
  const y3 = rapor.yil + 2
  const satirlar = rapor.satirlar

  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('Program Geneli Maliyet', {
    views: [{ state: 'frozen', ySplit: 2 }],
  })
  ws.getColumn(1).width = 10
  ws.getColumn(2).width = 12
  ws.getColumn(3).width = 48
  ws.getColumn(4).width = 18
  ws.getColumn(5).width = 18
  ws.getColumn(6).width = 18

  ws.mergeCells(1, 1, 1, 6)
  const baslik = ws.getCell(1, 1)
  baslik.value = `PROGRAM GENELİ MALİYET RAPORU — ${y1}`
  baslik.font = { bold: true, name: 'Calibri', size: 12, color: { argb: 'FF0F172A' } }
  baslik.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
  for (let c = 1; c <= 6; c++) {
    dolgu(ws.getCell(1, c), MAVI)
    kenar(ws.getCell(1, c))
  }
  ws.getRow(1).height = 28

  const basliklar = [
    'Sıra No',
    'Kodu',
    'Program Adı',
    `${y1} BÜTÇE İÇİ`,
    `${y2} BÜTÇE İÇİ`,
    `${y3} BÜTÇE İÇİ`,
  ]
  for (let c = 0; c < basliklar.length; c++) {
    const h = ws.getCell(2, c + 1)
    h.value = basliklar[c]
    h.font = { bold: true, name: 'Calibri', size: 11 }
    h.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
    dolgu(h, MAVI)
    kenar(h)
  }
  ws.getRow(2).height = 28

  for (let i = 0; i < satirlar.length; i++) {
    const s = satirlar[i]!
    const r = i + 3
    const zemin = i % 2 === 0 ? YESIL : GRI

    const sira = ws.getCell(r, 1)
    sira.value = s.siraNo
    sira.alignment = { horizontal: 'center', vertical: 'middle' }
    sira.font = { name: 'Calibri', size: 11 }

    const kod = ws.getCell(r, 2)
    kod.value = s.kodu
    kod.alignment = { horizontal: 'center', vertical: 'middle' }
    kod.font = { name: 'Calibri', size: 11 }

    const ad = ws.getCell(r, 3)
    ad.value = s.programAdi
    ad.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true }
    ad.font = { name: 'Calibri', size: 11 }

    tutarYaz(ws.getCell(r, 4), s.yilTutar)
    tutarYaz(ws.getCell(r, 5), s.sonrakiTutar)
    tutarYaz(ws.getCell(r, 6), s.sonraki2Tutar)
    for (let c = 4; c <= 6; c++) {
      ws.getCell(r, c).font = { name: 'Calibri', size: 11 }
    }

    for (let c = 1; c <= 6; c++) {
      dolgu(ws.getCell(r, c), zemin)
      kenar(ws.getCell(r, c))
    }
  }

  const toplamYil = satirlar.reduce((a, s) => a + (s.yilTutar ?? 0), 0)
  const toplamSonraki = satirlar.reduce((a, s) => a + (s.sonrakiTutar ?? 0), 0)
  const toplamSonraki2 = satirlar.reduce((a, s) => a + (s.sonraki2Tutar ?? 0), 0)
  const toplamSatir = 3 + satirlar.length

  ws.getCell(toplamSatir, 1).value = ''
  ws.getCell(toplamSatir, 2).value = ''
  const t3 = ws.getCell(toplamSatir, 3)
  t3.value = 'TOPLAM'
  t3.font = { bold: true, name: 'Calibri', size: 11 }
  t3.alignment = { horizontal: 'right', vertical: 'middle' }
  tutarYaz(ws.getCell(toplamSatir, 4), toplamYil)
  tutarYaz(ws.getCell(toplamSatir, 5), toplamSonraki)
  tutarYaz(ws.getCell(toplamSatir, 6), toplamSonraki2)
  for (let c = 1; c <= 6; c++) {
    const h = ws.getCell(toplamSatir, c)
    h.font = { ...(h.font ?? {}), bold: true, name: 'Calibri', size: 11 }
    dolgu(h, MAVI)
    kenar(h)
  }

  const son = Math.max(toplamSatir, 2)
  ws.pageSetup.printArea = `A1:F${son}`
  const buf = await wb.xlsx.writeBuffer()
  return new Uint8Array(buf)
}
