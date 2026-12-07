import path from 'node:path'
import PDFDocument from 'pdfkit'
import { ANKET_PUAN_OLCEK, anketCevapBloklari, anketTipEtiket, type AnketCevapGorunumSoru, type AnketSoruTipi } from '@/lib/anket'

const MARGIN = 42
const PAGE_W = 595.28
const PAGE_H = 841.89
const FONT_NORMAL = path.join(process.cwd(), 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf')
const FONT_BOLD = path.join(process.cwd(), 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf')

type PdfDoc = InstanceType<typeof PDFDocument>

export type AnketFormPdfSoru = {
  sira: number
  metin: string
  tip: AnketSoruTipi
  secenekler: string[]
}

function pdfBuffer(doc: PdfDoc): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    doc.on('data', c => chunks.push(c as Buffer))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
  })
}

function yerAc(doc: PdfDoc, y: number, ihtiyac: number): number {
  if (y + ihtiyac <= PAGE_H - MARGIN) return y
  doc.addPage()
  return MARGIN
}

function kutuCiz(doc: PdfDoc, x: number, y: number, kare: boolean) {
  if (kare) doc.rect(x, y, 10, 10).strokeColor('#334155').stroke()
  else doc.circle(x + 5, y + 5, 5).strokeColor('#334155').stroke()
}

function matrisPdf(
  doc: PdfDoc,
  y: number,
  icW: number,
  baslikMetin: string,
  tip: AnketSoruTipi,
  secenekler: string[],
  satirlar: { soru: AnketCevapGorunumSoru; no: number }[],
): number {
  const ilkW = Math.min(230, Math.max(160, icW * 0.42))
  const kalan = icW - ilkW
  const kolonW = kalan / Math.max(secenekler.length, 1)
  const yatay = secenekler.every(s => s.trim().length <= 16) && secenekler.length <= 6
  const baslikH = yatay ? 28 : 92

  function baslikSatiri(basY: number): number {
    doc.save()
    doc.rect(MARGIN, basY, icW, baslikH).fill('#1e293b')
    doc.restore()
    doc.font(FONT_BOLD).fontSize(9).fillColor('#ffffff').text(baslikMetin, MARGIN + 6, basY + (yatay ? 9 : baslikH - 18), {
      width: ilkW - 10,
    })
    secenekler.forEach((secenek, i) => {
      const x = MARGIN + ilkW + i * kolonW
      if (yatay) {
        doc.font(FONT_BOLD).fontSize(8).fillColor('#ffffff').text(secenek, x + 2, basY + 8, {
          width: kolonW - 4,
          align: 'center',
        })
        return
      }
      doc.save()
      doc.translate(x + kolonW / 2, basY + baslikH - 8)
      doc.rotate(-90)
      doc.font(FONT_BOLD).fontSize(8).fillColor('#ffffff').text(secenek, 0, -4, { width: baslikH - 16, align: 'left' })
      doc.restore()
    })
    return basY + baslikH
  }

  y = yerAc(doc, y, baslikH + 28)
  y = baslikSatiri(y)

  for (const { soru, no } of satirlar) {
    doc.font(FONT_NORMAL).fontSize(9)
    const metin = `${no}. ${soru.metin}`
    const metinH = Math.max(22, doc.heightOfString(metin, { width: ilkW - 12 }) + 10)
    if (y + metinH > PAGE_H - MARGIN) {
      doc.addPage()
      y = baslikSatiri(MARGIN)
    }
    doc.rect(MARGIN, y, icW, metinH).strokeColor('#cbd5e1').stroke()
    doc.font(FONT_NORMAL).fontSize(9).fillColor('#0f172a').text(metin, MARGIN + 6, y + 6, { width: ilkW - 12 })
    secenekler.forEach((_, i) => {
      const x = MARGIN + ilkW + i * kolonW
      kutuCiz(doc, x + kolonW / 2 - 5, y + metinH / 2 - 5, tip === 'coklu_secim')
    })
    y += metinH
  }
  return y + 10
}

