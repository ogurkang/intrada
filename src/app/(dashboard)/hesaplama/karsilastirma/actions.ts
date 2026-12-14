'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import { kullaniciPathAllowed } from '@/lib/menu-yetki'
import { writePersonelAuditLogSafe } from '@/lib/personel-audit'
import {
  karsilastirmaDonemMeta,
  karsilastirmaMevcutKilitle,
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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sb = any

const REF = 'hesaplama_karsilastirma_kayit'
const PATH = '/hesaplama/karsilastirma'
const MODUL = 'hesaplama-karsilastirma'

export type KarsilastirmaSnapshot = {
  satir: KarsilastirmaSatir
  meta: KarsilastirmaSonucMeta
}

async function yetkiVeKullanici(): Promise<
  | { ok: false; hata: string }
  | {
      ok: true
      supabase: Awaited<ReturnType<typeof createClient>>
      user: { id: string; email?: string | null }
    }
> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, hata: 'Oturum gerekli.' }
  const access = await getAppAccess(supabase, user.id)
  if (isAdminLike(access)) return { ok: true, supabase, user }
  if (
    access.mode === 'kullanici' &&
    kullaniciPathAllowed(PATH, access.sicilNo, access.menuIzinleri)
  ) {
    return { ok: true, supabase, user }
  }
  return { ok: false, hata: 'Bu işlem için yetkiniz yok.' }
}

function revalidateKayit(id?: number) {
  revalidatePath(PATH)
  if (id) revalidatePath(`${PATH}/${id}`)
}

export async function karsilastirmaUnvanListesi(): Promise<{
  hata?: string
  unvanlar?: KarsilastirmaUnvanSecenek[]
}> {
  const gate = await yetkiVeKullanici()
  if (!gate.ok) return { hata: gate.hata }
  const { supabase } = gate

  const { data: kazancUnvanIds } = await fetchAllPaged<{ unvan_id: number }>((from, to) =>
    (supabase as Sb).from('tanim_kazanc_bilgisi').select('unvan_id').range(from, to),
  )
  const idSet = new Set((kazancUnvanIds ?? []).map(r => r.unvan_id).filter(n => Number.isFinite(n)))
  if (!idSet.size) return { unvanlar: [] }

  const { data: unvanlar } = await (supabase as Sb)
    .from('tanim_unvan')
    .select('id, unvan_adi, sinif_adi, destek_yardimci_birim')
    .in('id', [...idSet])
    .order('unvan_adi')

  return {
    unvanlar: (unvanlar ?? [])
      .filter((u: { unvan_adi?: string | null }) => String(u.unvan_adi ?? '').trim())
      .map((u: { id: number; unvan_adi: string; sinif_adi: string | null; destek_yardimci_birim: boolean | null }) => ({
        id: u.id,
        unvan_adi: String(u.unvan_adi).trim(),
        sinif_adi: u.sinif_adi ?? null,
        destek_yardimci_birim: u.destek_yardimci_birim === true,
      })),
  }
}

export async function karsilastirmaKayitOlustur(ad: string): Promise<{ hata?: string; id?: number }> {
  const gate = await yetkiVeKullanici()
  if (!gate.ok) return { hata: gate.hata }
  const { supabase, user } = gate
  const adTrim = String(ad ?? '').trim()
  if (!adTrim) return { hata: 'Kayıt adı gerekli.' }

  const { data, error } = await (supabase as Sb)
    .from('hesaplama_karsilastirma_kayit')
    .insert({
      ad: adTrim,
      created_by: user.id,
      created_by_email: user.email ?? null,
    })
    .select('id')
    .maybeSingle()

  if (error) {
    const m = String(error.message ?? '')
    if (m.includes('hesaplama_karsilastirma_kayit') || m.includes('schema cache')) {
      return { hata: 'Kayıt tablosu henüz yok. Migration dosyasını çalıştırın.' }
    }
    return { hata: m || 'Kayıt oluşturulamadı.' }
  }
  if (!data?.id) return { hata: 'Kayıt oluşturulamadı.' }

  await writePersonelAuditLogSafe(supabase, {
    sicil_no: null,
    modul: MODUL,
    islem: 'Ekle',
    ref_table: REF,
    ref_id: String(data.id),
    ozet: `Karşılaştırma kaydı oluşturuldu: ${adTrim}`,
    onceki: null,
    sonraki: { ad: adTrim },
  })

  revalidateKayit(data.id as number)
  return { id: data.id as number }
}

