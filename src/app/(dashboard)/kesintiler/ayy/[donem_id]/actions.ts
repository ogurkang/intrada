'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import {
  ayyBuildIzinHavuzu,
  ayyGetMemurSozlesmeliSiciller,
  ayyGetOncekiDonem,
  ayyDonemTuruNorm,
  ayyIzinDbToAyyIzinRow,
  ayyLoadDonem,
  ayyLoadStatuBazliPersonel,
  ayyLoadTatiller,
  ayySdSonrakiDonemIcin,
  createAyyHavuzMemo,
} from '@/lib/ayy-donem-havuz'
import { ayyHesapla, type AyyStatuBazliPersonel } from '@/lib/ayy-hesap'
import { ayyDonemEkIzinleriOku } from '@/lib/ayy-ek-izin'
import { ayyDevirOzetEkIzinIcinGuncelle } from '@/lib/ayy-ek-izin-devir'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import { writeKesintiDonemAuditLogSafe } from '@/lib/kesinti-donem-audit'
import { tryCreateServiceRoleClient } from '@/lib/supabase/service-role'

/** Kapanış sonrası admin tarafından döneme eklenen (düzeltme) izin */
export interface AyyDuzeltmeIzin {
  sira_no: string
  sicil_no: string
  ad_soyad: string
  tur: string
  ayrilis: string
  baslama: string
  gun: number
  gerekce: string
  ekleyen_ad: string | null
  tarih: string | null
}

async function ayyDuzeltmeIzinleriYukle(
  supabase: Awaited<ReturnType<typeof createClient>>,
  donemId: number,
): Promise<AyyDuzeltmeIzin[]> {
  const ek = await ayyDonemEkIzinleriOku(supabase, donemId)
  if (ek.length === 0) return []
  const { data: izinler } = await supabase
    .from('izin_hareketleri')
    .select('sira_no, sicil_no, tur, ayrilis, baslama, gun')
    .in('sira_no', ek.map(e => e.izin_sira_no))
    .neq('yil', 2025)
  const siciller = [...new Set((izinler ?? []).map(i => i.sicil_no).filter(Boolean))] as string[]
  const adMap: Record<string, string> = {}
  if (siciller.length > 0) {
    const { data: cal } = await supabase.from('calisan').select('sicil_no, ad_soyad').in('sicil_no', siciller)
    ;(cal ?? []).forEach(c => { if (c.sicil_no) adMap[c.sicil_no] = c.ad_soyad ?? c.sicil_no })
  }
  const izinBySira = new Map((izinler ?? []).map(i => [String(i.sira_no), i]))
  return ek.map(e => {
    const i = izinBySira.get(e.izin_sira_no)
    return {
      sira_no: e.izin_sira_no,
      sicil_no: i?.sicil_no ?? '',
      ad_soyad: adMap[i?.sicil_no ?? ''] ?? i?.sicil_no ?? '',
      tur: i?.tur ?? '',
      ayrilis: i?.ayrilis ?? '',
      baslama: i?.baslama ?? '',
      gun: i?.gun ?? 0,
      gerekce: e.gerekce,
      ekleyen_ad: e.ekleyen_ad,
      tarih: e.created_at,
    }
  })
}

export interface AyyDetayIzin {
  sira_no:  string
  sicil_no: string
  ad_soyad: string
  tur:      string
  ayrilis:  string
  baslama:  string
  gun:      number
}

export interface AyyDetayData {
  donem:    { id: number; donem_adi: string | null; donem_turu?: string | null; baslangic_tarihi: string; bitis_tarihi: string; durum?: 'Açık' | 'Kapalı' }
  aday:     AyyDetayIzin[]
  islenecek: AyyDetayIzin[]
  /** Kapanış sonrası elle eklenen izinler (düzeltme) */
  duzeltmeler: AyyDuzeltmeIzin[]
  /** Kapalı döneme izin ekleyebilir mi (yalnızca admin) */
  izinEkleyebilir: boolean
}

