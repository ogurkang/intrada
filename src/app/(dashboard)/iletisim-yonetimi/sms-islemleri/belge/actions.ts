'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import { storageDosyaAdiGuvenli } from '@/lib/storage-dosya-adi'
import { smsBelgeKisaAdDogrula, type SmsBelgeSatir } from '@/lib/sms-belge'

const SAYFA = '/iletisim-yonetimi/sms-islemleri/belge'
const KOVA = 'sms-belgeler'
const LIMIT = 20 * 1024 * 1024

async function yetki() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { hata: 'Oturum gerekli.' as const }
  const access = await getAppAccess(supabase, user.id)
  if (!isAdminLike(access)) return { hata: 'Yetki yok.' as const }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { supabase: supabase as any, user }
}

function tazele() {
  revalidatePath(SAYFA)
  revalidatePath('/iletisim-yonetimi/sms-islemleri')
}

export async function smsBelgeleriListele(): Promise<{ satirlar?: SmsBelgeSatir[]; hata?: string }> {
  const g = await yetki()
  if ('hata' in g) return { hata: g.hata }
  const { data, error } = await g.supabase
    .from('sms_belgeler')
    .select('id, baslik, kod, dosya_adi, mime_type, durum, created_at')
    .order('created_at', { ascending: false })
  if (error) return { hata: error.message }
  return {
    satirlar: ((data ?? []) as SmsBelgeSatir[]).map(s => ({
      id: String(s.id),
      baslik: String(s.baslik),
      kod: String(s.kod),
      dosya_adi: String(s.dosya_adi),
      mime_type: String(s.mime_type),
      durum: s.durum === 'durduruldu' ? 'durduruldu' : 'yayinda',
      created_at: String(s.created_at),
    })),
  }
}

export async function smsBelgeYayindaListele(): Promise<{
  satirlar?: { id: string; baslik: string; kod: string }[]
  hata?: string
}> {
  const g = await yetki()
  if ('hata' in g) return { hata: g.hata }
  const { data, error } = await g.supabase
    .from('sms_belgeler')
    .select('id, baslik, kod')
    .eq('durum', 'yayinda')
    .order('baslik')
  // Tablo henüz yoksa SMS ekranını bozma
  if (error) return { satirlar: [] }
  return {
    satirlar: ((data ?? []) as { id: string; baslik: string; kod: string }[]).map(s => ({
      id: String(s.id),
      baslik: String(s.baslik),
      kod: String(s.kod),
    })),
  }
}

export async function smsBelgeYukleHazirla(girdi: {
  baslik: string
  kisaAd: string
  dosyaAdi: string
  mimeType: string
  boyut: number
}): Promise<{ hata?: string; yol?: string; token?: string }> {
  const g = await yetki()
  if ('hata' in g) return { hata: g.hata }
  const baslik = girdi.baslik.trim()
  if (baslik.length < 2) return { hata: 'Başlık en az 2 karakter olmalı.' }
  if (baslik.length > 160) return { hata: 'Başlık 160 karakteri geçemez.' }
  const kisa = smsBelgeKisaAdDogrula(girdi.kisaAd)
  if ('hata' in kisa) return { hata: kisa.hata }
  if (!girdi.dosyaAdi.trim()) return { hata: 'Dosya seçin.' }
  if (girdi.boyut <= 0) return { hata: 'Dosya boş.' }
  if (girdi.boyut > LIMIT) return { hata: 'Dosya en fazla 20 MB olabilir.' }

  const { data: varMi } = await g.supabase.from('sms_belgeler').select('id').ilike('kod', kisa.kod).limit(1)
  if ((varMi ?? []).length) return { hata: 'Bu kısa ad başka bir belgede kullanılıyor.' }

  const guvenli = storageDosyaAdiGuvenli(girdi.dosyaAdi, 'belge')
  const yol = `${g.user.id}/${Date.now()}-${guvenli}`
  const { data, error } = await g.supabase.storage.from(KOVA).createSignedUploadUrl(yol)
  if (error || !data?.token) {
    return { hata: error?.message || 'Yükleme hazırlanamadı. sms_belgeler SQL çalışmış mı?' }
  }
  return { yol: data.path ?? yol, token: data.token }
}

export async function smsBelgeKaydet(girdi: {
  baslik: string
  kisaAd: string
  yol: string
  dosyaAdi: string
  mimeType: string
}): Promise<{ hata?: string; id?: string }> {
  const g = await yetki()
  if ('hata' in g) return { hata: g.hata }
  const baslik = girdi.baslik.trim()
  const kisa = smsBelgeKisaAdDogrula(girdi.kisaAd)
  if ('hata' in kisa) return { hata: kisa.hata }
  const onek = `${g.user.id}/`
  if (!girdi.yol.startsWith(onek) || girdi.yol.includes('..')) return { hata: 'Dosya yolu geçersiz.' }

  const { data, error } = await g.supabase
    .from('sms_belgeler')
    .insert({
      baslik,
      kod: kisa.kod,
      storage_path: girdi.yol,
      dosya_adi: girdi.dosyaAdi.trim() || 'belge',
      mime_type: girdi.mimeType.trim() || 'application/octet-stream',
      durum: 'yayinda',
    })
    .select('id')
    .maybeSingle()
  if (error) {
    await g.supabase.storage.from(KOVA).remove([girdi.yol])
    return { hata: error.message }
  }
  tazele()
  return { id: String(data?.id ?? '') }
}

export async function smsBelgeYayinDegistir(id: string): Promise<{ hata?: string }> {
  const g = await yetki()
  if ('hata' in g) return { hata: g.hata }
  const { data: kayit } = await g.supabase.from('sms_belgeler').select('id, durum').eq('id', id).maybeSingle()
  if (!kayit) return { hata: 'Belge bulunamadı.' }
  const yeni = kayit.durum === 'yayinda' ? 'durduruldu' : 'yayinda'
  const { error } = await g.supabase.from('sms_belgeler').update({ durum: yeni, updated_at: new Date().toISOString() }).eq('id', id)
  if (error) return { hata: error.message }
  tazele()
  return {}
}

export async function smsBelgeSil(id: string): Promise<{ hata?: string }> {
  const g = await yetki()
  if ('hata' in g) return { hata: g.hata }
  const { data: kayit } = await g.supabase.from('sms_belgeler').select('id, storage_path').eq('id', id).maybeSingle()
  if (!kayit) return { hata: 'Belge bulunamadı.' }
  const { error } = await g.supabase.from('sms_belgeler').delete().eq('id', id)
  if (error) return { hata: error.message }
  if (kayit.storage_path) await g.supabase.storage.from(KOVA).remove([String(kayit.storage_path)])
  tazele()
  return {}
}