export async function anketFormPdfBuffer(girdi: {
  baslik: string
  aciklama: string
  sorular: AnketFormPdfSoru[]
}): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: MARGIN })
  const done = pdfBuffer(doc)
  const icW = PAGE_W - MARGIN * 2
  let y = MARGIN

  doc.font(FONT_BOLD).fontSize(11).fillColor('#0f172a').text('T.C.', MARGIN, y, { width: icW, align: 'center' })
  y = doc.y + 2
  doc.fontSize(12).text('ADAPAZARI BELEDİYE BAŞKANLIĞI', MARGIN, y, { width: icW, align: 'center' })
  y = doc.y + 2
  doc.font(FONT_NORMAL).fontSize(10).text('İnsan Kaynakları ve Eğitim Müdürlüğü', MARGIN, y, { width: icW, align: 'center' })
  y = doc.y + 12
  doc.font(FONT_BOLD).fontSize(14).text(girdi.baslik, MARGIN, y, { width: icW, align: 'center' })
  y = doc.y + 6
  if (girdi.aciklama.trim()) {
    doc.font(FONT_NORMAL).fontSize(9).fillColor('#334155').text(girdi.aciklama.trim(), MARGIN, y, { width: icW })
    y = doc.y + 8
  }
  doc.font(FONT_NORMAL).fontSize(9).fillColor('#334155').text(
    'Bu form boştur. Cevap ad ve sicil olmadan anket bağlantısından gönderilir.',
    MARGIN,
    y,
    { width: icW },
  )
  y = doc.y + 14

  if (girdi.sorular.length === 0) {
    doc.font(FONT_NORMAL).fontSize(10).fillColor('#64748b').text('Bu ankette soru yok.', MARGIN, y, { width: icW })
  }

  const gorunum: AnketCevapGorunumSoru[] = girdi.sorular.map((soru, i) => ({
    id: `pdf-${i}`,
    sira: soru.sira,
    metin: soru.metin,
    tip: soru.tip,
    secenekler: soru.secenekler,
  }))
  const bloklar = anketCevapBloklari(gorunum)

  for (const blok of bloklar) {
    if (blok.tur === 'baslik') {
      y = yerAc(doc, y, 28)
      doc.save()
      doc.rect(MARGIN, y, icW, 22).fill('#1e293b')
      doc.restore()
      doc.font(FONT_BOLD).fontSize(10).fillColor('#ffffff').text(blok.metin, MARGIN + 8, y + 6, { width: icW - 16 })
      y += 30
      continue
    }
    if (blok.tur === 'matris') {
      y = matrisPdf(doc, y, icW, blok.baslikMetin, blok.tip, blok.secenekler, blok.satirlar)
      continue
    }
    const soru = blok.soru
    y = yerAc(doc, y, 48)
    doc.font(FONT_BOLD).fontSize(10).fillColor('#0f172a').text(
      `Soru ${blok.no} · ${anketTipEtiket(soru.tip)}`,
      MARGIN,
      y,
      { width: icW },
    )
    y = doc.y + 2
    doc.font(FONT_NORMAL).fontSize(10).text(soru.metin, MARGIN, y, { width: icW })
    y = doc.y + 8

    if (soru.tip === 'metin') {
      for (let k = 0; k < 3; k += 1) {
        y = yerAc(doc, y, 18)
        doc.moveTo(MARGIN, y + 12).lineTo(MARGIN + icW, y + 12).strokeColor('#cbd5e1').stroke()
        y += 18
      }
    } else if (soru.tip === 'puan') {
      y = yerAc(doc, y, 36)
      ;[1, 2, 3, 4, 5].forEach((puan, i) => {
        const x = MARGIN + i * 36
        doc.circle(x + 8, y + 8, 7).strokeColor('#334155').stroke()
        doc.font(FONT_NORMAL).fontSize(9).fillColor('#0f172a').text(String(puan), x + 18, y + 4, { lineBreak: false })
      })
      y += 22
      doc.font(FONT_NORMAL).fontSize(8).fillColor('#64748b').text(ANKET_PUAN_OLCEK, MARGIN, y, { width: icW })
      y = doc.y + 8
    } else {
      const secenekler = soru.tip === 'evet_hayir' ? ['Evet', 'Hayır'] : soru.secenekler
      for (const secenek of secenekler) {
        y = yerAc(doc, y, 18)
        if (soru.tip === 'coklu_secim') {
          doc.rect(MARGIN, y, 10, 10).strokeColor('#334155').stroke()
        } else {
          doc.circle(MARGIN + 5, y + 5, 5).strokeColor('#334155').stroke()
        }
        doc.font(FONT_NORMAL).fontSize(10).fillColor('#0f172a').text(secenek, MARGIN + 18, y - 1, { width: icW - 18 })
        y = Math.max(y + 16, doc.y + 4)
      }
    }
    y += 8
  }

  doc.end()
  return done
}
