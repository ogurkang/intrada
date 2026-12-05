'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireTanimlarYazma } from '@/lib/tanimlar-yazma-guard'
import { writeTanimAuditLogSafe } from '@/lib/personel-audit'
import { tanimGenericAuditSnapshot } from '@/lib/tanim-generic-audit'

const SAYFA = '/tanimlar/tatil-tur-tanimlari'
const TATIL_SAYFA = '/tanimlar/tatil'

const SELECT = 'id, tur_adi, aktif'

function rowToSnap(row: Record<string, unknown>) {
  return tanimGenericAuditSnapshot(row, ['tur_adi', 'aktif'])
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
    modul: 'tanim_izin_tatil_tur',
    islem,
    ozet,
    ref_table: 'tanim_izin_tatil_tur',
    ref_id: String(id),
    onceki,
    sonraki,
  })
}

export async function tatilTurEkle(formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const tur_adi = String(formData.get('tur_adi') ?? '').trim()
  if (!tur_adi) return { hata: 'Tatil türü adı boş bırakılamaz.' }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tanim_izin_tatil_tur')
    .insert({ tur_adi, aktif: true })
    .select(SELECT)
    .single()
  if (error) return { hata: error.message }

  if (data) {
    const snap = rowToSnap(data as Record<string, unknown>)
    await auditYaz(supabase, data.id, 'Ekle', `${data.tur_adi} tatil türü eklendi.`, null, snap)
  }

  revalidatePath(SAYFA)
  revalidatePath(TATIL_SAYFA)
  return {}
}

export async function tatilTurGuncelle(id: number, formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const tur_adi = String(formData.get('tur_adi') ?? '').trim()
  if (!tur_adi) return { hata: 'Tatil türü adı boş bırakılamaz.' }

  const supabase = await createClient()
  const { data: oncekiRow } = await supabase
    .from('tanim_izin_tatil_tur')
    .select(SELECT)
    .eq('id', id)
    .maybeSingle()

  const { error } = await supabase.from('tanim_izin_tatil_tur').update({ tur_adi }).eq('id', id)
  if (error) return { hata: error.message }

  await auditYaz(
    supabase,
    id,
    'Güncelle',
    `${tur_adi} tatil türü güncellendi.`,
    rowToSnap((oncekiRow ?? {}) as Record<string, unknown>),
    rowToSnap({ tur_adi, aktif: oncekiRow?.aktif !== false }),
  )

  revalidatePath(SAYFA)
  revalidatePath(TATIL_SAYFA)
  return {}
}

export async function tatilTurToggleAktif(id: number, mevcutAktif: boolean): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const supabase = await createClient()
  const { data: oncekiRow } = await supabase
    .from('tanim_izin_tatil_tur')
    .select(SELECT)
    .eq('id', id)
    .maybeSingle()

  const { error } = await supabase.from('tanim_izin_tatil_tur').update({ aktif: !mevcutAktif }).eq('id', id)
  if (error) return { hata: error.message }

  if (oncekiRow) {
    await auditYaz(
      supabase,
      id,
      'Güncelle',
      `${oncekiRow.tur_adi} tatil türü durumu güncellendi.`,
      rowToSnap(oncekiRow as Record<string, unknown>),
      rowToSnap({ ...oncekiRow, aktif: !mevcutAktif }),
    )
  }

  revalidatePath(SAYFA)
  revalidatePath(TATIL_SAYFA)
  return {}
}