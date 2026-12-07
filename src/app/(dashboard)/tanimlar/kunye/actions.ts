'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { requireTanimlarYazma } from '@/lib/tanimlar-yazma-guard'
import { writeTanimAuditLogSafe } from '@/lib/personel-audit'

const SAYFA = '/tanimlar/kunye'

function str(fd: FormData, key: string): string {
  return String(fd.get(key) ?? '').trim()
}

function tabloYok(mesaj: string): boolean {
  return mesaj.includes('tanim_kunye') || mesaj.includes('schema cache') || mesaj.includes('does not exist')
}

export async function kunyeKaydet(formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }

  const supabase = await createClient()
  const sonraki = {
    unvan: str(formData, 'unvan'),
    adres: str(formData, 'adres'),
    tel: str(formData, 'tel'),
    faks: str(formData, 'faks'),
    eposta: str(formData, 'eposta'),
    updated_at: new Date().toISOString(),
  }
  if (!sonraki.unvan) return { hata: 'Unvan girilmelidir.' }

  const { data: onceki } = await supabase
    .from('tanim_kunye')
    .select('unvan, adres, tel, faks, eposta')
    .eq('id', 1)
    .maybeSingle()

  const { error } = await supabase.from('tanim_kunye').upsert({ id: 1, ...sonraki })
  if (error) {
    return {
      hata: tabloYok(error.message)
        ? 'Künye tablosu henüz yok. supabase/migrations/20261207190000_tanim_kunye.sql dosyasını çalıştırın.'
        : error.message,
    }
  }

  await writeTanimAuditLogSafe(supabase, {
    modul: 'tanim_kunye',
    islem: onceki ? 'Güncelle' : 'Ekle',
    ozet: 'Künye bilgileri kaydedildi.',
    ref_table: 'tanim_kunye',
    ref_id: '1',
    onceki: onceki ?? null,
    sonraki,
  })

  revalidatePath(SAYFA)
  revalidatePath('/bildirim/saglik-taramasi/yeni')
  return {}
}

export async function kunyeSgkKaydet(formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }

  const idHam = str(formData, 'id')
  const id = idHam ? Number(idHam) : null
  const sgk = str(formData, 'sgk_sicil_no')
  if (!sgk) return {}

  const mudurlukHam = str(formData, 'mudurluk_id')
  const mudurlukIdsLegacy = formData.getAll('mudurluk_ids')
    .map(v => Number(String(v).trim()))
    .filter(n => Number.isInteger(n) && n > 0)
  const mudurlukId = mudurlukHam
    ? Number(mudurlukHam)
    : mudurlukIdsLegacy[0] ?? null
  if (!mudurlukId || !Number.isInteger(mudurlukId) || mudurlukId <= 0) {
    return { hata: 'SGK sicil numarası için müdürlük seçilmelidir.' }
  }
  const mudurlukIds = [mudurlukId]

  const supabase = await createClient()
  const { data: baskalari, error: kontrolHata } = await supabase
    .from('tanim_kunye_sgk_mudurluk')
    .select('sgk_id, mudurluk_id')
    .in('mudurluk_id', mudurlukIds)

  if (kontrolHata) {
    return {
      hata: tabloYok(kontrolHata.message)
        ? 'Künye tablosu henüz yok. supabase/migrations/20261207190000_tanim_kunye.sql dosyasını çalıştırın.'
        : kontrolHata.message,
    }
  }

  const cakisan = (baskalari ?? []).find(r => id == null || r.sgk_id !== id)
  if (cakisan) return { hata: 'Seçilen müdürlük başka bir SGK sicil numarasına bağlı.' }

  let sgkId = id
  if (sgkId) {
    const { error } = await supabase
      .from('tanim_kunye_sgk')
      .update({ sgk_sicil_no: sgk, updated_at: new Date().toISOString() })
      .eq('id', sgkId)
    if (error) return { hata: error.message }
  } else {
    const { data: inserted, error } = await supabase
      .from('tanim_kunye_sgk')
      .insert({ sgk_sicil_no: sgk })
      .select('id')
      .single()
    if (error || !inserted) return { hata: error?.message ?? 'SGK sicil numarası kaydedilemedi.' }
    sgkId = inserted.id
  }

  const { error: silHata } = await supabase.from('tanim_kunye_sgk_mudurluk').delete().eq('sgk_id', sgkId)
  if (silHata) return { hata: silHata.message }

  const { error: ekleHata } = await supabase.from('tanim_kunye_sgk_mudurluk').insert(
    mudurlukIds.map(mudurluk_id => ({ sgk_id: sgkId, mudurluk_id })),
  )
  if (ekleHata) return { hata: ekleHata.message }

  await writeTanimAuditLogSafe(supabase, {
    modul: 'tanim_kunye',
    islem: id ? 'Güncelle' : 'Ekle',
    ozet: `${sgk} SGK sicil numarası kaydedildi.`,
    ref_table: 'tanim_kunye_sgk',
    ref_id: String(sgkId),
    sonraki: { sgk_sicil_no: sgk, mudurluk_id: mudurlukId },
  })

  revalidatePath(SAYFA)
  return {}
}

export async function kunyeSgkSil(id: number): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  if (!Number.isInteger(id) || id <= 0) return { hata: 'Kayıt bulunamadı.' }

  const supabase = await createClient()
  const { data: onceki } = await supabase.from('tanim_kunye_sgk').select('id, sgk_sicil_no').eq('id', id).maybeSingle()
  const { error } = await supabase.from('tanim_kunye_sgk').delete().eq('id', id)
  if (error) return { hata: error.message }

  await writeTanimAuditLogSafe(supabase, {
    modul: 'tanim_kunye',
    islem: 'Sil',
    ozet: `${onceki?.sgk_sicil_no ?? id} SGK sicil numarası silindi.`,
    ref_table: 'tanim_kunye_sgk',
    ref_id: String(id),
    onceki: onceki ?? null,
  })

  revalidatePath(SAYFA)
  return {}
}

/** Tüm SGK eşlemelerini ve künye temel alanlarını temizler. */
export async function kunyeTumunuTemizle(): Promise<{ hata?: string; silinen?: number }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }

  const supabase = await createClient()
  const { data: oncekiSgk } = await supabase.from('tanim_kunye_sgk').select('id, sgk_sicil_no')
  const { error: sgkHata } = await supabase.from('tanim_kunye_sgk').delete().neq('id', 0)
  if (sgkHata) return { hata: sgkHata.message }

  const bos = {
    unvan: '',
    adres: '',
    tel: '',
    faks: '',
    eposta: '',
    updated_at: new Date().toISOString(),
  }
  const { error: kunyeHata } = await supabase.from('tanim_kunye').upsert({ id: 1, ...bos })
  if (kunyeHata) return { hata: kunyeHata.message }

  await writeTanimAuditLogSafe(supabase, {
    modul: 'tanim_kunye',
    islem: 'Sil',
    ozet: `Tüm künye bilgileri temizlendi (${(oncekiSgk ?? []).length} SGK kaydı).`,
    ref_table: 'tanim_kunye',
    ref_id: '1',
    onceki: { sgk: oncekiSgk ?? [] },
    sonraki: bos,
  })

  revalidatePath(SAYFA)
  revalidatePath('/bildirim/saglik-taramasi/yeni')
  return { silinen: (oncekiSgk ?? []).length }
}
