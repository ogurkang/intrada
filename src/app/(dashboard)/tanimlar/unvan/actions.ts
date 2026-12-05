'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireTanimlarYazma } from '@/lib/tanimlar-yazma-guard'
import { writeTanimAuditLogSafe } from '@/lib/personel-audit'
import { tanimUnvanAuditSnapshot } from '@/lib/tanim-unvan-audit'

const SAYFA = '/tanimlar/unvan'

const KADRO_TURU = new Set(['diger', 'idari', 'zorunlu'])

const UNVAN_SELECT =
  'id, sira_no, unvan_kodu, unvan_adi, sinif_adi, arazi, destek_yardimci_birim, mudur_mu, kadro_turu, kat_sayi, aktif'

function kadroTuruOku(v: FormDataEntryValue | null): string | null {
  const t = String(v ?? '').trim()
  return KADRO_TURU.has(t) ? t : null
}

function rowToSnap(row: Record<string, unknown>) {
  return tanimUnvanAuditSnapshot(row)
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
    modul: 'tanim_unvan',
    islem,
    ozet,
    ref_table: 'tanim_unvan',
    ref_id: String(id),
    onceki,
    sonraki,
  })
}

function formdanUnvanVerisi(formData: FormData) {
  return {
    sira_no: formData.get('sira_no') ? Number(formData.get('sira_no')) : null,
    unvan_kodu: String(formData.get('unvan_kodu') ?? '').trim() || null,
    unvan_adi: String(formData.get('unvan_adi') ?? '').trim(),
    sinif_adi: String(formData.get('sinif_adi') ?? '').trim() || null,
    arazi: formData.get('arazi') === 'true',
    destek_yardimci_birim: formData.get('destek_yardimci_birim') === 'true',
    mudur_mu: formData.get('mudur_mu') === 'true',
    kadro_turu: kadroTuruOku(formData.get('kadro_turu')),
    kat_sayi: formData.get('kat_sayi') ? Number(formData.get('kat_sayi')) : null,
  }
}

export async function unvanEkle(
  formData: FormData
): Promise<{ hata?: string }> {
  const unvan_adi = String(formData.get('unvan_adi') ?? '').trim()
  if (!unvan_adi) return { hata: 'Unvan Adı boş bırakılamaz.' }

  const veri = formdanUnvanVerisi(formData)
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tanim_unvan')
    .insert({ ...veri, aktif: true })
    .select(UNVAN_SELECT)
    .single()

  if (error) return { hata: error.message }

  if (data) {
    const snap = rowToSnap(data as Record<string, unknown>)
    await auditYaz(supabase, data.id, 'Ekle', `${data.unvan_adi} unvan tanımı eklendi.`, null, snap)
  }

  revalidatePath(SAYFA)
  return {}
}

export async function unvanGuncelle(
  id: number,
  formData: FormData
): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const veri = formdanUnvanVerisi(formData)
  if (!veri.unvan_adi) return { hata: 'Unvan Adı boş bırakılamaz.' }

  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_unvan').select(UNVAN_SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase.from('tanim_unvan').update(veri).eq('id', id)

  if (error) return { hata: error.message }

  const sonrakiSnap = rowToSnap({ ...veri, aktif: oncekiRow?.aktif !== false })
  await auditYaz(
    supabase,
    id,
    'Güncelle',
    `${veri.unvan_adi} unvan tanımı güncellendi.`,
    rowToSnap((oncekiRow ?? {}) as Record<string, unknown>),
    sonrakiSnap,
  )

  revalidatePath(SAYFA)
  return {}
}

export async function unvanToggleAktif(
  id: number,
  mevcutAktif: boolean
): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  const supabase = await createClient()
  const { data: oncekiRow } = await supabase.from('tanim_unvan').select(UNVAN_SELECT).eq('id', id).maybeSingle()

  const { error } = await supabase
    .from('tanim_unvan')
    .update({ aktif: !mevcutAktif })
    .eq('id', id)

  if (error) return { hata: error.message }

  if (oncekiRow) {
    const sonrakiSnap = rowToSnap({ ...oncekiRow, aktif: !mevcutAktif })
    await auditYaz(
      supabase,
      id,
      'Güncelle',
      `${oncekiRow.unvan_adi} unvan durumu güncellendi.`,
      rowToSnap(oncekiRow as Record<string, unknown>),
      sonrakiSnap,
    )
  }

  revalidatePath(SAYFA)
  return {}
}

export type UnvanTopluSatir = {
  id: number
  sira_no: number | null
  unvan_kodu: string | null
  unvan_adi: string
  sinif_adi: string | null
  arazi: boolean
  destek_yardimci_birim: boolean
  mudur_mu: boolean
  kadro_turu: string | null
  kat_sayi: number | null
}

export async function unvanTopluGuncelle(
  satirlar: UnvanTopluSatir[],
): Promise<{ hata?: string; adet?: number }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  if (!satirlar.length) return { hata: 'Güncellenecek satır yok.' }

  const supabase = await createClient()
  let adet = 0
  for (const s of satirlar) {
    const unvan_adi = String(s.unvan_adi ?? '').trim()
    if (!unvan_adi) return { hata: `Unvan adı boş olamaz (id ${s.id}).` }
    const kadro = String(s.kadro_turu ?? '').trim()

    const { data: oncekiRow } = await supabase.from('tanim_unvan').select(UNVAN_SELECT).eq('id', s.id).maybeSingle()

    const guncel = {
      sira_no: s.sira_no,
      unvan_kodu: String(s.unvan_kodu ?? '').trim() || null,
      unvan_adi,
      sinif_adi: String(s.sinif_adi ?? '').trim() || null,
      arazi: s.arazi === true,
      destek_yardimci_birim: s.destek_yardimci_birim === true,
      mudur_mu: s.mudur_mu === true,
      kadro_turu: KADRO_TURU.has(kadro) ? kadro : null,
      kat_sayi: s.kat_sayi,
    }

    const { error } = await supabase.from('tanim_unvan').update(guncel).eq('id', s.id)
    if (error) return { hata: error.message }

    const sonrakiSnap = rowToSnap({ ...guncel, aktif: oncekiRow?.aktif !== false })
    await auditYaz(
      supabase,
      s.id,
      'Güncelle',
      `${unvan_adi} unvan tanımı toplu güncelleme ile güncellendi.`,
      rowToSnap((oncekiRow ?? {}) as Record<string, unknown>),
      sonrakiSnap,
    )
    adet++
  }
  revalidatePath(SAYFA)
  return { adet }
}