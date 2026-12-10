import path from 'node:path'
import PDFDocument from 'pdfkit'
import type { OrganizasyonAgacDugum } from '@/lib/organizasyon-birim'

const FONT_NORMAL = path.join(process.cwd(), 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf')
const FONT_BOLD = path.join(process.cwd(), 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf')

const PAGE_W = 841.89 // A4 yatay
const PAGE_H = 595.28
const MARGIN = 36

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

function sayfaBasligi(doc: PdfDoc, organizasyonAdi: string, icW: number): number {
  let y = MARGIN
  font(doc, true)
  doc.fontSize(11).fillColor('#0f172a').text('T.C.', MARGIN, y, { width: icW, align: 'center' })
  y = doc.y + 2
  doc.fontSize(12).text('ADAPAZARI BELEDİYE BAŞKANLIĞI', MARGIN, y, { width: icW, align: 'center' })
  y = doc.y + 2
  font(doc, false)
  doc.fontSize(10).text('İnsan Kaynakları ve Eğitim Müdürlüğü', MARGIN, y, { width: icW, align: 'center' })
  y = doc.y + 10
  font(doc, true)
  doc.fontSize(13).text('ORGANİZASYON ŞEMASI', MARGIN, y, { width: icW, align: 'center' })
  y = doc.y + 4
  font(doc, false)
  doc.fontSize(10).fillColor('#334155').text(organizasyonAdi, MARGIN, y, { width: icW, align: 'center' })
  y = doc.y + 14
  doc
    .save()
    .moveTo(MARGIN, y)
    .lineTo(MARGIN + icW, y)
    .strokeColor('#cbd5e1')
    .lineWidth(0.6)
    .stroke()
    .restore()
  return y + 12
}

function satirYaz(
  doc: PdfDoc,
  y: number,
  seviye: number,
  dugum: OrganizasyonAgacDugum,
  icW: number,
): number {
  const indent = Math.min(seviye, 8) * 18
  const kutuX = MARGIN + indent
  const kutuW = icW - indent
  const makam = dugum.birim_turu === 'baskan' || dugum.birim_turu === 'baskan_yardimcisi'
  const baslik = dugum.ad || '—'
  const personel = String(dugum.personel_adi ?? '').trim()
  const telefon = String(dugum.personel_telefon ?? '').trim()
  const alt = [personel || null, telefon || null].filter(Boolean).join(' · ')

  font(doc, true)
  doc.fontSize(9)
  const baslikH = doc.heightOfString(baslik, { width: kutuW - 16 })
  let altH = 0
  if (alt) {
    font(doc, false)
    doc.fontSize(8)
    altH = doc.heightOfString(alt, { width: kutuW - 16 }) + 2
  }
  const h = Math.max(22, baslikH + altH + 10)

  if (y + h > PAGE_H - MARGIN) {
    doc.addPage({ size: [PAGE_W, PAGE_H], margin: MARGIN })
    y = MARGIN
  }

  doc
    .save()
    .roundedRect(kutuX, y, kutuW, h, 4)
    .fillAndStroke(makam ? '#e0f2fe' : '#f8fafc', makam ? '#0284c7' : '#cbd5e1')
    .restore()

  font(doc, true)
  doc.fontSize(9).fillColor('#0f172a').text(baslik, kutuX + 8, y + 5, {
    width: kutuW - 16,
    lineBreak: true,
  })
  if (alt) {
    font(doc, false)
    doc.fontSize(8).fillColor('#475569').text(alt, kutuX + 8, y + 5 + baslikH + 2, {
      width: kutuW - 16,
      lineBreak: true,
    })
  }
  return y + h + 6
}

function agacYaz(
  doc: PdfDoc,
  y: number,
  dugum: OrganizasyonAgacDugum,
  seviye: number,
  icW: number,
): number {
  let yy = satirYaz(doc, y, seviye, dugum, icW)
  for (const c of dugum.cocuklar) {
    yy = agacYaz(doc, yy, c, seviye + 1, icW)
  }
  return yy
}

export async function organizasyonSemaPdfBuffer(opts: {
  organizasyonAdi: string
  aktif: boolean
  agac: OrganizasyonAgacDugum[]
}): Promise<Buffer> {
  const doc = new PDFDocument({ size: [PAGE_W, PAGE_H], margin: MARGIN })
  const done = pdfBuffer(doc)
  const icW = PAGE_W - MARGIN * 2
  let y = sayfaBasligi(doc, opts.organizasyonAdi, icW)

  font(doc, false)
  doc
    .fontSize(8)
    .fillColor('#64748b')
    .text(opts.aktif ? 'Durum: Aktif' : 'Durum: Pasif', MARGIN, y, { width: icW })
  y = doc.y + 10

  if (opts.agac.length === 0) {
    font(doc, false)
    doc.fontSize(10).fillColor('#94a3b8').text('Henüz birim eklenmemiş.', MARGIN, y, { width: icW })
  } else {
    for (const kok of opts.agac) {
      y = agacYaz(doc, y, kok, 0, icW)
    }
  }

  doc.end()
  return done
}
