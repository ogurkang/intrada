'use server'

import { bildirimIslemTamamlanamadi } from '@/lib/bildirim-islem-mesaj'

import { requireBildirimAdminIslem } from '@/lib/bildirim-erisim'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import {
  hesapla68B,
  hesapSonucToKadroAlanlari,
  type HedefKadro,
  type HizmetDonemiGirdi,
  type HizmetTuru,
} from '@/lib/derece-yukseltme-68b'
export type HizmetSatirGirdi = {
  sira_no: number
  hizmet_turu: HizmetTuru
  ise_giris_tarihi: string
  isten_cikis_tarihi: string | null
  aciklama?: string | null
  elle_giris?: boolean
  pgs_gun?: number | null
}

function hedefGecerli(v: string): v is HedefKadro {
  return v === 'ek_gostergeli_1' || v === 'derece_1_2' || v === 'derece_3_4'
}

function satirlarDogrula(satirlar: HizmetSatirGirdi[]): string | null {
  if (!satirlar.length) return 'En az bir hizmet dönemi girin.'
  for (const s of satirlar) {
    if (s.hizmet_turu !== 'kamu' && s.hizmet_turu !== 'ozel') return 'Hizmet türü Kamu veya Özel olmalı.'
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.ise_giris_tarihi)) return 'İşe giriş tarihi zorunludur (gg.aa.yyyy).'
    if (s.isten_cikis_tarihi && !/^\d{4}-\d{2}-\d{2}$/.test(s.isten_cikis_tarihi)) {
      return 'İşten çıkış tarihi geçersiz.'
    }
    if (s.isten_cikis_tarihi && s.isten_cikis_tarihi < s.ise_giris_tarihi) {
      return 'İşten çıkış, işe girişten önce olamaz.'
    }
    if (s.elle_giris) {
      const pgs = s.pgs_gun
      if (pgs == null || !Number.isFinite(Number(pgs)) || Number(pgs) < 0) {
        return 'Elle giriş işaretliyken PGS süresi zorunludur.'
      }
    }
  }
  return null
}

async function calisan68BGuncelle(
  supabase: Awaited<ReturnType<typeof createClient>>,
  sicil_no: string,
  donemler: HizmetDonemiGirdi[],
  hedef: HedefKadro,
) {
  const [{ data: ogrenimler }, { data: calisan }] = await Promise.all([
    supabase
      .from('calisan_ogrenim')
      .select('ogrenim_turu, mezuniyet_tarihi, mezuniyet_yili, okul_adi, bolum')
      .eq('sicil_no', sicil_no),
    supabase
      .from('calisan')
      .select('askerlik_baslama_tarihi, askerlik_terhis_tarihi')
      .eq('sicil_no', sicil_no)
      .maybeSingle(),
  ])

  const sonuc = hesapla68B({
    donemler,
    ogrenimler: ogrenimler ?? [],
    hedefKadro: hedef,
    askerlikBaslama: calisan?.askerlik_baslama_tarihi,
    askerlikTerhis: calisan?.askerlik_terhis_tarihi,
  })
  const alan = hesapSonucToKadroAlanlari(sonuc)
  await supabase
    .from('calisan')
    .update({
      ...alan,
      kadro_derece_suresi_giris_tamam: true,
    })
    .eq('sicil_no', sicil_no)
  return sonuc
}

