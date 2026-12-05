'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireTanimlarYazma } from '@/lib/tanimlar-yazma-guard'
import { writeTanimAuditLogSafe } from '@/lib/personel-audit'
import { tanimIzinHakAuditSnapshot } from '@/lib/tanim-izin-hak-audit'

const SAYFA = '/tanimlar/izin-hak'

const SELECT = 'id, statu, hak_edilen_gun, en_az, en_cok, gecerlilik_suresi_yil, durum'

async function auditYaz(
  supabase: Awaited<ReturnType<typeof createClient>>,
  id: number,
  islem: string,
  ozet: string,
  onceki: unknown,
  sonraki: unknown,
) {
  await writeTanimAuditLogSafe(supabase, {
    modul: 'tanim_izin_hak',
    islem,
    ozet,
    ref_table: 'tanim_izin_hak',
    ref_id: String(id),
    onceki,
    sonraki,
  })
}

function rowToSnap(row: Record<string, unknown>) {
  return tanimIzinHakAuditSnapshot(row)
}

function formdanVeri(formData: FormData) {
  return {
    statu: String(formData.get('statu') ?? '').trim(),
    hak_edilen_gun: Number(formData.get('hak_edilen_gun') ?? 0),
    en_az: formData.get('en_az') ? Number(formData.get('en_az')) : null,
    en_cok: formData.get('en_cok') ? Number(formData.get('en_cok')) : null,
    gecerlilik_suresi_yil: formData.get('gecerlilik_suresi_yil')
      ? Number(formData.get('gecerlilik_suresi_yil'))
      : null,
  }
}

export async function izinHakEkle(formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const veri = formdanVeri(formData)
  if (!veri.statu) return { hata: 'Statü seçimi zorunludur.' }
  if (veri.hak_edilen_gun <= 0) return { hata: 'Hak edilen gün 0\'dan büyük olmalıdır.' }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tanim_izin_hak')
    .insert({ ...veri, durum: true })
    .select(SELECT)
    .single()
  if (error) return { hata: error.message }

  if (data) {
    const snap = rowToSnap(data as Record<string, unknown>)
    await auditYaz(supabase, data.id, 'Ekle', `${data.statu} izin hakkı eklendi.`, null, snap)
  }

  revalidatePath(SAYFA)
  return {}
}

export async function izinHakGuncelle(id: number, formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const veri = formdanVeri(formData)
  if (!veri.statu) return { hata: 'Statü seçimi zorunludur.' }
  if (veri.hak_edilen_gun <= 0) return { hata: 'Hak edilen gün 0\'dan büyük olmalıdır.' }

  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_izin_hak').select(SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase.from('tanim_izin_hak').update(veri).eq('id', id)
  if (error) return { hata: error.message }

  await auditYaz(
    supabase,
    id,
    'Güncelle',
    `${veri.statu} izin hakkı güncellendi.`,
    rowToSnap((oncekiRow ?? {}) as Record<string, unknown>),
    rowToSnap({ ...veri, durum: oncekiRow?.durum !== false }),
  )

  revalidatePath(SAYFA)
  return {}
}

export async function izinHakToggleDurum(id: number, mevcutDurum: boolean): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_izin_hak').select(SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase.from('tanim_izin_hak').update({ durum: !mevcutDurum }).eq('id', id)
  if (error) return { hata: error.message }

  if (oncekiRow) {
    await auditYaz(
      supabase,
      id,
      'Güncelle',
      `${oncekiRow.statu} izin hakkı durumu güncellendi.`,
      rowToSnap(oncekiRow as Record<string, unknown>),
      rowToSnap({ ...oncekiRow, durum: !mevcutDurum }),
    )
  }

  revalidatePath(SAYFA)
  return {}
}