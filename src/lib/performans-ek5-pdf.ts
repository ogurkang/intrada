import path from 'node:path'
import PDFDocument from 'pdfkit'
import {
  PERF_PUAN_BANDA,
  performansEk5BolumBasligi,
  performansPuanBandi,
} from '@/lib/performans'
import type { PerformansEk5OnizleVeri } from '@/app/(dashboard)/performans/actions'

const MARGIN = 36
const PAGE_W = 595.28
const PAGE_H = 841.89
const FONT_NORMAL = path.join(process.cwd(), 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf')
const FONT_BOLD = path.join(process.cwd(), 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf')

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

async function imzaBuffer(url: string | null | undefined): Promise<Buffer | null> {
  if (!url) return null
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    return Buffer.from(await res.arrayBuffer())
  } catch {
    return null
  }
}

function yerAc(doc: PdfDoc, y: number, ihtiyac: number): number {
  if (y + ihtiyac <= PAGE_H - MARGIN) return y
  doc.addPage()
  return MARGIN
}

export async function performansEk5PdfOlustur(
  veri: PerformansEk5OnizleVeri,
  imzaBuf?: { amir1?: Buffer | null; amir2?: Buffer | null },
): Promise<Buffer> {
  const [imza1Fetched, imza2Fetched] = await Promise.all([
    imzaBuf?.amir1 !== undefined ? Promise.resolve(imzaBuf.amir1) : imzaBuffer(veri.amir1_imza_url),
    veri.tek_amir
      ? Promise.resolve(null)
      : imzaBuf?.amir2 !== undefined
        ? Promise.resolve(imzaBuf.amir2)
        : imzaBuffer(veri.amir2_imza_url),
  ])
  const imza1 = imza1Fetched
  const imza2 = imza2Fetched

  const doc = new PDFDocument({ size: 'A4', margin: MARGIN })
  const done = pdfBuffer(doc)
  const icW = PAGE_W - MARGIN * 2
  let y = MARGIN

  font(doc, true)
  doc.fontSize(11).fillColor('#111').text('YETKİNLİK BAZLI PERFORMANS DEĞERLENDİRME FORMU', MARGIN, y, {
    width: icW,
    align: 'center',
  })
  y = doc.y + 8
  doc.moveTo(MARGIN, y).lineTo(MARGIN + icW, y).stroke('#333')
  y += 8

  font(doc, false)
  doc.fontSize(8).fillColor('#111')
  const bilgiSol = [
    `Yöneticinin/Çalışanın Adı ve Soyadı: ${veri.ad_soyad}`,
    `T.C. Kimlik No: ${veri.tckn ?? '…………………'}`,
    `Sicil No: ${veri.sicil_no}`,
    `Kadro Ünvanı: ${veri.kadro_unvani ?? '…………………'}`,
  ]
  const bilgiSag = [
    `Tarih: ${veri.islem_tarihi ?? `……/……/${veri.donem_yil}`}`,
    `Görev Ünvanı: ${veri.gorev_unvani ?? '…………………'}`,
    `Görev Yeri: ${veri.gorev_yeri ?? '…………………'}`,
  ]
  const colW = icW / 2
  const solY = y
  bilgiSol.forEach((t, i) => doc.text(t, MARGIN, solY + i * 12, { width: colW - 6 }))
  bilgiSag.forEach((t, i) => doc.text(t, MARGIN + colW, solY + i * 12, { width: colW - 6 }))
  y = solY + Math.max(bilgiSol.length, bilgiSag.length) * 12 + 6

  font(doc, false)
  doc.fontSize(7.5).fillColor('#475569').text('Her soru için 1–5 arası puanlama yapılacaktır.', MARGIN, y, {
    width: icW,
  })
  y = doc.y + 6

  const noW = 22
  const puanW = 36
  const kriterW = icW - noW - (veri.tek_amir ? puanW : puanW * 2)
  const headerH = 16

  function tabloBaslik(yy: number) {
    doc.save()
    doc.rect(MARGIN, yy, icW, headerH).fill('#eeeeee')
    doc.restore()
    doc.rect(MARGIN, yy, icW, headerH).stroke('#333')
    font(doc, true)
    doc.fontSize(7).fillColor('#111')
    doc.text('No', MARGIN, yy + 4, { width: noW, align: 'center' })
    doc.text('Değerlendirme Kriterleri', MARGIN + noW + 2, yy + 4, { width: kriterW - 4 })
    doc.text('I. Amir', MARGIN + noW + kriterW, yy + 4, { width: puanW, align: 'center' })
    if (!veri.tek_amir) {
      doc.text('II. Amir', MARGIN + noW + kriterW + puanW, yy + 4, { width: puanW, align: 'center' })
    }
    doc.moveTo(MARGIN + noW, yy).lineTo(MARGIN + noW, yy + headerH).stroke('#333')
    doc.moveTo(MARGIN + noW + kriterW, yy).lineTo(MARGIN + noW + kriterW, yy + headerH).stroke('#333')
    if (!veri.tek_amir) {
      doc
        .moveTo(MARGIN + noW + kriterW + puanW, yy)
        .lineTo(MARGIN + noW + kriterW + puanW, yy + headerH)
        .stroke('#333')
    }
    return yy + headerH
  }

  y = tabloBaslik(y)

  for (const k of veri.kriterler) {
    const bolum = performansEk5BolumBasligi(k.kod)
    if (bolum) {
      y = yerAc(doc, y, 18)
      doc.save()
      doc.rect(MARGIN, y, icW, 16).fill('#f1f5f9')
      doc.restore()
      doc.rect(MARGIN, y, icW, 16).stroke('#333')
      font(doc, true)
      doc.fontSize(7.5).fillColor('#111').text(bolum, MARGIN, y + 4, { width: icW, align: 'center' })
      y += 16
    }

    font(doc, true)
    const baslikH = doc.heightOfString(k.baslik, { width: kriterW - 6 })
    font(doc, false)
    const aciklamaH = k.aciklama ? doc.heightOfString(k.aciklama, { width: kriterW - 6, lineGap: 0 }) : 0
    const rowH = Math.max(18, Math.ceil(baslikH + (aciklamaH ? aciklamaH + 2 : 0) + 8))

    y = yerAc(doc, y, rowH)
    if (y === MARGIN) y = tabloBaslik(y)

    doc.rect(MARGIN, y, icW, rowH).stroke('#333')
    doc.moveTo(MARGIN + noW, y).lineTo(MARGIN + noW, y + rowH).stroke('#333')
    doc.moveTo(MARGIN + noW + kriterW, y).lineTo(MARGIN + noW + kriterW, y + rowH).stroke('#333')
    if (!veri.tek_amir) {
      doc
        .moveTo(MARGIN + noW + kriterW + puanW, y)
        .lineTo(MARGIN + noW + kriterW + puanW, y + rowH)
        .stroke('#333')
    }

    font(doc, false)
    doc.fontSize(7).text(String(k.kod), MARGIN, y + rowH / 2 - 4, { width: noW, align: 'center' })
    font(doc, true)
    doc.fontSize(7).text(k.baslik, MARGIN + noW + 3, y + 3, { width: kriterW - 6 })
    if (k.aciklama) {
      font(doc, false)
      doc.fontSize(6.5).fillColor('#475569').text(k.aciklama, MARGIN + noW + 3, doc.y + 1, {
        width: kriterW - 6,
      })
      doc.fillColor('#111')
    }
    font(doc, true)
    doc.fontSize(8).text(k.puan_amir1 != null ? String(k.puan_amir1) : '', MARGIN + noW + kriterW, y + rowH / 2 - 5, {
      width: puanW,
      align: 'center',
    })
    if (!veri.tek_amir) {
      doc.text(
        k.puan_amir2 != null ? String(k.puan_amir2) : '',
        MARGIN + noW + kriterW + puanW,
        y + rowH / 2 - 5,
        { width: puanW, align: 'center' },
      )
    }
    y += rowH
  }

  const footH = 18
  y = yerAc(doc, y, footH * 2 + 8)
  doc.save()
  doc.rect(MARGIN, y, icW, footH).fill('#f8fafc')
  doc.restore()
  doc.rect(MARGIN, y, icW, footH).stroke('#333')
  font(doc, true)
  doc.fontSize(7.5).text('GENEL TOPLAM', MARGIN + 4, y + 4, { width: noW + kriterW - 8, align: 'right' })
  doc.text(veri.puan_amir1 != null ? String(veri.puan_amir1) : '', MARGIN + noW + kriterW, y + 4, {
    width: puanW,
    align: 'center',
  })
  if (!veri.tek_amir) {
    doc.text(veri.puan_amir2 != null ? String(veri.puan_amir2) : '', MARGIN + noW + kriterW + puanW, y + 4, {
      width: puanW,
      align: 'center',
    })
  }
  y += footH

  const band = performansPuanBandi(veri.ortalama)
  doc.rect(MARGIN, y, icW, footH).stroke('#333')
  font(doc, true)
  doc.fontSize(7.5).text(
    `NOT ORTALAMASI (1. ve 2. Amirin Notlarının Ortalaması): ${veri.ortalama ?? '—'} (${band})`,
    MARGIN,
    y + 4,
    { width: icW, align: 'center' },
  )
  y += footH + 8

  font(doc, false)
  doc.fontSize(7).fillColor('#334155')
  const bantMetin = PERF_PUAN_BANDA.map(b => {
    const isaret = veri.ortalama != null && band === b.etiket ? '✓' : ' '
    return `(${isaret}) ${b.min}–${b.max} ${b.etiket}`
  }).join(' · ')
  doc.text(`Puanlama: ${bantMetin}`, MARGIN, y, { width: icW })
  y = doc.y + 14

  y = yerAc(doc, y, 110)
  doc.moveTo(MARGIN, y).lineTo(MARGIN + icW, y).stroke('#cbd5e1')
  y += 10

  const imzaColW = veri.tek_amir ? icW : icW / 2 - 8
  const imzaCols = [
    {
      baslik: '1. Amir',
      unvan: veri.amir1_unvan,
      ad: veri.amir1_ad,
      tarih: veri.amir1_tarih,
      buf: imza1,
      x: MARGIN,
    },
  ]
  if (!veri.tek_amir) {
    imzaCols.push({
      baslik: '2. Amir',
      unvan: veri.amir2_unvan,
      ad: veri.amir2_ad,
      tarih: veri.amir2_tarih,
      buf: imza2,
      x: MARGIN + icW / 2 + 8,
    })
  }

  for (const col of imzaCols) {
    font(doc, true)
    doc.fontSize(8).fillColor('#111').text(col.baslik, col.x, y)
    font(doc, false)
    doc.fontSize(7.5).text(`Ünvanı: ${col.unvan ?? '…………………'}`, col.x, y + 14, { width: imzaColW })
    doc.text(`Adı ve Soyadı: ${col.ad ?? '…………………'}`, col.x, y + 26, { width: imzaColW })
    if (col.buf) {
      try {
        doc.image(col.buf, col.x, y + 40, { height: 40, fit: [imzaColW - 10, 40] })
      } catch {
        doc.text('İmza: …………………', col.x, y + 52)
      }
    } else {
      doc.text('İmza: …………………', col.x, y + 52)
    }
    doc.text(`Tarih: ${col.tarih ?? '—'}`, col.x, y + 88, { width: imzaColW })
  }

  doc.end()
  return done
}
