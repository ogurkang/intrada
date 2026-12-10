// Yerel yardımcı: docs/ikep/ikep-2526.docx ve ikep-izrapor.docx dosyalarını
// İç Kontrol aktarım şablonuna (xlsx) çevirir. Repoya alınmaz.
// Kullanım: node scripts/ikep-plan-xlsx.mjs
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const JSZip = require('jszip')
const ExcelJS = require('exceljs')

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const planDosya = path.join(kok, 'docs', 'ikep', 'ikep-2526.docx')
const izDosya = path.join(kok, 'docs', 'ikep', 'ikep-izrapor.docx')
const cikti = path.join(kok, 'docs', 'ikep', 'ikep-2526-aktarim.xlsx')

function decode(s) {
  return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
}

function hucreMetni(xml) {
  const parcalar = xml.match(/<w:t[^>]*>[^<]*<\/w:t>|<w:tab\/>|<\/w:p>/g) || []
  return decode(
    parcalar.map(t => (t === '</w:p>' ? '\n' : t === '<w:tab/>' ? ' ' : t.replace(/<[^>]+>/g, ''))).join(''),
  )
    .split('\n')
    .map(s => s.trim())
    .filter(Boolean)
    .join(' ')
    .trim()
}

async function tablolar(dosya) {
  const z = await JSZip.loadAsync(fs.readFileSync(dosya))
  const xml = await z.file('word/document.xml').async('string')
  return xml
    .split('<w:tbl>')
    .slice(1)
    .map(t => t.split('</w:tbl>')[0])
    .map(t =>
      t
        .split(/<w:tr[ >]/)
        .slice(1)
        .map(r =>
          r
            .split(/<w:tc>|<w:tc /)
            .slice(1)
            .map(c => ({ v: hucreMetni(c), devam: /<w:vMerge\/>|<w:vMerge w:val="continue"\/>/.test(c) })),
        ),
    )
}

const kodNorm = k => k.toLocaleUpperCase('tr-TR').replace(/[\s.]+/g, ' ').trim()

