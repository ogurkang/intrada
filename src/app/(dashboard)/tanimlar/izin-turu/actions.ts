'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireTanimlarYazma } from '@/lib/tanimlar-yazma-guard'
import { writeTanimAuditLogSafe } from '@/lib/personel-audit'
import { tanimIzinTuruAuditSnapshot } from '@/lib/tanim-izin-turu-audit'

const SAYFA = '/tanimlar/izin-turu'

const SELECT = 'id, tur_adi, kod, izin_hakki_kullanimi, durum'

async function auditYaz(
  supabase: Awaited<ReturnType<typeof createClient>>,
  id: number,
  islem: string,
  ozet: string,
  onceki: unknown,
  sonraki: unknown,
) {
  await writeTanimAuditLogSafe(supabase, {
    modul: 'tanim_izin_tur',
    islem,
    ozet,
    ref_table: 'tanim_izin_tur',
    ref_id: String(id),
    onceki,
    sonraki,
  })
}

function rowToSnap(row: Record<string, unknown>) {
  return tanimIzinTuruAuditSnapshot(row)
}

function formdanVeri(formData: FormData) {
  return {
    tur_adi: String(formData.get('tur_adi') ?? '').trim(),
    kod: String(formData.get('kod') ?? '').trim() || null,
    izin_hakki_kullanimi: String(formData.get('izin_hakki_kullanimi') ?? '').trim() || null,
  }
}

export async function izinTuruEkle(formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const veri = formdanVeri(formData)
  if (!veri.tur_adi) return { hata: 'Tür adı boş bırakılamaz.' }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tanim_izin_tur')
    .insert({ ...veri, durum: true })
    .select(SELECT)
    .single()
  if (error) return { hata: error.message }

  if (data) {
    const snap = rowToSnap(data as Record<string, unknown>)
    await auditYaz(supabase, data.id, 'Ekle', `${data.tur_adi} izin türü eklendi.`, null, snap)
  }

  revalidatePath(SAYFA)
  return {}
}

export async function izinTuruGuncelle(id: number, formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const veri = formdanVeri(formData)
  if (!veri.tur_adi) return { hata: 'Tür adı boş bırakılamaz.' }
  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_izin_tur').select(SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase.from('tanim_izin_tur').update(veri).eq('id', id)
  if (error) return { hata: error.message }

  await auditYaz(
    supabase,
    id,
    'Güncelle',
    `${veri.tur_adi} izin türü güncellendi.`,
    rowToSnap((oncekiRow ?? {}) as Record<string, unknown>),
    rowToSnap({ ...veri, durum: oncekiRow?.durum !== false }),
  )

  revalidatePath(SAYFA)
  return {}
}

export async function izinTuruToggleDurum(id: number, mevcutDurum: boolean): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_izin_tur').select(SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase.from('tanim_izin_tur').update({ durum: !mevcutDurum }).eq('id', id)
  if (error) return { hata: error.message }

  if (oncekiRow) {
    await auditYaz(
      supabase,
      id,
      'Güncelle',
      `${oncekiRow.tur_adi} izin türü durumu güncellendi.`,
      rowToSnap(oncekiRow as Record<string, unknown>),
      rowToSnap({ ...oncekiRow, durum: !mevcutDurum }),
    )
  }

  revalidatePath(SAYFA)
  return {}
}