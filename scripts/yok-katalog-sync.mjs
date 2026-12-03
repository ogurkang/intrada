/**
 * YÖK Atlas → Intrada katalog senkronu
 *
 * Kaynaklar:
 *   GET  https://yokatlas.yok.gov.tr/api/tercih-kilavuz/universiteler
 *   POST https://yokatlas.yok.gov.tr/api/tercih-kilavuz/search  { page, size }
 *
 * Alan sözlüğü (search satırı):
 *   universiteId, universiteAdi, universiteTuru, uniIlKodu, uniIlAdi
 *   fymkId, fymkAdi, fymkIlKodu, fymkIlAdi, fymkIlceKodu, fymkIlceAdi
 *   birimId, birimAdi, birimGrupId, birimGrupAdi
 *   birimTuruId (46 LISANS / 47 ÖNLİSANS), birimTuruAdi
 *   kilavuzKodu, ogrenimSuresi, puanTuru, ogrenimTuruAdi, ogrenimDiliAdi, bursOraniAdi
 *
 * Kullanım:
 *   node --env-file=.env.local scripts/yok-katalog-sync.mjs
 *   node --env-file=.env.local scripts/yok-katalog-sync.mjs --dry --max-pages=2
 *   node --env-file=.env.local scripts/yok-katalog-sync.mjs --page-size=100 --delay-ms=80
 *
 * Not: Snapshot ~21k program; filtre alanları (puanTuru/birimTuruId) çoğu zaman yok sayılır —
 * tüm sayfalar taranıp kilavuz_kodu / birimId ile upsert edilir.
 */

import { createClient } from '@supabase/supabase-js'

const BASE = 'https://yokatlas.yok.gov.tr/api/tercih-kilavuz'
const args = new Set(process.argv.slice(2))
const dry = args.has('--dry')
const pageSize = Number(argVal('--page-size') ?? 100)
const delayMs = Number(argVal('--delay-ms') ?? 80)
const maxPages = argVal('--max-pages') != null ? Number(argVal('--max-pages')) : null

function argVal(name) {
  const hit = process.argv.find(a => a.startsWith(name + '='))
  return hit ? hit.slice(name.length + 1) : null
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms))
}

function turFromFymkAdi(adi) {
  const a = String(adi ?? '').toLocaleUpperCase('tr-TR')
  if (a.includes('MESLEK YÜKSEKOKUL') || a.includes('MYO')) return 'MYO'
  if (a.includes('YÜKSEKOKUL')) return 'YUKSEKOKUL'
  if (a.includes('ENSTİTÜ') || a.includes('ENSTITU')) return 'ENSTITU'
  if (a.includes('FAKÜLTE') || a.includes('FAKULTE')) return 'FAKULTE'
  if (a.includes('KONSERVATUAR') || a.includes('KONSERVATUAR')) return 'KONSERVATUVAR'
  return null
}

