import path from 'node:path'
import PDFDocument from 'pdfkit'
import type { PerformansEk2Form } from '@/lib/performans-ek2'
import { performansEk2Bant, performansEk2BantEtiket } from '@/lib/performans-ek3-rapor'

const MARGIN = 48
const PAGE_W = 595.28
const PAGE_H = 841.89
const FONT_NORMAL = path.join(process.cwd(), 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf')
const FONT_BOLD = path.join(process.cwd(), 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf')

type PdfDoc = InstanceType<typeof PDFDocument>

export type PerformansEk2PdfGirdi = {
  ad_soyad: string
  amir1_ad: string | null
  amir2_ad: string | null
  ortalama: number | null
  ek2: PerformansEk2Form
}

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

function kutu(
  doc: PdfDoc,
  x: number,
  y: number,
  w: number,
  h: number,
  checked: boolean,
) {
  doc.rect(x, y, w, h).stroke('#111')
  if (checked) {
    doc
      .moveTo(x + 2, y + h / 2)
      .lineTo(x + w / 2 - 0.5, y + h - 2.5)
      .lineTo(x + w - 2, y + 2)
      .stroke('#111')
  }
}

/** docs/perperf/EK2.pdf düzenine uygun kişi başı Ek-2 PDF */
export async function performansEk2PdfOlustur(girdi: PerformansEk2PdfGirdi): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: MARGIN })
  const done = pdfBuffer(doc)
  const icW = PAGE_W - MARGIN * 2
  let y = MARGIN

  font(doc, true)
  doc.fontSize(9).fillColor('#111').text('EK-2', MARGIN, y, { width: icW, align: 'right' })
  y += 16
  doc.fontSize(11).text('T.C.', MARGIN, y, { width: icW, align: 'center' })
  y += 14
  doc.text('ADAPAZARI BELEDİYE BAŞKANLIĞI', MARGIN, y, { width: icW, align: 'center' })
  y += 16
  doc.fontSize(12).text('Personel Performans Değerlendirme Sonuçları Formu', MARGIN, y, {
    width: icW,
    align: 'center',
  })
  y += 28

  font(doc, true)
  doc.fontSize(10).text('Performans Değerlendirme Puan Skalası', MARGIN, y, {
    width: icW,
    align: 'center',
  })
  y += 18

  const bant = performansEk2Bant(girdi.ortalama)
  const colW = icW / 2
  const boxSize = 11

  // İki sütun: 0-34 / 35-59
  font(doc, false)
  doc.fontSize(9)
  const solX = MARGIN + 24
  const sagX = MARGIN + colW + 24
  doc.text('0 - 34', solX, y, { width: colW - 48, align: 'center' })
  doc.text('35 - 59', sagX, y, { width: colW - 48, align: 'center' })
  y += 14
  font(doc, true)
  doc.text('Çok Yetersiz', solX, y, { width: colW - 48, align: 'center' })
  doc.text('Yetersiz', sagX, y, { width: colW - 48, align: 'center' })
  y += 16
  kutu(doc, solX + (colW - 48) / 2 - boxSize / 2, y, boxSize, boxSize, bant === 'cok_yetersiz')
  kutu(doc, sagX + (colW - 48) / 2 - boxSize / 2, y, boxSize, boxSize, bant === 'yetersiz')
  y += 28

  if (girdi.ortalama != null && bant) {
    font(doc, false)
    doc.fontSize(8).fillColor('#334155')
    doc.text(
      `Ortalama: ${girdi.ortalama} (${performansEk2BantEtiket(bant)})`,
      MARGIN,
      y,
      { width: icW, align: 'center' },
    )
    y += 16
  }

  font(doc, true)
  doc.fontSize(10).fillColor('#111').text('Kişisel Gelişim İhtiyacı', MARGIN, y)
  y += 16

  font(doc, true)
  doc.fontSize(9).text('Çalışanın Güçlü Yönleri:', MARGIN, y)
  y += 14
  font(doc, false)
  const guclu = girdi.ek2.guclu_yonler || ' '
  const gucluH = Math.max(48, doc.heightOfString(guclu, { width: icW - 12 }) + 10)
  doc.rect(MARGIN, y, icW, gucluH).stroke('#333')
  doc.text(guclu, MARGIN + 6, y + 5, { width: icW - 12 })
  y += gucluH + 12

  font(doc, true)
  doc.fontSize(9).text('Geliştirilmesi Gereken Yönleri:', MARGIN, y)
  y += 14
  font(doc, false)
  const gelisim = girdi.ek2.gelistirilmesi_gereken || ' '
  const gelisimH = Math.max(48, doc.heightOfString(gelisim, { width: icW - 12 }) + 10)
  doc.rect(MARGIN, y, icW, gelisimH).stroke('#333')
  doc.text(gelisim, MARGIN + 6, y + 5, { width: icW - 12 })
  y += gelisimH + 14

  font(doc, true)
  doc.fontSize(10).text('Çalışanın Eğitim İhtiyacı', MARGIN, y)
  y += 16

  const egitimler: { checked: boolean; etiket: string; ekstra?: string }[] = [
    { checked: girdi.ek2.egitim_is_basinda, etiket: 'İş başında eğitim' },
    { checked: girdi.ek2.egitim_rotasyon, etiket: 'Rotasyon' },
    { checked: girdi.ek2.egitim_is_zenginlestirme, etiket: 'İş Zenginleştirme' },
    { checked: girdi.ek2.egitim_is_disinda, etiket: 'İş dışında eğitim' },
    {
      checked: girdi.ek2.egitim_diger,
      etiket: 'Diğer',
      ekstra: girdi.ek2.egitim_diger_metin || undefined,
    },
  ]

  font(doc, false)
  doc.fontSize(8.5)
  const egitimCol = icW / 5
  egitimler.forEach((e, i) => {
    const x = MARGIN + i * egitimCol
    kutu(doc, x, y, boxSize, boxSize, e.checked)
    doc.text(e.etiket, x + boxSize + 3, y + 1, { width: egitimCol - boxSize - 6 })
  })
  y += 28
  if (girdi.ek2.egitim_diger && girdi.ek2.egitim_diger_metin) {
    font(doc, false)
    doc.fontSize(8).text(`Diğer: ${girdi.ek2.egitim_diger_metin}`, MARGIN, y, { width: icW })
    y += 14
  }

  font(doc, true)
  doc.fontSize(9).text('Eğitimle ilgili ifade edilmesi gereken diğer önemli noktalar:', MARGIN, y)
  y += 14
  font(doc, false)
  const notlar = girdi.ek2.egitim_notlar || ' '
  const notH = Math.max(40, doc.heightOfString(notlar, { width: icW - 12 }) + 10)
  doc.rect(MARGIN, y, icW, notH).stroke('#333')
  doc.text(notlar, MARGIN + 6, y + 5, { width: icW - 12 })
  y += notH + 28

  // İmza satırı
  const imzaW = icW / 3
  const imzalar = [
    { baslik: 'Değerlenen Kişinin\nAdı Soyadı', ad: girdi.ad_soyad },
    { baslik: '1.Derece Değerleyicinin\nAdı Soyadı', ad: girdi.amir1_ad ?? '' },
    { baslik: '2.Derece Değerleyicinin\nAdı Soyadı', ad: girdi.amir2_ad ?? '' },
  ]
  imzalar.forEach((im, i) => {
    const x = MARGIN + i * imzaW
    font(doc, true)
    doc.fontSize(8).text(im.baslik, x + 4, y, { width: imzaW - 8, align: 'center' })
    font(doc, false)
    doc.fontSize(9).text(im.ad || ' ', x + 4, y + 28, { width: imzaW - 8, align: 'center' })
    doc.fontSize(8).text('İMZA', x + 4, y + 58, { width: imzaW - 8, align: 'center' })
  })

  doc.end()
  return done
}
