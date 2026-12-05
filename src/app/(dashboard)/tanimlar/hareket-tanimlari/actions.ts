'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireTanimlarYazma } from '@/lib/tanimlar-yazma-guard'
import { writeTanimAuditLogSafe } from '@/lib/personel-audit'
import { tanimGenericAuditSnapshot } from '@/lib/tanim-generic-audit'

const SAYFA = '/tanimlar/hareket-tanimlari'

const TUR_SET = new Set(['Geliş', 'Gidiş'])

const SELECT = 'id, tur, tip, aktif'

function rowToSnap(row: Record<string, unknown>) {
  return tanimGenericAuditSnapshot(row, ['tur', 'tip', 'aktif'])
}

async function auditYaz(
  supabase: Awaited<ReturnType<typeof createClient>>,
  id: number,
  islem: string,
  ozet: string,
  onceki: unknown,
  sonraki: unknown,
) {
  await writeTanimAuditLogSafe(supabase, {
    modul: 'tanim_hareket_tanim',
    islem,
    ozet,
    ref_table: 'tanim_hareket_tanim',
    ref_id: String(id),
    onceki,
    sonraki,
  })
}

function parseTur(raw: string): string | null {
  const t = String(raw ?? '').trim()
  return TUR_SET.has(t) ? t : null
}

export async function hareketTanimEkle(formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const tur = parseTur(String(formData.get('tur') ?? ''))
  const tip = String(formData.get('tip') ?? '').trim()
  if (!tur) return { hata: 'Tür seçilmelidir (Geliş veya Gidiş).' }
  if (!tip) return { hata: 'Tanım metni boş bırakılamaz.' }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tanim_hareket_tanim')
    .insert({
      tur,
      tip,
      aktif: true,
    })
    .select(SELECT)
    .single()
  if (error) return { hata: error.message }

  if (data) {
    const snap = rowToSnap(data as Record<string, unknown>)
    await auditYaz(
      supabase,
      data.id,
      'Ekle',
      `${data.tur} / ${data.tip} hareket tanımı eklendi.`,
      null,
      snap,
    )
  }

  revalidatePath(SAYFA)
  return {}
}

export async function hareketTanimGuncelle(id: number, formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const tur = parseTur(String(formData.get('tur') ?? ''))
  const tip = String(formData.get('tip') ?? '').trim()
  if (!tur) return { hata: 'Tür seçilmelidir (Geliş veya Gidiş).' }
  if (!tip) return { hata: 'Tanım metni boş bırakılamaz.' }

  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_hareket_tanim').select(SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase
    .from('tanim_hareket_tanim')
    .update({ tur, tip, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return { hata: error.message }

  await auditYaz(
    supabase,
    id,
    'Güncelle',
    `${tur} / ${tip} hareket tanımı güncellendi.`,
    rowToSnap((oncekiRow ?? {}) as Record<string, unknown>),
    rowToSnap({ tur, tip, aktif: oncekiRow?.aktif !== false }),
  )

  revalidatePath(SAYFA)
  return {}
}

export async function hareketTanimToggleAktif(id: number, mevcutAktif: boolean): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_hareket_tanim').select(SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase
    .from('tanim_hareket_tanim')
    .update({ aktif: !mevcutAktif, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return { hata: error.message }

  if (oncekiRow) {
    await auditYaz(
      supabase,
      id,
      'Güncelle',
      `${oncekiRow.tur} / ${oncekiRow.tip} hareket tanımı durumu güncellendi.`,
      rowToSnap(oncekiRow as Record<string, unknown>),
      rowToSnap({ ...oncekiRow, aktif: !mevcutAktif }),
    )
  }

  revalidatePath(SAYFA)
  return {}
}

/** Gösterge toplu ekle ile aynı mantık: satır dizisi. */
export async function hareketTopluEkle(satirlar: { tur: string; tip: string }[]): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  if (!satirlar.length) return { hata: 'En az bir satır ekleyin.' }

  const insertRows: { tur: string; tip: string; aktif: boolean }[] = []
  for (const s of satirlar) {
    const tur = parseTur(s.tur)
    const tip = String(s.tip ?? '').trim()
    if (!tur) return { hata: 'Her satırda tür Geliş veya Gidiş olmalıdır.' }
    if (!tip) return { hata: 'Tanım metni boş satır olamaz.' }
    insertRows.push({ tur, tip, aktif: true })
  }

  const supabase = await createClient()
  const { data, error } = await supabase.from('tanim_hareket_tanim').insert(insertRows).select(SELECT)
  if (error) return { hata: error.message }

  for (const row of data ?? []) {
    const snap = rowToSnap(row as Record<string, unknown>)
    await auditYaz(
      supabase,
      row.id,
      'Ekle',
      `${row.tur} / ${row.tip} hareket tanımı toplu ekle ile eklendi.`,
      null,
      snap,
    )
  }

  revalidatePath(SAYFA)
  return {}
}