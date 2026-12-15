/**
 * Personel Performans Değerlendirme kullanım kılavuzları (PDF).
 * Başlık sayfası + içindekiler + Şekil 1…N ekran görüntüleri.
 * Çalıştır: node scripts/performans-klavuz-uret.mjs
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import PDFDocument from 'pdfkit'
import sharp from 'sharp'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const outDir = path.join(root, 'docs', 'perperf')
const publicDir = path.join(root, 'public', 'performans')
const ekranDir = path.join(outDir, 'ekranlar')
const anonDir = path.join(ekranDir, '_anon')
const FONT = path.join(root, 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf')
const FONT_BOLD = path.join(root, 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf')
const FONT_OBLIQUE = path.join(root, 'node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Oblique.ttf')

const MARGIN = 50
const PAGE_W = 595.28
const PAGE_H = 841.89
const CONTENT_W = PAGE_W - MARGIN * 2

const IKEM_ADI = 'İnsan Kaynakları ve Eğitim Müdürlüğü'
/** Kılavuz örnekleri — gerçek personel (Örnektir filigranı ile) */
const ORNEK_MUDURLUK = 'İnsan Kaynakları ve Eğitim Müdürlüğü'
const ORNEK_MUDUR = 'Osman Gürkan Gürtemel'
const ORNEK_MUDUR_EPOSTA = 'gurkan.gurtemel@adapazari.bel.tr'
const ORNEK_BBY = 'Hilmi Kızılcık'
const ORNEK_BBY_EPOSTA = 'hilmi_kizilcik@hotmail.com'
const ORNEK_BASKAN = 'Mutlu Işıksu'
const ORNEK_BASKAN_EPOSTA = 'mutluisiksu@gmail.com'
/** Hilmi Kızılcık’a bağlı müdürler (organizasyon şeması) */
const ORNEK_BBY_MUDURLER = [
  'Osman Gürkan Gürtemel',
  'Yusuf Gümüş',
  'Osman Nuri Eker',
  'Sıtkı Meyvalı',
  'Emine Yiğit',
  'Bahattin Çakar',
  'Yadigar Ekerbiçer',
]
/** İKEM personel örnekleri */
const ORNEK_IKEM_PERSONEL = [
  'Osman Gürkan Gürtemel',
  'Pınar Hergün',
  'Gülten Konuk Ayar',
  'Selma Kuşcan',
  'Vildan Yıldız',
  'Cemil Büyüktaş',
  'Burak Onurcan Otlaca',
]

