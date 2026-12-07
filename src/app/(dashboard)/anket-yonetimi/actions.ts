'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import { anketKisaAdDogrula, anketSoruDogrula, type AnketSoruGirdi } from '@/lib/anket'
import { anketDemografiEksikler, anketDemografiSorulariOlustur } from '@/lib/anket-demografi-sablon'

type Sb = {
  from: (tablo: string) => {
    select: (kolon: string) => Sorgu
    insert: (satir: Record<string, unknown> | Record<string, unknown>[]) => Sorgu
    update: (satir: Record<string, unknown>) => Sorgu
    delete: () => Sorgu
  }
}

type Sorgu = Promise<{ data: unknown; error: { message: string } | null }> & {
  select: (kolon: string) => Sorgu
  eq: (kolon: string, deger: unknown) => Sorgu
  in: (kolon: string, deger: unknown[]) => Sorgu
  order: (kolon: string, opt?: { ascending: boolean }) => Sorgu
  ilike: (kolon: string, deger: string) => Sorgu
  neq: (kolon: string, deger: unknown) => Sorgu
  limit: (n: number) => Sorgu
  maybeSingle: () => Promise<{ data: Record<string, unknown> | null; error: { message: string } | null }>
  single: () => Promise<{ data: Record<string, unknown> | null; error: { message: string } | null }>
}

async function baglam(): Promise<
  { hata: string } | { sb: Sb; userId: string; yapanAd: string }
> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { hata: 'Oturum bulunamadı. Tekrar giriş yapın.' }
  const access = await getAppAccess(supabase, user.id)
  if (!isAdminLike(access)) return { hata: 'Bu işlem yalnızca yönetici hesaplarındadır.' }
  const { data: profil } = await supabase
    .from('app_profiles')
    .select('ad_soyad, kullanici_adi')
    .eq('id', user.id)
    .maybeSingle()
  const yapanAd = (profil?.ad_soyad || profil?.kullanici_adi || user.email || 'Yönetici').trim()
  return { sb: supabase as unknown as Sb, userId: user.id, yapanAd }
}

function tabloYok(mesaj: string): boolean {
  return mesaj.includes('anket') && (mesaj.includes('schema cache') || mesaj.includes('does not exist'))
}

async function logYaz(
  sb: Sb,
  satir: { anket_id: string; soru_id?: string | null; islem: string; ozet: string; yapan_id: string; yapan_ad: string },
) {
  await sb.from('anket_log').insert({
    anket_id: satir.anket_id,
    soru_id: satir.soru_id ?? null,
    islem: satir.islem,
    ozet: satir.ozet,
    yapan_id: satir.yapan_id,
    yapan_ad: satir.yapan_ad,
  })
}

function tazele(anketId?: string) {
  revalidatePath('/anket-yonetimi/anketler')
  revalidatePath('/anket-yonetimi/raporlar')
  if (anketId) {
    revalidatePath(`/anket-yonetimi/anketler/${anketId}`)
    revalidatePath(`/anket-yonetimi/raporlar/${anketId}`)
  }
}

async function kisaAdKullanimda(sb: Sb, kod: string, haricId?: string): Promise<boolean> {
  let sorgu = sb.from('anketler').select('id').ilike('kod', kod).limit(1)
  if (haricId) sorgu = sorgu.neq('id', haricId)
  const { data } = await sorgu
  const liste = (data as { id: string }[] | null) ?? []
  return liste.length > 0
}

