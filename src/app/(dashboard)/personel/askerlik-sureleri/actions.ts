'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath, revalidateTag } from 'next/cache'
import { revalidatePersonelDetayPaths } from '@/lib/revalidate-personel'
import { askerlikTarihGoster } from '@/lib/askerlik-suresi'
import {
  writePersonelAuditLogSafe,
  alanDegisiklikleriHesapla,
  degisiklikOzeti,
  degisiklikPayload,
} from '@/lib/personel-audit'

export type AskerlikSureKayit = {
  sicil_no: string
  askerlik_durumu: string | null
  askerlik_baslama_tarihi: string | null
  askerlik_terhis_tarihi: string | null
}

function normalizeDurum(v: string | null | undefined): string | null {
  const t = String(v ?? '').trim()
  return t || null
}

function normalizeTarih(v: string | null | undefined): string | null {
  const t = String(v ?? '').trim().slice(0, 10)
  if (!t) return null
  return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : null
}

function dogrulaKayit(s: AskerlikSureKayit): string | null {
  const durum = normalizeDurum(s.askerlik_durumu)
  if (!durum || durum === '—') return 'Askerlik durumu seçilmelidir.'
  const bas = normalizeTarih(s.askerlik_baslama_tarihi)
  const ter = normalizeTarih(s.askerlik_terhis_tarihi)
  if (askerlikTarihGoster(durum)) {
    if (!bas) return 'Başlama tarihi zorunludur.'
    if (!ter) return 'Terhis tarihi zorunludur.'
    if (ter < bas) return 'Terhis tarihi başlama tarihinden önce olamaz.'
  }
  return null
}

function payload(s: AskerlikSureKayit) {
  const durum = normalizeDurum(s.askerlik_durumu)
  const tarihAcik = askerlikTarihGoster(durum)
  return {
    askerlik_durumu: durum,
    askerlik_baslama_tarihi: tarihAcik ? normalizeTarih(s.askerlik_baslama_tarihi) : null,
    askerlik_terhis_tarihi: tarihAcik ? normalizeTarih(s.askerlik_terhis_tarihi) : null,
  }
}

async function revalidateAskerlik(sicil_no: string) {
  await revalidatePersonelDetayPaths(sicil_no)
  revalidatePath('/personel')
  revalidatePath('/personel/askerlik-sureleri')
  revalidatePath('/', 'layout')
  revalidateTag('askerlik-sureleri', { expire: 0 })
}

export async function askerlikSureleriSatirKaydet(
  sicil_no: string,
  fd: FormData,
): Promise<{ hata?: string }> {
  const kayit: AskerlikSureKayit = {
    sicil_no,
    askerlik_durumu: String(fd.get('askerlik_durumu') ?? ''),
    askerlik_baslama_tarihi: String(fd.get('askerlik_baslama_tarihi') ?? ''),
    askerlik_terhis_tarihi: String(fd.get('askerlik_terhis_tarihi') ?? ''),
  }
  const hata = dogrulaKayit(kayit)
  if (hata) return { hata }

  const supabase = await createClient()
  const { data: onceki } = await supabase
    .from('calisan')
    .select('askerlik_durumu, askerlik_baslama_tarihi, askerlik_terhis_tarihi')
    .eq('sicil_no', sicil_no)
    .maybeSingle()

  const temel = payload(kayit)
  const { error } = await supabase.from('calisan').update(temel).eq('sicil_no', sicil_no)
  if (error) return { hata: error.message }

  const degisiklikler = alanDegisiklikleriHesapla(
    (onceki ?? null) as Record<string, unknown> | null,
    temel,
    {
      askerlik_durumu: 'Askerlik durumu',
      askerlik_baslama_tarihi: 'Askerlik başlama',
      askerlik_terhis_tarihi: 'Askerlik terhis',
    },
  )
  if (degisiklikler.length > 0) {
    const p = degisiklikPayload(degisiklikler)
    await writePersonelAuditLogSafe(supabase, {
      sicil_no,
      modul: 'kişisel bilgiler',
      islem: 'Güncelle',
      ozet: degisiklikOzeti(degisiklikler, 'Askerlik süreleri kaydedildi'),
      ref_table: 'calisan',
      ref_id: sicil_no,
      onceki: p.onceki,
      sonraki: p.sonraki,
    })
  }

  await revalidateAskerlik(sicil_no)
  return {}
}

export async function askerlikSureleriTopluKaydet(
  satirlar: AskerlikSureKayit[],
): Promise<{ hata?: string; kaydedilen?: number; atlanan?: number }> {
  if (!satirlar.length) return { kaydedilen: 0, atlanan: 0 }
  const supabase = await createClient()
  let kaydedilen = 0
  let atlanan = 0
  const basarili: string[] = []

  for (const s of satirlar) {
    const hata = dogrulaKayit(s)
    if (hata) {
      atlanan++
      continue
    }
    const temel = payload(s)
    const { error } = await supabase.from('calisan').update(temel).eq('sicil_no', s.sicil_no)
    if (error) return { hata: error.message, kaydedilen, atlanan }
    basarili.push(s.sicil_no)
    kaydedilen++
  }

  for (const sicil of basarili) {
    await revalidateAskerlik(sicil)
  }
  return { kaydedilen, atlanan }
}
