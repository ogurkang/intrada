'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireTanimlarYazma } from '@/lib/tanimlar-yazma-guard'
import { writeTanimAuditLogSafe } from '@/lib/personel-audit'
import { tanimMudurlukAuditSnapshot } from '@/lib/tanim-mudurluk-audit'
import { yerleskeEslemeAuditMetni } from '@/lib/tanim-yerleske-esleme-audit'

const SAYFA = '/tanimlar/mudurluk'

const MUDURLUK_SELECT = 'id, mudurluk_adi, tehlike_sinifi, zorunlu_mu, aktif'

async function auditYaz(
  supabase: Awaited<ReturnType<typeof createClient>>,
  id: number,
  islem: string,
  ozet: string,
  onceki: unknown,
  sonraki: unknown,
) {
  await writeTanimAuditLogSafe(supabase, {
    modul: 'tanim_mudurluk',
    islem,
    ozet,
    ref_table: 'tanim_mudurluk',
    ref_id: String(id),
    onceki,
    sonraki,
  })
}

async function mudurlukYerleskeMetni(
  supabase: Awaited<ReturnType<typeof createClient>>,
  mudurlukId: number,
): Promise<string> {
  const { data } = await supabase
    .from('tanim_mudurluk_yerleske')
    .select('konum, tanim_yerleske_adresi ( yerleske_adi )')
    .eq('mudurluk_id', mudurlukId)
  return yerleskeEslemeAuditMetni(data ?? [])
}

async function mudurlukAuditSnap(
  supabase: Awaited<ReturnType<typeof createClient>>,
  row: Record<string, unknown>,
  mudurlukId: number,
) {
  const yerleske = await mudurlukYerleskeMetni(supabase, mudurlukId)
  return tanimMudurlukAuditSnapshot(row, yerleske)
}

export interface YerleskeEslemeInput {
  yerleske_adresi_id: number
  konum: 'İç' | 'Dış'
}

function parseKonum(raw: string): 'İç' | 'Dış' | null {
  const k = raw.trim()
  if (k === 'İç' || k === 'Dış') return k
  return null
}

function parseYerleskeEslemeleri(formData: FormData): { ok: true; eslemeler: YerleskeEslemeInput[] } | { ok: false; hata: string } {
  const eslemeler: YerleskeEslemeInput[] = []
  for (const raw of formData.getAll('yerleske_adresi_ids')) {
    const id = Number(String(raw).trim())
    if (!Number.isInteger(id) || id <= 0) continue
    const konumRaw = String(formData.get(`konum_yerleske_${id}`) ?? 'İç')
    const konum = parseKonum(konumRaw)
    if (!konum) return { ok: false, hata: 'Her seçili yerleşke için konum İç veya Dış olmalıdır.' }
    eslemeler.push({ yerleske_adresi_id: id, konum })
  }
  return { ok: true, eslemeler }
}

async function yerleskeEslemeleriniKaydet(
  supabase: Awaited<ReturnType<typeof createClient>>,
  mudurlukId: number,
  eslemeler: YerleskeEslemeInput[],
): Promise<{ hata?: string }> {
  const { error: delErr } = await supabase
    .from('tanim_mudurluk_yerleske')
    .delete()
    .eq('mudurluk_id', mudurlukId)
  if (delErr) return { hata: delErr.message }

  if (eslemeler.length === 0) return {}

  const { error: insErr } = await supabase.from('tanim_mudurluk_yerleske').insert(
    eslemeler.map(e => ({
      mudurluk_id: mudurlukId,
      yerleske_adresi_id: e.yerleske_adresi_id,
      konum: e.konum,
    })),
  )
  if (insErr) return { hata: insErr.message }
  return {}
}