export async function karsilastirmaKayitAdGuncelle(
  id: number,
  ad: string,
): Promise<{ hata?: string }> {
  const gate = await yetkiVeKullanici()
  if (!gate.ok) return { hata: gate.hata }
  const { supabase } = gate
  const kayitId = Number(id)
  const adTrim = String(ad ?? '').trim()
  if (!Number.isFinite(kayitId) || kayitId <= 0) return { hata: 'Kayıt bulunamadı.' }
  if (!adTrim) return { hata: 'Kayıt adı gerekli.' }

  const { data: onceki } = await (supabase as Sb)
    .from('hesaplama_karsilastirma_kayit')
    .select('id, ad')
    .eq('id', kayitId)
    .maybeSingle()
  if (!onceki) return { hata: 'Kayıt bulunamadı.' }

  const { error } = await (supabase as Sb)
    .from('hesaplama_karsilastirma_kayit')
    .update({ ad: adTrim, updated_at: new Date().toISOString() })
    .eq('id', kayitId)
  if (error) return { hata: error.message }

  await writePersonelAuditLogSafe(supabase, {
    sicil_no: null,
    modul: MODUL,
    islem: 'Güncelle',
    ref_table: REF,
    ref_id: String(kayitId),
    ozet: `Kayıt adı güncellendi: ${onceki.ad} → ${adTrim}`,
    onceki: { ad: onceki.ad },
    sonraki: { ad: adTrim },
  })

  revalidateKayit(kayitId)
  return {}
}

/** Yalnız içi boş kayıt silinir. */
export async function karsilastirmaKayitSil(id: number): Promise<{ hata?: string }> {
  const gate = await yetkiVeKullanici()
  if (!gate.ok) return { hata: gate.hata }
  const { supabase } = gate
  const kayitId = Number(id)
  if (!Number.isFinite(kayitId) || kayitId <= 0) return { hata: 'Kayıt bulunamadı.' }

  const { count } = await (supabase as Sb)
    .from('hesaplama_karsilastirma_satir')
    .select('id', { count: 'exact', head: true })
    .eq('kayit_id', kayitId)

  if ((count ?? 0) > 0) {
    return { hata: 'Kayıt içinde personel varken silinemez. Önce satırları çıkarın.' }
  }

  const { data: onceki } = await (supabase as Sb)
    .from('hesaplama_karsilastirma_kayit')
    .select('id, ad')
    .eq('id', kayitId)
    .maybeSingle()

  const { error } = await (supabase as Sb).from('hesaplama_karsilastirma_kayit').delete().eq('id', kayitId)
  if (error) return { hata: error.message }

  await writePersonelAuditLogSafe(supabase, {
    sicil_no: null,
    modul: MODUL,
    islem: 'Sil',
    ref_table: REF,
    ref_id: String(kayitId),
    ozet: `Boş karşılaştırma kaydı silindi: ${onceki?.ad ?? kayitId}`,
    onceki: onceki ? { ad: onceki.ad } : null,
    sonraki: null,
  })

  revalidateKayit()
  return {}
}

