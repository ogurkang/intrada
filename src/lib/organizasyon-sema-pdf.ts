import path from 'node:path'
import PDFDocument from 'pdfkit'
import type { OrganizasyonAgacDugum } from '@/lib/organizasyon-birim'

const FONT_NORMAL = path.join(process.cwd(), 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf')
const FONT_BOLD = path.join(process.cwd(), 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf')

/** A4 dikey. Kenar boşlukları elle yönetilir (otomatik sayfa eklemeyi önlemek için margin 0). */
const PAGE_W = 595.28
const PAGE_H = 841.89
const M = 28
const IC_W = PAGE_W - M * 2

const KOYU = '#1e293b' // Intrada slate-800
const ORTA = '#334155' // slate-700
const CIZGI = '#94a3b8'
const KUTU_CERCEVE = '#cbd5e1'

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

type Stil = 'baskan' | 'by' | 'normal'

type Kutu = {
  baslik: string
  kisi: string
  stil: Stil
}

function kutuYuksekligi(doc: PdfDoc, k: Kutu, w: number, s: number): number {
  font(doc, true)
  doc.fontSize(7.5 * s)
  const hb = doc.heightOfString(k.baslik || ' ', { width: w - 8 })
  let hk = 0
  if (k.kisi) {
    font(doc, false)
    doc.fontSize(6.8 * s)
    hk = doc.heightOfString(k.kisi, { width: w - 8 }) + 1.5
  }
  return Math.max(24 * s, hb + hk + 9 * s)
}

function kutuCiz(doc: PdfDoc, x: number, y: number, w: number, h: number, k: Kutu, s: number) {
  const dolgu = k.stil === 'baskan' ? KOYU : k.stil === 'by' ? ORTA : '#ffffff'
  const yaziRenk = k.stil === 'normal' ? '#0f172a' : '#ffffff'
  const kisiRenk = k.stil === 'normal' ? '#64748b' : '#e2e8f0'

  doc.save().roundedRect(x, y, w, h, 4).fillAndStroke(dolgu, k.stil === 'normal' ? KUTU_CERCEVE : dolgu).restore()

  font(doc, true)
  doc.fontSize(7.5 * s)
  const hb = doc.heightOfString(k.baslik || ' ', { width: w - 8 })
  let hk = 0
  if (k.kisi) {
    font(doc, false)
    doc.fontSize(6.8 * s)
    hk = doc.heightOfString(k.kisi, { width: w - 8 }) + 1.5
  }
  const ust = y + Math.max(3, (h - hb - hk) / 2)

  font(doc, true)
  doc.fontSize(7.5 * s).fillColor(yaziRenk).text(k.baslik, x + 4, ust, { width: w - 8, align: 'center' })
  if (k.kisi) {
    font(doc, false)
    doc.fontSize(6.8 * s).fillColor(kisiRenk).text(k.kisi, x + 4, ust + hb + 1.5, { width: w - 8, align: 'center' })
  }
}

function cizgi(doc: PdfDoc, x1: number, y1: number, x2: number, y2: number) {
  doc.save().moveTo(x1, y1).lineTo(x2, y2).lineWidth(0.8).strokeColor(CIZGI).stroke().restore()
}

function baslikBlogu(doc: PdfDoc, organizasyonAdi: string): number {
  let y = M
  font(doc, true)
  doc.fontSize(10).fillColor('#0f172a').text('T.C.', M, y, { width: IC_W, align: 'center' })
  y = doc.y + 1
  doc.fontSize(11).text('ADAPAZARI BELEDİYE BAŞKANLIĞI', M, y, { width: IC_W, align: 'center' })
  y = doc.y + 1
  font(doc, false)
  doc.fontSize(9).text('İnsan Kaynakları ve Eğitim Müdürlüğü', M, y, { width: IC_W, align: 'center' })
  y = doc.y + 8
  font(doc, true)
  doc.fontSize(12).text('ORGANİZASYON ŞEMASI', M, y, { width: IC_W, align: 'center' })
  y = doc.y + 2
  font(doc, false)
  doc.fontSize(8.5).fillColor('#475569').text(organizasyonAdi, M, y, { width: IC_W, align: 'center' })
  y = doc.y + 8
  cizgi(doc, M, y, M + IC_W, y)
  return y + 12
}

function kutuOlustur(d: OrganizasyonAgacDugum, stil: Stil): Kutu {
  return { baslik: d.ad, kisi: String(d.personel_adi ?? '').trim(), stil }
}

export async function organizasyonSemaPdfBuffer(opts: {
  organizasyonAdi: string
  aktif: boolean
  agac: OrganizasyonAgacDugum[]
}): Promise<Buffer> {
  const doc = new PDFDocument({ size: [PAGE_W, PAGE_H], margin: 0 })
  const done = pdfBuffer(doc)

  const y0 = baslikBlogu(doc, opts.organizasyonAdi)

  const baskanDugum = opts.agac.find(d => d.birim_turu === 'baskan') ?? null
  const diger = opts.agac.filter(d => d !== baskanDugum)
  const altlar = [...(baskanDugum?.cocuklar ?? []), ...diger]
  const dogrudan = altlar.filter(d => d.birim_turu === 'mudurluk')
  const byler = altlar.filter(d => d.birim_turu === 'baskan_yardimcisi')

  if (opts.agac.length === 0) {
    font(doc, false)
    doc.fontSize(10).fillColor('#94a3b8').text('Henüz birim eklenmemiş.', M, y0, { width: IC_W, align: 'center' })
    doc.end()
    return done
  }

  const baskanKutu: Kutu = {
    baslik: baskanDugum?.ad || 'Belediye Başkanı',
    kisi: String(baskanDugum?.personel_adi ?? '').trim(),
    stil: 'baskan',
  }
  const meclisKutu: Kutu = { baslik: 'Belediye Meclisi', kisi: '', stil: 'normal' }
  const encumenKutu: Kutu = { baslik: 'Belediye Encümeni', kisi: '', stil: 'normal' }

  const ustW = 150
  const ustAralik = 22
  const dogrudanW = 190
  const trunkX = PAGE_W / 2
  const byAralik = 8
  const n = byler.length
  const kolW = n > 0 ? (IC_W - (n - 1) * byAralik) / n : IC_W

  // Sığana kadar ölçeği küçült.
  type Yerlesim = {
    s: number
    ustH: number
    solH: number[]
    sagH: number[]
    dogrudanBlokH: number
    byH: number
    kolonH: number[][]
    toplam: number
  }
  const yerlesimHesapla = (s: number): Yerlesim => {
    const bosluk = 7 * s
    const ustH = Math.max(
      kutuYuksekligi(doc, baskanKutu, ustW, s),
      kutuYuksekligi(doc, meclisKutu, ustW, s),
      kutuYuksekligi(doc, encumenKutu, ustW, s),
    )
    const solH: number[] = []
    const sagH: number[] = []
    dogrudan.forEach((d, i) => {
      const h = kutuYuksekligi(doc, kutuOlustur(d, 'normal'), dogrudanW, s)
      ;(i % 2 === 0 ? solH : sagH).push(h)
    })
    const topla = (a: number[]) => a.reduce((t, h) => t + h + bosluk, 0)
    const dogrudanBlokH = Math.max(topla(solH), topla(sagH))
    let byH = 0
    const kolonH: number[][] = []
    byler.forEach(b => {
      byH = Math.max(byH, kutuYuksekligi(doc, kutuOlustur(b, 'by'), kolW, s))
      kolonH.push(b.cocuklar.map(c => kutuYuksekligi(doc, kutuOlustur(c, 'normal'), kolW, s)))
    })
    const kolonMax = Math.max(0, ...kolonH.map(a => a.reduce((t, h) => t + h + 9 * s, 0)))
    const toplam =
      ustH + 14 * s + dogrudanBlokH + (n > 0 ? 14 * s + 12 * s + byH + 8 * s + kolonMax : 0)
    return { s, ustH, solH, sagH, dogrudanBlokH, byH, kolonH, toplam }
  }

  const kullanilabilir = PAGE_H - M - y0
  let yer = yerlesimHesapla(1)
  for (const s of [1.4, 1.35, 1.3, 1.25, 1.2, 1.15, 1.1, 1.05, 1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55, 0.5]) {
    yer = yerlesimHesapla(s)
    if (yer.toplam <= kullanilabilir) break
  }
  const s = yer.s
  const bosluk = 7 * s

  // Üst sıra: Meclis — Başkan — Encümen
  let y = y0
  const baskanX = trunkX - ustW / 2
  const meclisX = baskanX - ustAralik - ustW
  const encumenX = baskanX + ustW + ustAralik
  const ortaY = y + yer.ustH / 2
  cizgi(doc, meclisX + ustW, ortaY, baskanX, ortaY)
  cizgi(doc, baskanX + ustW, ortaY, encumenX, ortaY)
  kutuCiz(doc, meclisX, y, ustW, yer.ustH, meclisKutu, s)
  kutuCiz(doc, encumenX, y, ustW, yer.ustH, encumenKutu, s)
  kutuCiz(doc, baskanX, y, ustW, yer.ustH, baskanKutu, s)
  y += yer.ustH

  // Gövde çizgisi başlangıcı
  const govdeBas = y
  y += 14 * s

  // Başkana doğrudan bağlı birimler: gövdenin iki yanında
  const solX = trunkX - 14 - dogrudanW
  const sagX = trunkX + 14
  let solY = y
  let sagY = y
  dogrudan.forEach((d, i) => {
    const sol = i % 2 === 0
    const idx = sol ? Math.floor(i / 2) : Math.floor(i / 2)
    const h = (sol ? yer.solH : yer.sagH)[idx]
    const x = sol ? solX : sagX
    const yy = sol ? solY : sagY
    cizgi(doc, sol ? x + dogrudanW : trunkX, yy + h / 2, sol ? trunkX : x, yy + h / 2)
    kutuCiz(doc, x, yy, dogrudanW, h, kutuOlustur(d, 'normal'), s)
    if (sol) solY += h + bosluk
    else sagY += h + bosluk
  })
  y += yer.dogrudanBlokH

  if (n === 0) {
    cizgi(doc, trunkX, govdeBas, trunkX, Math.max(govdeBas, y - bosluk))
    doc.end()
    return done
  }

  // Başkan Yardımcıları çubuğu
  const barY = y + 14 * s
  cizgi(doc, trunkX, govdeBas, trunkX, barY)
  const merkezler = byler.map((_, i) => M + i * (kolW + byAralik) + kolW / 2)
  cizgi(doc, Math.min(...merkezler), barY, Math.max(...merkezler), barY)

  const byKutuY = barY + 12 * s
  byler.forEach((b, i) => {
    const x = M + i * (kolW + byAralik)
    const cx = merkezler[i]
    cizgi(doc, cx, barY, cx, byKutuY)

    // Dikey çizgi (müdürlüklerin arkasından geçer)
    const alt = yer.kolonH[i].reduce((t, h) => t + h + 9 * s, 0)
    if (alt > 0) cizgi(doc, cx, byKutuY + yer.byH, cx, byKutuY + yer.byH + 8 * s + alt - 9 * s / 2)

    kutuCiz(doc, x, byKutuY, kolW, yer.byH, kutuOlustur(b, 'by'), s)

    let yy = byKutuY + yer.byH + 8 * s
    b.cocuklar.forEach((c, j) => {
      const h = yer.kolonH[i][j]
      kutuCiz(doc, x, yy, kolW, h, kutuOlustur(c, 'normal'), s)
      yy += h + 9 * s
    })
  })

  doc.end()
  return done
}
