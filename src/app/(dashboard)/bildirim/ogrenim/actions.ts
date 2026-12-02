'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { ggAayyyyToIso } from '@/lib/tarih'
import { writePersonelAuditLogSafe } from '@/lib/personel-audit'
import { trBaslikYazimNullable } from '@/lib/tr-baslik-yazim'

function str(fd: FormData, key: string): string | null {
  const v = String(fd.get(key) ?? '').trim()
  return v || null
}

function mezuniyetFromForm(val: string | null | undefined): string | null {
  if (!val?.trim()) return null
  const t = val.trim()
  // type="date" → yyyy-mm-dd; eski metin girişleri gg.aa.yyyy
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10)
  return ggAayyyyToIso(t.replace(/\//g, '.'))
}

type SupabaseServer = Awaited<ReturnType<typeof createClient>>

async function digerVarsayilanlariKapat(supabase: SupabaseServer, sicil_no: string, haricId: number | null) {
  let q = supabase.from('calisan_ogrenim').update({ varsayilan: false, aktif: false }).eq('sicil_no', sicil_no)
  if (haricId != null) q = q.neq('id', haricId)
  await q
}

async function personelAyrilmisMi(supabase: SupabaseServer, sicil_no: string): Promise<boolean> {
  const { data } = await supabase
    .from('personel_hareketleri')
    .select('id')
    .eq('sicil_no', sicil_no)
    .not('ayrilis_tarihi', 'is', null)
    .limit(1)
  return (data?.length ?? 0) > 0
}

export async function ogrenimEkle(fd: FormData): Promise<{ hata?: string }> {
  const sicil_no = str(fd, 'sicil_no')
  if (!sicil_no) return { hata: 'Sicil no zorunludur.' }

  const varsayilan = fd.get('varsayilan') === 'true' || fd.get('varsayilan') === 'on'
  const kadrosu_ile_ilgili = fd.get('kadrosu_ile_ilgili') === 'true' || fd.get('kadrosu_ile_ilgili') === 'on'
  const teknik_ogrenim = fd.get('teknik_ogrenim') === 'true' || fd.get('teknik_ogrenim') === 'on'
  const supabase = await createClient()

  if (varsayilan) await digerVarsayilanlariKapat(supabase, sicil_no, null)

  const payload = {
    sicil_no,
    ogrenim_turu: str(fd, 'ogrenim_turu'),
    okul_adi: trBaslikYazimNullable(str(fd, 'okul_adi')),
    bolum: trBaslikYazimNullable(str(fd, 'bolum')),
    meslegi: trBaslikYazimNullable(str(fd, 'meslegi')),
    mezuniyet_yili: str(fd, 'mezuniyet_yili') ? parseInt(String(fd.get('mezuniyet_yili')), 10) : null,
    mezuniyet_tarihi: mezuniyetFromForm(str(fd, 'mezuniyet_tarihi')),
    varsayilan,
    kadrosu_ile_ilgili,
    teknik_ogrenim,
    aktif: varsayilan,
  }

  const { data: inserted, error } = await supabase.from('calisan_ogrenim').insert(payload).select('id').single()
  if (error) return { hata: error.message }
  await writePersonelAuditLogSafe(supabase, {
    sicil_no,
    modul: 'öğrenim',
    islem: 'Ekle',
    ozet: `${payload.ogrenim_turu ?? 'Öğrenim'} kaydı eklendi.`,
    ref_table: 'calisan_ogrenim',
    ref_id: String(inserted?.id ?? ''),
    sonraki: payload,
  })
  revalidatePath('/bildirim/ogrenim')
  revalidatePath(`/personel/${sicil_no}`)
  return {}
}

export async function ogrenimGuncelle(id: number, fd: FormData): Promise<{ hata?: string }> {
  const supabase = await createClient()
  const { data: row } = await supabase.from('calisan_ogrenim').select('sicil_no').eq('id', id).single()
  const sicil_no = row?.sicil_no
  if (!sicil_no) return { hata: 'Kayıt bulunamadı.' }
  if (await personelAyrilmisMi(supabase, sicil_no)) {
    return { hata: 'Personel kurumdan ayrıldığı için öğrenim kaydı düzenlenemez.' }
  }

  const varsayilan = fd.get('varsayilan') === 'true' || fd.get('varsayilan') === 'on'
  const kadrosu_ile_ilgili = fd.get('kadrosu_ile_ilgili') === 'true' || fd.get('kadrosu_ile_ilgili') === 'on'
  const teknik_ogrenim = fd.get('teknik_ogrenim') === 'true' || fd.get('teknik_ogrenim') === 'on'
  if (varsayilan) await digerVarsayilanlariKapat(supabase, sicil_no, id)

  const { data: onceki } = await supabase
    .from('calisan_ogrenim')
    .select('ogrenim_turu, okul_adi, bolum, meslegi, mezuniyet_yili, mezuniyet_tarihi, varsayilan, kadrosu_ile_ilgili, teknik_ogrenim, aktif')
    .eq('id', id)
    .maybeSingle()

  const payload = {
    ogrenim_turu: str(fd, 'ogrenim_turu'),
    okul_adi: trBaslikYazimNullable(str(fd, 'okul_adi')),
    bolum: trBaslikYazimNullable(str(fd, 'bolum')),
    meslegi: trBaslikYazimNullable(str(fd, 'meslegi')),
    mezuniyet_yili: str(fd, 'mezuniyet_yili') ? parseInt(String(fd.get('mezuniyet_yili')), 10) : null,
    mezuniyet_tarihi: mezuniyetFromForm(str(fd, 'mezuniyet_tarihi')),
    varsayilan,
    kadrosu_ile_ilgili,
    teknik_ogrenim,
    aktif: varsayilan,
  }

  const { error } = await supabase
    .from('calisan_ogrenim')
    .update(payload)
    .eq('id', id)
  if (error) return { hata: error.message }
  await writePersonelAuditLogSafe(supabase, {
    sicil_no,
    modul: 'öğrenim',
    islem: 'Güncelle',
    ozet: `${payload.ogrenim_turu ?? 'Öğrenim'} kaydı güncellendi.`,
    ref_table: 'calisan_ogrenim',
    ref_id: String(id),
    onceki: onceki ?? null,
    sonraki: payload,
  })
  revalidatePath('/bildirim/ogrenim')
  revalidatePath(`/personel/${sicil_no}`)
  return {}
}

export type OgrenimTopluSatir = {
  id: number
  ogrenim_turu: string | null
  okul_adi: string | null
  bolum: string | null
  meslegi: string | null
  mezuniyet_tarihi: string | null
  varsayilan: boolean
  kadrosu_ile_ilgili: boolean
  teknik_ogrenim: boolean
}

export async function ogrenimTopluGuncelle(
  satirlar: OgrenimTopluSatir[],
): Promise<{ hata?: string; kaydedilen?: number }> {
  let kaydedilen = 0
  for (const s of satirlar) {
    const fd = new FormData()
    fd.set('ogrenim_turu', s.ogrenim_turu ?? '')
    fd.set('okul_adi', s.okul_adi ?? '')
    fd.set('bolum', s.bolum ?? '')
    fd.set('meslegi', s.meslegi ?? '')
    fd.set('mezuniyet_tarihi', s.mezuniyet_tarihi ?? '')
    if (s.varsayilan) fd.set('varsayilan', 'on')
    if (s.kadrosu_ile_ilgili) fd.set('kadrosu_ile_ilgili', 'on')
    if (s.teknik_ogrenim) fd.set('teknik_ogrenim', 'on')
    const res = await ogrenimGuncelle(s.id, fd)
    if (res.hata) return res
    kaydedilen++
  }
  return { kaydedilen }
}

export async function ogrenimSil(id: number): Promise<{ hata?: string }> {
  const supabase = await createClient()
  const { data: row } = await supabase
    .from('calisan_ogrenim')
    .select('sicil_no, ogrenim_turu, okul_adi, bolum, meslegi, mezuniyet_yili, mezuniyet_tarihi, varsayilan, kadrosu_ile_ilgili, teknik_ogrenim, aktif')
    .eq('id', id)
    .single()
  if (row?.sicil_no && (await personelAyrilmisMi(supabase, row.sicil_no))) {
    return { hata: 'Personel kurumdan ayrıldığı için öğrenim kaydı silinemez.' }
  }
  const { error } = await supabase.from('calisan_ogrenim').delete().eq('id', id)
  if (error) return { hata: error.message }
  if (row?.sicil_no) {
    await writePersonelAuditLogSafe(supabase, {
      sicil_no: row.sicil_no,
      modul: 'öğrenim',
      islem: 'Sil',
      ozet: `${row.ogrenim_turu ?? 'Öğrenim'} kaydı silindi.`,
      ref_table: 'calisan_ogrenim',
      ref_id: String(id),
      onceki: row,
    })
  }
  revalidatePath('/bildirim/ogrenim')
  if (row?.sicil_no) revalidatePath(`/personel/${row.sicil_no}`)
  return {}
}

export type OgrenimSatirInput = {
  ogrenim_turu: string
  okul_adi: string | null
  bolum: string | null
  mezuniyet_tarihi: string | null
  meslegi: string | null
  varsayilan: boolean
  kadrosu_ile_ilgili: boolean
  teknik_ogrenim: boolean
}

export async function ogrenimSatirlariEkle(
  sicil_no: string,
  satirlar: OgrenimSatirInput[]
): Promise<{ hata?: string }> {
  if (!sicil_no.trim()) return { hata: 'Sicil no zorunludur.' }
  const supabase = await createClient()

  for (const s of satirlar) {
    if (s.varsayilan) await digerVarsayilanlariKapat(supabase, sicil_no, null)
    const payload = {
      sicil_no,
      ogrenim_turu: s.ogrenim_turu || null,
      okul_adi: trBaslikYazimNullable(s.okul_adi),
      bolum: trBaslikYazimNullable(s.bolum),
      meslegi: trBaslikYazimNullable(s.meslegi),
      mezuniyet_yili: null,
      mezuniyet_tarihi: mezuniyetFromForm(s.mezuniyet_tarihi),
      varsayilan: s.varsayilan,
      kadrosu_ile_ilgili: s.kadrosu_ile_ilgili,
      teknik_ogrenim: s.teknik_ogrenim,
      aktif: s.varsayilan,
    }
    const { data: inserted, error } = await supabase.from('calisan_ogrenim').insert(payload).select('id').single()
    if (error) return { hata: error.message }
    await writePersonelAuditLogSafe(supabase, {
      sicil_no,
      modul: 'öğrenim',
      islem: 'Ekle',
      ozet: `${payload.ogrenim_turu ?? 'Öğrenim'} kaydı eklendi.`,
      ref_table: 'calisan_ogrenim',
      ref_id: String(inserted?.id ?? ''),
      sonraki: payload,
    })
  }

  revalidatePath('/bildirim/ogrenim')
  revalidatePath(`/personel/${sicil_no}`)
  return {}
}