export async function anketOlustur(girdi: {
  baslik: string
  aciklama: string
  kisaAd: string
  sorular: AnketSoruGirdi[]
}): Promise<{ hata?: string; id?: string }> {
  const ot = await baglam()
  if ('hata' in ot) return { hata: ot.hata }
  const baslik = girdi.baslik.trim()
  const aciklama = girdi.aciklama.trim()
  if (baslik.length < 3) return { hata: 'Anket adı en az 3 karakter olmalı.' }
  if (baslik.length > 160) return { hata: 'Anket adı 160 karakteri geçemez.' }
  if (aciklama.length > 1000) return { hata: 'Açıklama 1000 karakteri geçemez.' }
  if (girdi.sorular.length < 1) return { hata: 'En az bir soru ekleyin.' }
  if (girdi.sorular.length > 50) return { hata: 'Bir ankette en fazla 50 satır olur.' }
  const kisa = anketKisaAdDogrula(girdi.kisaAd)
  if ('hata' in kisa) return { hata: kisa.hata }
  if (await kisaAdKullanimda(ot.sb, kisa.kod)) return { hata: 'Bu kısa ad başka bir ankette kullanılıyor.' }
  const sorular = []
  for (const ham of girdi.sorular) {
    const dogru = anketSoruDogrula(ham)
    if ('hata' in dogru) return { hata: dogru.hata }
    sorular.push(dogru)
  }
  if (!sorular.some(s => s.tip !== 'baslik')) return { hata: 'En az bir soru ekleyin. Başlık tek başına yetmez.' }
  const { data, error } = await ot.sb
    .from('anketler')
    .insert({ baslik, aciklama, kod: kisa.kod, durum: 'durduruldu' })
    .select('id')
    .single()
  if (error || !data) {
    return { hata: error && tabloYok(error.message) ? 'Anket tabloları henüz yok. Migration çalıştırılmalı.' : (error?.message ?? 'Anket kaydı açılamadı.') }
  }
  const anketId = String(data.id)
  for (let i = 0; i < sorular.length; i += 1) {
    const soru = sorular[i]
    const { error: se } = await ot.sb.from('anket_sorulari').insert({
      anket_id: anketId,
      sira: i + 1,
      metin: soru.metin,
      tip: soru.tip,
      secenekler: soru.secenekler,
    })
    if (se) {
      await ot.sb.from('anketler').delete().eq('id', anketId)
      return { hata: se.message.includes('anket_sorulari_tip')
        ? 'Veritabanı güncellemesi eksik. 20261207093000_anket_baslik_puan_metin dosyasını çalıştırın.'
        : se.message }
    }
  }
  await logYaz(ot.sb, {
    anket_id: anketId,
    islem: 'olusturuldu',
    ozet: `${baslik} oluşturuldu. ${sorular.length} soru eklendi. Durum: Durduruldu.`,
    yapan_id: ot.userId,
    yapan_ad: ot.yapanAd,
  })
  tazele(anketId)
  return { id: anketId }
}

export async function anketBaslikGuncelle(
  anketId: string,
  baslikHam: string,
  aciklamaHam: string,
  kisaAdHam: string,
): Promise<{ hata?: string }> {
  const ot = await baglam()
  if ('hata' in ot) return { hata: ot.hata }
  const baslik = baslikHam.trim()
  const aciklama = aciklamaHam.trim()
  if (baslik.length < 3) return { hata: 'Anket adı en az 3 karakter olmalı.' }
  if (baslik.length > 160) return { hata: 'Anket adı 160 karakteri geçemez.' }
  if (aciklama.length > 1000) return { hata: 'Açıklama 1000 karakteri geçemez.' }
  const { data: kayit } = await ot.sb.from('anketler').select('kod').eq('id', anketId).maybeSingle()
  const girilen = kisaAdHam.trim()
  const ayniKod = girilen !== '' && girilen === String(kayit?.kod ?? '')
  const kisa = ayniKod ? { kod: girilen } : anketKisaAdDogrula(kisaAdHam)
  if ('hata' in kisa) return { hata: kisa.hata }
  if (await kisaAdKullanimda(ot.sb, kisa.kod, anketId)) return { hata: 'Bu kısa ad başka bir ankette kullanılıyor.' }
  const { error } = await ot.sb
    .from('anketler')
    .update({ baslik, aciklama, kod: kisa.kod, updated_at: new Date().toISOString() })
    .eq('id', anketId)
  if (error) return { hata: error.message }
  await logYaz(ot.sb, {
    anket_id: anketId,
    islem: 'baslik_duzenlendi',
    ozet: `Başlık «${baslik}», kısa ad «${kisa.kod}» olarak düzenlendi.`,
    yapan_id: ot.userId,
    yapan_ad: ot.yapanAd,
  })
  tazele(anketId)
  return {}
}