export async function dereceYukseltmeKaydet(girdi: {
  sicil_no: string
  hedef_kadro: string
  aciklama?: string | null
  satirlar: HizmetSatirGirdi[]
}): Promise<{ hata?: string; id?: number }> {
  const adminHata = await requireBildirimAdminIslem()
  if (adminHata) return adminHata
  const sicil = String(girdi.sicil_no ?? '').trim()
  if (!sicil) return { hata: 'Personel seçin.' }
  if (!hedefGecerli(girdi.hedef_kadro)) return { hata: 'Hedef kadro seçin.' }
  const hataSatir = satirlarDogrula(girdi.satirlar)
  if (hataSatir) return { hata: hataSatir }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: hesap, error } = await supabase
    .from('derece_yukseltme_hesap')
    .insert({
      sicil_no: sicil,
      hedef_kadro: girdi.hedef_kadro,
      aciklama: girdi.aciklama?.trim() || null,
      created_by: user?.id ?? null,
      created_by_email: user?.email ?? null,
    })
    .select('id')
    .single()

  if (error || !hesap) return bildirimIslemTamamlanamadi()

  const rows = girdi.satirlar.map((s, i) => ({
    hesap_id: hesap.id,
    sira_no: s.sira_no || i + 1,
    hizmet_turu: s.hizmet_turu,
    ise_giris_tarihi: s.ise_giris_tarihi,
    isten_cikis_tarihi: s.isten_cikis_tarihi,
    aciklama: s.aciklama?.trim() || null,
    elle_giris: Boolean(s.elle_giris),
    pgs_gun: s.elle_giris
      ? Math.max(0, Math.floor(Number(s.pgs_gun ?? 0)))
      : s.pgs_gun != null
        ? Math.max(0, Math.floor(Number(s.pgs_gun)))
        : null,
  }))

  const { error: hErr } = await supabase.from('derece_yukseltme_hizmet').insert(rows)
  if (hErr) {
    await supabase.from('derece_yukseltme_hesap').delete().eq('id', hesap.id)
    return bildirimIslemTamamlanamadi()
  }

  await calisan68BGuncelle(supabase, sicil, rows, girdi.hedef_kadro)

  revalidatePath('/bildirim/derece-yukseltme')
  revalidatePath(`/personel/${sicil}`)
  revalidatePath('/bildirim/gorevlendirme')
  return { id: hesap.id }
}

export async function dereceYukseltmeGuncelle(
  id: number,
  girdi: {
    hedef_kadro: string
    aciklama?: string | null
    satirlar: HizmetSatirGirdi[]
  },
): Promise<{ hata?: string }> {
  const adminHata = await requireBildirimAdminIslem()
  if (adminHata) return adminHata
  if (!id || id < 1) return { hata: 'Geçersiz kayıt.' }
  if (!hedefGecerli(girdi.hedef_kadro)) return { hata: 'Hedef kadro seçin.' }
  const hataSatir = satirlarDogrula(girdi.satirlar)
  if (hataSatir) return { hata: hataSatir }

  const supabase = await createClient()
  const { data: mevcut } = await supabase
    .from('derece_yukseltme_hesap')
    .select('id, sicil_no')
    .eq('id', id)
    .maybeSingle()
  if (!mevcut) return { hata: 'Kayıt bulunamadı.' }

  const { error } = await supabase
    .from('derece_yukseltme_hesap')
    .update({
      hedef_kadro: girdi.hedef_kadro,
      aciklama: girdi.aciklama?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
  if (error) return bildirimIslemTamamlanamadi()

  await supabase.from('derece_yukseltme_hizmet').delete().eq('hesap_id', id)
  const rows = girdi.satirlar.map((s, i) => ({
    hesap_id: id,
    sira_no: s.sira_no || i + 1,
    hizmet_turu: s.hizmet_turu,
    ise_giris_tarihi: s.ise_giris_tarihi,
    isten_cikis_tarihi: s.isten_cikis_tarihi,
    aciklama: s.aciklama?.trim() || null,
    elle_giris: Boolean(s.elle_giris),
    pgs_gun: s.elle_giris
      ? Math.max(0, Math.floor(Number(s.pgs_gun ?? 0)))
      : s.pgs_gun != null
        ? Math.max(0, Math.floor(Number(s.pgs_gun)))
        : null,
  }))
  const { error: hErr } = await supabase.from('derece_yukseltme_hizmet').insert(rows)
  if (hErr) return bildirimIslemTamamlanamadi()

  await calisan68BGuncelle(supabase, mevcut.sicil_no, rows, girdi.hedef_kadro)

  revalidatePath('/bildirim/derece-yukseltme')
  revalidatePath(`/bildirim/derece-yukseltme/${id}`)
  revalidatePath(`/personel/${mevcut.sicil_no}`)
  return {}
}

export async function dereceYukseltmeSil(id: number): Promise<{ hata?: string }> {
  const adminHata = await requireBildirimAdminIslem()
  if (adminHata) return adminHata
  if (!id || id < 1) return { hata: 'Geçersiz kayıt.' }
  const supabase = await createClient()
  const { data: mevcut } = await supabase
    .from('derece_yukseltme_hesap')
    .select('sicil_no')
    .eq('id', id)
    .maybeSingle()
  const { error } = await supabase.from('derece_yukseltme_hesap').delete().eq('id', id)
  if (error) return bildirimIslemTamamlanamadi()
  revalidatePath('/bildirim/derece-yukseltme')
  if (mevcut?.sicil_no) revalidatePath(`/personel/${mevcut.sicil_no}`)
  return {}
}