async function atlasJson(path, opts) {
  const res = await fetch(BASE + path, {
    ...opts,
    headers: {
      Accept: 'application/json',
      ...(opts?.headers ?? {}),
    },
  })
  if (!res.ok) {
    const t = await res.text()
    throw new Error(`Atlas ${path} HTTP ${res.status}: ${t.slice(0, 200)}`)
  }
  return res.json()
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    console.error('NEXT_PUBLIC_SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY gerekli (.env.local).')
    process.exit(1)
  }
  const sb = createClient(url, key, { auth: { persistSession: false } })

  console.log(`YÖK Atlas sync başlıyor (dry=${dry}, pageSize=${pageSize}, delayMs=${delayMs})`)

  let syncId = null
  if (!dry) {
    const { data: syncRow, error: syncErr } = await sb
      .from('yok_katalog_sync')
      .insert({ kaynak: 'yok_atlas', baslangic: new Date().toISOString() })
      .select('id')
      .single()
    if (syncErr) throw syncErr
    syncId = syncRow.id
  }

  try {
    const uniList = await atlasJson('/universiteler')
    if (!Array.isArray(uniList)) throw new Error('universiteler yanıtı dizi değil')
    console.log(`Üniversite listesi: ${uniList.length}`)

    /** @type {Map<number, number>} yok_id → db id */
    const uniDb = new Map()
    /** @type {Map<number, number>} fymk → db id */
    const birimDb = new Map()

    // Üniversiteleri upsert
    for (const u of uniList) {
      const yokId = Number(u.universiteId)
      const adi = String(u.universiteAdi ?? '').trim()
      if (!Number.isFinite(yokId) || !adi) continue
      if (dry) {
        uniDb.set(yokId, yokId)
        continue
      }
      const { data, error } = await sb
        .from('yok_universite')
        .upsert(
          {
            yok_id: yokId,
            adi,
            aktif: true,
            guncelleme_zamani: new Date().toISOString(),
          },
          { onConflict: 'yok_id' },
        )
        .select('id, yok_id')
        .single()
      if (error) throw error
      uniDb.set(data.yok_id, data.id)
    }
    console.log(`Üniversite upsert: ${uniDb.size}`)

    // Program sayfaları
    let page = 0
    let last = false
    let programUpsert = 0
    let totalReported = null
    const seenKilavuz = new Set()
    const uniMeta = new Map() // yok_id → { turu, il_kodu, il_adi }

    while (!last) {
      if (maxPages != null && page >= maxPages) break
      const body = { page, size: pageSize }
      const j = await atlasJson('/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      totalReported = j.totalElements ?? totalReported
      const rows = j.content ?? []
      last = j.last === true || rows.length === 0

      for (const r of rows) {
        const uniYok = Number(r.universiteId)
        const kilavuz = r.kilavuzKodu != null ? Number(r.kilavuzKodu) : null
        const birimYok = r.birimId != null ? Number(r.birimId) : null
        if (!Number.isFinite(uniYok)) continue
        if (kilavuz != null && Number.isFinite(kilavuz)) {
          if (seenKilavuz.has(kilavuz)) continue
          seenKilavuz.add(kilavuz)
        }

        if (!uniDb.has(uniYok) && !dry) {
          const { data, error } = await sb
            .from('yok_universite')
            .upsert(
              {
                yok_id: uniYok,
                adi: String(r.universiteAdi ?? `Üniversite ${uniYok}`).trim(),
                turu: r.universiteTuru ?? null,
                il_kodu: r.uniIlKodu ?? null,
                il_adi: r.uniIlAdi ?? null,
                aktif: true,
                guncelleme_zamani: new Date().toISOString(),
              },
              { onConflict: 'yok_id' },
            )
            .select('id, yok_id')
            .single()
          if (error) throw error
          uniDb.set(data.yok_id, data.id)
        } else if (!uniDb.has(uniYok) && dry) {
          uniDb.set(uniYok, uniYok)
        }

        const meta = uniMeta.get(uniYok) ?? {}
        if (r.universiteTuru) meta.turu = r.universiteTuru
        if (r.uniIlKodu != null) meta.il_kodu = r.uniIlKodu
        if (r.uniIlAdi) meta.il_adi = r.uniIlAdi
        uniMeta.set(uniYok, meta)

        const uniId = uniDb.get(uniYok)
        let akademikBirimId = null
        const fymkId = r.fymkId != null ? Number(r.fymkId) : null
        if (Number.isFinite(fymkId) && r.fymkAdi) {
          if (!birimDb.has(fymkId) && !dry) {
            const { data, error } = await sb
              .from('yok_akademik_birim')
              .upsert(
                {
                  yok_fymk_id: fymkId,
                  universite_id: uniId,
                  adi: String(r.fymkAdi).trim(),
                  turu: turFromFymkAdi(r.fymkAdi),
                  il_kodu: r.fymkIlKodu ?? null,
                  il_adi: r.fymkIlAdi ?? null,
                  ilce_kodu: r.fymkIlceKodu ?? null,
                  ilce_adi: r.fymkIlceAdi ?? null,
                  aktif: true,
                  guncelleme_zamani: new Date().toISOString(),
                },
                { onConflict: 'yok_fymk_id' },
              )
              .select('id, yok_fymk_id')
              .single()
            if (error) throw error
            birimDb.set(data.yok_fymk_id, data.id)
          } else if (!birimDb.has(fymkId) && dry) {
            birimDb.set(fymkId, fymkId)
          }
          akademikBirimId = birimDb.get(fymkId) ?? null
        }

        const prog = {
          yok_birim_id: Number.isFinite(birimYok) ? birimYok : null,
          kilavuz_kodu: kilavuz != null && Number.isFinite(kilavuz) ? kilavuz : null,
          universite_id: uniId,
          akademik_birim_id: akademikBirimId,
          adi: String(r.birimAdi ?? r.birimGrupAdi ?? 'Program').trim(),
          birim_grup_id: r.birimGrupId != null ? Number(r.birimGrupId) : null,
          birim_grup_adi: r.birimGrupAdi ?? null,
          duzey: r.birimTuruAdi ?? null,
          ogrenim_suresi_yil: r.ogrenimSuresi != null ? Number(r.ogrenimSuresi) : null,
          puan_turu: r.puanTuru ?? null,
          ogrenim_turu_adi: r.ogrenimTuruAdi ?? null,
          ogrenim_dili_adi: r.ogrenimDiliAdi ?? null,
          burs_orani_adi: r.bursOraniAdi ?? null,
          universite_turu: r.universiteTuru ?? null,
          aktif: true,
          guncelleme_zamani: new Date().toISOString(),
        }

        if (!dry) {
          // kilavuz_kodu varsa onunla, yoksa birim id
          if (prog.kilavuz_kodu != null) {
            const { error } = await sb.from('yok_program').upsert(prog, { onConflict: 'kilavuz_kodu' })
            if (error) throw error
          } else if (prog.yok_birim_id != null) {
            const { error } = await sb.from('yok_program').upsert(prog, { onConflict: 'yok_birim_id' })
            if (error) throw error
          } else {
            continue
          }
        }
        programUpsert++
      }

      process.stdout.write(`\rSayfa ${page + 1} — program ${programUpsert} (rapor total=${totalReported})`)
      page++
      if (!last) await sleep(delayMs)
    }
    console.log('')

    // Üniversite meta (tür/il) güncelle
    if (!dry) {
      for (const [yokId, meta] of uniMeta) {
        const id = uniDb.get(yokId)
        if (!id) continue
        const patch = { guncelleme_zamani: new Date().toISOString() }
        if (meta.turu) patch.turu = meta.turu
        if (meta.il_kodu != null) patch.il_kodu = meta.il_kodu
        if (meta.il_adi) patch.il_adi = meta.il_adi
        const { error } = await sb.from('yok_universite').update(patch).eq('id', id)
        if (error) throw error
      }
    }

    const ozet = {
      dry,
      pageSize,
      pages: page,
      totalReported,
      uniqueKilavuz: seenKilavuz.size,
      programUpsert,
      universite: uniDb.size,
      akademikBirim: birimDb.size,
    }
    console.log('Özet', ozet)

    if (!dry && syncId != null) {
      await sb
        .from('yok_katalog_sync')
        .update({
          bitis: new Date().toISOString(),
          universite_sayisi: uniDb.size,
          birim_sayisi: birimDb.size,
          program_sayisi: programUpsert,
          ozet,
        })
        .eq('id', syncId)
    }
  } catch (e) {
    console.error('\nHata:', e.message || e)
    if (!dry && syncId != null) {
      await sb
        .from('yok_katalog_sync')
        .update({
          bitis: new Date().toISOString(),
          hata: String(e.message || e),
        })
        .eq('id', syncId)
    }
    process.exit(1)
  }
}

main()