export async function mudurlukEkle(
  formData: FormData
): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const mudurluk_adi = String(formData.get('mudurluk_adi') ?? '').trim()
  if (!mudurluk_adi) return { hata: 'Müdürlük adı boş bırakılamaz.' }
  const tehlike_sinifi = String(formData.get('tehlike_sinifi') ?? 'Az Tehlikeli').trim()
  if (!['Az Tehlikeli', 'Tehlikeli', 'Çok Tehlikeli'].includes(tehlike_sinifi)) {
    return { hata: 'Tehlike sınıfı geçersiz.' }
  }
  const parsed = parseYerleskeEslemeleri(formData)
  if (!parsed.ok) return { hata: parsed.hata }

  const supabase = await createClient()
  const zorunlu_mu = formData.get('zorunlu_mu') === 'true'
  const { data: inserted, error } = await supabase
    .from('tanim_mudurluk')
    .insert({ mudurluk_adi, tehlike_sinifi, zorunlu_mu, aktif: true })
    .select('id')
    .single()

  if (error) return { hata: error.message }

  const esleme = await yerleskeEslemeleriniKaydet(supabase, inserted.id, parsed.eslemeler)
  if (esleme.hata) return esleme

  const { data: yeniRow } = await supabase.from('tanim_mudurluk').select(MUDURLUK_SELECT).eq('id', inserted.id).single()
  if (yeniRow) {
    const snap = await mudurlukAuditSnap(supabase, yeniRow as Record<string, unknown>, inserted.id)
    await auditYaz(supabase, inserted.id, 'Ekle', `${mudurluk_adi} müdürlük tanımı eklendi.`, null, snap)
  }

  revalidatePath(SAYFA)
  return {}
}

export async function mudurlukGuncelle(
  id: number,
  formData: FormData
): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const mudurluk_adi = String(formData.get('mudurluk_adi') ?? '').trim()
  if (!mudurluk_adi) return { hata: 'Müdürlük adı boş bırakılamaz.' }
  const tehlike_sinifi = String(formData.get('tehlike_sinifi') ?? 'Az Tehlikeli').trim()
  if (!['Az Tehlikeli', 'Tehlikeli', 'Çok Tehlikeli'].includes(tehlike_sinifi)) {
    return { hata: 'Tehlike sınıfı geçersiz.' }
  }
  const parsed = parseYerleskeEslemeleri(formData)
  if (!parsed.ok) return { hata: parsed.hata }

  const supabase = await createClient()
  const zorunlu_mu = formData.get('zorunlu_mu') === 'true'

  const { data: oncekiRow } = await supabase.from('tanim_mudurluk').select(MUDURLUK_SELECT).eq('id', id).maybeSingle()
  const oncekiSnap = oncekiRow
    ? await mudurlukAuditSnap(supabase, oncekiRow as Record<string, unknown>, id)
    : null

  const { error } = await supabase
    .from('tanim_mudurluk')
    .update({ mudurluk_adi, tehlike_sinifi, zorunlu_mu })
    .eq('id', id)

  if (error) return { hata: error.message }

  const esleme = await yerleskeEslemeleriniKaydet(supabase, id, parsed.eslemeler)
  if (esleme.hata) return esleme

  const { data: yeniRow } = await supabase.from('tanim_mudurluk').select(MUDURLUK_SELECT).eq('id', id).single()
  if (yeniRow) {
    const sonrakiSnap = await mudurlukAuditSnap(supabase, yeniRow as Record<string, unknown>, id)
    await auditYaz(
      supabase,
      id,
      'Güncelle',
      `${mudurluk_adi} müdürlük tanımı güncellendi.`,
      oncekiSnap,
      sonrakiSnap,
    )
  }

  revalidatePath(SAYFA)
  return {}
}

export async function mudurlukToggleAktif(
  id: number,
  mevcutAktif: boolean
): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_mudurluk').select(MUDURLUK_SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase
    .from('tanim_mudurluk')
    .update({ aktif: !mevcutAktif })
    .eq('id', id)

  if (error) return { hata: error.message }

  if (oncekiRow) {
    const oncekiSnap = await mudurlukAuditSnap(supabase, oncekiRow as Record<string, unknown>, id)
    const sonrakiSnap = await mudurlukAuditSnap(
      supabase,
      { ...oncekiRow, aktif: !mevcutAktif } as Record<string, unknown>,
      id,
    )
    await auditYaz(
      supabase,
      id,
      'Güncelle',
      `${oncekiRow.mudurluk_adi} müdürlük durumu güncellendi.`,
      oncekiSnap,
      sonrakiSnap,
    )
  }

  revalidatePath(SAYFA)
  return {}
}
