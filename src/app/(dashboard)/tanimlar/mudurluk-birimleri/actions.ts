'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import { writeTanimAuditLogSafe } from '@/lib/personel-audit'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sb = any

const PATH = '/tanimlar/mudurluk-birimleri'
const REF = 'tanim_mudurluk_birim'

export type MudurlukBirimTopluSatir = {
  birim_adi: string
  mudurluk_id: number
  yerleske_adresi_idler: number[]
}

async function requireAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { supabase, hata: 'Oturum gerekli.' as const }
  const access = await getAppAccess(supabase, user.id)
  if (!isAdminLike(access)) return { supabase, hata: 'Bu işlem için yetkiniz yok.' as const }
  return { supabase, hata: null as null, user }
}

async function mudurlukYerleskeGecerliMi(
  sb: Sb,
  mudurlukId: number,
  yerleskeIds: number[],
): Promise<string | null> {
  if (!yerleskeIds.length) return 'En az bir yerleşke seçilmelidir.'
  const { data } = await sb
    .from('tanim_mudurluk_yerleske')
    .select('yerleske_adresi_id')
    .eq('mudurluk_id', mudurlukId)
  const izinli = new Set(
    (data ?? []).map((r: { yerleske_adresi_id: number }) => Number(r.yerleske_adresi_id)),
  )
  for (const id of yerleskeIds) {
    if (!izinli.has(id)) return 'Seçilen yerleşke bu müdürlükle ilişkilendirilmemiş.'
  }
  return null
}

function snapshot(row: {
  birim_adi: string
  mudurluk_id: number
  yerleske_adresi_idler: number[]
}) {
  return {
    birim_adi: row.birim_adi,
    mudurluk_id: row.mudurluk_id,
    yerleske_adresi_idler: [...row.yerleske_adresi_idler].sort((a, b) => a - b),
  }
}

export async function mudurlukBirimTopluEkle(
  satirlar: MudurlukBirimTopluSatir[],
): Promise<{ hata?: string; adet?: number }> {
  const gate = await requireAdmin()
  if (gate.hata) return { hata: gate.hata }
  const sb = gate.supabase as Sb

  const temiz: MudurlukBirimTopluSatir[] = []
  for (const s of satirlar) {
    const birim_adi = String(s.birim_adi ?? '').trim()
    const mudurluk_id = Number(s.mudurluk_id)
    const yerleske_adresi_idler = Array.from(
      new Set((s.yerleske_adresi_idler ?? []).map(Number).filter(n => Number.isFinite(n) && n > 0)),
    )
    if (!birim_adi && !mudurluk_id && !yerleske_adresi_idler.length) continue
    if (!birim_adi) return { hata: 'Birim adı zorunludur.' }
    if (!Number.isFinite(mudurluk_id) || mudurluk_id <= 0) return { hata: 'Bağlı müdürlük seçilmelidir.' }
    const yerHata = await mudurlukYerleskeGecerliMi(sb, mudurluk_id, yerleske_adresi_idler)
    if (yerHata) return { hata: yerHata }
    temiz.push({ birim_adi, mudurluk_id, yerleske_adresi_idler })
  }
  if (!temiz.length) return { hata: 'En az bir birim satırı doldurulmalıdır.' }

  let adet = 0
  for (const s of temiz) {
    const { data: row, error } = await sb
      .from('tanim_mudurluk_birim')
      .insert({
        birim_adi: s.birim_adi,
        mudurluk_id: s.mudurluk_id,
        updated_at: new Date().toISOString(),
      })
      .select('id, birim_adi, mudurluk_id')
      .single()
    if (error || !row) return { hata: error?.message ?? 'Birim kaydedilemedi.' }

    if (s.yerleske_adresi_idler.length) {
      const { error: yErr } = await sb.from('tanim_mudurluk_birim_yerleske').insert(
        s.yerleske_adresi_idler.map(yerleske_adresi_id => ({
          birim_id: row.id,
          yerleske_adresi_id,
        })),
      )
      if (yErr) return { hata: yErr.message }
    }

    await writeTanimAuditLogSafe(gate.supabase, {
      modul: REF,
      islem: 'Ekle',
      ozet: `${s.birim_adi} müdürlük birimi eklendi.`,
      ref_table: REF,
      ref_id: String(row.id),
      onceki: null,
      sonraki: snapshot(s),
    })
    adet += 1
  }

  revalidatePath(PATH)
  return { adet }
}

export async function mudurlukBirimGuncelle(
  id: number,
  input: MudurlukBirimTopluSatir,
): Promise<{ hata?: string }> {
  const gate = await requireAdmin()
  if (gate.hata) return { hata: gate.hata }
  const sb = gate.supabase as Sb

  if (!Number.isFinite(id) || id <= 0) return { hata: 'Geçersiz kayıt.' }
  const birim_adi = String(input.birim_adi ?? '').trim()
  const mudurluk_id = Number(input.mudurluk_id)
  const yerleske_adresi_idler = Array.from(
    new Set((input.yerleske_adresi_idler ?? []).map(Number).filter(n => Number.isFinite(n) && n > 0)),
  )
  if (!birim_adi) return { hata: 'Birim adı zorunludur.' }
  if (!Number.isFinite(mudurluk_id) || mudurluk_id <= 0) return { hata: 'Bağlı müdürlük seçilmelidir.' }
  const yerHata = await mudurlukYerleskeGecerliMi(sb, mudurluk_id, yerleske_adresi_idler)
  if (yerHata) return { hata: yerHata }

  const { data: mevcut } = await sb
    .from('tanim_mudurluk_birim')
    .select('id, birim_adi, mudurluk_id')
    .eq('id', id)
    .maybeSingle()
  if (!mevcut) return { hata: 'Kayıt bulunamadı.' }

  const { data: eskiYer } = await sb
    .from('tanim_mudurluk_birim_yerleske')
    .select('yerleske_adresi_id')
    .eq('birim_id', id)
  const onceki = snapshot({
    birim_adi: mevcut.birim_adi,
    mudurluk_id: mevcut.mudurluk_id,
    yerleske_adresi_idler: (eskiYer ?? []).map(
      (r: { yerleske_adresi_id: number }) => Number(r.yerleske_adresi_id),
    ),
  })

  const { error } = await sb
    .from('tanim_mudurluk_birim')
    .update({
      birim_adi,
      mudurluk_id,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
  if (error) return { hata: error.message }

  const { error: delErr } = await sb.from('tanim_mudurluk_birim_yerleske').delete().eq('birim_id', id)
  if (delErr) return { hata: delErr.message }

  if (yerleske_adresi_idler.length) {
    const { error: insErr } = await sb.from('tanim_mudurluk_birim_yerleske').insert(
      yerleske_adresi_idler.map(yerleske_adresi_id => ({
        birim_id: id,
        yerleske_adresi_id,
      })),
    )
    if (insErr) return { hata: insErr.message }
  }

  const sonraki = snapshot({ birim_adi, mudurluk_id, yerleske_adresi_idler })
  await writeTanimAuditLogSafe(gate.supabase, {
    modul: REF,
    islem: 'Güncelle',
    ozet: `${birim_adi} müdürlük birimi güncellendi.`,
    ref_table: REF,
    ref_id: String(id),
    onceki,
    sonraki,
  })

  revalidatePath(PATH)
  revalidatePath(`${PATH}/${id}/duzenle`)
  revalidatePath(`${PATH}/${id}/goruntule`)
  return {}
}
