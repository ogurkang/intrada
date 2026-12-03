import path from 'node:path'
import PDFDocument from 'pdfkit'
import type { HesapSonuc } from '@/lib/derece-yukseltme-68b'
import {
  degerlendirmeSatirlari,
  hedefSartSatirlari,
  yagMetin,
} from '@/lib/derece-yukseltme-gorunum'

const MARGIN = 28
const PAGE_W = 595.28
const PAGE_H = 841.89
const CONTENT_W = PAGE_W - MARGIN * 2
const FONT_NORMAL = path.join(process.cwd(), 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf')
const FONT_BOLD = path.join(process.cwd(), 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf')

const C = {
  title: '#0f172a',
  muted: '#64748b',
  label: '#64748b',
  section: '#94a3b8',
  border: '#e2e8f0',
  borderSoft: '#f1f5f9',
  fieldBg: '#f8fafc',
  headerBg: '#f8fafc',
  body: '#0f172a',
  warn: '#b45309',
  white: '#ffffff',
}

type PdfDoc = InstanceType<typeof PDFDocument>

function pdfBuffer(doc: PdfDoc): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    doc.on('data', c => chunks.push(c as Buffer))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
  })
}

function font(doc: PdfDoc, bold = false) {
  doc.font(bold ? FONT_BOLD : FONT_NORMAL)
}

function sayfaBasi(doc: PdfDoc, y: number, ihtiyac: number): number {
  if (y + ihtiyac <= PAGE_H - MARGIN) return y
  doc.addPage()
  return MARGIN
}

function textH(doc: PdfDoc, text: string, w: number, size: number, bold = false): number {
  font(doc, bold)
  doc.fontSize(size)
  return doc.heightOfString(text || ' ', { width: Math.max(8, w) })
}

function alanYukseklik(doc: PdfDoc, deger: string, w: number): number {
  const pad = 8
  const etiketH = 11
  const gap = 4
  const innerW = w - pad * 2
  const lines = deger.split('\n')
  let dh = 0
  lines.forEach((line, i) => {
    dh += textH(doc, line || ' ', innerW, i === 0 ? 8.5 : 8, i === 0 && lines.length > 1)
  })
  if (lines.length > 1) dh += (lines.length - 1) * 1
  const boxH = Math.max(28, dh + 12)
  return etiketH + gap + boxH
}

/** Ekrandaki Alan: etiket + slate-50 yuvarlatılmış kutu */
function alanKutu(
  doc: PdfDoc,
  x: number,
  y: number,
  w: number,
  etiket: string,
  deger: string,
  opts?: { warn?: boolean },
): number {
  const pad = 8
  const gap = 4
  const etiketH = 11
  const totalH = alanYukseklik(doc, deger, w)
  const boxH = totalH - etiketH - gap
  const innerW = w - pad * 2

  font(doc, false)
  doc.fontSize(7.5).fillColor(C.label).text(etiket, x, y, { width: w, lineBreak: false })

  const by = y + etiketH + gap
  doc.save()
  doc.roundedRect(x, by, w, boxH, 6).fillAndStroke(C.fieldBg, C.border)
  doc.restore()

  const lines = (deger || '—').split('\n')
  let ty = by + 6
  lines.forEach((line, i) => {
    const bold = i === 0 && lines.length > 1 && !opts?.warn
    font(doc, bold)
    doc
      .fontSize(i === 0 ? 8.5 : 8)
      .fillColor(opts?.warn ? C.warn : C.body)
      .text(line || ' ', x + pad, ty, { width: innerW, lineBreak: true })
    ty = doc.y + 1
  })
  font(doc, false)
  return totalH
}

function kartCiz(
  doc: PdfDoc,
  kartY: number,
  height: number,
  title: string,
  opts?: { titleInHeaderBar?: boolean },
) {
  doc.save()
  doc.roundedRect(MARGIN, kartY, CONTENT_W, height, 10).fillAndStroke(C.white, C.border)
  if (opts?.titleInHeaderBar) {
    doc
      .moveTo(MARGIN + 0.5, kartY + 28)
      .lineTo(MARGIN + CONTENT_W - 0.5, kartY + 28)
      .lineWidth(0.6)
      .stroke(C.borderSoft)
  }
  doc.restore()
  font(doc, true)
  doc
    .fontSize(7.5)
    .fillColor(C.section)
    .text(title.toUpperCase(), MARGIN + 14, kartY + 10, {
      width: CONTENT_W - 28,
      characterSpacing: 0.5,
      lineBreak: false,
    })
  font(doc, false)
}

