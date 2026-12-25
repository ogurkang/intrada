'use server'

import { bildirimIslemTamamlanamadi } from '@/lib/bildirim-islem-mesaj'

import { bildirimYoneticiMi, bildirimSayfaErisimAl } from '@/lib/bildirim-erisim'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import { bildirimTcknGecerliMi } from '@/lib/bildirim-belge-ortak'
import { writePersonelAuditLogSafe } from '@/lib/personel-audit'
import { saglikSaltOkunurAlanlariYaz, saglikTaramasiPersonelDoldur } from '@/lib/saglik-taramasi-on-doldur'
import {
  bugunIsoTarih,
  saglikTaramasiFormOku,
  saglikTaramasiZorunluKontrol,
  saglikVkiHesapla,
  type SaglikTaramasiForm,
} from '@/lib/saglik-taramasi'

export interface SaglikTaramasiActionSonuc {
  ok?: boolean
  hata?: string
  id?: number
}

function str(fd: FormData, key: string): string {
  return String(fd.get(key) ?? '').trim()
}

async function sicilCoz(formData: FormData): Promise<{ hata?: string; sicil?: string; userId?: string; email?: string | null }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { hata: 'Oturum gerekli.' }

  const access = bildirimSayfaErisimAl(true, await getAppAccess(supabase, user.id))
  let sicil = str(formData, 'sicil_no')
  if (!bildirimYoneticiMi(access)) {
    if (access.mode === 'kullanici') sicil = String(access.sicilNo ?? '').trim()
    else return { hata: 'Bu işlem için yetkiniz yok.' }
  }
  if (!sicil) return { hata: 'Personel seçilmedi.' }
  return { sicil, userId: user.id, email: user.email ?? null }
}

function formOku(formData: FormData): SaglikTaramasiForm {
  const ham = str(formData, 'form_json')
  let parsed: unknown = {}
  try {
    parsed = ham ? JSON.parse(ham) : {}
  } catch {
    parsed = {}
  }
  const form = saglikTaramasiFormOku(parsed)
  const hesap = saglikVkiHesapla(form.boy, form.kilo)
  if (hesap) form.vki = hesap
  form.beyan_tarihi = bugunIsoTarih()
  return form
}

export async function saglikTaramasiOnDoldur(sicilNo: string): Promise<{ hata?: string; form?: SaglikTaramasiForm }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { hata: 'Oturum gerekli.' }

  const access = bildirimSayfaErisimAl(true, await getAppAccess(supabase, user.id))
  const sicil = sicilNo.trim()
  if (!sicil) return { hata: 'Personel seçilmedi.' }
  if (!bildirimYoneticiMi(access)) {
    if (access.mode !== 'kullanici' || String(access.sicilNo ?? '').trim() !== sicil) {
      return { hata: 'Bu işlem için yetkiniz yok.' }
    }
  }

  const form = await saglikTaramasiPersonelDoldur(supabase, sicil)
  if (!form) return { hata: 'Personel bulunamadı.' }
  return { form }
}

export async function saglikTaramasiEkle(formData: FormData): Promise<SaglikTaramasiActionSonuc> {
  const supabase = await createClient()
  const coz = await sicilCoz(formData)
  if (coz.hata || !coz.sicil || !coz.userId) return { hata: coz.hata ?? 'Personel seçilmedi.' }

  const form = formOku(formData)
  const sistem = await saglikTaramasiPersonelDoldur(supabase, coz.sicil)
  if (!sistem) return { hata: 'Personel bulunamadı.' }
  saglikSaltOkunurAlanlariYaz(form, sistem)
  const zorunlu = saglikTaramasiZorunluKontrol(form)
  if (zorunlu) return { hata: zorunlu }
  if (!bildirimTcknGecerliMi(form.tckn)) {
    return { hata: 'Geçerli T.C. kimlik numarası girilmelidir.' }
  }
  if (form.ad_soyad.length < 3) return { hata: 'Ad soyad girilmelidir.' }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: inserted, error } = await (supabase as any)
    .from('saglik_taramasi_bildirimleri')
    .insert({
      sicil_no: coz.sicil,
      ad_soyad: form.ad_soyad,
      tckn: form.tckn,
      rapor_tarihi: form.rapor_tarihi || null,
      form_json: form,
      created_by: coz.userId,
      created_by_email: coz.email ?? null,
    })
    .select('id')
    .single()

  if (error) return bildirimIslemTamamlanamadi()

  await writePersonelAuditLogSafe(supabase, {
    sicil_no: coz.sicil,
    modul: 'saglik-taramasi',
    islem: 'Ekle',
    ozet: `${form.ad_soyad} için sağlık taraması kontrol formu oluşturuldu.`,
    ref_table: 'saglik_taramasi_bildirimleri',
    ref_id: String(inserted?.id ?? ''),
    sonraki: { ad_soyad: form.ad_soyad, tckn: form.tckn, rapor_tarihi: form.rapor_tarihi || null },
  })

  revalidatePath('/bildirim/saglik-taramasi')
  revalidatePath('/bildirim')
  return { ok: true, id: inserted?.id as number }
}

