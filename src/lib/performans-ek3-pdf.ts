import path from 'node:path'
import PDFDocument from 'pdfkit'
import type { PerformansEk3Satir } from '@/lib/performans-ek3-rapor'

const MARGIN = 28
const PAGE_W = 841.89
const PAGE_H = 595.28
const FONT_NORMAL = path.join(process.cwd(), 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf')
const FONT_BOLD = path.join(process.cwd(), 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf')

type PdfDoc = InstanceType<typeof PDFDocument>

const COLS: { key: keyof Row; baslik: string; w: number; align?: 'left' | 'center' | 'right' }[] = [
  { key: 'sira', baslik: 'Sıra', w: 28, align: 'center' },
  { key: 'sicil_no', baslik: 'Sicil', w: 48, align: 'center' },
  { key: 'ad_soyad', baslik: 'Adı Soyadı', w: 110 },
  { key: 'mudurluk_adi', baslik: 'Müdürlük', w: 120 },
  { key: 'unvan', baslik: 'Ünvanı', w: 90 },
  { key: 'puan_amir1', baslik: '1.Amir Ort.', w: 52, align: 'center' },
  { key: 'puan_amir2', baslik: '2.Amir Ort.', w: 52, align: 'center' },
  { key: 'ortalama', baslik: 'Genel Ort.', w: 52, align: 'center' },
  { key: 'amir1_ad', baslik: '1. Amir', w: 90 },
  { key: 'amir2_ad', baslik: '2. Amir', w: 90 },
]

type Row = {
  sira: string
  sicil_no: string
  ad_soyad: string
  mudurluk_adi: string
  unvan: string
  puan_amir1: string
  puan_amir2: string
  ortalama: string
  amir1_ad: string
  amir2_ad: string
}

function pdfBuffer(doc: PdfDoc): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    doc.on('data', c => chunks.push(c as Buffer))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
  })
}

function hucre(
  doc: PdfDoc,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { bold?: boolean; align?: 'left' | 'center' | 'right'; header?: boolean },
) {
  if (opts.header) {
    doc.save()
    doc.rect(x, y, w, h).fill('#e8eef4')
    doc.restore()
  }
  doc.rect(x, y, w, h).stroke('#cbd5e1')
  doc
    .font(opts.bold || opts.header ? FONT_BOLD : FONT_NORMAL)
    .fontSize(opts.header ? 7 : 7.5)
    .fillColor('#0f172a')
    .text(text || '—', x + 2, y + 4, {
      width: w - 4,
      height: h - 6,
      align: opts.align ?? 'left',
      ellipsis: true,
    })
}

export async function performansEk3PdfBuffer(girdi: {
  donemEtiket: string
  mudurlukFiltre?: string
  satirlar: PerformansEk3Satir[]
}): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: MARGIN })
  const done = pdfBuffer(doc)
  const icW = PAGE_W - MARGIN * 2
  let y = MARGIN

  doc.font(FONT_BOLD).fontSize(11).fillColor('#0f172a').text('T.C.', MARGIN, y, { width: icW, align: 'center' })
  y = doc.y + 1
  doc.fontSize(12).text('ADAPAZARI BELEDİYE BAŞKANLIĞI', MARGIN, y, { width: icW, align: 'center' })
  y = doc.y + 1
  doc.font(FONT_NORMAL).fontSize(9).text('İnsan Kaynakları ve Eğitim Müdürlüğü', MARGIN, y, {
    width: icW,
    align: 'center',
  })
  y = doc.y + 8
  const baslikEk = girdi.mudurlukFiltre ? ` — ${girdi.mudurlukFiltre}` : ''
  doc.font(FONT_BOLD).fontSize(12).text(`PERFORMANS DEĞERLENDİRME CETVELİ${baslikEk}`, MARGIN, y, {
    width: icW,
    align: 'center',
  })
  y = doc.y + 4
  doc
    .font(FONT_NORMAL)
    .fontSize(8)
    .fillColor('#475569')
    .text(`Dönem: ${girdi.donemEtiket} · ${girdi.satirlar.length} kayıt`, MARGIN, y, {
      width: icW,
      align: 'center',
    })
  y = doc.y + 10

  const rowH = 18
  const headerH = 22
  const tabloW = COLS.reduce((s, c) => s + c.w, 0)
  const startX = MARGIN + Math.max(0, (icW - tabloW) / 2)

  function baslikCiz(yy: number) {
    let x = startX
    for (const c of COLS) {
      hucre(doc, c.baslik, x, yy, c.w, headerH, { header: true, align: c.align ?? 'left', bold: true })
      x += c.w
    }
    return yy + headerH
  }

  y = baslikCiz(y)

  if (girdi.satirlar.length === 0) {
    doc
      .font(FONT_NORMAL)
      .fontSize(9)
      .fillColor('#64748b')
      .text('Bu dönemde raporlanacak kayıt yok.', MARGIN, y + 12, { width: icW, align: 'center' })
  } else {
    girdi.satirlar.forEach((s, i) => {
      if (y + rowH > PAGE_H - MARGIN) {
        doc.addPage()
        y = MARGIN
        y = baslikCiz(y)
      }
      const row: Row = {
        sira: String(i + 1),
        sicil_no: s.sicil_no,
        ad_soyad: s.ad_soyad,
        mudurluk_adi: s.mudurluk_adi ?? '',
        unvan: s.unvan ?? '',
        puan_amir1: s.puan_amir1 != null ? String(s.puan_amir1) : '',
        puan_amir2: s.puan_amir2 != null ? String(s.puan_amir2) : '',
        ortalama: s.ortalama != null ? String(s.ortalama) : '',
        amir1_ad: s.amir1_ad ?? '',
        amir2_ad: s.amir2_ad ?? '',
      }
      let x = startX
      for (const c of COLS) {
        hucre(doc, row[c.key], x, y, c.w, rowH, { align: c.align ?? 'left' })
        x += c.w
      }
      y += rowH
    })
  }

  doc.end()
  return done
}