export async function anketSil(anketId: string): Promise<{ hata?: string }> {
  const ot = await baglam()
  if ('hata' in ot) return { hata: ot.hata }
  const { data } = await ot.sb.from('anketler').select('baslik, durum').eq('id', anketId).maybeSingle()
  if (!data) return { hata: 'Anket bulunamadı.' }
  if (String(data.durum) === 'yayinda') {
    return { hata: 'Bu anket yayındadır. Silmek için anketin sonuçlarını indirdiğinizden emin olun ve yayından kaldırın.' }
  }
  const { error } = await ot.sb.from('anketler').delete().eq('id', anketId)
  if (error) return { hata: error.message }
  tazele()
  return {}
}

export async function anketYayinDegistir(anketId: string, yayinla: boolean): Promise<{ hata?: string }> {
  const ot = await baglam()
  if ('hata' in ot) return { hata: ot.hata }
  if (yayinla) {
    const { data } = await ot.sb.from('anket_sorulari').select('id, tip').eq('anket_id', anketId)
    const satirlar = ((data as { id: string; tip: string }[] | null) ?? [])
    if (!satirlar.some(s => s.tip !== 'baslik')) return { hata: 'Sorusu olmayan anket yayınlanamaz.' }
  }
  const durum = yayinla ? 'yayinda' : 'durduruldu'
  const { error } = await ot.sb
    .from('anketler')
    .update({ durum, updated_at: new Date().toISOString() })
    .eq('id', anketId)
  if (error) return { hata: error.message }
  await logYaz(ot.sb, {
    anket_id: anketId,
    islem: yayinla ? 'yayinlandi' : 'durduruldu',
    ozet: yayinla ? 'Anket yayına alındı. Link cevap kabul eder.' : 'Yayın kaldırıldı. Link yeni cevap almaz.',
    yapan_id: ot.userId,
    yapan_ad: ot.yapanAd,
  })
  tazele(anketId)
  return {}
}

export async function anketTekTarayiciDegistir(anketId: string, tek: boolean): Promise<{ hata?: string }> {
  const ot = await baglam()
  if ('hata' in ot) return { hata: ot.hata }
  const { data: kayit } = await ot.sb.from('anketler').select('kod').eq('id', anketId).maybeSingle()
  if (!kayit) return { hata: 'Anket bulunamadı.' }
  const { error } = await ot.sb
    .from('anketler')
    .update({ tek_tarayici: tek, updated_at: new Date().toISOString() })
    .eq('id', anketId)
  if (error) {
    if (String(error.message).includes('tek_tarayici')) {
      return { hata: 'Veritabanı güncellemesi eksik. 20261016140000_anket_tek_tarayici dosyasını çalıştırın.' }
    }
    return { hata: error.message }
  }
  await logYaz(ot.sb, {
    anket_id: anketId,
    islem: 'tarayici_kurali',
    ozet: tek
      ? 'Aynı tarayıcıdan ikinci cevap kapatıldı.'
      : 'Aynı tarayıcıdan birden fazla cevap açıldı.',
    yapan_id: ot.userId,
    yapan_ad: ot.yapanAd,
  })
  tazele(anketId)
  revalidatePath(`/anket/${String(kayit.kod)}`)
  return {}
}