export async function ayyDetayYukle(donem_id: number): Promise<AyyDetayData | { hata: string }> {
  const supabase = await createClient()

  const donem = await ayyLoadDonem(supabase, donem_id)
  if (!donem) return { hata: 'Dönem bulunamadı.' }

  const memo = createAyyHavuzMemo()
  const poolRaw = await ayyBuildIzinHavuzu(supabase, donem_id, donem, memo)

  const siciller = [...new Set(poolRaw.map(i => i.sicil_no).filter(Boolean))] as string[]
  const adMap: Record<string, string> = {}
  if (siciller.length > 0) {
    const { data: calisanlar } = await supabase
      .from('calisan')
      .select('sicil_no, ad_soyad')
      .in('sicil_no', siciller)
    ;(calisanlar ?? []).forEach(c => { if (c.sicil_no) adMap[c.sicil_no] = c.ad_soyad ?? c.sicil_no })
  }

  const tumIzinler: AyyDetayIzin[] = poolRaw.map(i => ({
    sira_no:  i.sira_no!,
    sicil_no: i.sicil_no ?? '',
    ad_soyad: adMap[i.sicil_no ?? ''] ?? i.sicil_no ?? '',
    tur:      i.tur ?? '',
    ayrilis:  i.ayrilis ?? '',
    baslama:  i.baslama ?? '',
    gun:      i.gun ?? 0,
  }))

  const { data: secimRaw } = await supabase
    .from('aylik_yemek_yeni_secim')
    .select('izin_sira_no, dahil')
    .eq('donem_id', donem_id)
  const haricSet = new Set<string>()
  ;(secimRaw ?? []).forEach(s => { if (s.dahil === false && s.izin_sira_no) haricSet.add(s.izin_sira_no) })

  const islenecek: AyyDetayIzin[] = tumIzinler.filter(iz => !haricSet.has(iz.sira_no))
  const aday: AyyDetayIzin[] = tumIzinler.filter(iz => haricSet.has(iz.sira_no))

  const duzeltmeler = await ayyDuzeltmeIzinleriYukle(supabase, donem_id)
  const { data: { user } } = await supabase.auth.getUser()
  const access = user ? await getAppAccess(supabase, user.id) : null
  const izinEkleyebilir = donem.durum === 'Kapalı' && access != null && isAdminLike(access)

  return {
    donem: {
      id: donem.id,
      donem_adi: donem.donem_adi,
      donem_turu: donem.donem_turu ?? 'normal',
      baslangic_tarihi: donem.baslangic_tarihi,
      bitis_tarihi: donem.bitis_tarihi,
      durum: donem.durum as 'Açık' | 'Kapalı' | undefined,
    },
    aday,
    islenecek,
    duzeltmeler,
    izinEkleyebilir,
  }
}

/** Özet önizleme: havuz + OD ile tek hesap (istemci ile aynı kaynak). */
export async function ayyOzetHesapla(donem_id: number): Promise<
  | { hata: string }
  | {
      donem: AyyDetayData['donem']
      sonuc: ReturnType<typeof ayyHesapla>
      tatilSayisi: number
      statuBazliPersonel: AyyStatuBazliPersonel[]
      duzeltmeler: AyyDuzeltmeIzin[]
    }
