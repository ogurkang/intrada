import path from 'node:path'
import PDFDocument from 'pdfkit'
import {
  mevcutOgrenimMerdiveni,
  type HesapSonuc,
  type OgrenimKayit,
} from '@/lib/derece-yukseltme-68b'
import {
  degerlendirmeSatirlari,
  hedefSartSatirlari,
  yagMetin,
} from '@/lib/derece-yukseltme-gorunum'

/** /hesaplama/emekli-ikramiye-maas PDF tablosu ile aynı hücre çizimi; satır yüksekliği metne göre büyür. */
const MARGIN = 40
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

function hucre(
  doc: PdfDoc,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  opts?: { bold?: boolean; align?: 'left' | 'center' | 'right'; size?: number; fill?: string; color?: string },
) {
  if (opts?.fill) {
    doc.save()
    doc.rect(x, y, w, h).fill(opts.fill)
    doc.restore()
  }
  doc.rect(x, y, w, h).stroke()
  const size = opts?.size ?? 8
  font(doc, opts?.bold)
  doc.fontSize(size).fillColor(opts?.color ?? '#0f172a')
  const pad = 4
  const maxW = Math.max(8, w - pad * 2)
  const textH = doc.heightOfString(text || ' ', { width: maxW })
  const ty = y + Math.max(pad, (h - textH) / 2)
  doc.text(text || ' ', x + pad, ty, {
    width: maxW,
    align: opts?.align ?? 'left',
    lineBreak: true,
    height: h - pad,
  })
}

function hucreYukseklik(doc: PdfDoc, text: string, w: number, size = 8, bold = false): number {
  font(doc, bold)
  doc.fontSize(size)
  return Math.max(18, doc.heightOfString(text || ' ', { width: Math.max(8, w - 8) }) + 8)
}

function sayfaBasi(doc: PdfDoc, y: number, ihtiyac: number): number {
  if (y + ihtiyac <= PAGE_H - MARGIN) return y
  doc.addPage()
  return MARGIN
}

function bolumBaslik(doc: PdfDoc, y: number, metin: string, icW: number): number {
  y = sayfaBasi(doc, y, 22)
  font(doc, true)
  doc.fontSize(9).fillColor('#0f172a').text(metin, MARGIN, y, { width: icW })
  font(doc, false)
  return doc.y + 6
}

function kimlikTablo(
  doc: PdfDoc,
  y: number,
  satirlar: { etiket: string; deger: string }[],
  icW: number,
): number {
  const etiketW = icW * 0.38
  const degerW = icW - etiketW
  for (const satir of satirlar) {
    const h = Math.max(
      hucreYukseklik(doc, satir.etiket, etiketW, 8, false),
      hucreYukseklik(doc, satir.deger, degerW, 8, true),
    )
    y = sayfaBasi(doc, y, h)
    hucre(doc, MARGIN, y, etiketW, h, satir.etiket, { size: 8, fill: '#f8fafc' })
    hucre(doc, MARGIN + etiketW, y, degerW, h, satir.deger, { size: 8, bold: true })
    y += h
  }
  return y + 10
}

function veriTablo(
  doc: PdfDoc,
  y: number,
  basliklar: string[],
  genislikler: number[],
  satirlar: string[][],
  opts?: { boldLast?: boolean },
): number {
  const baslikCiz = (hy: number) => {
    let rowH = 18
    basliklar.forEach((baslik, i) => {
      rowH = Math.max(rowH, hucreYukseklik(doc, baslik, genislikler[i]!, 7, true))
    })
    basliklar.forEach((baslik, i) => {
      const x = MARGIN + genislikler.slice(0, i).reduce((a, b) => a + b, 0)
      hucre(doc, x, hy, genislikler[i]!, rowH, baslik, {
        bold: true,
        size: 7,
        fill: '#e2e8f0',
      })
    })
    return hy + rowH
  }

  y = sayfaBasi(doc, y, 36)
  y = baslikCiz(y)

  satirlar.forEach((satir, r) => {
    const bold = !!(opts?.boldLast && r === satirlar.length - 1)
    let rowH = 18
    satir.forEach((metin, i) => {
      rowH = Math.max(rowH, hucreYukseklik(doc, metin, genislikler[i]!, 7, bold))
    })
    if (y + rowH > PAGE_H - MARGIN) {
      doc.addPage()
      y = baslikCiz(MARGIN)
    }
    satir.forEach((metin, i) => {
      const x = MARGIN + genislikler.slice(0, i).reduce((a, b) => a + b, 0)
      hucre(doc, x, y, genislikler[i]!, rowH, metin, { size: 7, bold })
    })
    y += rowH
  })

  return y + 10
}

function imzaCiz(
  doc: PdfDoc,
  y: number,
  icW: number,
  imza: { duzenleyen: string; mudur: string },
): void {
  const imzaW = (icW - 16) / 2
  const need = 56
  y = sayfaBasi(doc, y, need)
  const ciz = (etiket: string, ad: string, x: number) => {
    font(doc, true)
    doc.fontSize(9).fillColor('#0f172a').text(etiket, x, y, { width: imzaW, align: 'center' })
    font(doc, false)
    doc.fontSize(8).text(ad || ' ', x, y + 18, { width: imzaW, align: 'center' })
  }
  ciz('Düzenleyen', imza.duzenleyen, MARGIN)
  ciz('İnsan Kaynakları ve Eğitim Müdürü', imza.mudur, MARGIN + imzaW + 16)
}

