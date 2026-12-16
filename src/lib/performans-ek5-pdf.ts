import path from 'node:path'
import PDFDocument from 'pdfkit'
import {
  PERF_PUAN_BANDA,
  performansEk5BolumBasligi,
  performansPuanBandi,
} from '@/lib/performans'
import type { PerformansEk5OnizleVeri } from '@/app/(dashboard)/performans/actions'

/** Tek A4 — dar kenar, düşük satır yüksekliği */
const MARGIN = 22
const PAGE_W = 595.28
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

function kisalt(metin: string, max: number): string {
  const t = metin.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  return `${t.slice(0, Math.max(0, max - 1))}…`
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
  doc.fontSize(9).fillColor('#111').text('YETKİNLİK BAZLI PERFORMANS DEĞERLENDİRME FORMU', MARGIN, y, {
    width: icW,
    align: 'center',
  })
  y = doc.y + 3
  doc.moveTo(MARGIN, y).lineTo(MARGIN + icW, y).stroke('#333')
  y += 5

  font(doc, false)
  doc.fontSize(6.5).fillColor('#111')
  const bilgiSol = [
    `Yöneticinin/Çalışanın Adı ve Soyadı: ${kisalt(veri.ad_soyad, 36)}`,
    `T.C. Kimlik No: ${veri.tckn ?? '…………………'}`,
    `Sicil No: ${veri.sicil_no}`,
    `Kadro Ünvanı: ${kisalt(veri.kadro_unvani ?? '…………………', 34)}`,
  ]
  const bilgiSag = [
    `Tarih: ${veri.islem_tarihi ?? `……/……/${veri.donem_yil}`}`,
    `Görev Ünvanı: ${kisalt(veri.gorev_unvani ?? '…………………', 34)}`,
    `Görev Yeri: ${kisalt(veri.gorev_yeri ?? '…………………', 40)}`,
  ]
  const colW = icW / 2
  const solY = y
  const bilgiSatir = 9
  bilgiSol.forEach((t, i) => doc.text(t, MARGIN, solY + i * bilgiSatir, { width: colW - 4, lineBreak: false }))
  bilgiSag.forEach((t, i) =>
    doc.text(t, MARGIN + colW, solY + i * bilgiSatir, { width: colW - 4, lineBreak: false }),
  )
  y = solY + Math.max(bilgiSol.length, bilgiSag.length) * bilgiSatir + 3

  font(doc, false)
  doc.fontSize(6).fillColor('#475569').text('Her soru için 1–5 arası puanlama yapılacaktır.', MARGIN, y, {
    width: icW,
    lineBreak: false,
  })
  y += 9

  const noW = 18
  const puanW = 30
  const kriterW = icW - noW - (veri.tek_amir ? puanW : puanW * 2)
  const headerH = 12
  const bolumH = 11

  function tabloBaslik(yy: number) {
    doc.save()
    doc.rect(MARGIN, yy, icW, headerH).fill('#eeeeee')
    doc.restore()
    doc.rect(MARGIN, yy, icW, headerH).stroke('#333')
    font(doc, true)
    doc.fontSize(6.5).fillColor('#111')
    doc.text('No', MARGIN, yy + 2.5, { width: noW, align: 'center', lineBreak: false })
    doc.text('Değerlendirme Kriterleri', MARGIN + noW + 2, yy + 2.5, {
      width: kriterW - 4,
      lineBreak: false,
    })
    doc.text('I. Amir', MARGIN + noW + kriterW, yy + 2.5, {
      width: puanW,
      align: 'center',
      lineBreak: false,
    })
    if (!veri.tek_amir) {
      doc.text('II. Amir', MARGIN + noW + kriterW + puanW, yy + 2.5, {
        width: puanW,
        align: 'center',
        lineBreak: false,
      })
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
      doc.save()
      doc.rect(MARGIN, y, icW, bolumH).fill('#f1f5f9')
      doc.restore()
      doc.rect(MARGIN, y, icW, bolumH).stroke('#333')
      font(doc, true)
      doc.fontSize(6.5).fillColor('#111').text(bolum, MARGIN, y + 2, {
        width: icW,
        align: 'center',
        lineBreak: false,
      })
      y += bolumH
    }

    const baslik = kisalt(k.baslik, 72)
    const aciklama = k.aciklama ? kisalt(k.aciklama, 95) : null
    font(doc, true)
    doc.fontSize(6.5)
    const baslikH = doc.heightOfString(baslik, { width: kriterW - 5 })
    font(doc, false)
    doc.fontSize(5.5)
    const aciklamaH = aciklama ? doc.heightOfString(aciklama, { width: kriterW - 5 }) : 0
    const rowH = Math.max(14, Math.ceil(baslikH + (aciklamaH ? aciklamaH + 1 : 0) + 4))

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
    doc.fontSize(6.5).fillColor('#111').text(String(k.kod), MARGIN, y + rowH / 2 - 3.5, {
      width: noW,
      align: 'center',
      lineBreak: false,
    })
    font(doc, true)
    doc.fontSize(6.5).text(baslik, MARGIN + noW + 2, y + 2, { width: kriterW - 5 })
    if (aciklama) {
      font(doc, false)
      doc.fontSize(5.5).fillColor('#475569').text(aciklama, MARGIN + noW + 2, doc.y, {
        width: kriterW - 5,
      })
      doc.fillColor('#111')
    }
    font(doc, true)
    doc.fontSize(7).text(k.puan_amir1 != null ? String(k.puan_amir1) : '', MARGIN + noW + kriterW, y + rowH / 2 - 4, {
      width: puanW,
      align: 'center',
      lineBreak: false,
    })
    if (!veri.tek_amir) {
      doc.text(
        k.puan_amir2 != null ? String(k.puan_amir2) : '',
        MARGIN + noW + kriterW + puanW,
        y + rowH / 2 - 4,
        { width: puanW, align: 'center', lineBreak: false },
      )
    }
    y += rowH
  }

  const footH = 12
  doc.save()
  doc.rect(MARGIN, y, icW, footH).fill('#f8fafc')
  doc.restore()
  doc.rect(MARGIN, y, icW, footH).stroke('#333')
  font(doc, true)
  doc.fontSize(6.5).fillColor('#111').text('GENEL TOPLAM', MARGIN + 3, y + 2.5, {
    width: noW + kriterW - 6,
    align: 'right',
    lineBreak: false,
  })
  doc.text(veri.puan_amir1 != null ? String(veri.puan_amir1) : '', MARGIN + noW + kriterW, y + 2.5, {
    width: puanW,
    align: 'center',
    lineBreak: false,
  })
  if (!veri.tek_amir) {
    doc.text(veri.puan_amir2 != null ? String(veri.puan_amir2) : '', MARGIN + noW + kriterW + puanW, y + 2.5, {
      width: puanW,
      align: 'center',
      lineBreak: false,
    })
  }
  y += footH

  const band = performansPuanBandi(veri.ortalama)
  doc.rect(MARGIN, y, icW, footH).stroke('#333')
  font(doc, true)
  doc.fontSize(6.5).text(
    `NOT ORTALAMASI (1. ve 2. Amirin Notlarının Ortalaması): ${veri.ortalama ?? '—'} (${band})`,
    MARGIN,
    y + 2.5,
    { width: icW, align: 'center', lineBreak: false },
  )
  y += footH + 4

  font(doc, false)
  doc.fontSize(5.5).fillColor('#334155')
  const bantMetin = PERF_PUAN_BANDA.map(b => {
    const isaret = veri.ortalama != null && band === b.etiket ? '✓' : ' '
    return `(${isaret}) ${b.min}–${b.max} ${b.etiket}`
  }).join(' · ')
  doc.text(`Puanlama: ${bantMetin}`, MARGIN, y, { width: icW, lineBreak: false })
  y += 10

  doc.moveTo(MARGIN, y).lineTo(MARGIN + icW, y).stroke('#cbd5e1')
  y += 6

  const imzaColW = veri.tek_amir ? icW : icW / 2 - 6
  const imzaH = 28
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
      x: MARGIN + icW / 2 + 6,
    })
  }

  for (const col of imzaCols) {
    font(doc, true)
    doc.fontSize(6.5).fillColor('#111').text(col.baslik, col.x, y, { lineBreak: false })
    font(doc, false)
    doc.fontSize(6).text(`Ünvanı: ${kisalt(col.unvan ?? '…………………', 40)}`, col.x, y + 10, {
      width: imzaColW,
      lineBreak: false,
    })
    doc.text(`Adı ve Soyadı: ${kisalt(col.ad ?? '…………………', 36)}`, col.x, y + 19, {
      width: imzaColW,
      lineBreak: false,
    })
    if (col.buf) {
      try {
        doc.image(col.buf, col.x, y + 28, { height: imzaH, fit: [imzaColW - 8, imzaH] })
      } catch {
        doc.text('İmza: …………………', col.x, y + 36, { lineBreak: false })
      }
    } else {
      doc.text('İmza: …………………', col.x, y + 36, { lineBreak: false })
    }
    doc.text(`Tarih: ${col.tarih ?? '—'}`, col.x, y + 28 + imzaH + 2, {
      width: imzaColW,
      lineBreak: false,
    })
  }

  doc.end()
  return done
}