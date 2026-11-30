import path from 'path'
import ExcelJS from 'exceljs'
import type { PpMudSatir, PpMudSatirTur, PpMudurlukProgramSekme } from './pp-mudurluk-program-rapor'
import type { PpRaporSayi } from './pp-mudurluk-rapor'

const SABLON = path.join(process.cwd(), 'src/lib/pp/sablon/t6-mud-per.xlsx')
/** Excel format kodu her zaman ABD sözdizimlidir; TR Excel’de 6.925.000,00 görünür. */
const TUTAR_FORMAT = '#,##0.00'
/** Gösterge hedefi: tam sayı, binlik ayraçlı (TR’de 1.234). */
const HEDEF_FORMAT = '#,##0'
const CIZGI = { style: 'thin' as const, color: { argb: 'FF94A3B8' } }
const SON_SUTUN = 12

const RENK: Record<string, string> = {
  baslik: 'FF9DC3E6',
  stratejik: 'FFBDD7EE',
  program: 'FFC6EFCE',
  ara: 'FFE2F0D9',
  deger: 'FFF2F2F2',
}

function turRenk(tur: PpMudSatirTur): string {
  if (tur === 'amac_baslik' || tur === 'amac_metin' || tur === 'stratejik_hedef') return RENK.stratejik
  if (tur === 'program' || tur === 'alt_program' || tur === 'performans_hedefi') return RENK.program
  if (tur === 'faaliyet' || tur === 'mudurluk' || tur === 'performans_faaliyeti') return RENK.ara
  if (tur === 'kolon_baslik') return RENK.baslik
  return RENK.deger
}

function dolgu(h: ExcelJS.Cell, argb: string) {
  h.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb } }
}

function kenarlik(ws: ExcelJS.Worksheet, r: number) {
  for (let c = 1; c <= SON_SUTUN; c++) {
    ws.getCell(r, c).border = { top: CIZGI, left: CIZGI, bottom: CIZGI, right: CIZGI }
  }
}

function yazi(h: ExcelJS.Cell, v: string | number | null) {
  h.value = v == null || v === '' ? null : v
}

function tutarYaz(h: ExcelJS.Cell, v: PpRaporSayi) {
  if (v == null) {
    h.value = null
    return
  }
  h.value = v
  h.numFmt = TUTAR_FORMAT
}

function hedefYaz(h: ExcelJS.Cell, v: PpRaporSayi) {
  if (v == null) {
    h.value = null
    return
  }
  h.value = Math.round(v)
  h.numFmt = HEDEF_FORMAT
}

function tutarHucre(h: ExcelJS.Cell, s: PpMudSatir) {
  if (s.kurumIci) {
    yazi(h, 'Kurum İçi')
    h.font = { name: 'Calibri', size: 11, bold: true, italic: true }
    h.alignment = { horizontal: 'center', vertical: 'middle' }
    return
  }
  tutarYaz(h, s.tutar ?? null)
  stilOrta(h)
}

function stilOrta(h: ExcelJS.Cell, wrap = false, bold = false) {
  h.font = { name: 'Calibri', size: 11, bold }
  h.alignment = { horizontal: 'center', vertical: 'middle', wrapText: wrap }
}

function stilSol(h: ExcelJS.Cell, wrap = true, bold = false) {
  h.font = { name: 'Calibri', size: 11, bold }
  h.alignment = { horizontal: 'left', vertical: 'middle', wrapText: wrap }
}

function satiraDolgu(ws: ExcelJS.Worksheet, r: number, argb: string) {
  for (let c = 1; c <= SON_SUTUN; c++) dolgu(ws.getCell(r, c), argb)
}

function gostergeBlokUzunlugu(satirlar: PpMudSatir[], baslangic: number): number {
  if (satirlar[baslangic]?.tur !== 'gosterge') return 0
  let n = 1
  while (satirlar[baslangic + n]?.tur === 'odenek') n += 1
  if (satirlar[baslangic + n]?.tur === 'butce') n += 1
  return n
}

