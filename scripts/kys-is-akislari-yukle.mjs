/**
 * KYS > İş Akışları menüsüne Başlıklar.xlsx satırlarını ve eşleşen PDF'leri yükler.
 *
 *   node --env-file=.env.local scripts/kys-is-akislari-yukle.mjs --dry
 *   node --env-file=.env.local scripts/kys-is-akislari-yukle.mjs
 */
import { createClient } from '@supabase/supabase-js'
import { existsSync, readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import XLSX from 'xlsx'

const MENU_ADI = 'İş Akışları'
const DIR = join(process.cwd(), 'docs', 'iş akışları')
const XLSX_PATH = join(DIR, 'Başlıklar.xlsx')
const DRY = process.argv.includes('--dry')

function norm(s) {
  return String(s ?? '')
    .toLocaleLowerCase('tr-TR')
    .replaceAll('ı', 'i')
    .replaceAll('ğ', 'g')
    .replaceAll('ü', 'u')
    .replaceAll('ş', 's')
    .replaceAll('ö', 'o')
    .replaceAll('ç', 'c')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function kodNorm(s) {
  return String(s ?? '')
    .replace(/\s+/g, '')
    .toLocaleUpperCase('tr-TR')
}

/** Belge/başlık metnindeki müdürlük ifadeleri → sistemdeki resmi ad. */
const TAKMA = [
  ['kultur isleri mudurlugu', 'Kültür Sanat ve Sosyal İşler Müdürlüğü'],
  ['imar isleri mudurlugu', 'İmar ve Şehircilik Müdürlüğü'],
  ['cevre koruma mudurlugu', 'Çevre Koruma ve Kontrol Müdürlüğü'],
  ['sosyal destek hizmetleri mudurlugu', 'Sosyal Hizmetler Müdürlüğü'],
  ['sosyal destek hizmetleri', 'Sosyal Hizmetler Müdürlüğü'],
]

function mudurlukCoz(baslik, resmiListe) {
  const resmi = resmiListe
    .map(ad => ({ ad, n: norm(ad) }))
    .sort((a, b) => b.n.length - a.n.length)

  let n = norm(baslik)
  for (const [kaynak, resmiAd] of TAKMA) {
    if (n.includes(kaynak)) n = n.replace(kaynak, norm(resmiAd))
  }

  const hit = resmi.find(r => r.n && n.includes(r.n))
  return hit?.ad ?? null
}

function pdfIndex() {
  const map = new Map()
  for (const name of readdirSync(DIR)) {
    if (!name.toLowerCase().endsWith('.pdf')) continue
    const kod = kodNorm(name.slice(0, -4))
    map.set(kod, join(DIR, name))
  }
  return map
}

async function main() {
  if (!existsSync(XLSX_PATH)) {
    console.error('Excel bulunamadı:', XLSX_PATH)
    process.exit(1)
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    console.error('NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY eksik.')
    process.exit(1)
  }
  const sb = createClient(url, key, { auth: { persistSession: false } })

  const { data: menu, error: menuErr } = await sb
    .from('kys_menu')
    .select('id, baslik, sayfa_turu')
    .eq('baslik', MENU_ADI)
    .maybeSingle()
  if (menuErr || !menu) {
    console.error('Menü bulunamadı:', menuErr?.message ?? MENU_ADI)
    process.exit(1)
  }

  const { data: mudurlukler, error: mudErr } = await sb
    .from('tanim_mudurluk')
    .select('mudurluk_adi')
    .eq('aktif', true)
  if (mudErr) {
    console.error(mudErr.message)
    process.exit(1)
  }
  const resmiAdlar = (mudurlukler ?? []).map(m => m.mudurluk_adi)

  const wb = XLSX.readFile(XLSX_PATH)
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' }).slice(1)
  const pdfs = pdfIndex()

  const { data: mevcutBasliklar } = await sb
    .from('kys_baslik')
    .select('id, kod, baslik, sorumlu_birim')
    .eq('menu_id', menu.id)
  const byKod = new Map((mevcutBasliklar ?? []).map(b => [kodNorm(b.kod ?? ''), b]))

  const { data: maxRow } = await sb
    .from('kys_baslik')
    .select('sira_no')
    .eq('menu_id', menu.id)
    .order('sira_no', { ascending: false })
    .limit(1)
    .maybeSingle()
  let sira = maxRow?.sira_no ?? 0

  let eklenen = 0
  let yuklenen = 0
  let atlanan = 0
  const sorunlar = []

  console.log(DRY ? 'DRY-RUN' : 'YÜKLEME', 'menü', menu.id, menu.baslik, 'satır', rows.length)

  for (const row of rows) {
    const kodHam = String(row[0] ?? '').trim()
    const baslik = String(row[1] ?? '').trim()
    if (!kodHam || !baslik) continue
    const kod = kodNorm(kodHam)
    const birim = mudurlukCoz(baslik, resmiAdlar)
    const pdfYol = pdfs.get(kod)
    if (!birim) sorunlar.push(`BİRİM EŞLEŞMEDİ  ${kodHam}  ${baslik}`)
    if (!pdfYol) sorunlar.push(`PDF YOK          ${kodHam}  ${baslik}`)

    if (DRY) {
      console.log(
        [kod.padEnd(10), (birim ?? '—').slice(0, 42).padEnd(42), pdfYol ? 'PDF' : 'NO-PDF', baslik].join('  '),
      )
      continue
    }

    let kayit = byKod.get(kod)
    if (!kayit) {
      sira += 1
      const payload = {
        menu_id: menu.id,
        baslik: baslik.slice(0, 120),
        kod: kodHam.replace(/\s+/g, ' ').trim().slice(0, 40),
        sorumlu_birim: birim,
        sira_no: sira,
      }
      const { data: inserted, error } = await sb.from('kys_baslik').insert(payload).select('id, kod, baslik, sorumlu_birim').single()
      if (error) {
        sorunlar.push(`BAŞLIK HATA ${kodHam}: ${error.message}`)
        continue
      }
      kayit = inserted
      byKod.set(kod, kayit)
      eklenen += 1
    } else if (birim && kayit.sorumlu_birim !== birim) {
      await sb.from('kys_baslik').update({ sorumlu_birim: birim, updated_at: new Date().toISOString() }).eq('id', kayit.id)
    }

    if (!pdfYol) continue

    const { count } = await sb
      .from('kys_belge')
      .select('id', { count: 'exact', head: true })
      .eq('baslik_id', kayit.id)
    if ((count ?? 0) > 0) {
      atlanan += 1
      continue
    }

    const buf = readFileSync(pdfYol)
    const dosyaAdi = `${kod}.pdf`
    const asciiKod = kod.replaceAll('İ', 'I').replaceAll('ı', 'i')
    const storagePath = `kys/${menu.id}/${kayit.id}/${Date.now()}_${asciiKod}.pdf`
    const { error: upErr } = await sb.storage.from('kys-belgeler').upload(storagePath, buf, {
      contentType: 'application/pdf',
      upsert: false,
    })
    if (upErr) {
      sorunlar.push(`YÜKLEME HATA ${kodHam}: ${upErr.message}`)
      continue
    }
    const { error: belErr } = await sb.from('kys_belge').insert({
      baslik_id: kayit.id,
      sorumlu_birim: birim,
      dosya_adi: dosyaAdi,
      storage_path: storagePath,
      mime_type: 'application/pdf',
      boyut_byte: buf.length,
    })
    if (belErr) {
      await sb.storage.from('kys-belgeler').remove([storagePath])
      sorunlar.push(`BELGE KAYIT HATA ${kodHam}: ${belErr.message}`)
      continue
    }
    if (birim) {
      await sb.from('kys_baslik').update({ sorumlu_birim: birim, updated_at: new Date().toISOString() }).eq('id', kayit.id)
    }
    yuklenen += 1
  }

  if (sorunlar.length) {
    console.log('\n--- sorunlar ---')
    for (const s of sorunlar) console.log(s)
  }
  console.log('\nözet', { eklenen, yuklenen, atlanan, sorun: sorunlar.length, dry: DRY })
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
