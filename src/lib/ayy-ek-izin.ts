/**
 * AYY: kapanmış döneme kapanış sonrası elle eklenen izinler (düzeltme).
 * Tablo: ayy_donem_ek_izin. Tablo henüz yoksa (migration çalışmadan) boş liste döner.
 */
import type { SupabaseClient } from '@supabase/supabase-js'

export type AyyEkIzinKayit = {
  izin_sira_no: string
  gerekce: string
  ekleyen_ad: string | null
  created_at: string | null
}

export async function ayyDonemEkIzinleriOku(
  supabase: SupabaseClient,
  donemId: number,
): Promise<AyyEkIzinKayit[]> {
  const { data, error } = await supabase
    .from('ayy_donem_ek_izin')
    .select('izin_sira_no, gerekce, ekleyen_ad, created_at')
    .eq('donem_id', donemId)
    .order('created_at', { ascending: true })
  if (error || !data) return []
  return (data as AyyEkIzinKayit[])
    .map(r => ({ ...r, izin_sira_no: String(r.izin_sira_no ?? '').trim() }))
    .filter(r => r.izin_sira_no)
}

export async function ayyDonemEkIzinSiraNolari(
  supabase: SupabaseClient,
  donemId: number,
): Promise<string[]> {
  return (await ayyDonemEkIzinleriOku(supabase, donemId)).map(r => r.izin_sira_no)
}
