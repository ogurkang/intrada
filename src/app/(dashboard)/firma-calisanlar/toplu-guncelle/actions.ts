'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { revalidateFirmaCalisanPaths } from '@/lib/revalidate-firma-calisan'
import {
  FIRMA_ALAN_ETIKETLERI,
  FIRMA_AUDIT_SELECT,
  firmaAuditSnapshot,
  writeFirmaAuditLogSafe,
} from '@/lib/firma-audit'
import {
  alanDegisiklikleriHesapla,
  degisiklikOzeti,
  degisiklikPayload,
} from '@/lib/personel-audit'
import {
  etkinYerleskeIdKaynak,
  fetchMudurlukYerleskeTanimSatirlari,
  mudurlukYerleskeHaritasi,
  sirketYerleskeHaritasi,
} from '@/lib/yerleske-adresi'
import { fetchSirketYerleskeTanimSatirlari } from '@/lib/personel-gorev-konum'
import { gorevYeriListeSenkronizeEt } from '@/lib/rapor-gorev-yerine-gore-liste-sync'
import { gorevTuruTarihZorunlu } from '@/lib/gorev-bilgileri'
import {
  FIRMA_TOPLU_ALANLAR,
  firmaTopluAlan,
} from '@/lib/firma-toplu-guncelle-alanlar'
import { trBaslikYazimNullable } from '@/lib/tr-baslik-yazim'

const IZINLI = new Set(FIRMA_TOPLU_ALANLAR.map(a => a.key))

export type FirmaTopluKayitSatir = {
  id: number
  degerler: Record<string, string | null>
}

function normalizeDeger(key: string, ham: string | null | undefined): string | null {
  const tanim = firmaTopluAlan(key)
  let v = String(ham ?? '').trim()
  if (!v) return null
  if (tanim?.tur === 'tckn') {
    v = v.replace(/\D/g, '').slice(0, 11)
    if (!v) return null
  }
  if (tanim?.tur === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null
  if (tanim?.secenekKaynak === 'evet_hayir') {
    if (v === 'evet' || v === 'hayir') return v
    if (v === 'true' || v === 'Evet') return 'evet'
    if (v === 'false' || v === 'Hayır') return 'hayir'
  }
  if (tanim?.baslikYazim) return trBaslikYazimNullable(v)
  return v
}

function yemekHakkiDb(v: string | null): boolean | null {
  if (v === 'evet') return true
  if (v === 'hayir') return false
  return null
}

async function firmaTopluTekKaydet(
  id: number,
  degerler: Record<string, string | null>,
): Promise<{ hata?: string }> {
  const keys = Object.keys(degerler).filter(k => IZINLI.has(k))
  if (!keys.length) return { hata: 'Güncellenecek alan yok.' }

  const supabase = await createClient()
  const { data: mevcut, error: mevcutErr } = await supabase
    .from('firma_calisanlar')
    .select(FIRMA_AUDIT_SELECT)
    .eq('id', id)
    .maybeSingle()
  if (mevcutErr) return { hata: mevcutErr.message }
  if (!mevcut) return { hata: 'Kayıt bulunamadı.' }
  if (mevcut.ayrilis_tarihi) return { hata: 'Ayrılmış personel güncellenemez.' }

  const patch: Record<string, unknown> = {}
  for (const key of keys) {
    const norm = normalizeDeger(key, degerler[key])
    if (key === 'gorev_turu_yemek_hakki') {
      patch[key] = yemekHakkiDb(norm)
    } else {
      patch[key] = norm
    }
  }

  if ('gorev_turu' in patch || 'gorev_turu_tarihi' in patch) {
    const tur = String(patch.gorev_turu ?? mevcut.gorev_turu ?? 'Çalışan')
    const tarih = (patch.gorev_turu_tarihi as string | null | undefined) ?? mevcut.gorev_turu_tarihi
    if (gorevTuruTarihZorunlu(tur) && !tarih) {
      return { hata: 'Bu görev türü için tarih gereklidir.' }
    }
  }

  if ('gorev_mudurlugu' in patch) {
    const gorevMud = (patch.gorev_mudurlugu as string | null) ?? null
    const [mudSatir, sirketSatir] = await Promise.all([
      fetchMudurlukYerleskeTanimSatirlari(supabase),
      fetchSirketYerleskeTanimSatirlari(supabase),
    ])
    const yerleskeHarita = mudurlukYerleskeHaritasi(mudSatir)
    const sirketYerleskeHarita = sirketYerleskeHaritasi(sirketSatir)
    patch.yerleske_adresi_id = etkinYerleskeIdKaynak(
      yerleskeHarita,
      sirketYerleskeHarita,
      'firma',
      gorevMud,
      (mevcut as { yerleske_adresi_id?: number | null }).yerleske_adresi_id ?? null,
      mevcut.gorev_mudurlugu,
    )
  }

  const { error } = await supabase.from('firma_calisanlar').update(patch).eq('id', id)
  if (error) return { hata: error.message }

  const oncekiSnap = firmaAuditSnapshot(mevcut)
  const sonrakiSnap = firmaAuditSnapshot({ ...mevcut, ...patch })
  const degisiklikler = alanDegisiklikleriHesapla(oncekiSnap, sonrakiSnap, FIRMA_ALAN_ETIKETLERI)
  if (degisiklikler.length > 0) {
    const payload = degisiklikPayload(degisiklikler)
    await writeFirmaAuditLogSafe(supabase, {
      firmaId: id,
      islem: 'Güncelle',
      ozet: degisiklikOzeti(degisiklikler, 'ADABEL toplu güncelleme'),
      onceki: payload.onceki,
      sonraki: payload.sonraki,
    })
  }

  await gorevYeriListeSenkronizeEt(supabase, {
    otomatikEkleKeys: [`firma:${id}`],
  })
  await revalidateFirmaCalisanPaths(id)
  return {}
}

export async function firmaTopluSatirKaydet(
  id: number,
  degerler: Record<string, string | null>,
): Promise<{ hata?: string }> {
  const res = await firmaTopluTekKaydet(id, degerler)
  if (!res.hata) revalidatePath('/firma-calisanlar/toplu-guncelle')
  return res
}

export async function firmaTopluTopluKaydet(
  satirlar: FirmaTopluKayitSatir[],
): Promise<{ hata?: string; kaydedilen?: number }> {
  let kaydedilen = 0
  for (const s of satirlar) {
    const res = await firmaTopluTekKaydet(s.id, s.degerler)
    if (res.hata) return { hata: res.hata, kaydedilen }
    kaydedilen++
  }
  revalidatePath('/firma-calisanlar/toplu-guncelle')
  revalidatePath('/firma-calisanlar')
  return { kaydedilen }
}