type DrawnRow = { y: number; h: number; cells: string[]; bold: boolean; isHead?: boolean }

function paintTableRows(doc: PdfDoc, tableX: number, drawn: DrawnRow[], colW: number[], tableW: number) {
  for (const row of drawn) {
    let x = tableX
    if (row.isHead) {
      doc.save()
      doc.rect(tableX, row.y, tableW, row.h).fill(C.headerBg)
      doc.restore()
    }
    doc
      .save()
      .moveTo(tableX, row.y + row.h)
      .lineTo(tableX + tableW, row.y + row.h)
      .lineWidth(0.5)
      .stroke(row.isHead ? C.border : C.borderSoft)
      .restore()

    row.cells.forEach((c, i) => {
      font(doc, row.bold || !!row.isHead)
      doc
        .fontSize(row.isHead ? 6.5 : 7.5)
        .fillColor(row.isHead ? C.muted : row.bold ? C.title : C.body)
        .text(c, x + 3, row.y + 5, {
          width: colW[i]! - 6,
          lineBreak: true,
          height: row.h - 6,
        })
      x += colW[i]!
    })
  }
  font(doc, false)
}

function tabloCiz(
  doc: PdfDoc,
  y: number,
  headers: string[],
  colW: number[],
  rows: string[][],
  opts: { boldLast?: boolean; title: string },
): number {
  const pad = 10
  const headerBarH = 28
  const theadH = 22
  const tableX = MARGIN + pad
  const tableW = CONTENT_W - pad * 2

  let startY = sayfaBasi(doc, y, headerBarH + theadH + 40)
  let kartY = startY
  let cursor = startY + headerBarH
  const drawn: DrawnRow[] = []

  const drawHeadAt = (hy: number) => {
    drawn.push({ y: hy, h: theadH, cells: headers, bold: true, isHead: true })
    return hy + theadH
  }

  cursor = drawHeadAt(cursor)

  rows.forEach((cells, rowIdx) => {
    let rowH = 18
    cells.forEach((c, i) => {
      rowH = Math.max(rowH, textH(doc, c, colW[i]! - 6, 7.5) + 10)
    })
    if (cursor + rowH > PAGE_H - MARGIN - 8) {
      const kartH = cursor - kartY + pad
      kartCiz(doc, kartY, kartH, opts.title, { titleInHeaderBar: true })
      paintTableRows(doc, tableX, drawn, colW, tableW)
      drawn.length = 0

      doc.addPage()
      kartY = MARGIN
      cursor = drawHeadAt(kartY + headerBarH)
    }

    drawn.push({
      y: cursor,
      h: rowH,
      cells,
      bold: !!(opts.boldLast && rowIdx === rows.length - 1),
    })
    cursor += rowH
  })

  const kartH = cursor - kartY + pad
  kartCiz(doc, kartY, kartH, opts.title, { titleInHeaderBar: true })
  paintTableRows(doc, tableX, drawn, colW, tableW)
  return kartY + kartH + 10
}

function colSumFix(widths: number[], total: number): number[] {
  const sum = widths.reduce((a, b) => a + b, 0)
  if (Math.abs(sum - total) < 0.5) return widths
  const out = [...widths]
  out[out.length - 1] = Math.max(40, total - (sum - widths[widths.length - 1]!))
  return out
}

