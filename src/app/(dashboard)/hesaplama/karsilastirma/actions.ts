'use server'

import { createClient } from '@/lib/supabase/server'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import { kullaniciPathAllowed } from '@/lib/menu-yetki'
import { listMemurPersonelForMal, type PersonelSecenek } from '@/lib/bildirim-personel'
import {
  karsilastirmaDonemMeta,
  karsilastirmaMevcutSatir,
  karsilastirmaUnvanIleHesapla,
  type KarsilastirmaSatir,
  type KarsilastirmaSonucMeta,
  type KarsilastirmaUnvanSecenek,
} from '@/lib/hesaplama-karsilastirma'
import {
  yukleKarsilastirmaKazancBaglam,
  yukleKarsilastirmaSicilKaynaklari,
} from '@/lib/hesaplama-karsilastirma-yukle'
import { fetchAllPaged } from '@/lib/supabase-sayfala'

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

export async function karsilastirmaUnvanListesi(): Promise<{
  hata?: string
  unvanlar?: KarsilastirmaUnvanSecenek[]
}> {
  const yetki = await yetkiKontrol()
  if (yetki.hata) return { hata: yetki.hata }
  const supabase = await createClient()

  const { data: kazancUnvanIds } = await fetchAllPaged<{ unvan_id: number }>((from, to) =>
    supabase.from('tanim_kazanc_bilgisi').select('unvan_id').range(from, to),
  )
  const idSet = new Set((kazancUnvanIds ?? []).map(r => r.unvan_id).filter(n => Number.isFinite(n)))
  if (!idSet.size) return { unvanlar: [] }

  const { data: unvanlar } = await supabase
    .from('tanim_unvan')
    .select('id, unvan_adi, sinif_adi, destek_yardimci_birim')
    .in('id', [...idSet])
    .order('unvan_adi')

  const liste: KarsilastirmaUnvanSecenek[] = (unvanlar ?? [])
    .filter(u => String(u.unvan_adi ?? '').trim())
    .map(u => ({
      id: u.id,
      unvan_adi: String(u.unvan_adi).trim(),
      sinif_adi: u.sinif_adi ?? null,
      destek_yardimci_birim: u.destek_yardimci_birim === true,
    }))
  return { unvanlar: liste }
}

export async function karsilastirmaPersonelDahilEt(siciller: string[]): Promise<{
  hata?: string
  satirlar?: KarsilastirmaSatir[]
  meta?: KarsilastirmaSonucMeta
  bulunamayan?: string[]
}> {
  const yetki = await yetkiKontrol()
  if (yetki.hata) return { hata: yetki.hata }

  const secilen = [...new Set((siciller ?? []).map(s => String(s ?? '').trim()).filter(Boolean))]
  if (!secilen.length) return { hata: 'En az bir personel seçin.' }

  const supabase = await createClient()
  const kaynakMap = await yukleKarsilastirmaSicilKaynaklari(supabase, secilen)
  const meta = karsilastirmaDonemMeta()
  const satirlar: KarsilastirmaSatir[] = []
  const bulunamayan: string[] = []

  for (const sicil of secilen) {
    const k = kaynakMap.get(sicil)
    if (!k) {
      bulunamayan.push(sicil)
      continue
    }
    satirlar.push(karsilastirmaMevcutSatir(k))
  }

  return {
    satirlar,
    meta,
    bulunamayan: bulunamayan.length ? bulunamayan : undefined,
  }
}

export async function karsilastirmaUnvanSec(
  sicil: string,
  hedefUnvanId: number,
): Promise<{ hata?: string; satir?: KarsilastirmaSatir; meta?: KarsilastirmaSonucMeta }> {
  const yetki = await yetkiKontrol()
  if (yetki.hata) return { hata: yetki.hata }

  const sn = String(sicil ?? '').trim()
  const uid = Number(hedefUnvanId)
  if (!sn) return { hata: 'Sicil gerekli.' }
  if (!Number.isFinite(uid) || uid <= 0) return { hata: 'Kıyas unvanı seçin.' }

  const supabase = await createClient()
  const [kaynakMap, baglam, unvanRes] = await Promise.all([
    yukleKarsilastirmaSicilKaynaklari(supabase, [sn]),
    yukleKarsilastirmaKazancBaglam(supabase),
    supabase
      .from('tanim_unvan')
      .select('id, unvan_adi, sinif_adi, destek_yardimci_birim')
      .eq('id', uid)
      .maybeSingle(),
  ])

  const kaynak = kaynakMap.get(sn)
  if (!kaynak) return { hata: 'Personel için terfi/kazanç kaydı bulunamadı.' }
  if (!unvanRes.data) return { hata: 'Unvan bulunamadı.' }

  // Kendi unvan sınıf / destek bayrağını baglamdan tamamla
  if (kaynak.unvan_id) {
    const kendi = baglam.unvanlar.find(u => u.id === kaynak.unvan_id)
    if (kendi) {
      kaynak.unvan_sinif = kendi.sinif_adi
      kaynak.destek_yardimci_birim = kendi.destek_yardimci_birim === true
    }
  }

  const hedef: KarsilastirmaUnvanSecenek = {
    id: unvanRes.data.id,
    unvan_adi: String(unvanRes.data.unvan_adi ?? '').trim(),
    sinif_adi: unvanRes.data.sinif_adi ?? null,
    destek_yardimci_birim: unvanRes.data.destek_yardimci_birim === true,
  }
  if (!hedef.unvan_adi) return { hata: 'Unvan adı boş.' }

  const satir = karsilastirmaUnvanIleHesapla({
    kaynak,
    hedef,
    kazancLookup: baglam.lookup,
    baglam: baglam.baglam,
  })
  return { satir, meta: karsilastirmaDonemMeta() }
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