export async function anketDemografiSorulariEkle(anketId: string): Promise<{ hata?: string }> {
  const ot = await baglam()
  if ('hata' in ot) return { hata: ot.hata }
  const [statuSorgu, ogrenimSorgu, mevcutSorgu] = await Promise.all([
    ot.sb.from('tanim_statu').select('statu_adi, sira_no').eq('aktif', true),
    ot.sb.from('tanim_ogrenim').select('isim').eq('aktif', true),
    ot.sb.from('anket_sorulari').select('metin, sira').eq('anket_id', anketId).order('sira', { ascending: false }).limit(50),
  ])
  if (statuSorgu.error || ogrenimSorgu.error || mevcutSorgu.error) {
    return { hata: statuSorgu.error?.message ?? ogrenimSorgu.error?.message ?? mevcutSorgu.error?.message ?? 'Tanımlar okunamadı.' }
  }
  const mevcut = (mevcutSorgu.data as { metin: string; sira: number }[] | null) ?? []
  const eklenecek = anketDemografiEksikler(
    anketDemografiSorulariOlustur({
      statuler: (statuSorgu.data as { statu_adi: string; sira_no: number | null }[] | null) ?? [],
      ogrenimler: ((ogrenimSorgu.data as { isim: string }[] | null) ?? []).map(o => o.isim),
    }),
    mevcut.map(s => s.metin),
  )
  if (eklenecek.length === 0) return { hata: 'Bu demografik sorular ankette zaten var.' }
  if (mevcut.length + eklenecek.length > 50) return { hata: 'Bir ankette en fazla 50 satır olur.' }
  let sira = mevcut.reduce((m, s) => Math.max(m, Number(s.sira) || 0), 0)
  for (const soru of eklenecek) {
    sira += 1
    const dogru = anketSoruDogrula(soru)
    if ('hata' in dogru) return { hata: dogru.hata }
    const { data, error } = await ot.sb
      .from('anket_sorulari')
      .insert({
        anket_id: anketId,
        sira,
        metin: dogru.metin,
        tip: dogru.tip,
        secenekler: dogru.secenekler,
      })
      .select('id')
      .single()
    if (error || !data) return { hata: error?.message ?? 'Demografik soru eklenemedi.' }
    await logYaz(ot.sb, {
      anket_id: anketId,
      soru_id: String(data.id),
      islem: dogru.tip === 'baslik' ? 'baslik_eklendi' : 'soru_eklendi',
      ozet: `Sıra ${sira}: ${dogru.metin}`,
      yapan_id: ot.userId,
      yapan_ad: ot.yapanAd,
    })
  }
  await ot.sb.from('anketler').update({ updated_at: new Date().toISOString() }).eq('id', anketId)
  tazele(anketId)
  return {}
}

export async function anketSoruEkle(anketId: string, girdi: AnketSoruGirdi): Promise<{ hata?: string }> {
  return anketSorulariEkle(anketId, [girdi])
}

export async function anketSorulariEkle(anketId: string, girdiler: AnketSoruGirdi[]): Promise<{ hata?: string }> {
  const ot = await baglam()
  if ('hata' in ot) return { hata: ot.hata }
  if (!Array.isArray(girdiler) || girdiler.length === 0) return { hata: 'En az bir soru yazın.' }

  const dogrular: { tip: string; metin: string; secenekler: string[] }[] = []
  for (let i = 0; i < girdiler.length; i += 1) {
    const dogru = anketSoruDogrula(girdiler[i])
    if ('hata' in dogru) return { hata: `${i + 1}. satır: ${dogru.hata}` }
    dogrular.push(dogru)
  }

  const { data: mevcut } = await ot.sb
    .from('anket_sorulari')
    .select('sira')
    .eq('anket_id', anketId)
    .order('sira', { ascending: false })
    .limit(50)
  const liste = (mevcut as { sira?: number }[] | null) ?? []
  if (liste.length + dogrular.length > 50) return { hata: 'Bir ankette en fazla 50 satır olur.' }
  let sira = liste.reduce((m, s) => Math.max(m, Number(s.sira) || 0), 0)

  const satirlar = dogrular.map(dogru => {
    sira += 1
    return {
      anket_id: anketId,
      sira,
      metin: dogru.metin,
      tip: dogru.tip,
      secenekler: dogru.secenekler,
    }
  })

  const { data, error } = await ot.sb
    .from('anket_sorulari')
    .insert(satirlar)
    .select('id, sira, metin, tip')
  if (error || !data) {
    const mesaj = error?.message ?? ''
    return { hata: mesaj.includes('anket_sorulari_tip')
      ? 'Veritabanı güncellemesi eksik. 20261207093000_anket_baslik_puan_metin dosyasını çalıştırın.'
      : (mesaj || 'Soru eklenemedi.') }
  }

  const kayitlar = (Array.isArray(data) ? data : [data]) as { id: string; sira: number; metin: string; tip: string }[]
  await ot.sb.from('anketler').update({ updated_at: new Date().toISOString() }).eq('id', anketId)
  for (const kayit of kayitlar) {
    await logYaz(ot.sb, {
      anket_id: anketId,
      soru_id: String(kayit.id),
      islem: kayit.tip === 'baslik' ? 'baslik_eklendi' : 'soru_eklendi',
      ozet: `Sıra ${kayit.sira}: ${kayit.metin}`,
      yapan_id: ot.userId,
      yapan_ad: ot.yapanAd,
    })
  }
  tazele(anketId)
  return {}
}