export async function karsilastirmaPersonelDahilEt(
  kayitId: number,
  siciller: string[],
): Promise<{ hata?: string; eklenen?: number; atlanan?: string[] }> {
  const gate = await yetkiVeKullanici()
  if (!gate.ok) return { hata: gate.hata }
  const { supabase } = gate
  const kid = Number(kayitId)
  if (!Number.isFinite(kid) || kid <= 0) return { hata: 'Kayıt bulunamadı.' }

  const { data: kayit } = await (supabase as Sb)
    .from('hesaplama_karsilastirma_kayit')
    .select('id')
    .eq('id', kid)
    .maybeSingle()
  if (!kayit) return { hata: 'Kayıt bulunamadı.' }

  const secilen = [...new Set((siciller ?? []).map(s => String(s ?? '').trim()).filter(Boolean))]
  if (!secilen.length) return { hata: 'En az bir personel seçin.' }

  const { data: mevcut } = await (supabase as Sb)
    .from('hesaplama_karsilastirma_satir')
    .select('sicil_no')
    .eq('kayit_id', kid)
  const mevcutSet = new Set((mevcut ?? []).map((r: { sicil_no: string }) => String(r.sicil_no).trim()))
  const yeniSiciller = secilen.filter(s => !mevcutSet.has(s))
  const atlanan = secilen.filter(s => mevcutSet.has(s))
  if (!yeniSiciller.length) {
    return { hata: 'Seçilen personeller zaten bu kayıtta.', atlanan }
  }

  const kaynakMap = await yukleKarsilastirmaSicilKaynaklari(supabase, yeniSiciller)
  const meta = karsilastirmaDonemMeta()
  const bulunamayan: string[] = []
  const insertRows: Array<{
    kayit_id: number
    sicil_no: string
    ad_soyad: string | null
    snapshot: KarsilastirmaSnapshot
  }> = []

  for (const sicil of yeniSiciller) {
    const k = kaynakMap.get(sicil)
    if (!k) {
      bulunamayan.push(sicil)
      continue
    }
    const satir = karsilastirmaMevcutSatir(k)
    insertRows.push({
      kayit_id: kid,
      sicil_no: sicil,
      ad_soyad: satir.ad_soyad,
      snapshot: { satir, meta },
    })
  }

  if (!insertRows.length) {
    return { hata: 'Eklenecek personel için terfi kaydı bulunamadı.', atlanan: [...atlanan, ...bulunamayan] }
  }

  const { error } = await (supabase as Sb).from('hesaplama_karsilastirma_satir').insert(insertRows)
  if (error) return { hata: error.message }

  await (supabase as Sb)
    .from('hesaplama_karsilastirma_kayit')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', kid)

  await writePersonelAuditLogSafe(supabase, {
    sicil_no: null,
    modul: MODUL,
    islem: 'Güncelle',
    ref_table: REF,
    ref_id: String(kid),
    ozet: `${insertRows.length} personel kayda dahil edildi.`,
    onceki: null,
    sonraki: { siciller: insertRows.map(r => r.sicil_no) },
  })

  revalidateKayit(kid)
  return {
    eklenen: insertRows.length,
    atlanan: [...atlanan, ...bulunamayan].length ? [...atlanan, ...bulunamayan] : undefined,
  }
}

export async function karsilastirmaUnvanSec(
  kayitId: number,
  sicil: string,
  hedefUnvanId: number,
): Promise<{ hata?: string; satir?: KarsilastirmaSatir; meta?: KarsilastirmaSonucMeta }> {
  const gate = await yetkiVeKullanici()
  if (!gate.ok) return { hata: gate.hata }
  const { supabase } = gate
  const kid = Number(kayitId)
  const sn = String(sicil ?? '').trim()
  const uid = Number(hedefUnvanId)
  if (!Number.isFinite(kid) || kid <= 0) return { hata: 'Kayıt bulunamadı.' }
  if (!sn) return { hata: 'Sicil gerekli.' }
  if (!Number.isFinite(uid) || uid <= 0) return { hata: 'Kıyas unvanı seçin.' }

  const { data: dbSatir } = await (supabase as Sb)
    .from('hesaplama_karsilastirma_satir')
    .select('id, snapshot')
    .eq('kayit_id', kid)
    .eq('sicil_no', sn)
    .maybeSingle()
  if (!dbSatir) return { hata: 'Personel bu kayıtta yok.' }

  const oncekiSnap = (dbSatir.snapshot ?? {}) as Partial<KarsilastirmaSnapshot>
  const oncekiSatir = oncekiSnap.satir

  const [kaynakMap, baglam, unvanRes] = await Promise.all([
    yukleKarsilastirmaSicilKaynaklari(supabase, [sn]),
    yukleKarsilastirmaKazancBaglam(supabase),
    (supabase as Sb)
      .from('tanim_unvan')
      .select('id, unvan_adi, sinif_adi, destek_yardimci_birim')
      .eq('id', uid)
      .maybeSingle(),
  ])

  const kaynak = kaynakMap.get(sn)
  if (!kaynak) return { hata: 'Kıyas için terfi kaynağı okunamadı; mevcut satır korundu.' }
  if (!unvanRes.data) return { hata: 'Unvan bulunamadı.' }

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

  const hesapHam = karsilastirmaUnvanIleHesapla({
    kaynak,
    hedef,
    kazancLookup: baglam.lookup,
    baglam: baglam.baglam,
  })
  // Mevcut (terfi) dahil edildiği andaki snapshot’tan kilitli kalır
  const hesap = karsilastirmaMevcutKilitle(hesapHam, oncekiSatir)
  const meta = karsilastirmaDonemMeta()
  const snapshot: KarsilastirmaSnapshot = { satir: hesap, meta }

  const { error } = await (supabase as Sb)
    .from('hesaplama_karsilastirma_satir')
    .update({
      snapshot,
      ad_soyad: hesap.ad_soyad,
      updated_at: new Date().toISOString(),
    })
    .eq('id', dbSatir.id)
  if (error) return { hata: error.message }

  await (supabase as Sb)
    .from('hesaplama_karsilastirma_kayit')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', kid)

  await writePersonelAuditLogSafe(supabase, {
    sicil_no: sn,
    modul: MODUL,
    islem: 'Güncelle',
    ref_table: REF,
    ref_id: String(kid),
    ozet: `${sn} için kıyas unvanı: ${hedef.unvan_adi}`,
    onceki: oncekiSatir ? { kiyas_unvan_adi: oncekiSatir.kiyas_unvan_adi } : null,
    sonraki: { kiyas_unvan_adi: hedef.unvan_adi },
  })

  revalidateKayit(kid)
  return { satir: hesap, meta }
}

