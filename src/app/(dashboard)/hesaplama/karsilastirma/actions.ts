'use server'

import { createClient } from '@/lib/supabase/server'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import { kullaniciPathAllowed } from '@/lib/menu-yetki'
import { yukleKazancSapmaSonuc } from '@/lib/kazanc-sapma-yukle'
import {
  sapmadanKarsilastirmaSatirlari,
  type KarsilastirmaSonuc,
} from '@/lib/hesaplama-karsilastirma'
import { listMemurPersonelForMal, type PersonelSecenek } from '@/lib/bildirim-personel'

async function yetkiKontrol(): Promise<{ hata?: string }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { hata: 'Oturum gerekli.' }
  const access = await getAppAccess(supabase, user.id)
  if (isAdminLike(access)) return {}
  if (
    access.mode === 'kullanici' &&
    kullaniciPathAllowed('/hesaplama/karsilastirma', access.sicilNo, access.menuIzinleri)
  ) {
    return {}
  }
  return { hata: 'Bu işlem için yetkiniz yok.' }
}

export async function karsilastirmaPersonelListesi(): Promise<{
  hata?: string
  personeller?: PersonelSecenek[]
}> {
  const yetki = await yetkiKontrol()
  if (yetki.hata) return { hata: yetki.hata }
  const supabase = await createClient()
  const personeller = await listMemurPersonelForMal(supabase)
  return { personeller }
}

export async function karsilastirmaHesapla(siciller: string[]): Promise<{
  hata?: string
  sonuc?: KarsilastirmaSonuc
  bulunamayan?: string[]
}> {
  const yetki = await yetkiKontrol()
  if (yetki.hata) return { hata: yetki.hata }

  const secilen = [...new Set((siciller ?? []).map(s => String(s ?? '').trim()).filter(Boolean))]
  if (!secilen.length) return { hata: 'En az bir personel seçin.' }

  const sapma = await yukleKazancSapmaSonuc()
  const hepsi = [...sapma.sapanlar, ...sapma.uyusanlar]
  const bySicil = new Map<string, (typeof hepsi)[number][]>()
  for (const s of hepsi) {
    const list = bySicil.get(s.sicil_no) ?? []
    list.push(s)
    bySicil.set(s.sicil_no, list)
  }

  const secilenSatirlar: typeof hepsi = []
  const bulunamayan: string[] = []
  for (const sicil of secilen) {
    const list = bySicil.get(sicil)
    if (!list?.length) {
      // Tanımsız olabilir — sapma.tanimsizlar
      const tanimsiz = sapma.tanimsizlar.filter(t => t.sicil_no === sicil)
      if (!tanimsiz.length) bulunamayan.push(sicil)
      continue
    }
    // Asil satırı öncelikli; yoksa hepsi
    const asil = list.find(x => x.kadro_rolu !== 'Vekil') ?? list[0]
    if (asil) secilenSatirlar.push(asil)
  }

  const sonuc = sapmadanKarsilastirmaSatirlari(secilenSatirlar)
  return { sonuc, bulunamayan: bulunamayan.length ? bulunamayan : undefined }
}