> {
  const supabase = await createClient()
  const donem = await ayyLoadDonem(supabase, donem_id)
  if (!donem) return { hata: 'Dönem bulunamadı.' }

  const memo = createAyyHavuzMemo()
  const poolRaw = await ayyBuildIzinHavuzu(supabase, donem_id, donem, memo)
  const { data: secimRaw } = await supabase
    .from('aylik_yemek_yeni_secim')
    .select('izin_sira_no, dahil')
    .eq('donem_id', donem_id)
  const haricSet = new Set<string>()
  ;(secimRaw ?? []).forEach(s => { if (s.dahil === false && s.izin_sira_no) haricSet.add(s.izin_sira_no) })
  const dahilRaw = poolRaw.filter(r => !haricSet.has(String(r.sira_no)))

  const tatiller = await ayyLoadTatiller(supabase)
  const izinler = await ayyIzinDbToAyyIzinRow(supabase, dahilRaw)
  const odBySiraNo = await ayySdSonrakiDonemIcin(supabase, donem_id, donem, tatiller, memo)
  const prevIzBySiraNo = memo.prevIzDoneme.get(donem_id) ?? {}
  const prevPersonelIzOverflowBySicilNo = memo.prevPersonelIzOverflow.get(donem_id) ?? {}
  const prevYariZamanliOdBySicilNo = memo.prevYariZamanliOd.get(donem_id) ?? {}
  const onceki = await ayyGetOncekiDonem(
    supabase,
    donem.baslangic_tarihi,
    ayyDonemTuruNorm(donem.donem_turu),
  )
  const memurSet = await ayyGetMemurSozlesmeliSiciller(supabase)
  const statuBazliPersonel = await ayyLoadStatuBazliPersonel(supabase, memurSet)

  const sonuc = ayyHesapla({
    donemBas: donem.baslangic_tarihi,
    donemBit: donem.bitis_tarihi,
    izinler,
    tatiller,
    odBySiraNo,
    prevIzBySiraNo,
    prevPersonelIzOverflowBySicilNo,
    prevYariZamanliOdBySicilNo,
    donemTuru: ayyDonemTuruNorm(donem.donem_turu),
    oncekiDonem: onceki
      ? {
          baslangic_tarihi: onceki.baslangic_tarihi,
          bitis_tarihi:     onceki.bitis_tarihi,
          kapatildi_at:     onceki.kapatildi_at ?? null,
        }
      : undefined,
    statuBazliPersonel,
    yariZamanliKusurat: donem.durum === 'Açık',
  })

  return {
    donem: {
      id: donem.id,
      donem_adi: donem.donem_adi,
      donem_turu: donem.donem_turu ?? 'normal',
      baslangic_tarihi: donem.baslangic_tarihi,
      bitis_tarihi: donem.bitis_tarihi,
      durum: donem.durum as 'Açık' | 'Kapalı' | undefined,
    },
    sonuc,
    tatilSayisi: tatiller.length,
    statuBazliPersonel,
    duzeltmeler: await ayyDuzeltmeIzinleriYukle(supabase, donem_id),
  }
}

/**
 * Kapalı döneme, kapanıştan sonra kaydedilmiş bir izni elle ekler (yalnızca admin).
 * İzin modülündeki gerçek izin kaydı kullanılır; hesap kuralları aynıdır.
 * Dönemin kalıcı devir özeti güncellenir; sonraki dönemler bunu okur.
 */
