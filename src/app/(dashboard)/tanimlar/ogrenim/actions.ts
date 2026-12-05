'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireTanimlarYazma } from '@/lib/tanimlar-yazma-guard'
import { writeTanimAuditLogSafe } from '@/lib/personel-audit'
import { tanimGenericAuditSnapshot } from '@/lib/tanim-generic-audit'

const SAYFA = '/tanimlar/ogrenim'

const SELECT = 'id, isim, aktif'

const SNAPSHOT_ALANLARI = ['isim', 'aktif'] as const

function rowToSnap(row: Record<string, unknown>) {
  return tanimGenericAuditSnapshot(row, [...SNAPSHOT_ALANLARI])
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
    modul: 'tanim_ogrenim',
    islem,
    ozet,
    ref_table: 'tanim_ogrenim',
    ref_id: String(id),
    onceki,
    sonraki,
  })
}

export async function ogrenimEkle(
  formData: FormData
): Promise<{ hata?: string }> {
  const isim = String(formData.get('isim') ?? '').trim()
  if (!isim) return { hata: 'İsim alanı boş bırakılamaz.' }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tanim_ogrenim')
    .insert({ isim, aktif: true })
    .select(SELECT)
    .single()

  if (error) return { hata: error.message }

  if (data) {
    const snap = rowToSnap(data as Record<string, unknown>)
    await auditYaz(supabase, data.id, 'Ekle', `${data.isim} öğrenim düzeyi eklendi.`, null, snap)
  }

  revalidatePath(SAYFA)
  return {}
}

export async function ogrenimGuncelle(
  id: number,
  formData: FormData
): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const isim = String(formData.get('isim') ?? '').trim()
  if (!isim) return { hata: 'İsim alanı boş bırakılamaz.' }

  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_ogrenim').select(SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase
    .from('tanim_ogrenim')
    .update({ isim })
    .eq('id', id)

  if (error) return { hata: error.message }

  await auditYaz(
    supabase,
    id,
    'Güncelle',
    `${isim} öğrenim düzeyi güncellendi.`,
    rowToSnap((oncekiRow ?? {}) as Record<string, unknown>),
    rowToSnap({ isim, aktif: oncekiRow?.aktif !== false }),
  )

  revalidatePath(SAYFA)
  return {}
}

export async function ogrenimToggleAktif(
  id: number,
  mevcutAktif: boolean
): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_ogrenim').select(SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase
    .from('tanim_ogrenim')
    .update({ aktif: !mevcutAktif })
    .eq('id', id)

  if (error) return { hata: error.message }

  if (oncekiRow) {
    const sonrakiSnap = rowToSnap({ ...oncekiRow, aktif: !mevcutAktif })
    await auditYaz(
      supabase,
      id,
      'Güncelle',
      `${oncekiRow.isim} öğrenim düzeyi durumu güncellendi.`,
      rowToSnap(oncekiRow as Record<string, unknown>),
      sonrakiSnap,
    )
  }

  revalidatePath(SAYFA)
  return {}
}