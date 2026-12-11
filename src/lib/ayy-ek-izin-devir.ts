/**
 * Kapalı döneme kapanış sonrası izin eklenince o dönemin kalıcı devir özetini günceller.
 * Yalnızca eklenen izinler ve aynı personelin diğer izin satırları yeniden alınır;
 * diğer personelin kayıtlarına dokunulmaz (kapanışta yazılan değerler korunur).
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  ayyDonemDevirCiktisiHesapla,
  ayyLoadTatiller,
  createAyyHavuzMemo,
  type AyyDonemRow,
} from '@/lib/ayy-donem-havuz'
import { ayyDevirOzetBos, ayyDevirOzetOku, ayyDevirOzetYaz, type AyyDevirOzet } from '@/lib/ayy-devir-ozet'
import { ayyDonemEkIzinSiraNolari } from '@/lib/ayy-ek-izin'

function kopya(o: AyyDevirOzet): AyyDevirOzet {
  return {
    sdBySiraNo: { ...o.sdBySiraNo },
    izBySiraNo: { ...o.izBySiraNo },
    sicilBySiraNo: { ...o.sicilBySiraNo },
    zabitaOverflowBySicil: { ...o.zabitaOverflowBySicil },
    yariZamanliOdBySicil: { ...o.yariZamanliOdBySicil },
  }
}

/** Saf birleştirme: eski özet + yeni hesaptan yalnızca ilgili sira_no / sicil kayıtları. */
export function ayyDevirOzetEkIzinYamala(
  eski: AyyDevirOzet,
  yeni: AyyDevirOzet,
  ekSiraNolari: string[],
): { yama: AyyDevirOzet; digerFarkSayisi: number } {
  const ekSira = new Set(ekSiraNolari)
  const ekSicil = new Set<string>()
  for (const s of ekSira) {
    const sicil = yeni.sicilBySiraNo[s] ?? eski.sicilBySiraNo[s]
    if (sicil) ekSicil.add(sicil)
  }

  const yama = kopya(eski)
  const tumSira = new Set([
    ...Object.keys(eski.sdBySiraNo), ...Object.keys(eski.izBySiraNo), ...Object.keys(eski.sicilBySiraNo),
    ...Object.keys(yeni.sdBySiraNo), ...Object.keys(yeni.izBySiraNo), ...Object.keys(yeni.sicilBySiraNo),
  ])

  let digerFark = 0
  for (const s of tumSira) {
    const sicil = yeni.sicilBySiraNo[s] ?? eski.sicilBySiraNo[s]
    const ilgili = ekSira.has(s) || (sicil != null && ekSicil.has(sicil))
    if (ilgili) {
      for (const [hedef, kaynak] of [
        [yama.sdBySiraNo, yeni.sdBySiraNo],
        [yama.izBySiraNo, yeni.izBySiraNo],
        [yama.sicilBySiraNo, yeni.sicilBySiraNo],
      ] as const) {
        if (s in kaynak) (hedef as Record<string, unknown>)[s] = (kaynak as Record<string, unknown>)[s]
        else delete (hedef as Record<string, unknown>)[s]
      }
    } else if (
      (eski.sdBySiraNo[s] ?? 0) !== (yeni.sdBySiraNo[s] ?? 0) ||
      (eski.izBySiraNo[s] ?? 0) !== (yeni.izBySiraNo[s] ?? 0)
    ) {
      digerFark++
    }
  }

  // Sicil bazlı (zabıta taşması / yarı zamanlı) kayıtlar: yalnızca ilgili sicil
  for (const sicil of ekSicil) {
    if (sicil in yeni.zabitaOverflowBySicil) yama.zabitaOverflowBySicil[sicil] = yeni.zabitaOverflowBySicil[sicil]
    else delete yama.zabitaOverflowBySicil[sicil]
    if (sicil in yeni.yariZamanliOdBySicil) yama.yariZamanliOdBySicil[sicil] = yeni.yariZamanliOdBySicil[sicil]
    else delete yama.yariZamanliOdBySicil[sicil]
  }

  return { yama, digerFarkSayisi: digerFark }
}

/** Kapalı dönemin devir özetini ek izinleri kapsayacak şekilde günceller. */
export async function ayyDevirOzetEkIzinIcinGuncelle(
  supabase: SupabaseClient,
  donem: AyyDonemRow,
): Promise<{ hata?: string; digerFarkSayisi?: number }> {
  try {
    const ekSira = await ayyDonemEkIzinSiraNolari(supabase, donem.id)
    if (ekSira.length === 0) return {}
    const tatiller = await ayyLoadTatiller(supabase)
    const yeni = await ayyDonemDevirCiktisiHesapla(supabase, donem, tatiller, createAyyHavuzMemo())
    const eski = (await ayyDevirOzetOku(supabase, donem.id)) ?? ayyDevirOzetBos()
    const { yama, digerFarkSayisi } = ayyDevirOzetEkIzinYamala(eski, yeni, ekSira)
    const yaz = await ayyDevirOzetYaz(supabase, donem.id, yama)
    if (yaz.hata) return { hata: yaz.hata }
    return { digerFarkSayisi }
  } catch (e) {
    return { hata: e instanceof Error ? e.message : 'Devir özeti güncellenemedi.' }
  }
}