export async function karsilastirmaUnvanTemizle(
  kayitId: number,
  sicil: string,
): Promise<{ hata?: string; satir?: KarsilastirmaSatir }> {
  const gate = await yetkiVeKullanici()
  if (!gate.ok) return { hata: gate.hata }
  const { supabase } = gate
  const kid = Number(kayitId)
  const sn = String(sicil ?? '').trim()
  if (!Number.isFinite(kid) || !sn) return { hata: 'Geçersiz istek.' }

  const { data: dbSatir } = await (supabase as Sb)
    .from('hesaplama_karsilastirma_satir')
    .select('id, snapshot')
    .eq('kayit_id', kid)
    .eq('sicil_no', sn)
    .maybeSingle()
  if (!dbSatir) return { hata: 'Satır bulunamadı.' }

  const snap = (dbSatir.snapshot ?? {}) as Partial<KarsilastirmaSnapshot>
  if (!snap.satir) return { hata: 'Snapshot yok.' }

  const satir: KarsilastirmaSatir = {
    ...snap.satir,
    kiyas_unvan_id: null,
    kiyas_unvan_adi: null,
    hata: null,
    uyari: null,
    tlToplamFark: null,
    maktu_mesai: null,
    alanlar: snap.satir.alanlar.map(a => ({
      ...a,
      kiyaslanan: null,
      kiyaslananTl: null,
      puanFark: null,
      tlFark: null,
    })),
  }
  const meta = snap.meta ?? karsilastirmaDonemMeta()

  const { error } = await (supabase as Sb)
    .from('hesaplama_karsilastirma_satir')
    .update({ snapshot: { satir, meta }, updated_at: new Date().toISOString() })
    .eq('id', dbSatir.id)
  if (error) return { hata: error.message }

  revalidateKayit(kid)
  return { satir }
}

export async function karsilastirmaSatirSil(
  kayitId: number,
  sicil: string,
): Promise<{ hata?: string }> {
  const gate = await yetkiVeKullanici()
  if (!gate.ok) return { hata: gate.hata }
  const { supabase } = gate
  const kid = Number(kayitId)
  const sn = String(sicil ?? '').trim()
  if (!Number.isFinite(kid) || !sn) return { hata: 'Geçersiz istek.' }

  const { error } = await (supabase as Sb)
    .from('hesaplama_karsilastirma_satir')
    .delete()
    .eq('kayit_id', kid)
    .eq('sicil_no', sn)
  if (error) return { hata: error.message }

  await (supabase as Sb)
    .from('hesaplama_karsilastirma_kayit')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', kid)

  await writePersonelAuditLogSafe(supabase, {
    sicil_no: sn,
    modul: MODUL,
    islem: 'Sil',
    ref_table: REF,
    ref_id: String(kid),
    ozet: `${sn} kayıttan çıkarıldı.`,
    onceki: { sicil_no: sn },
    sonraki: null,
  })

  revalidateKayit(kid)
  return {}
}
