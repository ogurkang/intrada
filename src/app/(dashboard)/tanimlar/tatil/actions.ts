'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireTanimlarYazma } from '@/lib/tanimlar-yazma-guard'
import { writeTanimAuditLogSafe } from '@/lib/personel-audit'
import { tanimTatilAuditSnapshot } from '@/lib/tanim-tatil-audit'
import { sabitTatilInsertSatirlari } from '@/lib/tatil-sabit-ensure'
import { tatilYapisiHesapla } from '@/lib/tatil-yapisi'

const SAYFA = '/tanimlar/tatil'

const TATIL_SELECT =
  'id, tatil_adi, tatil_turu, tatil_yapisi, tatil_baslangici, tatil_bitisi, durum'

async function auditYaz(
  supabase: Awaited<ReturnType<typeof createClient>>,
  id: number,
  islem: string,
  ozet: string,
  onceki: unknown,
  sonraki: unknown,
) {
  await writeTanimAuditLogSafe(supabase, {
    modul: 'tanim_izin_tatil',
    islem,
    ozet,
    ref_table: 'tanim_izin_tatil',
    ref_id: String(id),
    onceki,
    sonraki,
  })
}

function rowToSnap(row: Record<string, unknown>) {
  return tanimTatilAuditSnapshot(row)
}

function formdanTatilVerisi(formData: FormData) {
  const tatil_adi = String(formData.get('tatil_adi') ?? '').trim()
  const tatil_baslangici = String(formData.get('tatil_baslangici') ?? '').trim()
  const tatil_bitisi = String(formData.get('tatil_bitisi') ?? '').trim()
  const tatil_turu = String(formData.get('tatil_turu') ?? '').trim() || null
  const tatil_yapisi = tatilYapisiHesapla(tatil_adi, tatil_turu)
  return { tatil_adi, tatil_turu, tatil_yapisi, tatil_baslangici, tatil_bitisi }
}

export async function tatilEkle(formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const veri = formdanTatilVerisi(formData)
  if (!veri.tatil_adi) return { hata: 'Tatil adı boş bırakılamaz.' }
  if (!veri.tatil_baslangici) return { hata: 'Başlangıç tarihi zorunludur.' }
  if (!veri.tatil_bitisi) return { hata: 'Bitiş tarihi zorunludur.' }
  if (veri.tatil_bitisi < veri.tatil_baslangici) return { hata: 'Bitiş tarihi başlangıçtan önce olamaz.' }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tanim_izin_tatil')
    .insert({ ...veri, durum: true })
    .select(TATIL_SELECT)
    .single()

  if (error) return { hata: error.message }

  if (data) {
    const snap = rowToSnap(data as Record<string, unknown>)
    await auditYaz(supabase, data.id, 'Ekle', `${data.tatil_adi} tatil tanımı eklendi.`, null, snap)
  }

  revalidatePath(SAYFA)
  return {}
}

export async function tatilGuncelle(id: number, formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const veri = formdanTatilVerisi(formData)
  if (!veri.tatil_adi) return { hata: 'Tatil adı boş bırakılamaz.' }
  if (!veri.tatil_baslangici) return { hata: 'Başlangıç tarihi zorunludur.' }
  if (!veri.tatil_bitisi) return { hata: 'Bitiş tarihi zorunludur.' }
  if (veri.tatil_bitisi < veri.tatil_baslangici) return { hata: 'Bitiş tarihi başlangıçtan önce olamaz.' }

  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_izin_tatil').select(TATIL_SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase.from('tanim_izin_tatil').update(veri).eq('id', id)
  if (error) return { hata: error.message }

  const sonrakiSnap = rowToSnap({ ...veri, durum: oncekiRow?.durum !== false })
  await auditYaz(
    supabase,
    id,
    'Güncelle',
    `${veri.tatil_adi} tatil tanımı güncellendi.`,
    rowToSnap((oncekiRow ?? {}) as Record<string, unknown>),
    sonrakiSnap,
  )

  revalidatePath(SAYFA)
  return {}
}

export async function tatilToggleDurum(id: number, mevcutDurum: boolean): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_izin_tatil').select(TATIL_SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase.from('tanim_izin_tatil').update({ durum: !mevcutDurum }).eq('id', id)
  if (error) return { hata: error.message }

  if (oncekiRow) {
    const sonrakiSnap = rowToSnap({ ...oncekiRow, durum: !mevcutDurum })
    await auditYaz(
      supabase,
      id,
      'Güncelle',
      `${oncekiRow.tatil_adi} tatil durumu güncellendi.`,
      rowToSnap(oncekiRow as Record<string, unknown>),
      sonrakiSnap,
    )
  }

  revalidatePath(SAYFA)
  return {}
}

/**
 * Sabit tatilleri (resmi bayram vb.) hedef yıllara DB satırı olarak kopyalar.
 * Yıllık/dini tatiller kopyalanmaz. Idempotent: aynı ad+ay-gün varsa atlar.
 * Sayfa yüklenirken çağrılır; yazma yetkisi şartı yok (sistem bakımı).
 */
export async function ensureSabitTatillerForYillar(
  yillar: number[],
): Promise<{ eklendi: number; hata?: string }> {
  const hedefler = Array.from(
    new Set(yillar.filter(y => Number.isFinite(y) && y >= 2000 && y <= 2100)),
  ).sort((a, b) => a - b)
  if (hedefler.length === 0) return { eklendi: 0 }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tanim_izin_tatil')
    .select('tatil_adi, tatil_turu, tatil_yapisi, tatil_baslangici, tatil_bitisi, durum')

  if (error) return { eklendi: 0, hata: error.message }

  const kayitlar = data ?? []
  const eklenecek = hedefler.flatMap(y => sabitTatilInsertSatirlari(kayitlar, y))
  if (eklenecek.length === 0) return { eklendi: 0 }

  const { data: inserted, error: insertErr } = await supabase
    .from('tanim_izin_tatil')
    .insert(eklenecek)
    .select('id')

  if (insertErr) return { eklendi: 0, hata: insertErr.message }

  revalidatePath(SAYFA)
  return { eklendi: inserted?.length ?? eklenecek.length }
}