export async function anketSoruGuncelle(
  anketId: string,
  soruId: string,
  girdi: AnketSoruGirdi,
): Promise<{ hata?: string }> {
  const ot = await baglam()
  if ('hata' in ot) return { hata: ot.hata }
  const dogru = anketSoruDogrula(girdi)
  if ('hata' in dogru) return { hata: dogru.hata }
  const { data: soru } = await ot.sb.from('anket_sorulari').select('sira').eq('id', soruId).maybeSingle()
  const { error } = await ot.sb
    .from('anket_sorulari')
    .update({
      metin: dogru.metin,
      tip: dogru.tip,
      secenekler: dogru.secenekler,
      updated_at: new Date().toISOString(),
    })
    .eq('id', soruId)
    .eq('anket_id', anketId)
  if (error) {
    return { hata: error.message.includes('anket_sorulari_tip')
      ? 'Veritabanı güncellemesi eksik. 20261207093000_anket_baslik_puan_metin dosyasını çalıştırın.'
      : error.message }
  }
  await ot.sb.from('anketler').update({ updated_at: new Date().toISOString() }).eq('id', anketId)
  await logYaz(ot.sb, {
    anket_id: anketId,
    soru_id: soruId,
    islem: 'soru_duzenlendi',
    ozet: `Sıra ${soru?.sira ?? '—'}: ${dogru.metin}`,
    yapan_id: ot.userId,
    yapan_ad: ot.yapanAd,
  })
  tazele(anketId)
  return {}
}

export async function anketSorulariTopluSil(anketId: string, soruIdler: string[]): Promise<{ hata?: string }> {
  const ot = await baglam()
  if ('hata' in ot) return { hata: ot.hata }
  const idler = [...new Set(soruIdler.map(id => id.trim()).filter(Boolean))]
  if (idler.length === 0) return { hata: 'Silinecek soru seçin.' }
  const { data: hepsi } = await ot.sb.from('anket_sorulari').select('id, metin').eq('anket_id', anketId)
  const kayitlar = ((hepsi as { id: string; metin: string }[] | null) ?? [])
  const silinen = kayitlar.filter(s => idler.includes(String(s.id)))
  if (silinen.length === 0) return { hata: 'Silinecek soru bulunamadı.' }
  const { error } = await ot.sb.from('anket_sorulari').delete().in('id', silinen.map(s => s.id)).eq('anket_id', anketId)
  if (error) return { hata: error.message }
  const { data: kalan } = await ot.sb.from('anket_sorulari').select('id, sira').eq('anket_id', anketId).order('sira')
  const satirlar = ((kalan as { id: string; sira: number }[] | null) ?? []).slice().sort((a, b) => a.sira - b.sira)
  for (let i = 0; i < satirlar.length; i += 1) {
    if (satirlar[i].sira === i + 1) continue
    await ot.sb.from('anket_sorulari').update({ sira: i + 1 }).eq('id', satirlar[i].id)
  }
  await ot.sb.from('anketler').update({ updated_at: new Date().toISOString() }).eq('id', anketId)
  const ornek = silinen.slice(0, 3).map(s => s.metin).join(' · ')
  await logYaz(ot.sb, {
    anket_id: anketId,
    islem: 'soru_silindi',
    ozet: `${silinen.length} soru silindi. ${ornek}`.trim(),
    yapan_id: ot.userId,
    yapan_ad: ot.yapanAd,
  })
  tazele(anketId)
  return {}
}

export async function anketSoruSil(anketId: string, soruId: string): Promise<{ hata?: string }> {
  const ot = await baglam()
  if ('hata' in ot) return { hata: ot.hata }
  const { data: soru } = await ot.sb.from('anket_sorulari').select('sira, metin').eq('id', soruId).maybeSingle()
  const { error } = await ot.sb.from('anket_sorulari').delete().eq('id', soruId).eq('anket_id', anketId)
  if (error) return { hata: error.message }
  const { data: kalan } = await ot.sb.from('anket_sorulari').select('id, sira').eq('anket_id', anketId).order('sira')
  const satirlar = ((kalan as { id: string; sira: number }[] | null) ?? []).slice().sort((a, b) => a.sira - b.sira)
  for (let i = 0; i < satirlar.length; i += 1) {
    if (satirlar[i].sira === i + 1) continue
    await ot.sb.from('anket_sorulari').update({ sira: i + 1 }).eq('id', satirlar[i].id)
  }
  await ot.sb.from('anketler').update({ updated_at: new Date().toISOString() }).eq('id', anketId)
  await logYaz(ot.sb, {
    anket_id: anketId,
    islem: 'soru_silindi',
    ozet: `Sıra ${soru?.sira ?? '—'} silindi: ${soru?.metin ?? ''}`.trim(),
    yapan_id: ot.userId,
    yapan_ad: ot.yapanAd,
  })
  tazele(anketId)
  return {}
}