export async function saglikTaramasiGuncelle(
  id: number,
  formData: FormData,
): Promise<SaglikTaramasiActionSonuc> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { hata: 'Oturum gerekli.' }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: mevcut } = await (supabase as any)
    .from('saglik_taramasi_bildirimleri')
    .select('id, sicil_no, ad_soyad, tckn, rapor_tarihi, form_json')
    .eq('id', id)
    .maybeSingle()
  if (!mevcut) return { hata: 'Kayıt bulunamadı.' }

  const access = bildirimSayfaErisimAl(true, await getAppAccess(supabase, user.id))
  if (!bildirimYoneticiMi(access)) {
    if (access.mode !== 'kullanici' || String(access.sicilNo ?? '').trim() !== String(mevcut.sicil_no ?? '').trim()) {
      return { hata: 'Bu işlem için yetkiniz yok.' }
    }
  }

  const form = formOku(formData)
  saglikSaltOkunurAlanlariYaz(form, saglikTaramasiFormOku(mevcut.form_json))
  const zorunlu = saglikTaramasiZorunluKontrol(form)
  if (zorunlu) return { hata: zorunlu }
  if (!bildirimTcknGecerliMi(form.tckn)) return { hata: 'Geçerli T.C. kimlik numarası girilmelidir.' }
  if (form.ad_soyad.length < 3) return { hata: 'Ad soyad girilmelidir.' }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any)
    .from('saglik_taramasi_bildirimleri')
    .update({
      ad_soyad: form.ad_soyad,
      tckn: form.tckn,
      rapor_tarihi: form.rapor_tarihi || null,
      form_json: form,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (error) return bildirimIslemTamamlanamadi()

  await writePersonelAuditLogSafe(supabase, {
    sicil_no: String(mevcut.sicil_no),
    modul: 'saglik-taramasi',
    islem: 'Güncelle',
    ozet: `${form.ad_soyad} sağlık taraması kontrol formu güncellendi.`,
    ref_table: 'saglik_taramasi_bildirimleri',
    ref_id: String(id),
    onceki: { ad_soyad: mevcut.ad_soyad, tckn: mevcut.tckn, rapor_tarihi: mevcut.rapor_tarihi },
    sonraki: { ad_soyad: form.ad_soyad, tckn: form.tckn, rapor_tarihi: form.rapor_tarihi || null },
  })

  revalidatePath('/bildirim/saglik-taramasi')
  revalidatePath(`/bildirim/saglik-taramasi/${id}`)
  revalidatePath('/bildirim')
  return { ok: true, id }
}

export async function saglikTaramasiSil(id: number): Promise<SaglikTaramasiActionSonuc> {
  if (!Number.isFinite(id) || id <= 0) return { hata: 'Kayıt bulunamadı.' }
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { hata: 'Oturum gerekli.' }

  const access = bildirimSayfaErisimAl(true, await getAppAccess(supabase, user.id))
  if (!bildirimYoneticiMi(access)) return { hata: 'Silme yetkisi yalnızca yönetici hesaplarındadır.' }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: kayit } = await (supabase as any)
    .from('saglik_taramasi_bildirimleri')
    .select('id, sicil_no, ad_soyad, tckn, rapor_tarihi')
    .eq('id', id)
    .maybeSingle()
  if (!kayit) return { hata: 'Kayıt bulunamadı.' }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any).from('saglik_taramasi_bildirimleri').delete().eq('id', id)
  if (error) return bildirimIslemTamamlanamadi()

  await writePersonelAuditLogSafe(supabase, {
    sicil_no: String(kayit.sicil_no ?? '').trim(),
    modul: 'saglik-taramasi',
    islem: 'Sil',
    ozet: `${kayit.ad_soyad} sağlık taraması kontrol formu silindi.`,
    ref_table: 'saglik_taramasi_bildirimleri',
    ref_id: String(id),
    onceki: {
      ad_soyad: kayit.ad_soyad,
      tckn: kayit.tckn,
      rapor_tarihi: kayit.rapor_tarihi,
    },
  })

  revalidatePath('/bildirim/saglik-taramasi')
  revalidatePath(`/bildirim/saglik-taramasi/${id}`)
  revalidatePath('/bildirim')
  return { ok: true, id }
}
