import path from 'node:path'
import PDFDocument from 'pdfkit'
import {
  PERF_PUAN_BANDA,
  performansEk5BolumBasligi,
  performansPuanBandi,
} from '@/lib/performans'
import type { PerformansEk5OnizleVeri } from '@/app/(dashboard)/performans/actions'

/** A4 yazdırılabilir alan: her kenardan 2,5 cm (denemeyle tek sayfaya sığdırıldı) */
const MARGIN_MM = 25
const MARGIN = (MARGIN_MM * 72) / 25.4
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
  const maxY = PAGE_H - MARGIN
  let y = MARGIN

  font(doc, true)
  doc.fontSize(10).fillColor('#111').text('YETKİNLİK BAZLI PERFORMANS DEĞERLENDİRME FORMU', MARGIN, y, {
    width: icW,
    align: 'center',
  })
  y = doc.y + 4
  doc.moveTo(MARGIN, y).lineTo(MARGIN + icW, y).stroke('#333')
  y += 6

  font(doc, false)
  doc.fontSize(7.5).fillColor('#111')
  // Sol ~%58, sağ sütun daha sağda; satır yüksekliği içeriğe göre (uzun müdürlük/ünvan üst üste binmesin)
  const solW = icW * 0.58
  const sagGap = 10
  const sagX = MARGIN + solW + sagGap
  const sagW = icW - solW - sagGap
  const bilgiMinH = 11
  const bilgiGap = 2

  function bilgiCiftSatir(solMetin: string, sagMetin: string, yy: number): number {
    font(doc, false)
    doc.fontSize(7.5)
    const solH = Math.max(bilgiMinH, doc.heightOfString(solMetin, { width: solW }))
    const sagH = Math.max(bilgiMinH, doc.heightOfString(sagMetin, { width: sagW }))
    const h = Math.max(solH, sagH)
    doc.text(solMetin, MARGIN, yy, { width: solW })
    doc.text(sagMetin, sagX, yy, { width: sagW })
    return yy + h + bilgiGap
  }

  y = bilgiCiftSatir(
    `Yöneticinin/Çalışanın Adı ve Soyadı: ${String(veri.ad_soyad ?? '').trim()}`,
    `Tarih: ${veri.islem_tarihi ?? `……/……/${veri.donem_yil}`}`,
    y,
  )
  y = bilgiCiftSatir(
    `T.C. Kimlik No: ${veri.tckn ?? '…………………'}`,
    `Görev Ünvanı: ${String(veri.gorev_unvani ?? '…………………').trim() || '…………………'}`,
    y,
  )
  y = bilgiCiftSatir(
    `Sicil No: ${veri.sicil_no}`,
    `Görev Yeri: ${String(veri.gorev_yeri ?? '…………………').trim() || '…………………'}`,
    y,
  )
  y += 2

  font(doc, false)
  doc.fontSize(7).fillColor('#475569').text('Her soru için 1–5 arası puanlama yapılacaktır.', MARGIN, y, {
    width: icW,
    lineBreak: false,
  })
  y += 11

  const noW = 20
  const puanW = 32
  const kriterW = icW - noW - (veri.tek_amir ? puanW : puanW * 2)
  const headerH = 14
  const bolumH = 13

  function tabloBaslik(yy: number) {
    doc.save()
    doc.rect(MARGIN, yy, icW, headerH).fill('#eeeeee')
    doc.restore()
    doc.rect(MARGIN, yy, icW, headerH).stroke('#333')
    font(doc, true)
    doc.fontSize(7).fillColor('#111')
    doc.text('No', MARGIN, yy + 3.5, { width: noW, align: 'center', lineBreak: false })
    doc.text('Değerlendirme Kriterleri', MARGIN + noW + 2, yy + 3.5, {
      width: kriterW - 4,
      lineBreak: false,
    })
    doc.text('I. Amir', MARGIN + noW + kriterW, yy + 3.5, {
      width: puanW,
      align: 'center',
      lineBreak: false,
    })
    if (!veri.tek_amir) {
      doc.text('II. Amir', MARGIN + noW + kriterW + puanW, yy + 3.5, {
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

  /** İmza + tarih bloğu için alt rezerv (taşınca pdfkit yeni sayfa açmasın) */
  const imzaRezerv = 86
  const footRezerv = 14 * 2 + 6 + 12 + 8

  for (let idx = 0; idx < veri.kriterler.length; idx++) {
    const k = veri.kriterler[idx]
    const bolum = performansEk5BolumBasligi(k.kod)
    if (bolum) {
      doc.save()
      doc.rect(MARGIN, y, icW, bolumH).fill('#f1f5f9')
      doc.restore()
      doc.rect(MARGIN, y, icW, bolumH).stroke('#333')
      font(doc, true)
      doc.fontSize(7).fillColor('#111').text(bolum, MARGIN, y + 3, {
        width: icW,
        align: 'center',
        lineBreak: false,
      })
      y += bolumH
    }

    const kalanKriter = veri.kriterler.length - idx
    const kalanBolum = veri.kriterler
      .slice(idx + 1)
      .filter(x => performansEk5BolumBasligi(x.kod)).length
    const yerKaldi = maxY - y - footRezerv - imzaRezerv - kalanBolum * bolumH
    const hedefSatir = Math.max(13, Math.floor(yerKaldi / Math.max(1, kalanKriter)))

    const baslik = kisalt(k.baslik, 90)
    let aciklama = k.aciklama ? kisalt(k.aciklama, 100) : null
    font(doc, true)
    doc.fontSize(7)
    let baslikH = doc.heightOfString(baslik, { width: kriterW - 5 })
    font(doc, false)
    doc.fontSize(6)
    let aciklamaH = aciklama ? doc.heightOfString(aciklama, { width: kriterW - 5 }) : 0
    let rowH = Math.max(14, Math.ceil(baslikH + (aciklamaH ? aciklamaH + 1 : 0) + 4))

    // Tek sayfada kalmak için gerektiğinde açıklamayı kısalt / kaldır
    if (rowH > hedefSatir && aciklama) {
      aciklama = kisalt(aciklama, 55)
      doc.fontSize(6)
      aciklamaH = doc.heightOfString(aciklama, { width: kriterW - 5 })
      rowH = Math.max(14, Math.ceil(baslikH + aciklamaH + 1 + 3))
    }
    if (rowH > hedefSatir) {
      aciklama = null
      aciklamaH = 0
      rowH = Math.max(13, Math.min(hedefSatir, Math.ceil(baslikH + 3)))
    }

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
    doc.fontSize(7).fillColor('#111').text(String(k.kod), MARGIN, y + rowH / 2 - 4, {
      width: noW,
      align: 'center',
      lineBreak: false,
    })
    font(doc, true)
    doc.fontSize(7).text(baslik, MARGIN + noW + 2, y + 2, { width: kriterW - 5 })
    if (aciklama) {
      font(doc, false)
      doc.fontSize(6).fillColor('#475569').text(aciklama, MARGIN + noW + 2, doc.y, {
        width: kriterW - 5,
      })
      doc.fillColor('#111')
    }
    font(doc, true)
    doc.fontSize(8).text(k.puan_amir1 != null ? String(k.puan_amir1) : '', MARGIN + noW + kriterW, y + rowH / 2 - 4.5, {
      width: puanW,
      align: 'center',
      lineBreak: false,
    })
    if (!veri.tek_amir) {
      doc.text(
        k.puan_amir2 != null ? String(k.puan_amir2) : '',
        MARGIN + noW + kriterW + puanW,
        y + rowH / 2 - 4.5,
        { width: puanW, align: 'center', lineBreak: false },
      )
    }
    y += rowH
  }

  const footH = 14
  doc.save()
  doc.rect(MARGIN, y, icW, footH).fill('#f8fafc')
  doc.restore()
  doc.rect(MARGIN, y, icW, footH).stroke('#333')
  font(doc, true)
  doc.fontSize(7.5).fillColor('#111').text('GENEL TOPLAM', MARGIN + 4, y + 3.5, {
    width: noW + kriterW - 8,
    align: 'right',
    lineBreak: false,
  })
  doc.text(veri.puan_amir1 != null ? String(veri.puan_amir1) : '', MARGIN + noW + kriterW, y + 3.5, {
    width: puanW,
    align: 'center',
    lineBreak: false,
  })
  if (!veri.tek_amir) {
    doc.text(veri.puan_amir2 != null ? String(veri.puan_amir2) : '', MARGIN + noW + kriterW + puanW, y + 3.5, {
      width: puanW,
      align: 'center',
      lineBreak: false,
    })
  }
  y += footH

  const band = performansPuanBandi(veri.ortalama)
  doc.rect(MARGIN, y, icW, footH).stroke('#333')
  font(doc, true)
  doc.fontSize(7.5).text(
    `NOT ORTALAMASI (1. ve 2. Amirin Notlarının Ortalaması): ${veri.ortalama ?? '—'} (${band})`,
    MARGIN,
    y + 3.5,
    { width: icW, align: 'center', lineBreak: false },
  )
  y += footH + 6

  font(doc, false)
  doc.fontSize(6.5).fillColor('#334155')
  const bantMetin = PERF_PUAN_BANDA.map(b => {
    const isaret = veri.ortalama != null && band === b.etiket ? '✓' : ' '
    return `(${isaret}) ${b.min}–${b.max} ${b.etiket}`
  }).join(' · ')
  doc.text(`Puanlama: ${bantMetin}`, MARGIN, y, { width: icW, lineBreak: false })
  y += 10

  const imzaColW = veri.tek_amir ? icW : icW / 2 - 8
  const imzaH = 26
  const imzaBlokH = 10 + 9 + 9 + imzaH + 10 // başlık + ünvan + ad + görsel + tarih
  // Taşmayı önle: imza bloğu sayfa dışına çıkmasın (pdfkit aksi halde yeni sayfa açar)
  y = Math.min(y + 4, maxY - imzaBlokH - 4)

  doc.moveTo(MARGIN, y).lineTo(MARGIN + icW, y).strokeColor('#cbd5e1').lineWidth(0.5).stroke()
  y += 6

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
    let iy = y
    font(doc, true)
    doc.fontSize(7).fillColor('#111').text(col.baslik, col.x, iy, {
      width: imzaColW,
      lineBreak: false,
    })
    iy += 9
    font(doc, false)
    doc.fontSize(6.5).text(`Ünvanı: ${kisalt(col.unvan ?? '…………………', 40)}`, col.x, iy, {
      width: imzaColW,
      lineBreak: false,
    })
    iy += 9
    doc.text(`Adı ve Soyadı: ${kisalt(col.ad ?? '…………………', 36)}`, col.x, iy, {
      width: imzaColW,
      lineBreak: false,
    })
    iy += 9
    if (col.buf) {
      try {
        doc.image(col.buf, col.x, iy, { height: imzaH, fit: [imzaColW - 8, imzaH] })
      } catch {
        doc.text('İmza: …………………', col.x, iy + 4, { width: imzaColW, lineBreak: false })
      }
    } else {
      doc.text('İmza: …………………', col.x, iy + 4, { width: imzaColW, lineBreak: false })
    }
    iy += imzaH + 2
    doc.text(`Tarih: ${col.tarih ?? '—'}`, col.x, iy, {
      width: imzaColW,
      lineBreak: false,
    })
  }

  doc.end()
  return done
}