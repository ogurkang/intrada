'use server'

import { bildirimIslemTamamlanamadi } from '@/lib/bildirim-islem-mesaj'

import { requireBildirimAdminIslem } from '@/lib/bildirim-erisim'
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
  const adminHata = await requireBildirimAdminIslem()
  if (adminHata) return adminHata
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
    yok_universite_id: str(fd, 'yok_universite_id') ? parseInt(String(fd.get('yok_universite_id')), 10) : null,
    yok_akademik_birim_id: str(fd, 'yok_akademik_birim_id')
      ? parseInt(String(fd.get('yok_akademik_birim_id')), 10)
      : null,
    yok_program_id: str(fd, 'yok_program_id') ? parseInt(String(fd.get('yok_program_id')), 10) : null,
    ogrenim_suresi_yil: str(fd, 'ogrenim_suresi_yil') ? parseInt(String(fd.get('ogrenim_suresi_yil')), 10) : null,
  }

  const { data: inserted, error } = await supabase.from('calisan_ogrenim').insert(payload).select('id').single()
  if (error) return bildirimIslemTamamlanamadi()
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
  const adminHata = await requireBildirimAdminIslem()
  if (adminHata) return adminHata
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
    .select(
      'ogrenim_turu, okul_adi, bolum, meslegi, mezuniyet_yili, mezuniyet_tarihi, varsayilan, kadrosu_ile_ilgili, teknik_ogrenim, aktif, yok_universite_id, yok_akademik_birim_id, yok_program_id, ogrenim_suresi_yil',
    )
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
    yok_universite_id: str(fd, 'yok_universite_id') ? parseInt(String(fd.get('yok_universite_id')), 10) : null,
    yok_akademik_birim_id: str(fd, 'yok_akademik_birim_id')
      ? parseInt(String(fd.get('yok_akademik_birim_id')), 10)
      : null,
    yok_program_id: str(fd, 'yok_program_id') ? parseInt(String(fd.get('yok_program_id')), 10) : null,
    ogrenim_suresi_yil: str(fd, 'ogrenim_suresi_yil') ? parseInt(String(fd.get('ogrenim_suresi_yil')), 10) : null,
  }

  const { error } = await supabase
    .from('calisan_ogrenim')
    .update(payload)
    .eq('id', id)
  if (error) return bildirimIslemTamamlanamadi()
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
  const adminHata = await requireBildirimAdminIslem()
  if (adminHata) return adminHata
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
  const adminHata = await requireBildirimAdminIslem()
  if (adminHata) return adminHata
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
  if (error) return bildirimIslemTamamlanamadi()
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
  yok_universite_id?: number | null
  yok_akademik_birim_id?: number | null
  yok_program_id?: number | null
  ogrenim_suresi_yil?: number | null
}

/** Düzenleme ekranı — mevcut satırı YÖK alanlarıyla günceller (insert değil). */
export async function ogrenimSatirGuncelle(
  id: number,
  s: OgrenimSatirInput,
): Promise<{ hata?: string }> {
  const adminHata = await requireBildirimAdminIslem()
  if (adminHata) return adminHata
  if (!Number.isFinite(id) || id <= 0) return { hata: 'Geçersiz kayıt.' }
  const supabase = await createClient()
  const { data: row } = await supabase.from('calisan_ogrenim').select('sicil_no').eq('id', id).maybeSingle()
  const sicil_no = row?.sicil_no
  if (!sicil_no) return { hata: 'Kayıt bulunamadı.' }
  if (await personelAyrilmisMi(supabase, sicil_no)) {
    return { hata: 'Personel kurumdan ayrıldığı için öğrenim kaydı düzenlenemez.' }
  }

  if (s.varsayilan) await digerVarsayilanlariKapat(supabase, sicil_no, id)

  const { data: onceki } = await supabase
    .from('calisan_ogrenim')
    .select(
      'ogrenim_turu, okul_adi, bolum, meslegi, mezuniyet_yili, mezuniyet_tarihi, varsayilan, kadrosu_ile_ilgili, teknik_ogrenim, aktif, yok_universite_id, yok_akademik_birim_id, yok_program_id, ogrenim_suresi_yil',
    )
    .eq('id', id)
    .maybeSingle()

  const payload = {
    ogrenim_turu: s.ogrenim_turu || null,
    okul_adi: trBaslikYazimNullable(s.okul_adi),
    bolum: trBaslikYazimNullable(s.bolum),
    meslegi: trBaslikYazimNullable(s.meslegi),
    mezuniyet_tarihi: mezuniyetFromForm(s.mezuniyet_tarihi),
    varsayilan: s.varsayilan,
    kadrosu_ile_ilgili: s.kadrosu_ile_ilgili,
    teknik_ogrenim: s.teknik_ogrenim,
    aktif: s.varsayilan,
    yok_universite_id: s.yok_universite_id ?? null,
    yok_akademik_birim_id: s.yok_akademik_birim_id ?? null,
    yok_program_id: s.yok_program_id ?? null,
    ogrenim_suresi_yil: s.ogrenim_suresi_yil ?? null,
  }

  const { error } = await supabase.from('calisan_ogrenim').update(payload).eq('id', id)
  if (error) return bildirimIslemTamamlanamadi()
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
  revalidatePath(`/bildirim/ogrenim/${id}/duzenle`)
  return {}
}

export async function ogrenimSatirlariEkle(
  sicil_no: string,
  satirlar: OgrenimSatirInput[]
): Promise<{ hata?: string }> {
  const adminHata = await requireBildirimAdminIslem()
  if (adminHata) return adminHata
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
      yok_universite_id: s.yok_universite_id ?? null,
      yok_akademik_birim_id: s.yok_akademik_birim_id ?? null,
      yok_program_id: s.yok_program_id ?? null,
      ogrenim_suresi_yil: s.ogrenim_suresi_yil ?? null,
    }
    const { data: inserted, error } = await supabase.from('calisan_ogrenim').insert(payload).select('id').single()
    if (error) return bildirimIslemTamamlanamadi()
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