export async function ayyKapaliDonemeIzinEkle(
  donem_id: number,
  siraNoRaw: string,
  gerekceRaw: string,
): Promise<{ hata?: string; mesaj?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { hata: 'Oturum bulunamadı.' }
  const access = await getAppAccess(supabase, user.id)
  if (!isAdminLike(access)) return { hata: 'Bu işlem yalnızca admin rolündeki kullanıcılar içindir.' }

  const donem = await ayyLoadDonem(supabase, donem_id)
  if (!donem) return { hata: 'Dönem bulunamadı.' }
  if (donem.durum !== 'Kapalı') return { hata: 'Bu işlem yalnızca kapalı dönemler içindir.' }

  const siraNo = String(siraNoRaw ?? '').trim().replace(/^\d{4}\s*\/\s*/, '')
  const gerekce = String(gerekceRaw ?? '').trim()
  if (!siraNo) return { hata: 'İzin sıra numarası zorunludur.' }
  if (gerekce.length < 5) return { hata: 'Gerekçe yazınız (en az 5 karakter).' }

  const yaz = tryCreateServiceRoleClient()
  if (!yaz) return { hata: 'Sunucu yapılandırması eksik (servis anahtarı).' }

  const { data: izinler } = await supabase
    .from('izin_hareketleri')
    .select('sira_no, sicil_no, tur, ayrilis, baslama, gun, durum, yil')
    .eq('sira_no', siraNo)
    .neq('yil', 2025)
  if (!izinler || izinler.length === 0) return { hata: `${siraNo} numaralı izin bulunamadı.` }
  if (izinler.length > 1) return { hata: `${siraNo} numaralı birden fazla izin var; yıl bilgisiyle ayırt edilemedi.` }
  const izin = izinler[0]
  if (izin.durum === 'İptal Edildi') return { hata: 'İptal edilmiş izin eklenemez.' }
  if (!izin.ayrilis || !izin.baslama) return { hata: 'İzin tarihleri eksik.' }

  const memurSet = await ayyGetMemurSozlesmeliSiciller(supabase)
  if (!memurSet.has(String(izin.sicil_no ?? '').trim())) {
    return { hata: 'Personel memur/sözleşmeli kadrosunda değil; aylık yemek kapsamı dışında.' }
  }

  // İzin dönemle takvim olarak kesişmeli (son izin günü = dönüş - 1)
  const sonGun = new Date(`${String(izin.baslama).slice(0, 10)}T00:00:00`)
  sonGun.setDate(sonGun.getDate() - 1)
  const sonGunStr = `${sonGun.getFullYear()}-${String(sonGun.getMonth() + 1).padStart(2, '0')}-${String(sonGun.getDate()).padStart(2, '0')}`
  if (String(izin.ayrilis).slice(0, 10) > donem.bitis_tarihi || sonGunStr < donem.baslangic_tarihi) {
    return { hata: 'İzin tarihleri bu dönemle kesişmiyor.' }
  }

  const poolRaw = await ayyBuildIzinHavuzu(supabase, donem_id, donem, createAyyHavuzMemo())
  if (poolRaw.some(r => String(r.sira_no) === siraNo)) {
    return { hata: 'Bu izin zaten dönem hesabında yer alıyor.' }
  }

  const { error: insErr } = await yaz.from('ayy_donem_ek_izin').insert({
    donem_id,
    izin_sira_no: siraNo,
    gerekce,
    ekleyen_user_id: user.id,
    ekleyen_ad: user.email ?? null,
  } as never)
  if (insErr) return { hata: insErr.message }

  const guncelle = await ayyDevirOzetEkIzinIcinGuncelle(yaz, donem)
  if (guncelle.hata) {
    await yaz.from('ayy_donem_ek_izin').delete().eq('donem_id', donem_id).eq('izin_sira_no', siraNo)
    return { hata: `Devir özeti güncellenemedi, işlem geri alındı: ${guncelle.hata}` }
  }

  await writeKesintiDonemAuditLogSafe(supabase, {
    refTable: 'aylik_yemek_yeni_donem',
    modul: 'AYY',
    donemId: donem_id,
    islem: 'Kapanış sonrası izin ekle',
    ozet: `${donem.donem_adi ?? donem_id} dönemine ${siraNo} sıra no'lu ${izin.tur ?? 'izin'} (${izin.gun ?? '?'} gün, sicil ${izin.sicil_no}) kapanış sonrası eklendi. Gerekçe: ${gerekce}`,
    sonraki: { izin_sira_no: siraNo, sicil_no: izin.sicil_no, tur: izin.tur, gun: izin.gun, gerekce },
  })

  revalidatePath(`/kesintiler/ayy/${donem_id}`)
  revalidatePath('/kesintiler/ayy')
  return { mesaj: `${siraNo} numaralı izin ${donem.donem_adi ?? 'döneme'} eklendi; devir özeti güncellendi.` }
}

/** islenecek = kesintiye dahil, aday = hariç tutulan. Sadece hariç tutulanları (aday) kaydeder. */
export async function ayySecimleriKaydet(donem_id: number, haricSiraNoList: string[]): Promise<{ hata?: string }> {
  const supabase = await createClient()
  const donem = await ayyLoadDonem(supabase, donem_id)
  if (!donem) return { hata: 'Dönem bulunamadı.' }
  if (donem.durum === 'Kapalı') return { hata: 'Kapalı dönemde izin seçimi değiştirilemez.' }
  await supabase.from('aylik_yemek_yeni_secim').delete().eq('donem_id', donem_id)
  if (haricSiraNoList.length > 0) {
    const { error } = await supabase.from('aylik_yemek_yeni_secim').insert(
      haricSiraNoList.map(izin_sira_no => ({ donem_id, izin_sira_no, dahil: false })) as never[]
    )
    if (error) return { hata: error.message }
  }
  revalidatePath(`/kesintiler/ayy/${donem_id}`)
  revalidatePath('/kesintiler/ayy')
  return {}
}
