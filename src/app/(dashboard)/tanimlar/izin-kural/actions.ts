'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireTanimlarYazma } from '@/lib/tanimlar-yazma-guard'
import { writeTanimAuditLogSafe } from '@/lib/personel-audit'
import { tanimIzinKuralAuditSnapshot } from '@/lib/tanim-izin-kural-audit'

const SAYFA = '/tanimlar/izin-kural'

const SELECT = 'id, statu, cumartesi, pazar, haftaici_tatil, tatil_haftasonu, durum'

function bool(fd: FormData, key: string): boolean {
  return fd.get(key) === 'on'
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
    modul: 'tanim_izin_kural',
    islem,
    ozet,
    ref_table: 'tanim_izin_kural',
    ref_id: String(id),
    onceki,
    sonraki,
  })
}

function rowToSnap(row: Record<string, unknown>) {
  return tanimIzinKuralAuditSnapshot(row)
}

function formdanVeri(formData: FormData) {
  return {
    statu: String(formData.get('statu') ?? '').trim(),
    cumartesi: bool(formData, 'cumartesi'),
    pazar: bool(formData, 'pazar'),
    haftaici_tatil: bool(formData, 'haftaici_tatil'),
    tatil_haftasonu: bool(formData, 'tatil_haftasonu'),
  }
}

export async function izinKuralEkle(formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const veri = formdanVeri(formData)
  if (!veri.statu) return { hata: 'Statü seçimi zorunludur.' }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tanim_izin_kural')
    .insert({ ...veri, durum: true })
    .select(SELECT)
    .single()
  if (error) return { hata: error.message }

  if (data) {
    const snap = rowToSnap(data as Record<string, unknown>)
    await auditYaz(supabase, data.id, 'Ekle', `${data.statu} izin kuralı eklendi.`, null, snap)
  }

  revalidatePath(SAYFA)
  return {}
}

export async function izinKuralGuncelle(id: number, formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const veri = formdanVeri(formData)
  if (!veri.statu) return { hata: 'Statü seçimi zorunludur.' }

  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_izin_kural').select(SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase.from('tanim_izin_kural').update(veri).eq('id', id)
  if (error) return { hata: error.message }

  await auditYaz(
    supabase,
    id,
    'Güncelle',
    `${veri.statu} izin kuralı güncellendi.`,
    rowToSnap((oncekiRow ?? {}) as Record<string, unknown>),
    rowToSnap({ ...veri, durum: oncekiRow?.durum !== false }),
  )

  revalidatePath(SAYFA)
  return {}
}

export async function izinKuralToggleDurum(id: number, mevcutDurum: boolean): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_izin_kural').select(SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase.from('tanim_izin_kural').update({ durum: !mevcutDurum }).eq('id', id)
  if (error) return { hata: error.message }

  if (oncekiRow) {
    await auditYaz(
      supabase,
      id,
      'Güncelle',
      `${oncekiRow.statu} izin kuralı durumu güncellendi.`,
      rowToSnap(oncekiRow as Record<string, unknown>),
      rowToSnap({ ...oncekiRow, durum: !mevcutDurum }),
    )
  }

  revalidatePath(SAYFA)
  return {}
}