function satirYaz(ws: ExcelJS.Worksheet, r: number, s: PpMudSatir) {
  const row = ws.getRow(r)
  const renk = turRenk(s.tur)

  if (s.tur === 'amac_baslik' || s.tur === 'amac_metin') {
    ws.mergeCells(r, 1, r, SON_SUTUN)
    const h = ws.getCell(r, 1)
    yazi(h, s.aciklama || s.etiket)
    stilOrta(h, s.tur === 'amac_metin', true)
    satiraDolgu(ws, r, renk)
    kenarlik(ws, r)
    row.height = s.tur === 'amac_metin' ? 30 : 22
    return
  }

  if (s.tur === 'kolon_baslik') {
    yazi(ws.getCell(r, 1), 'Türü')
    yazi(ws.getCell(r, 2), 'Kodu')
    ws.mergeCells(r, 2, r, 8)
    yazi(ws.getCell(r, 9), 'Açıklama')
    yazi(ws.getCell(r, 10), '4. Düzey Kodu')
    yazi(ws.getCell(r, 11), '4. Düzey Adı')
    yazi(ws.getCell(r, 12), 'Tutar')
    for (let c = 1; c <= SON_SUTUN; c++) stilOrta(ws.getCell(r, c), true, true)
    satiraDolgu(ws, r, RENK.baslik)
    kenarlik(ws, r)
    row.height = 28
    return
  }

  if (s.tur === 'mudurluk') {
    yazi(ws.getCell(r, 1), 'Müdürlük')
    stilSol(ws.getCell(r, 1), false, true)
    ws.mergeCells(r, 2, r, 11)
    const h = ws.getCell(r, 2)
    yazi(h, s.aciklama)
    stilOrta(h, false, true)
    tutarHucre(ws.getCell(r, 12), s)
    satiraDolgu(ws, r, renk)
    kenarlik(ws, r)
    row.height = 28
    return
  }

  if (s.tur === 'gosterge' || s.tur === 'odenek' || s.tur === 'butce') {
    yazi(ws.getCell(r, 1), 'Gösterge')
    for (let c = 2; c <= 7; c++) yazi(ws.getCell(r, c), 'Gösterge')
    yazi(ws.getCell(r, 8), s.kod ?? '')
    if (s.tur === 'gosterge') {
      const ad = s.kurumIci && s.aciklama
        ? `${s.aciklama} (Kurum İçi)`
        : (s.aciklama || '')
      yazi(ws.getCell(r, 9), ad)
      yazi(ws.getCell(r, 10), null)
      yazi(ws.getCell(r, 11), null)
      hedefYaz(ws.getCell(r, 12), s.tutar ?? null)
      stilOrta(ws.getCell(r, 12))
    } else if (s.tur === 'odenek') {
      yazi(ws.getCell(r, 9), null)
      yazi(ws.getCell(r, 10), s.ekonomikKod ?? '')
      yazi(ws.getCell(r, 11), s.ekonomikAd ?? '')
      tutarHucre(ws.getCell(r, 12), s)
    } else {
      yazi(ws.getCell(r, 9), 'BÜTÇE')
      yazi(ws.getCell(r, 10), null)
      yazi(ws.getCell(r, 11), null)
      tutarHucre(ws.getCell(r, 12), s)
    }
    stilSol(ws.getCell(r, 1), false, true)
    for (let c = 2; c <= 7; c++) stilSol(ws.getCell(r, c), false)
    stilOrta(ws.getCell(r, 8))
    stilSol(ws.getCell(r, 9), true, s.tur === 'butce')
    stilOrta(ws.getCell(r, 10))
    stilSol(ws.getCell(r, 11), true)
    satiraDolgu(ws, r, RENK.deger)
    kenarlik(ws, r)
    row.height = s.tur === 'gosterge' ? 22 : 18
    return
  }

  yazi(ws.getCell(r, 1), s.etiket)
  stilSol(ws.getCell(r, 1), false, true)
  for (let c = 2; c <= 8; c++) {
    const h = ws.getCell(r, c)
    if (s.kodCol === c) {
      yazi(h, s.kod ?? '')
      stilOrta(h)
    } else {
      yazi(h, null)
      stilOrta(h)
    }
  }
  yazi(ws.getCell(r, 9), s.aciklama)
  stilSol(ws.getCell(r, 9), true)
  yazi(ws.getCell(r, 10), null)
  yazi(ws.getCell(r, 11), null)
  stilOrta(ws.getCell(r, 10))
  stilSol(ws.getCell(r, 11))
  tutarHucre(ws.getCell(r, 12), s)
  satiraDolgu(ws, r, renk)
  kenarlik(ws, r)
  row.height = 28
}

export async function ppMudurlukProgramExcelOlustur(
  sekme: PpMudurlukProgramSekme,
  yil: number,
): Promise<Uint8Array> {
  const sablon = new ExcelJS.Workbook()
  await sablon.xlsx.readFile(SABLON)
  const kaynak = sablon.worksheets[0]
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('Müdürlük PP', {
    properties: { ...kaynak.properties },
    pageSetup: { ...kaynak.pageSetup },
    views: kaynak.views?.map(v => ({ ...v })) ?? [],
  })
  for (let c = 1; c <= 10; c++) {
    const w = kaynak.getColumn(c).width
    if (w != null) ws.getColumn(c).width = w
  }
  // Yeni 4. düzey sütunları; tutar sağa kaydı
  ws.getColumn(10).width = 14
  ws.getColumn(11).width = 36
  ws.getColumn(12).width = kaynak.getColumn(10).width ?? 14

  let r = 1
  const satirlar = sekme.satirlar
  for (let i = 0; i < satirlar.length; i++) {
    const blok = gostergeBlokUzunlugu(satirlar, i)
    if (blok >= 2) {
      const r1 = r
      for (let j = 0; j < blok; j++) {
        satirYaz(ws, r, satirlar[i + j]!)
        r += 1
      }
      const r2 = r - 1
      try {
        ws.mergeCells(r1, 1, r2, 7)
      } catch {
        /* zaten birleşik */
      }
      i += blok - 1
      continue
    }
    satirYaz(ws, r, satirlar[i]!)
    r += 1
  }

  const son = Math.max(r - 1, 1)
  ws.pageSetup.printArea = `A1:L${son}`
  void yil

  const buf = await wb.xlsx.writeBuffer()
  return new Uint8Array(buf)
}