export async function anketSoruTasi(
  anketId: string,
  soruId: string,
  yon: 'yukari' | 'asagi',
): Promise<{ hata?: string }> {
  const ot = await baglam()
  if ('hata' in ot) return { hata: ot.hata }
  const { data: liste } = await ot.sb.from('anket_sorulari').select('id, sira, metin').eq('anket_id', anketId).order('sira')
  const satirlar = ((liste as { id: string; sira: number; metin: string }[] | null) ?? []).slice().sort((a, b) => a.sira - b.sira)
  const indeks = satirlar.findIndex(s => s.id === soruId)
  const komsu = yon === 'yukari' ? indeks - 1 : indeks + 1
  if (indeks < 0 || komsu < 0 || komsu >= satirlar.length) return {}
  const a = satirlar[indeks]
  const b = satirlar[komsu]
  const simdi = new Date().toISOString()
  const gecici = 1_000_000 + a.sira
  const bir = await ot.sb.from('anket_sorulari').update({ sira: gecici, updated_at: simdi }).eq('id', a.id)
  if (bir.error) return { hata: bir.error.message }
  const iki = await ot.sb.from('anket_sorulari').update({ sira: a.sira, updated_at: simdi }).eq('id', b.id)
  if (iki.error) return { hata: iki.error.message }
  const uc = await ot.sb.from('anket_sorulari').update({ sira: b.sira, updated_at: simdi }).eq('id', a.id)
  if (uc.error) return { hata: uc.error.message }
  await logYaz(ot.sb, {
    anket_id: anketId,
    soru_id: soruId,
    islem: 'soru_tasindi',
    ozet: `«${a.metin}» sırası ${a.sira} → ${b.sira}.`,
    yapan_id: ot.userId,
    yapan_ad: ot.yapanAd,
  })
  tazele(anketId)
  return {}
}

export async function anketSifirla(anketId: string): Promise<{ hata?: string }> {
  const ot = await baglam()
  if ('hata' in ot) return { hata: ot.hata }
  const { error } = await ot.sb.from('anket_katilim').delete().eq('anket_id', anketId)
  if (error) return { hata: error.message }
  await ot.sb.from('anketler').update({ updated_at: new Date().toISOString() }).eq('id', anketId)
  await logYaz(ot.sb, {
    anket_id: anketId,
    islem: 'sifirlandi',
    ozet: 'Anket cevapları silindi. Sorular ve anket adı duruyor.',
    yapan_id: ot.userId,
    yapan_ad: ot.yapanAd,
  })
  tazele(anketId)
  return {}
}

export type AnketLogSatir = {
  id: string
  soru_id: string | null
  islem: string
  ozet: string
  yapan_ad: string
  created_at: string
}

export async function anketLogGetir(anketId: string): Promise<{ hata?: string; satirlar: AnketLogSatir[] }> {
  const ot = await baglam()
  if ('hata' in ot) return { hata: ot.hata, satirlar: [] }
  const { data, error } = await ot.sb
    .from('anket_log')
    .select('id, soru_id, islem, ozet, yapan_ad, created_at')
    .eq('anket_id', anketId)
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) return { hata: error.message, satirlar: [] }
  const satirlar = ((data as AnketLogSatir[] | null) ?? []).map(s => ({
    id: String(s.id),
    soru_id: s.soru_id ? String(s.soru_id) : null,
    islem: String(s.islem),
    ozet: String(s.ozet ?? ''),
    yapan_ad: String(s.yapan_ad ?? ''),
    created_at: String(s.created_at),
  }))
  return { satirlar }
}
