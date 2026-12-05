'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireTanimlarYazma } from '@/lib/tanimlar-yazma-guard'
import { writeTanimAuditLogSafe } from '@/lib/personel-audit'
import { tanimGostergeAuditSnapshot } from '@/lib/tanim-gosterge-audit'

const SAYFA = '/tanimlar/gosterge'

const GOSTERGE_SELECT = 'id, derece, kademe, gosterge, aktif'

async function auditYaz(
  supabase: Awaited<ReturnType<typeof createClient>>,
  id: number,
  islem: string,
  ozet: string,
  onceki: unknown,
  sonraki: unknown,
) {
  await writeTanimAuditLogSafe(supabase, {
    modul: 'tanim_gosterge',
    islem,
    ozet,
    ref_table: 'tanim_gosterge',
    ref_id: String(id),
    onceki,
    sonraki,
  })
}

function rowToSnap(row: Record<string, unknown>) {
  return tanimGostergeAuditSnapshot(row)
}

function dereceKademeGosterge(
  derece: number,
  kademe: number,
  gosterge: number
): { ok: true } | { ok: false; hata: string } {
  if (!Number.isInteger(derece) || derece < 1 || derece > 15) {
    return { ok: false, hata: 'Derece 1–15 arasında olmalıdır.' }
  }
  if (!Number.isInteger(kademe) || kademe < 1 || kademe > 9) {
    return { ok: false, hata: 'Kademe 1–9 arasında olmalıdır.' }
  }
  if (!Number.isFinite(gosterge) || gosterge < 0) {
    return { ok: false, hata: 'Gösterge geçerli bir sayı olmalıdır.' }
  }
  return { ok: true }
}

export async function gostergeTopluEkle(
  satirlar: { derece: number; kademe: number; gosterge: number }[]
): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  if (!satirlar.length) return { hata: 'En az bir satır ekleyin.' }

  const insertRows: { derece: number; kademe: number; gosterge: number; aktif: boolean }[] = []
  for (const s of satirlar) {
    const v = dereceKademeGosterge(s.derece, s.kademe, s.gosterge)
    if (!v.ok) return { hata: v.hata }
    insertRows.push({ derece: s.derece, kademe: s.kademe, gosterge: s.gosterge, aktif: true })
  }

  const supabase = await createClient()
  const { data, error } = await supabase.from('tanim_gosterge').insert(insertRows).select(GOSTERGE_SELECT)
  if (error) return { hata: error.message }

  for (const row of data ?? []) {
    const snap = rowToSnap(row as Record<string, unknown>)
    await auditYaz(
      supabase,
      row.id,
      'Ekle',
      `Derece ${row.derece} / Kademe ${row.kademe} gösterge tanımı eklendi.`,
      null,
      snap,
    )
  }

  revalidatePath(SAYFA)
  return {}
}

export async function gostergeGuncelle(
  id: number,
  formData: FormData
): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }

  const derece = Number(formData.get('derece'))
  const kademe = Number(formData.get('kademe'))
  const gosterge = Number(String(formData.get('gosterge') ?? '').replace(',', '.'))
  const aktifRaw = String(formData.get('aktif') ?? 'true')
  const aktif = aktifRaw === 'true' || aktifRaw === 'on' || aktifRaw === '1'

  const v = dereceKademeGosterge(derece, kademe, gosterge)
  if (!v.ok) return { hata: v.hata }

  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_gosterge').select(GOSTERGE_SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase
    .from('tanim_gosterge')
    .update({
      derece,
      kademe,
      gosterge,
      aktif,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (error) return { hata: error.message }

  const sonrakiSnap = rowToSnap({ derece, kademe, gosterge, aktif })
  await auditYaz(
    supabase,
    id,
    'Güncelle',
    `Derece ${derece} / Kademe ${kademe} gösterge tanımı güncellendi.`,
    rowToSnap((oncekiRow ?? {}) as Record<string, unknown>),
    sonrakiSnap,
  )

  revalidatePath(SAYFA)
  return {}
}

export async function gostergeToggleAktif(
  id: number,
  mevcutAktif: boolean
): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_gosterge').select(GOSTERGE_SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase
    .from('tanim_gosterge')
    .update({ aktif: !mevcutAktif, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return { hata: error.message }

  if (oncekiRow) {
    const sonrakiSnap = rowToSnap({ ...oncekiRow, aktif: !mevcutAktif })
    await auditYaz(
      supabase,
      id,
      'Güncelle',
      `Derece ${oncekiRow.derece} / Kademe ${oncekiRow.kademe} gösterge durumu güncellendi.`,
      rowToSnap(oncekiRow as Record<string, unknown>),
      sonrakiSnap,
    )
  }

  revalidatePath(SAYFA)
  return {}
}