function tarihTr() {
  return new Date().toLocaleDateString('tr-TR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

/** Her kelimenin ilk harfini büyük yap (Türkçe). */
function baslikYap(text) {
  const trUp = { i: 'İ', ı: 'I', ğ: 'Ğ', ü: 'Ü', ş: 'Ş', ö: 'Ö', ç: 'Ç' }
  return String(text).replace(/[^\s]+/g, word => {
    const m = word.match(/^(\d+[.)]*)(.*)$/)
    if (m && m[1] && !m[2]) return word
    const prefix = m && m[2] !== undefined && m[1] ? m[1] : ''
    const body = m && m[2] !== undefined && m[1] ? m[2] : word
    if (!body) return word
    const chars = [...body]
    let i = 0
    while (i < chars.length && /[(\[\{"'“‘]/.test(chars[i])) i++
    if (i >= chars.length) return word
    const c = chars[i]
    chars[i] = trUp[c] || c.toLocaleUpperCase('tr-TR')
    return prefix + chars.join('')
  })
}

function pdfBuffer(doc) {
  return new Promise((resolve, reject) => {
    const chunks = []
    doc.on('data', c => chunks.push(c))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
  })
}

function findEkranRaw(file) {
  const base = path.join(ekranDir, file)
  if (fs.existsSync(base)) return base
  const jpg = base.replace(/\.png$/i, '.jpg')
  if (fs.existsSync(jpg)) return jpg
  const png = base.replace(/\.jpe?g$/i, '.png')
  if (fs.existsSync(png)) return png
  return null
}

function rolEtiketi(file) {
  const f = file.toLowerCase()
  if (f.includes('bby') || f.includes('1amir')) return ORNEK_BBY
  if (f.includes('mudur') || f.includes('mudurluk')) return ORNEK_MUDUR
  if (f.includes('-bb-') || f.includes('2amir') || f.startsWith('07-') || f.startsWith('08-') || f.startsWith('09-') || f.startsWith('10-') || f.startsWith('11-')) {
    return ORNEK_BASKAN
  }
  if (f.includes('ikem') || f.includes('sonuc-mesaji') || f.includes('sms-sablonu') || f.includes('raporlama') || f.includes('tanimlar') || f.includes('donem')) {
    return ORNEK_MUDUR
  }
  return ORNEK_MUDUR
}

function listeTipi(file) {
  const f = file.toLowerCase()
  if (f.includes('mudur-listesi') || f.includes('personel-listesi') || f.includes('-liste') || f.includes('bb-liste')) return true
  return false
}

function formTipi(file) {
  const f = file.toLowerCase()
  return f.includes('form') || f.includes('hizli-puan')
}

function sideEndBul(data, width, height, channels) {
  let sideEnd = 0
  for (let x = 0; x < Math.min(width, 420); x++) {
    let dark = 0
    let n = 0
    for (let y = 0; y < height; y += 3) {
      const i = (y * width + x) * channels
      const L = (data[i] + data[i + 1] + data[i + 2]) / 3
      n++
      if (L < 50) dark++
    }
    if (dark / n > 0.55) sideEnd = x
    else if (sideEnd > 80) break
  }
  return sideEnd
}

function uyariBantlari(data, width, height, channels, sideEnd) {
  const rows = []
  for (let y = 0; y < height; y++) {
    let hit = 0
    let n = 0
    for (let x = sideEnd + 16; x < width - 16; x += 2) {
      const i = (y * width + x) * channels
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      n++
      const lav = r > 210 && g > 200 && b > 230 && b > g + 8 && !(r > 248 && g > 248 && b > 248)
      const border = r > 90 && r < 170 && g > 60 && g < 140 && b > 170 && b > r + 30
      const yellowFill = r > 240 && g > 220 && b > 180 && b < 246 && r > b + 8 && g >= b
      const yellowEdge = r > 190 && g > 150 && b < 190 && r > b + 25 && g > b + 8
      if (lav || border || yellowFill || yellowEdge) hit++
    }
    if (n && hit / n > 0.1) rows.push(y)
  }
  const bands = []
  if (!rows.length) return bands
  let a = rows[0]
  let b = rows[0]
  for (const y of rows.slice(1)) {
    if (y <= b + 2) b = y
    else {
      bands.push([a, b])
      a = b = y
    }
  }
  bands.push([a, b])
  return bands.filter(([x0, x1]) => x1 - x0 >= 40 && x1 - x0 <= 170)
}

async function spliceBand(input, bandTop, bandBot) {
  const meta = await sharp(input).metadata()
  const width = meta.width
  const height = meta.height
  const topH = Math.max(0, bandTop)
  const botStart = Math.min(height, bandBot + 1)
  const botH = height - botStart
  const newH = topH + botH
  if (newH <= 0 || newH >= height) return input

  const base = sharp({
    create: { width, height: newH, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } },
  })
  const comps = []
  if (topH > 0) {
    const top = await sharp(input).extract({ left: 0, top: 0, width, height: topH }).png().toBuffer()
    comps.push({ input: top, top: 0, left: 0 })
  }
  if (botH > 0) {
    const bot = await sharp(input)
      .extract({ left: 0, top: botStart, width, height: botH })
      .png()
      .toBuffer()
    comps.push({ input: bot, top: topH, left: 0 })
  }
  return base.composite(comps).png().toBuffer()
}

function svgOverlay({ width, height, sideEnd, rol, listRows, formSubject, maskHeader }) {
  const emailX = Math.max(sideEnd + 40, width - 320)
  const parts = []
  if (maskHeader) {
    const email =
      rol === ORNEK_BASKAN ? ORNEK_BASKAN_EPOSTA : rol === ORNEK_BBY ? ORNEK_BBY_EPOSTA : ORNEK_MUDUR_EPOSTA
    parts.push(
      `<rect x="${emailX}" y="2" width="${width - emailX - 4}" height="40" fill="#ffffff"/>`,
      `<text x="${width - 16}" y="28" text-anchor="end" font-family="Arial, sans-serif" font-size="12" fill="#64748b">${escapeXml(email)}</text>`,
    )
    if (sideEnd > 40) {
      parts.push(
        `<rect x="${sideEnd + 8}" y="2" width="${Math.min(440, emailX - sideEnd - 16)}" height="40" fill="#ffffff"/>`,
        `<text x="${sideEnd + 16}" y="28" font-family="Arial, sans-serif" font-size="14" fill="#0f172a">Sayın ${escapeXml(rol)}, Hoşgeldiniz.</text>`,
      )
    }
  }
  if (formSubject) {
    const fw = Math.min(620, width - sideEnd - 40)
    parts.push(
      `<rect x="${sideEnd + 8}" y="${formSubject.y}" width="${fw}" height="${formSubject.h}" fill="#ffffff"/>`,
      `<text x="${sideEnd + 18}" y="${formSubject.y + 28}" font-family="Arial, sans-serif" font-size="20" font-weight="700" fill="#0f172a">${escapeXml(formSubject.text)}</text>`,
      `<text x="${sideEnd + 18}" y="${formSubject.y + 52}" font-family="Arial, sans-serif" font-size="13" fill="#64748b">${escapeXml(formSubject.sub || '')}</text>`,
    )
  }
  if (listRows) {
    const { xSicil, wSicil, xAd, wAd, y0, rowH, count, labels, coverH } = listRows
    parts.push(
      `<rect x="${xSicil}" y="${y0}" width="${wSicil}" height="${coverH}" fill="#ffffff"/>`,
      `<rect x="${xAd}" y="${y0}" width="${wAd}" height="${coverH}" fill="#ffffff"/>`,
    )
    for (let i = 0; i < count; i++) {
      const y = y0 + 8 + i * rowH
      if (y > y0 + coverH - 12) break
      parts.push(
        `<text x="${xSicil + 8}" y="${y + 18}" font-family="Arial, sans-serif" font-size="13" fill="#0f172a">P${String(i + 1).padStart(2, '0')}</text>`,
        `<text x="${xAd + 8}" y="${y + 18}" font-family="Arial, sans-serif" font-size="13" fill="#0f172a">${escapeXml(labels[i] || `Personel ${i + 1}`)}</text>`,
      )
    }
  }
  // Sağ alt yüzen avatar / hayalet göstergesi
  parts.push(
    `<circle cx="${width - 36}" cy="${height - 36}" r="32" fill="#ffffff"/>`,
  )
  // Sol alt kenar çubuğu profil rozeti (hayalet / oturum göstergesi)
  if (sideEnd > 80) {
    parts.push(
      `<rect x="0" y="${height - 70}" width="${sideEnd}" height="70" fill="#0f172a"/>`,
      `<text x="16" y="${height - 28}" font-family="Arial, sans-serif" font-size="10" fill="#94a3b8">Supabase + Vercel</text>`,
    )
  }
  // Okunaklı «Örnektir» filigranı
  const cx = Math.round(width / 2)
  const cy = Math.round(height / 2)
  parts.push(
    `<g transform="translate(${cx},${cy}) rotate(-28)">`,
    `<text text-anchor="middle" font-family="Arial, sans-serif" font-size="${Math.max(42, Math.round(width / 14))}" font-weight="700" fill="rgba(185,28,28,0.22)" letter-spacing="4">Örnektir</text>`,
    `</g>`,
  )
  return Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">${parts.join('')}</svg>`,
  )
}

/** Büyük başlık (ad soyad) satırını bul — form ekranları (üst header atlanır) */
function formBaslikY(data, width, height, channels, sideEnd) {
  let bestY = 72
  let bestScore = 0
  const x0 = sideEnd + 24
  const x1 = Math.min(width - 100, sideEnd + 420)
  for (let y = 58; y < Math.min(height - 60, 260); y++) {
    let ink = 0
    let n = 0
    for (let x = x0; x < x1; x++) {
      const i = (y * width + x) * channels
      const L = (data[i] + data[i + 1] + data[i + 2]) / 3
      n++
      if (L < 55) ink++
    }
    const score = ink / n
    if (score > bestScore) {
      bestScore = score
      bestY = y - 10
    }
  }
  return Math.max(58, bestY)
}

/** Tablo gövdesi başlangıcı (başlık satırının altı) */
function tabloGovdeY(data, width, height, channels, sideEnd) {
  const hits = []
  for (let y = 30; y < Math.min(height - 40, 300); y++) {
    let ink = 0
    let n = 0
    for (let x = sideEnd + 20; x < sideEnd + 90; x++) {
      const i = (y * width + x) * channels
      const L = (data[i] + data[i + 1] + data[i + 2]) / 3
      n++
      if (L < 100) ink++
    }
    if (n && ink / n > 0.045) hits.push(y)
  }
  if (!hits.length) return Math.floor(height * 0.25)
  // ilk yoğun bant = sütun başlıkları; gövde biraz altında
  return Math.min(height - 60, hits[0] + 22)
}

function escapeXml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

async function sanitizeEkran(file) {
  const raw = findEkranRaw(file)
  if (!raw) return null
  fs.mkdirSync(anonDir, { recursive: true })
  const outName = path.basename(raw).replace(/\.(png|jpe?g)$/i, '.png')
  const outPath = path.join(anonDir, outName)

  let buf = await sharp(raw).ensureAlpha().png().toBuffer()
  let meta = await sharp(buf).metadata()
  let { data, info } = await sharp(buf).raw().ensureAlpha().toBuffer({ resolveWithObject: true })
  let sideEnd = sideEndBul(data, info.width, info.height, info.channels)
  const bands = uyariBantlari(data, info.width, info.height, info.channels, sideEnd)
  // Üstteki uyarı bandını (hayalet / yönetici erişimi) çıkar
  if (bands.length) {
    const [top, bot] = bands[0]
    if (top < info.height * 0.55) {
      buf = await spliceBand(buf, top, bot)
      ;({ data, info } = await sharp(buf).raw().ensureAlpha().toBuffer({ resolveWithObject: true }))
      sideEnd = sideEndBul(data, info.width, info.height, info.channels)
      meta = await sharp(buf).metadata()
    }
  }

  const rol = rolEtiketi(file)
  const width = meta.width
  const height = meta.height
  let listRows = null
  let formSubject = null
  const maskHeader = sideEnd > 40 || width > 1100

  if (listeTipi(file) && sideEnd > 40) {
    const mudurListe =
      file.includes('bby') || file.includes('mudur-listesi') || file.includes('bb-liste') || file.startsWith('08-')
    const labels = mudurListe ? ORNEK_BBY_MUDURLER : ORNEK_IKEM_PERSONEL
    const y0 = tabloGovdeY(data, info.width, info.height, info.channels, sideEnd)
    listRows = {
      xSicil: sideEnd + 52,
      wSicil: 72,
      xAd: sideEnd + 128,
      wAd: mudurListe ? 200 : 200,
      y0,
      rowH: 44,
      count: Math.min(6, Math.max(3, Math.floor((height - y0 - 10) / 44))),
      coverH: Math.max(80, height - y0 - 6),
      labels,
    }
  }

  if ((file.includes('form-ust') || file.includes('cift-sutun')) && sideEnd > 40) {
    const y = formBaslikY(data, info.width, info.height, info.channels, sideEnd)
    const subject =
      file.includes('2amir') || file.includes('bb-2amir') || file.includes('cift-sutun')
        ? { text: `${ORNEK_MUDUR}`, sub: `2026 · Yönetici · 2. amir · ${ORNEK_MUDURLUK}` }
        : file.includes('bby')
          ? { text: ORNEK_MUDUR, sub: `2026 · Yönetici · 1. amir · ${ORNEK_MUDURLUK}` }
          : { text: ORNEK_MUDUR, sub: `2026 · Yönetici · 1. amir · ${ORNEK_MUDURLUK}` }
    formSubject = { y, h: 64, ...subject }
  }

  const overlay = svgOverlay({
    width,
    height,
    sideEnd: Math.max(sideEnd, 0),
    rol,
    listRows,
    formSubject,
    maskHeader,
  })

  await sharp(buf)
    .composite([{ input: overlay, top: 0, left: 0 }])
    .png()
    .toFile(outPath)

  return outPath
}

const anonCache = new Map()

async function findEkran(file) {
  if (anonCache.has(file)) return anonCache.get(file)
  try {
    const p = await sanitizeEkran(file)
    anonCache.set(file, p)
    return p
  } catch (e) {
    console.warn('sanitize fail', file, e.message)
    const raw = findEkranRaw(file)
    anonCache.set(file, raw)
    return raw
  }
}

/** Belge bağlamı: şekil sayacı, TOC girdileri, y konumu */
function createCtx(doc) {
  return {
    doc,
    y: MARGIN,
    sekilNo: 0,
    toc: [],
  }
}

function ensureSpace(ctx, need) {
  if (ctx.y + need > PAGE_H - MARGIN) {
    ctx.doc.addPage()
    ctx.y = MARGIN
  }
}

function pageNo(ctx) {
  return ctx.doc.bufferedPageRange().count
}

function h1(ctx, text) {
  const t = baslikYap(text)
  ensureSpace(ctx, 40)
  ctx.toc.push({ level: 1, text: t, page: pageNo(ctx) })
  ctx.doc.font(FONT_BOLD).fontSize(16).fillColor('#0f172a')
  ctx.doc.text(t, MARGIN, ctx.y, { width: CONTENT_W })
  ctx.y = ctx.doc.y + 10
}

function h2(ctx, text) {
  const t = baslikYap(text)
  ensureSpace(ctx, 32)
  ctx.toc.push({ level: 2, text: t, page: pageNo(ctx) })
  ctx.doc.font(FONT_BOLD).fontSize(13).fillColor('#1e293b')
  ctx.doc.text(t, MARGIN, ctx.y, { width: CONTENT_W })
  ctx.y = ctx.doc.y + 8
}

function h3(ctx, text) {
  const t = baslikYap(text)
  ensureSpace(ctx, 28)
  ctx.doc.font(FONT_BOLD).fontSize(11).fillColor('#334155')
  ctx.doc.text(t, MARGIN, ctx.y, { width: CONTENT_W })
  ctx.y = ctx.doc.y + 6
}

function p(ctx, text) {
  ensureSpace(ctx, 24)
  ctx.doc.font(FONT).fontSize(10).fillColor('#0f172a')
  ctx.doc.text(text, MARGIN, ctx.y, { width: CONTENT_W, align: 'justify', lineGap: 2 })
  ctx.y = ctx.doc.y + 8
}

function bullet(ctx, text) {
  ensureSpace(ctx, 22)
  ctx.doc.font(FONT).fontSize(10).fillColor('#0f172a')
  ctx.doc.text(`•  ${text}`, MARGIN + 8, ctx.y, { width: CONTENT_W - 8, lineGap: 2 })
  ctx.y = ctx.doc.y + 5
}

function num(ctx, n, text) {
  ensureSpace(ctx, 22)
  ctx.doc.font(FONT).fontSize(10).fillColor('#0f172a')
  ctx.doc.text(`${n}.  ${text}`, MARGIN + 8, ctx.y, { width: CONTENT_W - 8, lineGap: 2 })
  ctx.y = ctx.doc.y + 5
}

function note(ctx, text) {
  ensureSpace(ctx, 28)
  ctx.doc
    .moveTo(MARGIN, ctx.y)
    .lineTo(MARGIN, ctx.y + 2)
    .strokeColor('#64748b')
    .lineWidth(2)
    .stroke()
  ctx.doc.font(FONT_BOLD).fontSize(9).fillColor('#334155')
  const label = 'Not: '
  ctx.doc.text(label, MARGIN + 10, ctx.y, { continued: true })
  ctx.doc.font(FONT_OBLIQUE).fontSize(9).fillColor('#475569')
  ctx.doc.text(text, { width: CONTENT_W - 10, lineGap: 1 })
  ctx.y = ctx.doc.y + 10
}

function table(ctx, headers, rows) {
  const colW = CONTENT_W / headers.length
  const rowH = 18
  ensureSpace(ctx, rowH * (rows.length + 1) + 12)

  ctx.doc.rect(MARGIN, ctx.y, CONTENT_W, rowH).fill('#1e293b')
  ctx.doc.font(FONT_BOLD).fontSize(8).fillColor('#ffffff')
  headers.forEach((h, i) => {
    ctx.doc.text(h, MARGIN + i * colW + 4, ctx.y + 5, { width: colW - 8 })
  })
  ctx.y += rowH

  rows.forEach((r, ri) => {
    ensureSpace(ctx, rowH + 4)
    if (ri % 2 === 0) ctx.doc.rect(MARGIN, ctx.y, CONTENT_W, rowH).fill('#f8fafc')
    ctx.doc.rect(MARGIN, ctx.y, CONTENT_W, rowH).strokeColor('#cbd5e1').lineWidth(0.5).stroke()
    ctx.doc.font(FONT).fontSize(8).fillColor('#0f172a')
    r.forEach((c, i) => {
      ctx.doc.text(String(c), MARGIN + i * colW + 4, ctx.y + 4, {
        width: colW - 8,
        height: rowH - 4,
        ellipsis: true,
      })
    })
    ctx.y += rowH
  })
  ctx.y += 10
}

async function ekran(ctx, file, caption) {
  ctx.sekilNo += 1
  const label = `Şekil ${ctx.sekilNo} — ${caption}`
  const full = await findEkran(file)
  if (!full) {
    note(ctx, `(Ekran görüntüsü eksik: ${file})`)
    return
  }

  const maxW = CONTENT_W
  const maxH = 260
  const captionH = 28
  let img
  try {
    img = ctx.doc.openImage(full)
  } catch {
    note(ctx, `(Görsel okunamadı: ${file})`)
    return
  }

  const scale = Math.min(maxW / img.width, maxH / img.height, 1)
  const w = Math.max(1, img.width * scale)
  const h = Math.max(1, img.height * scale)
  const x = MARGIN + (CONTENT_W - w) / 2

  ensureSpace(ctx, h + captionH + 16)
  const imgY = ctx.y
  ctx.doc.image(img, x, imgY, { width: w, height: h })
  ctx.y = imgY + h + 8

  ctx.doc.font(FONT_OBLIQUE).fontSize(9).fillColor('#475569')
  ctx.doc.text(label, MARGIN, ctx.y, { width: CONTENT_W, align: 'center', lineBreak: false })
  ctx.y += captionH
}

function yazKapak(doc, baslik, alt) {
  doc.font(FONT).fontSize(12).fillColor('#475569')
  doc.text('Adapazarı Belediyesi', MARGIN, 180, { width: CONTENT_W, align: 'center' })
  doc.moveDown(0.6)
  doc.fontSize(11).fillColor('#64748b')
  doc.text('INTRADA — Personel Performans Değerlendirme', {
    width: CONTENT_W,
    align: 'center',
  })
  doc.moveDown(2)
  doc.font(FONT_BOLD).fontSize(22).fillColor('#0f172a')
  doc.text(baslik, { width: CONTENT_W, align: 'center' })
  doc.moveDown(1)
  doc.font(FONT).fontSize(11).fillColor('#475569')
  doc.text(alt, { width: CONTENT_W, align: 'center' })
  doc.moveDown(3)
  doc.fontSize(9).fillColor('#64748b')
  doc.text(`Hazırlanma tarihi: ${tarihTr()}`, { width: CONTENT_W, align: 'center' })
}

function yazIcindekilerSayfasi(doc, toc) {
  const prevBottom = doc.page.margins.bottom
  doc.page.margins.bottom = 0
  doc.font(FONT_BOLD).fontSize(16).fillColor('#0f172a')
  doc.text(baslikYap('İçindekiler'), MARGIN, MARGIN, { width: CONTENT_W, lineBreak: false })
  let y = MARGIN + 36
  const lineH1 = 15
  const lineH2 = 12
  const maxY = PAGE_H - 48

  for (const item of toc) {
    if (y > maxY) break // tek sayfa; taşmayı kes (sona boş sayfa ekleme)
    const indent = item.level === 1 ? 0 : 18
    const title = item.text
    const pageStr = String(item.page)
    doc.font(item.level === 1 ? FONT_BOLD : FONT).fontSize(item.level === 1 ? 10 : 9).fillColor('#0f172a')

    const titleW = CONTENT_W - indent - 28
    const tw = doc.widthOfString(title)
    const pw = doc.widthOfString(pageStr)
    const dotsStart = MARGIN + indent + Math.min(tw + 6, titleW - pw - 20)
    const dotsEnd = MARGIN + CONTENT_W - pw - 4

    doc.text(title, MARGIN + indent, y, { width: titleW, lineBreak: false })
    doc.font(FONT).fontSize(9).fillColor('#94a3b8')
    let dx = dotsStart
    while (dx < dotsEnd - 4) {
      doc.text('.', dx, y, { lineBreak: false })
      dx += 4
    }
    doc.font(FONT).fontSize(9).fillColor('#0f172a')
    doc.text(pageStr, MARGIN + CONTENT_W - 24, y, { width: 24, align: 'right', lineBreak: false })
    y += item.level === 1 ? lineH1 : lineH2
  }
  doc.page.margins.bottom = prevBottom
}

function yazSayfaNumarasi(doc, pageIndex, label) {
  doc.switchToPage(pageIndex)
  const prevBottom = doc.page.margins.bottom
  doc.page.margins.bottom = 0
  doc.font(FONT).fontSize(8).fillColor('#94a3b8')
  doc.text(label, MARGIN, PAGE_H - 32, { width: CONTENT_W, align: 'center', lineBreak: false })
  doc.page.margins.bottom = prevBottom
}

async function finalizePdf(doc, ctx, outPath) {
  const range = doc.bufferedPageRange()
  for (let i = 0; i < range.count; i++) {
    if (i === 0) continue
    yazSayfaNumarasi(doc, i, String(i + 1))
  }

  doc.switchToPage(1)
  const prevBottom = doc.page.margins.bottom
  doc.page.margins.bottom = 0
  doc.rect(0, 0, PAGE_W, PAGE_H).fill('#ffffff')
  yazIcindekilerSayfasi(doc, ctx.toc)
  doc.font(FONT).fontSize(8).fillColor('#94a3b8')
  doc.text('2', MARGIN, PAGE_H - 32, { width: CONTENT_W, align: 'center', lineBreak: false })
  doc.page.margins.bottom = prevBottom

  // Güvenlik: finalize sırasında eklenmiş boş sayfa varsa kırpılamaz; üretimi bozmamak için uyarı
  const after = doc.bufferedPageRange()
  if (after.count > range.count) {
    console.warn('Uyarı: finalize sonrası fazla sayfa', after.count - range.count)
  }

  doc.end()
  const buf = await pdfBuffer(doc)
  fs.writeFileSync(outPath, buf)
  fs.mkdirSync(publicDir, { recursive: true })
  fs.writeFileSync(path.join(publicDir, path.basename(outPath)), buf)
  return outPath
}

async function yazRollerPdf() {
  const doc = new PDFDocument({
    size: 'A4',
    margin: MARGIN,
    bufferPages: true,
    autoFirstPage: true,
    info: {
      Title: 'Personel Performans Değerlendirme — Kullanım Kılavuzu (Roller)',
      Author: 'Adapazarı Belediyesi — INTRADA',
    },
  })
  doc.registerFont('DejaVu', FONT)
  doc.registerFont('DejaVuBold', FONT_BOLD)
  doc.registerFont('DejaVuOblique', FONT_OBLIQUE)

  yazKapak(
    doc,
    baslikYap('Kullanım Kılavuzu'),
    'Değerlendiriciler: 1. Amir · 2. Amir (Müdür, Başkan Yardımcısı, Belediye Başkanı)',
  )

  doc.addPage()
  doc.addPage()

  const ctx = createCtx(doc)
  ctx.y = MARGIN

  h1(ctx, '1. Genel bakış')
  p(
    ctx,
    'Bu kılavuz yalnızca değerlendiriciler içindir. Personel performans değerlendirmesi Intrada üzerinden yürütülür. Açık bir değerlendirme döneminde 1. amir puan verir ve (çoğu durumda) 2. amire gönderir; 2. amir puanları gözden geçirir, gerekirse iade eder veya onaylar. Nihai not, 1. ve 2. amir toplamlarının ortalamasının yönetmelikteki gibi tam sayıya yuvarlanmasıyla oluşur.',
  )
  note(
    ctx,
    `Ekran görüntüleri örnektir. Örnek müdürlük: ${ORNEK_MUDURLUK}. Örnek müdür: ${ORNEK_MUDUR}. Örnek belediye başkan yardımcısı: ${ORNEK_BBY}. Örnek belediye başkanı: ${ORNEK_BASKAN}.`,
  )
  p(ctx, 'Puan bantları:')
  bullet(ctx, '0–34 Çok Yetersiz')
  bullet(ctx, '35–59 Yetersiz')
  bullet(ctx, '60–74 Orta')
  bullet(ctx, '75–89 İyi')
  bullet(ctx, '90–100 Çok İyi')
  note(
    ctx,
    'Ortalama ≤59 olduğunda Ek-2 (Performans Değerlendirme Sonuçları Formu) alanlarının doldurulması zorunludur; onay tamamlanamaz.',
  )

  h1(ctx, '2. 1. amir — müdür')
  p(
    ctx,
    `Müdür, kendi müdürlüğündeki değerlendirilebilir personel (memur, şef ve gerektiğinde müdürlük yöneticisi satırları) için 1. amirdir. Liste, görev müdürlüğüne göre oluşur. Örnek: ${ORNEK_MUDURLUK} müdürü ${ORNEK_MUDUR}.`,
  )
  h2(ctx, '2.1 Ekrana giriş ve liste')
  num(ctx, 1, 'Performans → Değerlendirme (açık dönem otomatik açılır).')
  num(ctx, 2, 'Müdürlük kartından kendi müdürlüğünü seçin; personel listesi gelir.')
  num(
    ctx,
    3,
    '1. amir kendi listesinde durumları şöyle görür: “Değerlendirmeniz Bekleniyor”, “Yeniden Değerlendirme İsteniyor”, “2. Amirin Değerlendirmesi Bekleniyor”, “Değerlendirme Tamamlandı”.',
  )
  num(
    ctx,
    4,
    'İade edilen satırlar listede turuncu/amber arka planla vurgulanır; yeniden 2. amire gönderilene kadar bu vurgu kalır.',
  )
  num(
    ctx,
    5,
    'Tamamlanan satırlar yeşilimsi arka planla görünür. Ek-5 önizleme simgesiyle form özeti açılabilir.',
  )
  await ekran(ctx, '05-mudur-landing.png', `Müdür (1. amir, örn. ${ORNEK_MUDUR}): Değerlendirme giriş / müdürlük kartı`)
  await ekran(ctx, '06-mudur-personel-listesi.png', `Müdür (1. amir): ${ORNEK_MUDURLUK} personel listesi ve durumlar`)
  await ekran(
    ctx,
    '15-mudurluk-klavuz-indir.png',
    'Müdürlük ekranı: Geri’nin solunda lacivert «Klavuz İndir» (rol kullanım kılavuzu PDF)',
  )

  h2(ctx, '2.2 Formda puanlama')
  bullet(ctx, 'Her kritere 1–5 yıldız verilir; tüm kriterler doldurulmadan gönderme düğmeleri pasif kalır.')
  bullet(
    ctx,
    '“Hızlı puanlama” bant düğmeleri (Çok Yetersiz… Çok İyi) seçilen aralıkta rastgele bir toplamı kriterlere dağıtır; onay modalından Kaydet seçenekleriyle işleme devam edilir.',
  )
  bullet(
    ctx,
    'Modalda toplam puanı elle yazabilirsiniz (ör. 93). Aralık dışına kaydetmeye çalışırsanız “Lütfen ilgili puan aralığında bir değer giriniz.” uyarısı çıkar.',
  )
  bullet(ctx, 'Ekranın altında anlık toplam puan ve bant etiketi görünür.')
  await ekran(ctx, '17-hizli-puan-elle-93.png', 'Hızlı puanlama: aralık içinde elle toplam (ör. 93)')
  await ekran(ctx, '16-hizli-puan-aralik-uyari.png', 'Hızlı puanlama: aralık dışı kayıtta uyarı penceresi')

  h2(ctx, '2.3 Kaydetme ve 2. amire gönderme')
  bullet(
    ctx,
    'Kaydet>Kapat: Puanları kaydeder, listede kalır / listeye döner; 2. amire iletmez.',
  )
  bullet(
    ctx,
    'Kaydet>2. Amire Gönder: Tüm kriterler doluysa puanları kaydeder, durumu “2. Amirin Değerlendirmesi Bekleniyor” yapar ve 2. amire iletir. Listede sıradaki bekleyen personel varsa onu açar; yoksa listeye döner. Müdürlükteki tüm 1. amir işi bittiyse 2. amire SMS bildirimi sorulabilir.',
  )
  bullet(
    ctx,
    'Kaydet>Devam Et: İşlev olarak “Kaydet>2. Amire Gönder” ile aynı kaydet-gönder akışıdır; sıradaki personele geçmeye odaklanır. Son kayıtta yine SMS sorusu çıkabilir.',
  )

  h1(ctx, '3. 1. amir — başkan yardımcısı (BBY)')
  p(
    ctx,
    `Başkan yardımcısı, bağlı müdürleri 1. amir olarak değerlendirir. Liste, organizasyondaki bağlılık ilişkisine göre gelir. Örnek: ${ORNEK_BBY}.`,
  )
  bullet(
    ctx,
    'Bağlı müdürlerin 1. amir değerlendirmesi bitince 2. amire (başkan) SMS bildirimi teklif edilebilir; metin “X için değerlendirmesi … tarafından tamamlanmış olup tarafınızca değerlendirme yapılması beklenmektedir” kalıbındadır.',
  )
  await ekran(ctx, '01-bby-1amir-landing.png', `Başkan yardımcısı (1. amir, örn. ${ORNEK_BBY}): Değerlendirme giriş ekranı`)
  await ekran(ctx, '02-bby-1amir-mudur-listesi.png', `Başkan yardımcısı (1. amir): Bağlı müdür listesi (örn. ${ORNEK_MUDUR})`)
  await ekran(ctx, '03-bby-1amir-form-ust.png', 'Başkan yardımcısı (1. amir): Form üst bilgisi ve kriterler')
  await ekran(
    ctx,
    '04-bby-1amir-form-dugmeler.png',
    'Başkan yardımcısı (1. amir): Kaydet>Kapat / Kaydet>Devam Et / Kaydet>2. Amire Gönder',
  )

  h1(ctx, '4. 2. amir — başkan yardımcısı / başkan')
  p(
    ctx,
    '2. amir, 1. amirin gönderdiği kayıtları inceler. Formda sol sütunda 1. amir puanları (salt okunur), sağ sütunda 2. amir puanları düzenlenir. Başlangıçta 1. amir puanları kopyalanır; değiştirmek serbesttir.',
  )
  bullet(ctx, 'Kaydet>Kapat: Taslak kaydeder; onaylamaz.')
  bullet(ctx, 'Onayla>Devam Et: 2. amir onayını verir; sıradaki kayda geçer veya listeye döner.')
  bullet(ctx, '1. Amire İade Et: Kaydı 1. amire geri gönderir (iade notu ile); satır amber vurgulanır.')

  h1(ctx, '5. Belediye Başkanı')
  p(
    ctx,
    `Belediye Başkanı hem 1. amir (bağlı başkan yardımcıları / özel satırlar) hem 2. amir (BBY’den gelen müdür değerlendirmeleri) rollerinde olabilir. Ekranlar aynı değerlendirme menüsünden açılır. Örnek: ${ORNEK_BASKAN}.`,
  )
  await ekran(ctx, '07-bb-landing.png', `Belediye Başkanı (örn. ${ORNEK_BASKAN}): Değerlendirme giriş ekranı`)
  await ekran(ctx, '08-bb-liste.png', 'Belediye Başkanı: Değerlendirme listesi')
  await ekran(ctx, '09-bb-2amir-form-ust.png', 'Belediye Başkanı (2. amir): Form üst bilgisi')
  await ekran(ctx, '10-bb-2amir-cift-sutun.png', 'Belediye Başkanı (2. amir): 1. amir (sol) / 2. amir (sağ) çift sütun')
  await ekran(
    ctx,
    '11-bb-2amir-dugmeler.png',
    'Belediye Başkanı (2. amir): Kaydet>Kapat, Onayla>Devam Et, 1. Amire İade Et',
  )

  h1(ctx, '6. SMS bildirimleri (numara yazılmaz)')
  p(ctx, 'Sistem iki ana bildirim üretir. Alıcı, ilgili kişinin Intrada’daki telefonundan çözülür.')

  h2(ctx, '6.1 2. amire bildirim SMS’i')
  bullet(
    ctx,
    'Ne zaman: Bir müdürlükte (veya BBY’nin bağlı müdür sırasının sonunda) 1. amir işi tamamlanıp 2. amire gidecek kayıt kalmadığında, 1. amire “2. Amire Mesaj Gönderilsin mi?” sorulur; Evet derse gider.',
  )
  bullet(
    ctx,
    'Kime: O kapsamdaki 2. amir (müdür senaryosunda başkan yardımcısı / BBY senaryosunda başkan).',
  )
  bullet(
    ctx,
    'Müdür senaryosu metin kalıbı: “Sayın {2. amir adı}, {yıl} yılı personel performans değerlendirmesi kapsamında {Müdürlük} değerlendirmesi tamamlanmış olup tarafınızca değerlendirme yapılması beklenmektedir. Değerlendirme yapmak için intrada.adapazari.bel.tr adresine giriş yapabilirsiniz. Bilgilerinize.”',
  )
  bullet(
    ctx,
    'BBY senaryosu metin kalıbı: “Sayın {2. amir adı}, {yıl} yılı personel performans değerlendirmesi kapsamında {değerlendirilen ad} için değerlendirmesi {1. amir adı} tarafından tamamlanmış olup tarafınızca değerlendirme yapılması beklenmektedir. …” (aynı giriş cümlesi).',
  )
  bullet(ctx, 'Hayır seçilirse SMS gitmez; değerlendirme kaydı zaten 2. amire iletilmiş durumdadır.')

  h2(ctx, `6.2 ${IKEM_ADI} tamamlanma (sonuç) SMS’i`)
  bullet(
    ctx,
    'Ne zaman (müdürlük): Bir müdürlüğün tüm değerlendirmeleri onaylanıp tamamlandığında otomatik denenir (aynı müdürlük için dönemde bir kez).',
  )
  bullet(
    ctx,
    'Ne zaman (tek amir): Tek amirli bir kayıt tamamlandığında ayrıca sonuç mesajı denenir.',
  )
  bullet(
    ctx,
    `Kime: Performans → Tanımlar → Sonuç Mesajı Tanımı ekranında eklenen alıcılar. Liste boşsa sistem, organizasyon/kadrodan ${IKEM_ADI} müdürüne düşer.`,
  )
  bullet(
    ctx,
    'Varsayılan metin kalıbı: “Sayın {ad soyad}, {hedef} değerlendirmesi tamamlanmıştır. Değerlendirme Formuna ait Müdürlüğünüzce yapılacak işlemleri tamamlayabilirsiniz.” — {hedef} müdürlük adı veya tek amirde personel adıdır.',
  )
  note(
    ctx,
    `Alıcı ekleme/çıkarma yöntemi, Görev Yerine Göre Personel Listesi ile aynıdır (Toplu Güncelle: soldan ekle, sağdan çıkar). Ayrıntı ${IKEM_ADI} kılavuzundadır.`,
  )

  h1(ctx, '7. Sık sorulanlar')
  bullet(
    ctx,
    '“Kaydet>2. Amire Gönder” ile “Kaydet>Devam Et” farkı nedir? İkisi de kaydı 2. amire iletir; Devam Et vurgusu sıradaki personele geçmektir. Son kayıtta ikisi de SMS sorusunu tetikleyebilir.',
  )
  bullet(
    ctx,
    '2. amir puanları neden dolu geliyor? 1. amirin verdiği puanlar kopyalanarak başlangıç değeri yapılır; değiştirmek serbesttir.',
  )
  bullet(
    ctx,
    `Yeniden değerlendirme: Tamamlanmış kayıt formunda “Yeniden değerlendirme için yönetici sıfırlama gerekir.” uyarısı çıkar. Sıfırlama ${IKEM_ADI} / sistem yöneticisi yetkisindedir.`,
  )

  const out = path.join(outDir, 'Performans_Kullanim_Kilavuzu_Roller.pdf')
  await finalizePdf(doc, ctx, out)
  return out
}

async function yazIkemPdf() {
  const doc = new PDFDocument({
    size: 'A4',
    margin: MARGIN,
    bufferPages: true,
    autoFirstPage: true,
    info: {
      Title: `${IKEM_ADI} Kullanım Kılavuzu — Personel Performans Değerlendirme`,
      Author: 'Adapazarı Belediyesi — INTRADA',
    },
  })
  doc.registerFont('DejaVu', FONT)
  doc.registerFont('DejaVuBold', FONT_BOLD)
  doc.registerFont('DejaVuOblique', FONT_OBLIQUE)

  yazKapak(
    doc,
    baslikYap(`${IKEM_ADI} Kullanım Kılavuzu`),
    'Dönem, tanımlar, sonuç mesajı, raporlama, SMS',
  )
  doc.addPage()
  doc.addPage()

  const ctx = createCtx(doc)
  ctx.y = MARGIN

  h1(ctx, '1. Amaç')
  p(
    ctx,
    `Bu kılavuz, personel performans değerlendirme sürecinin ${IKEM_ADI} tarafından yönetilen kısımlarını anlatır: dönem açma/kapama, kriter–SMS–sonuç mesajı–imza tanımları, raporlama (Ek-2 / Ek-3), değerlendirme sıfırlama ve tamamlanma SMS’leri.`,
  )

  h1(ctx, '2. Modül menüsü')
  bullet(ctx, 'Performans → Değerlendirme: dönem listesi (yönetici) veya açık döneme giriş')
  bullet(ctx, 'Performans → Raporlama: tamamlanan değerlendirmeler, Ek-2 / Ek-3')
  bullet(
    ctx,
    'Performans → Tanımlar: kriterler, SMS şablonu, Sonuç Mesajı Tanımı, amir imzaları',
  )
  bullet(ctx, 'Performans → Dönem (değerlendirme altındaki dönem işlemleri)')

  h1(ctx, '3. Dönem yönetimi')
  h2(ctx, '3.1 Dönem durumları')
  table(
    ctx,
    ['Durum', 'Anlamı'],
    [
      ['Açık', 'Amirler değerlendirme yapabilir; toplu sıfırlama yapılabilir.'],
      ['Kapalı', 'Yeni puanlama/onay yapılmaz; yönetim işlemleri kısıtlıdır.'],
      ['Yayınlandı', 'Nihai yayın; tekil sıfırlama da kapanır.'],
    ],
  )
  h2(ctx, '3.2 Tipik sıra')
  num(ctx, 1, 'Yeni dönem ekleyin (yıl / etiket).')
  num(ctx, 2, 'Dönemi Açın — sistem kadrolara göre değerlendirme kayıtlarını senkronlar.')
  num(ctx, 3, 'Süreç boyunca ilerlemeyi müdürlük kartlarından izleyin.')
  num(ctx, 4, 'Gerekirse tekil veya toplu sıfırlama yapın (aşağıda).')
  num(ctx, 5, 'Süreç bitince dönemi kapatın / yayınlayın.')
  await ekran(ctx, '14-ikem-donem-listesi.png', `${IKEM_ADI}: Dönem listesi (aç / kapat / yönet)`)

  h1(ctx, '4. Değerlendirme panosu (yönetici görünümü)')
  bullet(ctx, 'Tüm müdürlükler listelenir; personel sayıları ve tamamlanma yüzdeleri görünür.')
  bullet(ctx, 'Müdürlük açılınca personel satırları, durumlar ve Ek-5 önizleme erişilir.')
  bullet(ctx, 'İşlem geçmişi: kaydet, gönder, onay, iade adımlarının kronolojisi.')
  bullet(
    ctx,
    'Yeşil satır: tamamlanmış. Amber satır: 2. amirden 1. amire iade edilmiş (yeniden gönderilince vurgu kalkar).',
  )

  h1(ctx, '5. Sıfırlama')
  h2(ctx, '5.1 Tekil sıfırlama')
  bullet(ctx, 'Personel satırındaki Sıfırla işlemi ilgili kaydı başlangıç durumuna alır (puanlar temizlenir).')
  bullet(ctx, 'Onay diyaloğunda personelin adı soyadı doğrulanır.')
  bullet(ctx, 'Yayınlanmış dönemde tekil sıfırlama yapılamaz.')
  h2(ctx, '5.2 Toplu sıfırlama')
  bullet(ctx, 'Yalnızca dönem Açık iken ve yönetici yetkisiyle.')
  bullet(ctx, 'Müdürlük kutuları seçilir; “Tümü” belediye genelidir.')
  bullet(ctx, 'Onay sonrası seçilen müdürlüklerdeki değerlendirmeler sıfırlanır; işlem geçmişine düşer.')

  h1(ctx, '6. Tanımlar')
  p(
    ctx,
    'Performans → Tanımlar hub’ında dört kart bulunur: Performans Kriterleri, SMS Şablonu, Sonuç Mesajı Tanımı, Amir İmzaları.',
  )
  await ekran(ctx, '18-ikem-tanimlar-hub.jpg', `${IKEM_ADI}: Tanımlar hub’ı (Sonuç Mesajı Tanımı kartı dahil)`)

  h2(ctx, '6.1 Kriterler')
  p(ctx, 'Form tiplerine (memur, şef, yönetici) göre kriter başlık ve açıklamaları yönetilir.')

  h2(ctx, '6.2 SMS şablonu')
  p(
    ctx,
    'Tanımlar → SMS Şablonu ekranında 2. amir bildirim metni düzenlenebilir. Değişken örnekleri: {ad_soyad}, {ad}, {yil}. Fiili 2. amir bildiriminde sistem ayrıca hazır metin üretebilir; şablon alanı kurumsal metin yönetimine hizmet eder.',
  )
  await ekran(ctx, '21-sms-sablonu.jpg', `${IKEM_ADI}: SMS Şablonu (2. amir bildirim metni)`)

  h2(ctx, '6.3 Sonuç Mesajı Tanımı')
  p(
    ctx,
    `Bir müdürlüğün (veya tek amir personelin) değerlendirmesi tamamlanınca ${IKEM_ADI} tarafına gidecek SMS metni ve alıcıları burada tanımlanır. Alıcı ekleme/çıkarma, Görev Yerine Göre Personel Listesi ile aynı yöntemdedir.`,
  )
  num(ctx, 1, 'Performans → Tanımlar → Sonuç Mesajı Tanımı’nı açın.')
  num(ctx, 2, 'Sonuç mesajı metnini düzenleyin ({ad_soyad}, {hedef}) ve Metni Kaydet’e basın.')
  num(ctx, 3, 'Toplu Güncelle sekmesine geçin.')
  num(ctx, 4, 'Soldaki Personel Listesi’nden isme tıklayarak sağdaki Alıcı Listesi’ne ekleyin.')
  num(ctx, 5, 'Sağdaki isme çift tıklayarak çıkarın; ↑ ↓ ile sırayı değiştirin.')
  num(
    ctx,
    6,
    'Alıcı Listesini Kaydet’e basın. Kayıt sonrası, açık dönemde tamamlanmış ama SMS gitmemiş müdürlükler için sistem otomatik yeniden dener.',
  )
  await ekran(ctx, '19-sonuc-mesaji-liste.jpg', 'Sonuç Mesajı Tanımı: metin + Kayıt Listesi (alıcılar)')
  await ekran(
    ctx,
    '20-sonuc-mesaji-toplu.jpg',
    'Sonuç Mesajı Tanımı: Toplu Güncelle (soldan ekle / sağdan çıkar)',
  )
  note(
    ctx,
    `Alıcı listesi boş bırakılırsa sistem yedek olarak organizasyon/kadrodaki ${IKEM_ADI} müdürüne SMS dener. Telefonu olmayan alıcılar atlanır.`,
  )

  h2(ctx, '6.4 İmzalar')
  p(ctx, 'Amirlerin Ek-5 vb. formlarda kullanılacak imza görselleri burada tanımlanır.')

  h1(ctx, '7. Raporlama')
  bullet(ctx, 'Dönem seçilir; isteğe bağlı müdürlük filtresi uygulanır.')
  bullet(ctx, 'Ek-3: tamamlanmış değerlendirmelerin düz listesi; Excel indirme.')
  bullet(ctx, 'Ek-2: düşük performans (yetersiz / çok yetersiz) sonuç formları; PDF üretimi.')
  bullet(ctx, 'Listelerde ortalama ve bant bilgisi yer alır.')
  await ekran(ctx, '13-ikem-raporlama.png', `${IKEM_ADI}: Raporlama (Ek-2 / Ek-3, dönem ve müdürlük filtresi)`)
  await ekran(ctx, '22-ikem-raporlama-detay.jpg', `${IKEM_ADI}: Raporlama ekranı (dönem / müdürlük / dışa aktarma)`)

  h1(ctx, `8. ${IKEM_ADI} giden sonuç SMS’leri`)
  p(
    ctx,
    `Numara yazılmaz. Alıcılar Sonuç Mesajı Tanımı listesinden okunur; liste boşsa ${IKEM_ADI} müdürü yedek alıcıdır.`,
  )
  table(
    ctx,
    ['Şart', 'İçerik özeti'],
    [
      [
        'Bir müdürlüğün tüm değerlendirmeleri tamamlandığında (bir kez)',
        '“Sayın {ad soyad}, {Müdürlük}nün değerlendirmesi tamamlanmıştır. Değerlendirme Formuna ait Müdürlüğünüzce yapılacak işlemleri tamamlayabilirsiniz.”',
      ],
      [
        'Tek amirli bir kayıt tamamlandığında (bir kez)',
        'Aynı kalıp; {hedef} ilgili personel adıyla (“…’in değerlendirmesi tamamlanmıştır…”).',
      ],
    ],
  )
  note(
    ctx,
    '2. amire giden “değerlendirme bekleniyor” SMS’i 1. amirin onay penceresinden tetiklenir; ayrıntı rol kılavuzundadır.',
  )

  h1(ctx, '9. Ortalama ve Ek-2 hatırlatması')
  bullet(ctx, 'Nihai ortalama = yuvarla((1. amir toplamı + 2. amir toplamı) / 2).')
  bullet(ctx, '≤59 ise Ek-2 zorunlu; raporlamada bu kayıtlar Ek-2 bölümünde izlenir.')

  h1(ctx, '10. İletişim noktaları (süreç)')
  bullet(ctx, 'Amirler değerlendirmeyi yapamazsa: organizasyon / amir eşlemesi ve dönem durumunu kontrol edin.')
  bullet(
    ctx,
    'Sonuç SMS’i gitmediyse: Sonuç Mesajı Tanımı’nda alıcı ve telefonları kontrol edin; İletişim Yönetimi SMS ayarları ve originator (ADPZRIBLD) tanımlarını doğrulayın.',
  )
  bullet(ctx, 'Yeniden değerlendirme talebi: ilgili kaydı sıfırlayın; amirlere bilgi verin.')

  const out = path.join(outDir, 'Performans_Kilavuzu_IKEM.pdf')
  await finalizePdf(doc, ctx, out)
  return out
}

fs.mkdirSync(outDir, { recursive: true })
fs.mkdirSync(publicDir, { recursive: true })

const a = await yazRollerPdf()
const b = await yazIkemPdf()
console.log('OK', a)
console.log('OK', b)
console.log('Public:', publicDir)
