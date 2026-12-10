/**
 * Ağustos 2026+ müdür personel hareketlerinden (kayit_zamani) org şema sürümleri.
 * Çalıştır: node scripts/org-sema-geriye-donuk.mjs
 */
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const envPath = resolve(__dirname, '../.env.local')
const env = Object.fromEntries(
  readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .filter(l => l && !l.startsWith('#') && l.includes('='))
    .map(l => {
      const i = l.indexOf('=')
      return [l.slice(0, i), l.slice(i + 1)]
    }),
)

const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)
const BASLANGIC = '2026-08-01'

function trNorm(s) {
  return String(s ?? '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
}

function mudurMu(u) {
  const n = trNorm(u)
  if (!n.includes('muduru')) return false
  if (n.includes('yardimci')) return false
  if (n.includes('belediye') && n.includes('baskan') && !n.includes('yardimci')) return false
  return true
}

function unvanBaz(u) {
  if (!mudurMu(u)) return ''
  const n = trNorm(u)
  let idx = n.indexOf('muduru')
  if (idx < 0) idx = n.indexOf('mudurlugu')
  if (idx < 0) return ''
  return n.slice(0, idx).replace(/\s+ve\s+/g, ' ').replace(/\s+/g, ' ').trim()
}

function mudurlukBaz(ad) {
  const n = trNorm(ad)
  return n
    .replace(/\s*mudurlugu\b.*$/, '')
    .replace(/\s*muduru\b.*$/, '')
    .replace(/\s+ve\s+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function bazEslesir(a, b) {
  return Boolean(a && b && a === b)
}

function uygula(harita, { sicil, eski, yeni }) {
  const e = unvanBaz(eski)
  const y = unvanBaz(yeni)
  if (e && (!y || e !== y)) {
    const list = (harita.get(e) ?? []).filter(s => s !== sicil)
    if (list.length) harita.set(e, list)
    else harita.delete(e)
  }
  if (y) {
    const list = [...new Set([...(harita.get(y) ?? []).filter(s => s !== sicil), sicil])].sort((a, b) =>
      a.localeCompare(b, 'tr'),
    )
    harita.set(y, list)
  }
}

function geriAl(harita, opts) {
  uygula(harita, { sicil: opts.sicil, eski: opts.yeni, yeni: opts.eski })
}

async function fetchAllKadro() {
  const all = []
  let from = 0
  const page = 1000
  while (true) {
    const { data, error } = await sb
      .from('kadro_hareketleri')
      .select(
        'durumu, kadro_unvani, gorev_unvani, asil, vekil, asil_calisan:calisan!kadro_hareketleri_asil_fkey ( ad_soyad ), vekil_calisan:calisan!kadro_hareketleri_vekil_fkey ( ad_soyad )',
      )
      .in('durumu', ['Dolu', 'Vekil'])
      .range(from, from + page - 1)
    if (error) throw new Error(error.message)
    if (!data?.length) break
    all.push(...data)
    if (data.length < page) break
    from += page
  }
  return all
}

function canliHarita(rows) {
  const mudur = new Map()
  const baskan = []
  for (const r of rows) {
    const unvan = String(r.gorev_unvani ?? r.kadro_unvani ?? '').trim()
    const kisiler = []
    if (r.asil) kisiler.push(String(r.asil).trim())
    if (r.vekil && String(r.vekil).trim() !== String(r.asil ?? '').trim()) {
      kisiler.push(String(r.vekil).trim())
    }
    if (!kisiler.length || !unvan) continue
    const n = trNorm(unvan)
    if (n.includes('belediye') && n.includes('baskan') && !n.includes('yardimci')) {
      baskan.push(...kisiler)
      continue
    }
    if (n.includes('yardimci') && n.includes('baskan')) continue
    if (!mudurMu(unvan)) continue
    const baz = unvanBaz(unvan)
    if (!baz) continue
    const cur = mudur.get(baz) ?? []
    for (const s of kisiler) if (!cur.includes(s)) cur.push(s)
    mudur.set(baz, cur.sort((a, b) => a.localeCompare(b, 'tr')))
  }
  return { mudur, baskan: [...new Set(baskan)] }
}

async function snapshotYaz(orgId, mudur, baskan) {
  const { data: birimler, error } = await sb
    .from('tanim_organizasyon_birim')
    .select('id, birim_turu, personel_sicil_no, tanim_mudurluk ( mudurluk_adi )')
    .eq('organizasyon_id', orgId)
  if (error) throw new Error(error.message)

  for (const b of birimler ?? []) {
    const tur = b.birim_turu
    if (tur === 'baskan_yardimcisi') continue
    let sicil = null
    if (tur === 'baskan') {
      sicil = baskan.join(',') || null
    } else if (tur === 'mudurluk') {
      const mudAd = Array.isArray(b.tanim_mudurluk)
        ? b.tanim_mudurluk[0]?.mudurluk_adi
        : b.tanim_mudurluk?.mudurluk_adi
      const baz = mudurlukBaz(mudAd)
      const found = []
      if (baz) {
        for (const [k, vals] of mudur) {
          if (bazEslesir(baz, k)) found.push(...vals)
        }
      }
      sicil = [...new Set(found)].sort((a, b) => a.localeCompare(b, 'tr')).join(',') || null
    } else continue

    if (String(b.personel_sicil_no ?? '') === String(sicil ?? '')) continue
    const { error: uErr } = await sb
      .from('tanim_organizasyon_birim')
      .update({ personel_sicil_no: sicil })
      .eq('id', b.id)
    if (uErr) throw new Error(uErr.message)
  }
}

async function kopyalaBirimler(kaynakOrgId, hedefOrgId) {
  const { data: birimler, error } = await sb
    .from('tanim_organizasyon_birim')
    .select('id, mudurluk_id, birim_turu, ust_birim_id, sira_no')
    .eq('organizasyon_id', kaynakOrgId)
    .order('sira_no', { ascending: true })
  if (error) throw new Error(error.message)

  const idMap = new Map()
  const kalan = [...(birimler ?? [])]
  let guvenlik = 0
  while (kalan.length && guvenlik < 50) {
    guvenlik++
    const buTur = []
    for (const b of kalan) {
      if (b.ust_birim_id != null && !idMap.has(b.ust_birim_id)) {
        buTur.push(b)
        continue
      }
      const ustYeni = b.ust_birim_id != null ? (idMap.get(b.ust_birim_id) ?? null) : null
      const { data: yeni, error: iErr } = await sb
        .from('tanim_organizasyon_birim')
        .insert({
          organizasyon_id: hedefOrgId,
          mudurluk_id: b.mudurluk_id,
          birim_turu: b.birim_turu,
          personel_sicil_no: b.birim_turu === 'baskan_yardimcisi' ? b.personel_sicil_no : null,
          ust_birim_id: ustYeni,
          sira_no: b.sira_no,
        })
        .select('id')
        .single()
      if (iErr || !yeni?.id) throw new Error(iErr?.message ?? 'birim insert')
      idMap.set(b.id, yeni.id)
    }
    kalan.length = 0
    kalan.push(...buTur.filter(b => !idMap.has(b.id)))
  }
}

async function main() {
  const { data: ph, error: phErr } = await sb
    .from('personel_hareketleri')
    .select('id, sicil_no, eski_unvan, yeni_unvan, kayit_zamani')
    .gte('kayit_zamani', `${BASLANGIC}T00:00:00`)
    .order('kayit_zamani', { ascending: true })
  if (phErr) throw new Error(phErr.message)

  const hareketler = (ph ?? []).filter(h => mudurMu(h.eski_unvan) || mudurMu(h.yeni_unvan))
  console.log('Müdür hareketleri (işlem tarihi ≥ Ağustos):', hareketler.length)
  for (const h of hareketler) {
    console.log(`  #${h.id} ${h.kayit_zamani} sicil=${h.sicil_no} ${h.eski_unvan ?? '—'} → ${h.yeni_unvan ?? '—'}`)
  }
  if (!hareketler.length) {
    console.log('Kayıt yok, çıkılıyor.')
    return
  }

  const { data: slashli } = await sb
    .from('tanim_organizasyon')
    .select('organizasyon_adi')
    .ilike('organizasyon_adi', 'Organizasyon Şeması - 2026/%')
  const maxMevcut = (slashli ?? []).reduce((m, r) => {
    const x = String(r.organizasyon_adi).match(/\/(\d+)$/)
    return x ? Math.max(m, Number(x[1])) : m
  }, 0)
  if (maxMevcut >= 2) {
    console.log(`Zaten sürümler var (max /${maxMevcut}). İptal.`)
    return
  }

  const kadro = await fetchAllKadro()
  const canli = canliHarita(kadro)
  const harita = new Map([...canli.mudur].map(([k, v]) => [k, [...v]]))

  for (let i = hareketler.length - 1; i >= 0; i--) {
    const h = hareketler[i]
    geriAl(harita, { sicil: h.sicil_no, eski: h.eski_unvan, yeni: h.yeni_unvan })
  }

  const { data: aktif } = await sb
    .from('tanim_organizasyon')
    .select('id, organizasyon_adi')
    .eq('aktif', true)
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (!aktif?.id) throw new Error('Aktif org yok')

  await sb
    .from('tanim_organizasyon')
    .update({ organizasyon_adi: 'Organizasyon Şeması - 2026/1', aktif: false })
    .eq('id', aktif.id)
  await snapshotYaz(aktif.id, harita, canli.baskan)
  console.log('→ Organizasyon Şeması - 2026/1 (pasif, ilk hareket öncesi)')

  let kaynakId = aktif.id
  const adlar = ['Organizasyon Şeması - 2026/1']

  for (let i = 0; i < hareketler.length; i++) {
    const h = hareketler[i]
    uygula(harita, { sicil: h.sicil_no, eski: h.eski_unvan, yeni: h.yeni_unvan })
    const sira = i + 2
    const yeniAd = `Organizasyon Şeması - 2026/${sira}`
    const sonMu = i === hareketler.length - 1

    const { data: yeniOrg, error: oErr } = await sb
      .from('tanim_organizasyon')
      .insert({ organizasyon_adi: yeniAd, aktif: sonMu })
      .select('id')
      .single()
    if (oErr || !yeniOrg?.id) throw new Error(oErr?.message ?? 'org insert')

    await kopyalaBirimler(kaynakId, yeniOrg.id)
    await snapshotYaz(yeniOrg.id, harita, canli.baskan)
    console.log(`→ ${yeniAd} (${sonMu ? 'aktif' : 'pasif'}) hareket #${h.id}`)
    adlar.push(yeniAd)
    kaynakId = yeniOrg.id
  }

  console.log('Tamam:', adlar.join(', '))
}

main().catch(e => {
  console.error(e)
  process.exit(1)
})