async function main() {
  const plan = await tablolar(planDosya)
  const baslik = 'StandartKod No'
  const gsDegerlendirme = new Map()
  const eylemler = []
  const tekrarlar = []
  let sonGs = null
  let sonMevcut = ''
  for (const t of plan) {
    for (const r of t) {
      if (r.length !== 10) continue
      if (r[0].v === baslik) continue
      if (!r[0].devam && r[0].v) {
        sonGs = r[0].v
        sonMevcut = r[2].v
      }
      if (!sonGs || !/^\d+\.\d+$/.test(sonGs)) continue
      const kod = r[3].v
      if (!kod) {
        if (!gsDegerlendirme.has(sonGs)) {
          gsDegerlendirme.set(sonGs, { mevcut: sonMevcut, guvence: 'Makul güvence', aciklama: r[9].v })
        }
        continue
      }
      if (!gsDegerlendirme.has(sonGs)) {
        gsDegerlendirme.set(sonGs, { mevcut: sonMevcut, guvence: 'Eylem gerekli', aciklama: '' })
      }
      const satir = {
        gs: sonGs,
        kod,
        eylem: r[4].v,
        sorumlu: r[5].v,
        isbirligi: r[6].v,
        cikti: r[7].v,
        termin: r[8].v,
        aciklama: r[9].v,
      }
      const onceki = eylemler.find(e => kodNorm(e.kod) === kodNorm(kod))
      if (onceki) {
        const fark = ['gs', 'eylem', 'sorumlu', 'termin'].filter(a => onceki[a] !== satir[a])
        tekrarlar.push({ kod, fark })
        continue
      }
      eylemler.push(satir)
    }
  }

  const iz = await tablolar(izDosya)
  const gerceklesmeler = []
  for (const t of iz) {
    if (t.length < 5 || t[0].length !== 2 || t[0][0].v !== 'Eylem Kodu / Durumu') continue
    const [kod, durum] = t[0][1].v.split('/').map(s => s.trim())
    const al = ad => t.find(r => r[0].v === ad)?.[1]?.v ?? ''
    gerceklesmeler.push({
      kod,
      yil: 2025,
      durum,
      calisma: al('Gerçekleştirilen Çalışma'),
      kanit: al('Kanıtlayıcı Belge / Çıktı'),
      degerlendirme: al('İzleme Değerlendirmesi'),
      sonuc: al('Sonuç'),
    })
  }

  const wb = new ExcelJS.Workbook()
  const gsSayfa = wb.addWorksheet('GenelSartlar')
  gsSayfa.columns = [
    { header: 'Genel Şart Kodu', key: 'gs', width: 14 },
    { header: 'Mevcut Durum', key: 'mevcut', width: 80 },
    { header: 'Güvence', key: 'guvence', width: 16 },
    { header: 'Açıklama', key: 'aciklama', width: 60 },
  ]
  for (const [gs, d] of [...gsDegerlendirme.entries()].sort((a, b) => {
    const [a1, a2] = a[0].split('.').map(Number)
    const [b1, b2] = b[0].split('.').map(Number)
    return a1 - b1 || a2 - b2
  })) {
    gsSayfa.addRow({ gs, ...d })
  }

  const eSayfa = wb.addWorksheet('Eylemler')
  eSayfa.columns = [
    { header: 'Genel Şart Kodu', key: 'gs', width: 14 },
    { header: 'Eylem Kodu', key: 'kod', width: 12 },
    { header: 'Öngörülen Eylem', key: 'eylem', width: 70 },
    { header: 'Sorumlu Birim', key: 'sorumlu', width: 36 },
    { header: 'İşbirliği Yapılacak Birim', key: 'isbirligi', width: 50 },
    { header: 'Çıktı / Sonuç', key: 'cikti', width: 40 },
    { header: 'Tamamlanma Tarihi', key: 'termin', width: 24 },
    { header: 'Açıklama', key: 'aciklama', width: 30 },
  ]
  eylemler.forEach(e => eSayfa.addRow(e))

  const gSayfa = wb.addWorksheet('Gerceklesmeler')
  gSayfa.columns = [
    { header: 'Eylem Kodu', key: 'kod', width: 12 },
    { header: 'Yıl', key: 'yil', width: 8 },
    { header: 'Durum', key: 'durum', width: 16 },
    { header: 'Gerçekleştirilen Çalışma', key: 'calisma', width: 70 },
    { header: 'Kanıtlayıcı Belge / Çıktı', key: 'kanit', width: 50 },
    { header: 'İzleme Değerlendirmesi', key: 'degerlendirme', width: 70 },
    { header: 'Sonuç', key: 'sonuc', width: 50 },
  ]
  gerceklesmeler.forEach(g => gSayfa.addRow(g))

  for (const s of [gsSayfa, eSayfa, gSayfa]) {
    s.getRow(1).font = { bold: true }
    s.eachRow(r => r.eachCell(c => (c.alignment = { wrapText: true, vertical: 'top' })))
  }
  await wb.xlsx.writeFile(cikti)

  const bilesen = {}
  for (const e of eylemler) {
    const b = kodNorm(e.kod).split(' ')[0]
    bilesen[b] = (bilesen[b] ?? 0) + 1
  }
  const terminler = [...new Set(eylemler.map(e => e.termin))].sort()
  console.log('Genel şart:', gsDegerlendirme.size, '| makul güvence:', [...gsDegerlendirme.values()].filter(d => d.guvence === 'Makul güvence').length)
  console.log('Eylem:', eylemler.length, JSON.stringify(bilesen))
  console.log('Tekrar satır:', tekrarlar.length, '| farklı olan:', JSON.stringify(tekrarlar.filter(t => t.fark.length)))
  console.log('Terminler:', JSON.stringify(terminler))
  console.log('Sorumlu:', JSON.stringify([...new Set(eylemler.map(e => e.sorumlu))]))
  console.log('Gerçekleşme:', gerceklesmeler.map(g => `${g.kod}=${g.durum}`).join(', '))
  console.log('Yazıldı:', path.relative(kok, cikti))
}

main().catch(e => {
  console.error(e)
  process.exit(1)
})