export async function dereceYukseltmePdf(girdi: {
  ad_soyad: string
  sicil_no: string
  mudurluk: string
  askerlik: string
  askerlikSure: string
  kidem: string
  sonuc: HesapSonuc
}): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: MARGIN })
  const bufP = pdfBuffer(doc)

  let y = MARGIN

  font(doc, true)
  doc.fontSize(16).fillColor(C.title).text(girdi.ad_soyad, MARGIN, y, { width: CONTENT_W })
  y = doc.y + 2
  font(doc, false)
  doc
    .fontSize(9)
    .fillColor(C.muted)
    .text(`Sicil ${girdi.sicil_no} — Kadro Derecesine Sayılan Süre (68/B)`, MARGIN, y, {
      width: CONTENT_W,
    })
  y = doc.y + 14

  // Kişisel Bilgiler — 4 alan kutusu
  {
    const gap = 8
    const colW = (CONTENT_W - 28 - gap * 3) / 4
    const askerlikDeger = `${girdi.askerlik}${girdi.askerlikSure !== '—' ? ` — ${girdi.askerlikSure}` : ''}`
    const alanlar = [
      { etiket: 'Sicil No', deger: girdi.sicil_no },
      { etiket: 'Adı Soyadı', deger: girdi.ad_soyad },
      { etiket: 'Müdürlüğü', deger: girdi.mudurluk || '—' },
      { etiket: 'Askerlik', deger: askerlikDeger },
    ]
    const maxAlanH = Math.max(...alanlar.map(a => alanYukseklik(doc, a.deger, colW)))
    const headerH = 28
    const pad = 14
    const kartH = headerH + 4 + maxAlanH + pad
    y = sayfaBasi(doc, y, kartH)
    const kartY = y
    kartCiz(doc, kartY, kartH, 'Kişisel Bilgiler')
    let x = MARGIN + 14
    const ay = kartY + headerH + 2
    for (const a of alanlar) {
      alanKutu(doc, x, ay, colW, a.etiket, a.deger)
      x += colW + gap
    }
    y = kartY + kartH + 10
  }

  // Öğrenim ve Kıdem — 2 alan kutusu
  {
    const gap = 10
    const colW = (CONTENT_W - 28 - gap) / 2
    const ogrenimDeger = girdi.sonuc.yuksekOgrenim
      ? `${girdi.sonuc.yuksekOgrenim.tur}\n${girdi.sonuc.yuksekOgrenim.okulBolum}\nMezuniyet: ${girdi.sonuc.yuksekOgrenim.mezuniyetGoster}`
      : 'Yükseköğrenim kaydı bulunamadı.'
    const ogrenimWarn = !girdi.sonuc.yuksekOgrenim
    const maxAlanH = Math.max(
      alanYukseklik(doc, ogrenimDeger, colW),
      alanYukseklik(doc, girdi.kidem, colW),
    )
    const headerH = 28
    const pad = 14
    const kartH = headerH + 4 + maxAlanH + pad
    y = sayfaBasi(doc, y, kartH)
    const kartY = y
    kartCiz(doc, kartY, kartH, 'Öğrenim ve Kıdem')
    const ay = kartY + headerH + 2
    alanKutu(doc, MARGIN + 14, ay, colW, 'İlk yükseköğrenim', ogrenimDeger, { warn: ogrenimWarn })
    alanKutu(doc, MARGIN + 14 + colW + gap, ay, colW, 'Kıdem yılı', girdi.kidem)
    y = kartY + kartH + 10
  }

  const tableInner = CONTENT_W - 20

  y = tabloCiz(
    doc,
    y,
    ['Sıra', 'Hizmet Türü', 'İşe Giriş', 'İşten Çıkış', 'Süre', 'Oran', 'Değerlendirilecek', 'Açıklama'],
    colSumFix([24, 52, 58, 70, 88, 36, 88, 120], tableInner),
    girdi.sonuc.satirlar.map(s => [
      String(s.sira_no),
      s.hizmet_turu === 'ozel' ? 'Özel' : 'Kamu',
      s.iseGirisGoster,
      s.istenCikisGoster,
      `${yagMetin(s.sureGun)}${s.mezuniyetOncesiKirpildi ? '\nMezuniyet sonrası sayılan süre' : ''}`,
      s.degerlendirmeOrani,
      yagMetin(s.degerlendirilecekGun),
      s.aciklama || '—',
    ]),
    { title: 'Hesaplama Bilgileri' },
  )

  const deger = degerlendirmeSatirlari(girdi.sonuc)
  y = tabloCiz(
    doc,
    y,
    ['Sıra No', 'Kalem', 'Süre', 'Açıklama'],
    colSumFix([40, 130, 110, 200], tableInner),
    deger.map(r => [String(r.sira), r.kalem, r.sure, r.aciklama]),
    { title: 'Değerlendirme Bilgileri', boldLast: true },
  )

  const askerlikEtiket =
    girdi.sonuc.askerlikGun > 0 ? yagMetin(girdi.sonuc.askerlikGun) : girdi.askerlikSure || '—'
  const hedef = hedefSartSatirlari(girdi.sonuc, askerlikEtiket)
  tabloCiz(
    doc,
    y,
    ['Sıra No', 'Değerlendirilen', 'Askerlik', 'Gereken', 'Eksik Hizmet Süresi', 'Açıklama'],
    colSumFix([36, 88, 78, 78, 90, 150], tableInner),
    hedef.map(r => [
      String(r.sira),
      r.degerlendirilen,
      r.askerlik,
      r.gereken,
      r.eksik,
      r.aciklama,
    ]),
    { title: 'Hedef kadro (68/B şartı)' },
  )

  doc.end()
  return bufP
}