export async function dereceYukseltmePdf(girdi: {
  ad_soyad: string
  sicil_no: string
  mudurluk: string
  askerlik: string
  askerlikSure: string
  kidem: string
  ogrenimler?: OgrenimKayit[]
  sonuc: HesapSonuc
  imza?: { duzenleyen: string; mudur: string }
}): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: MARGIN })
  const bufP = pdfBuffer(doc)
  const icW = PAGE_W - MARGIN * 2
  let y = MARGIN

  font(doc, true)
  doc.fontSize(13).fillColor('#0f172a').text(girdi.ad_soyad, MARGIN, y, { width: icW })
  y = doc.y + 2
  font(doc, false)
  doc
    .fontSize(9)
    .fillColor('#64748b')
    .text(`Sicil ${girdi.sicil_no} — Kadro Derecesine Sayılan Süre (68/B)`, MARGIN, y, { width: icW })
  y = doc.y + 12

  y = bolumBaslik(doc, y, 'Kişisel Bilgiler', icW)
  y = kimlikTablo(
    doc,
    y,
    [
      { etiket: 'Sicil No', deger: girdi.sicil_no },
      { etiket: 'Adı Soyadı', deger: girdi.ad_soyad },
      { etiket: 'Müdürlüğü', deger: girdi.mudurluk || '—' },
      { etiket: 'Askerlik', deger: girdi.askerlik || '—' },
    ],
    icW,
  )

  const ogrenimler = girdi.ogrenimler ?? []
  const ogrenimDeger = girdi.sonuc.yuksekOgrenim
    ? `${girdi.sonuc.yuksekOgrenim.tur} — ${girdi.sonuc.yuksekOgrenim.okulBolum} — Mezuniyet: ${girdi.sonuc.yuksekOgrenim.mezuniyetGoster}`
    : 'Yükseköğrenim kaydı bulunamadı.'
  const merdiven = mevcutOgrenimMerdiveni(ogrenimler)
  const merdivenDeger = merdiven.length
    ? merdiven
        .map((b, i) =>
          b.kayit
            ? `${i + 1}. ${b.etiket}: ${b.kayit.okulBolum} — Mezuniyet: ${b.kayit.mezuniyetGoster}`
            : `${i + 1}. ${b.etiket}`,
        )
        .join('\n')
    : '—'
  y = bolumBaslik(doc, y, 'Öğrenim ve Kıdem', icW)
  y = kimlikTablo(
    doc,
    y,
    [
      { etiket: 'İlk yükseköğrenim', deger: ogrenimDeger },
      { etiket: 'Mevcut öğrenim sırası', deger: merdivenDeger },
      { etiket: 'Kıdem yılı', deger: girdi.kidem },
    ],
    icW,
  )

  y = bolumBaslik(doc, y, 'Hesaplama Bilgileri', icW)
  y = veriTablo(
    doc,
    y,
    ['Sıra', 'Hizmet Türü', 'İşe Giriş', 'İşten Çıkış', 'Süre', 'Oran', 'Değerlendirilecek', 'Açıklama'],
    [icW * 0.05, icW * 0.1, icW * 0.11, icW * 0.13, icW * 0.16, icW * 0.07, icW * 0.16, icW * 0.22],
    girdi.sonuc.satirlar.map(s => [
      String(s.sira_no),
      s.hizmet_turu === 'ozel' ? 'Özel' : 'Kamu',
      s.iseGirisGoster,
      s.istenCikisGoster,
      `${yagMetin(s.sureGun)}${s.mezuniyetOncesiKirpildi ? ' (mezuniyet sonrası)' : ''}`,
      s.degerlendirmeOrani,
      yagMetin(s.degerlendirilecekGun),
      s.aciklama || '—',
    ]),
  )

  const askerlikEtiket =
    girdi.sonuc.askerlikGun > 0 ? yagMetin(girdi.sonuc.askerlikGun) : girdi.askerlikSure || '—'
  const deger = degerlendirmeSatirlari(girdi.sonuc, askerlikEtiket)
  y = bolumBaslik(doc, y, 'Değerlendirme Bilgileri', icW)
  y = veriTablo(
    doc,
    y,
    ['Sıra No', 'Kalem', 'Süre', 'Açıklama'],
    [icW * 0.1, icW * 0.28, icW * 0.22, icW * 0.4],
    deger.map(r => [String(r.sira), r.kalem, r.sure, r.aciklama]),
    { boldLast: true },
  )

  const hedef = hedefSartSatirlari(girdi.sonuc, askerlikEtiket, ogrenimler)
  y = bolumBaslik(doc, y, 'Hedef kadro (68/B şartı)', icW)
  y = veriTablo(
    doc,
    y,
    ['Sıra No', 'Değerlendirilen', 'Askerlik', 'Gereken', 'Eksik Hizmet Süresi', 'Açıklama'],
    [icW * 0.08, icW * 0.16, icW * 0.15, icW * 0.15, icW * 0.18, icW * 0.28],
    hedef.map(r => [
      String(r.sira),
      r.degerlendirilen,
      r.askerlik,
      r.gereken,
      r.eksik,
      r.aciklama,
    ]),
  )

  imzaCiz(doc, y + 16, icW, {
    duzenleyen: girdi.imza?.duzenleyen ?? '',
    mudur: girdi.imza?.mudur ?? '',
  })

  doc.end()
  return bufP
}
