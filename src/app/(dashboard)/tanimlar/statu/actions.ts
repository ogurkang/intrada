'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireTanimlarYazma } from '@/lib/tanimlar-yazma-guard'
import { writeTanimAuditLogSafe } from '@/lib/personel-audit'
import { tanimGenericAuditSnapshot } from '@/lib/tanim-generic-audit'

const SAYFA = '/tanimlar/statu'

const SELECT = 'id, statu_adi, aktif'

function rowToSnap(row: Record<string, unknown>) {
  return tanimGenericAuditSnapshot(row, ['statu_adi', 'aktif'])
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
    modul: 'tanim_statu',
    islem,
    ozet,
    ref_table: 'tanim_statu',
    ref_id: String(id),
    onceki,
    sonraki,
  })
}

export async function statuEkle(formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const statu_adi = String(formData.get('statu_adi') ?? '').trim()
  if (!statu_adi) return { hata: 'Statü adı boş bırakılamaz.' }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tanim_statu')
    .insert({ statu_adi, aktif: true })
    .select(SELECT)
    .single()
  if (error) return { hata: error.message }

  if (data) {
    const snap = rowToSnap(data as Record<string, unknown>)
    await auditYaz(supabase, data.id, 'Ekle', `${data.statu_adi} statü tanımı eklendi.`, null, snap)
  }

  revalidatePath(SAYFA)
  return {}
}

export async function statuGuncelle(id: number, formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const statu_adi = String(formData.get('statu_adi') ?? '').trim()
  if (!statu_adi) return { hata: 'Statü adı boş bırakılamaz.' }
  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_statu').select(SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase.from('tanim_statu').update({ statu_adi }).eq('id', id)
  if (error) return { hata: error.message }

  await auditYaz(
    supabase,
    id,
    'Güncelle',
    `${statu_adi} statü tanımı güncellendi.`,
    rowToSnap((oncekiRow ?? {}) as Record<string, unknown>),
    rowToSnap({ statu_adi, aktif: oncekiRow?.aktif !== false }),
  )

  revalidatePath(SAYFA)
  return {}
}

export async function statuToggleAktif(id: number, mevcutAktif: boolean): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_statu').select(SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase.from('tanim_statu').update({ aktif: !mevcutAktif }).eq('id', id)
  if (error) return { hata: error.message }

  if (oncekiRow) {
    await auditYaz(
      supabase,
      id,
      'Güncelle',
      `${oncekiRow.statu_adi} statü durumu güncellendi.`,
      rowToSnap(oncekiRow as Record<string, unknown>),
      rowToSnap({ ...oncekiRow, aktif: !mevcutAktif }),
    )
  }

  revalidatePath(SAYFA)
  return {}
}