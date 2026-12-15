import type { SupabaseClient } from '@supabase/supabase-js'
import { mudurlukBazEslesir, mudurlukEslesmeBaz } from '@/lib/organizasyon-birim'
import { mudurSicilForBaz } from '@/lib/performans-amir'
import {
  performansOrgBaglamiYukle,
  type PerformansOrgBaglam,
} from '@/lib/performans-degerlendirme-amir-canli'
import { performansMudurlukKayitEslesir } from '@/lib/performans-kadro'
import { performansAmir2SmsOriginator } from '@/lib/performans-amir2-bildirim'
import { trNormalize } from '@/lib/turkce-search'
import { fetchSmsAyar, smsAyarHazirMi, smsAyarToConfig } from '@/lib/sms-ayar'
import { gsmNormalize, smsGonderTekMetin } from '@/lib/sms-mesajpaketi'
import { smsLogTekKayit } from '@/lib/sms-log-kayit'
import { sablonDoldur } from '@/lib/sms-sablon'
import { tryCreateServiceRoleClient } from '@/lib/supabase/service-role'

export const PERFORMANS_IK_MUDURLUK_ADI = 'İnsan Kaynakları ve Eğitim Müdürlüğü'

const TAMAM_DURUMLAR = ['amir2_onay', 'tamamlandi'] as const

const VARSAYILAN_IK_METIN =
  'Sayın {ad_soyad}, {hedef} değerlendirmesi tamamlanmıştır. Değerlendirme Formuna ait Müdürlüğünüzce yapılacak işlemleri tamamlayabilirsiniz.'

export type PerformansSonucMesajAlici = {
  sicil: string
  ad: string
  telefon: string
}

function mudurlukHedefMetni(mudurlukAdi: string): string {
  const ad = mudurlukAdi.trim()
  if (!ad) return 'Müdürlüğünün'
  const n = trNormalize(ad)
  if (n.includes('mudurlugu') || n.endsWith('mudurluk')) {
    if (ad.endsWith('ü') || ad.endsWith('u')) return `${ad}nün`
    return `${ad}ünün`
  }
  return `${ad} Müdürlüğünün`
}

function tekAmirHedefMetni(adSoyad: string): string {
  const ad = adSoyad.trim() || 'Personelin'
  return `${ad}'in`
}

function mudurlukReferans(mudurlukAdi: string): string {
  return mudurlukEslesmeBaz(mudurlukAdi) || trNormalize(mudurlukAdi)
}

async function ikemMuduruBul(
  supabase: SupabaseClient,
  baglam: PerformansOrgBaglam,
): Promise<PerformansSonucMesajAlici | null> {
  const hedefBaz = mudurlukEslesmeBaz(PERFORMANS_IK_MUDURLUK_ADI)

  for (const b of baglam.birimler) {
    const mudAd = b.mudurluk?.mudurluk_adi ?? ''
    if (!mudurlukBazEslesir(PERFORMANS_IK_MUDURLUK_ADI, mudurlukEslesmeBaz(mudAd))) continue
    const sicil = b.personel_sicil_no?.trim()
    if (sicil) {
      const { data: cal } = await supabase
        .from('calisan')
        .select('ad_soyad, telefon')
        .eq('sicil_no', sicil)
        .maybeSingle()
      const telefon = gsmNormalize(cal?.telefon)
      if (!telefon) return null
      return { sicil, ad: cal?.ad_soyad?.trim() || sicil, telefon }
    }
  }

  const kadrolar = baglam.kadrolar.map(r => ({
    ...r,
    asil: r.asil ?? null,
    vekil: r.vekil ?? null,
  }))
  const sicil = mudurSicilForBaz(hedefBaz || PERFORMANS_IK_MUDURLUK_ADI, kadrolar)
  if (!sicil) return null

  const { data: cal } = await supabase
    .from('calisan')
    .select('ad_soyad, telefon')
    .eq('sicil_no', sicil)
    .maybeSingle()
  const telefon = gsmNormalize(cal?.telefon)
  if (!telefon) return null
  return { sicil, ad: cal?.ad_soyad?.trim() || sicil, telefon }
}

/**
 * Sonuç Mesajı Tanımı listesindeki alıcılar (telefonu olanlar).
 * Liste boşsa org/kadro üzerinden İKEM müdürüne düşer (geriye uyumluluk).
 */
export async function performansSonucMesajAlicilari(
  supabase: SupabaseClient,
  baglam?: PerformansOrgBaglam,
): Promise<PerformansSonucMesajAlici[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: rows, error } = await (supabase as any)
    .from('performans_sonuc_mesaj_alici')
    .select('sicil_no, sira_no')
    .order('sira_no', { ascending: true })
    .order('sicil_no', { ascending: true })

  if (error) {
    console.error('PERFORMANS_IKEM_SMS: alıcı listesi okunamadı.', error.message)
  }

  const siciller = Array.from(
    new Set(
      (rows ?? [])
        .map((r: { sicil_no?: string | null }) => String(r.sicil_no ?? '').trim())
        .filter(Boolean),
    ),
  ) as string[]

  if (siciller.length > 0) {
    const { data: calisanlar } = await supabase
      .from('calisan')
      .select('sicil_no, ad_soyad, telefon')
      .in('sicil_no', siciller)

    const bySicil = new Map(
      (calisanlar ?? []).map(c => [c.sicil_no, c] as const),
    )
    const out: PerformansSonucMesajAlici[] = []
    for (const sicil of siciller) {
      const cal = bySicil.get(sicil)
      const telefon = gsmNormalize(cal?.telefon)
      if (!telefon) {
        console.error(`PERFORMANS_IKEM_SMS: ${sicil} için telefon yok, atlandı.`)
        continue
      }
      out.push({
        sicil,
        ad: cal?.ad_soyad?.trim() || sicil,
        telefon,
      })
    }
    return out
  }

  const org = baglam ?? (await performansOrgBaglamiYukle(supabase))
  const ikem = await ikemMuduruBul(supabase, org)
  return ikem ? [ikem] : []
}

async function mudurlukTamamlandiMi(
  supabase: SupabaseClient,
  donemId: number,
  mudurlukAdi: string,
): Promise<boolean> {
  const { data: rows } = await supabase
    .from('performans_degerlendirme')
    .select('durum, mudurluk_adi')
    .eq('donem_id', donemId)

  const mudRows = (rows ?? []).filter(r =>
    performansMudurlukKayitEslesir(mudurlukAdi, { mudurluk_adi: r.mudurluk_adi }),
  )
  if (mudRows.length === 0) return false
  return mudRows.every(r => TAMAM_DURUMLAR.includes(r.durum as (typeof TAMAM_DURUMLAR)[number]))
}

async function bildirimGonderildiMi(
  supabase: SupabaseClient,
  donemId: number,
  bildirimTipi: 'mudurluk' | 'tek_amir',
  referans: string,
): Promise<boolean> {
  const { data } = await supabase
    .from('performans_ik_sms_bildirim')
    .select('id')
    .eq('donem_id', donemId)
    .eq('bildirim_tipi', bildirimTipi)
    .eq('referans', referans)
    .maybeSingle()
  return !!data
}

async function ikSmsGonder(
  supabase: SupabaseClient,
  params: {
    donemId: number
    bildirimTipi: 'mudurluk' | 'tek_amir'
    referans: string
    hedef: string
    actorId: string
    actorEmail: string | null
  },
): Promise<void> {
  const yazici = tryCreateServiceRoleClient() ?? supabase
  const baglam = await performansOrgBaglamiYukle(yazici)
  const alicilar = await performansSonucMesajAlicilari(yazici, baglam)
  if (alicilar.length === 0) {
    console.error(
      'PERFORMANS_IKEM_SMS: Sonuç mesajı alıcısı yok. Tanımlar → Sonuç Mesajı Tanımı ekranından personel ekleyin veya İKEM müdürü / telefonunu kontrol edin.',
    )
    return
  }

  const smsAyar = await fetchSmsAyar(yazici)
  if (!smsAyarHazirMi(smsAyar)) {
    console.error('PERFORMANS_IKEM_SMS: SMS ayarları hazır değil.')
    return
  }

  const originatorSec = performansAmir2SmsOriginator(smsAyar)
  if (originatorSec.hata || !originatorSec.originator) {
    console.error('PERFORMANS_IKEM_SMS:', originatorSec.hata ?? 'Originator seçilemedi.')
    return
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: smsSablon } = await (yazici as any)
    .from('performans_sms_ayar')
    .select('ik_tamamlanma_metin')
    .eq('id', 1)
    .maybeSingle()

  const sablon = smsSablon?.ik_tamamlanma_metin?.trim() || VARSAYILAN_IK_METIN
  const config = smsAyarToConfig(smsAyar)
  config.originator = originatorSec.originator

  let basariliSay = 0
  let sonLogId: number | null = null

  for (const alici of alicilar) {
    const metin = sablonDoldur(sablon, {
      ad_soyad: alici.ad,
      hedef: params.hedef,
    })

    const sonuc = await smsGonderTekMetin(config, metin, [alici.telefon])
    const logId = await smsLogTekKayit(yazici, {
      actorId: params.actorId,
      actorEmail: params.actorEmail,
      aliciAd: alici.ad,
      aliciSicil: alici.sicil,
      telefon: alici.telefon,
      mesaj: metin,
      originator: config.originator,
      baglam: 'performans_ik_tamamlanma',
      sonuc,
    })

    if (!sonuc.ok) {
      console.error('PERFORMANS_IKEM_SMS:', alici.sicil, sonuc.hata ?? 'Gönderim başarısız.')
      continue
    }
    basariliSay += 1
    if (logId != null) sonLogId = logId
  }

  if (basariliSay === 0) {
    console.error('PERFORMANS_IKEM_SMS: Hiçbir alıcıya SMS gönderilemedi.')
    return
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error: kayitErr } = await (yazici as any).from('performans_ik_sms_bildirim').insert({
    donem_id: params.donemId,
    bildirim_tipi: params.bildirimTipi,
    referans: params.referans,
    sms_log_id: sonLogId,
  })
  if (kayitErr) console.error('PERFORMANS_IKEM_SMS_BILDIRIM_INSERT', kayitErr.message)
}

/**
 * Değerlendirme tamamlandığında sonuç mesajı alıcılarına otomatik SMS dener (hata ana akışı kesmez).
 * Müdürlük senaryosunda: o müdürlükteki tüm değerlendirmeler amir2_onay/tamamlandi olunca bir kez gider.
 */
export async function performansTamamlanmaIkSmsDene(
  supabase: SupabaseClient,
  params: {
    donemId: number
    sicilNo: string
    mudurlukAdi: string | null
    tekAmir: boolean
    actorId: string
    actorEmail: string | null
  },
): Promise<void> {
  try {
    if (params.tekAmir) {
      const referans = params.sicilNo.trim()
      if (!referans) return
      const gonderildi = await bildirimGonderildiMi(supabase, params.donemId, 'tek_amir', referans)
      if (gonderildi) return

      const { data: cal } = await supabase
        .from('calisan')
        .select('ad_soyad')
        .eq('sicil_no', referans)
        .maybeSingle()
      const hedef = tekAmirHedefMetni(cal?.ad_soyad ?? referans)

      await ikSmsGonder(supabase, {
        donemId: params.donemId,
        bildirimTipi: 'tek_amir',
        referans,
        hedef,
        actorId: params.actorId,
        actorEmail: params.actorEmail,
      })
    }

    const mudurluk = params.mudurlukAdi?.trim()
    if (!mudurluk) return

    const tamam = await mudurlukTamamlandiMi(supabase, params.donemId, mudurluk)
    if (!tamam) return

    const referans = mudurlukReferans(mudurluk)
    const gonderildi = await bildirimGonderildiMi(supabase, params.donemId, 'mudurluk', referans)
    if (gonderildi) return

    await ikSmsGonder(supabase, {
      donemId: params.donemId,
      bildirimTipi: 'mudurluk',
      referans,
      hedef: mudurlukHedefMetni(mudurluk),
      actorId: params.actorId,
      actorEmail: params.actorEmail,
    })
  } catch (e) {
    console.error('PERFORMANS_IKEM_SMS', e)
  }
}

/**
 * Açık dönemdeki tamamlanmış müdürlük / tek amir kayıtları için henüz gitmemiş sonuç SMS’lerini dener.
 * Alıcı listesi kaydedildikten sonra Emlak gibi kaçmış bildirimleri tamamlamak için kullanılır.
 */
export async function performansSonucMesajBekleyenleriDene(
  supabase: SupabaseClient,
  params: { actorId: string; actorEmail: string | null },
): Promise<{ denenen: number; hata?: string }> {
  try {
    const { data: donem } = await supabase
      .from('performans_donem')
      .select('id')
      .eq('durum', 'Açık')
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (!donem?.id) return { denenen: 0 }

    const donemId = donem.id as number
    const { data: rows } = await supabase
      .from('performans_degerlendirme')
      .select('sicil_no, mudurluk_adi, durum, tek_amir')
      .eq('donem_id', donemId)

    const liste = rows ?? []
    let denenen = 0

    const mudGrup = new Map<string, { ad: string; tamam: boolean }>()
    for (const r of liste) {
      if (r.tek_amir) continue
      const ad = String(r.mudurluk_adi ?? '').trim()
      if (!ad) continue
      const ref = mudurlukReferans(ad)
      const prev = mudGrup.get(ref)
      const ok = TAMAM_DURUMLAR.includes(r.durum as (typeof TAMAM_DURUMLAR)[number])
      if (!prev) mudGrup.set(ref, { ad, tamam: ok })
      else mudGrup.set(ref, { ad: prev.ad, tamam: prev.tamam && ok })
    }

    for (const [referans, g] of mudGrup) {
      if (!g.tamam) continue
      if (await bildirimGonderildiMi(supabase, donemId, 'mudurluk', referans)) continue
      await ikSmsGonder(supabase, {
        donemId,
        bildirimTipi: 'mudurluk',
        referans,
        hedef: mudurlukHedefMetni(g.ad),
        actorId: params.actorId,
        actorEmail: params.actorEmail,
      })
      denenen += 1
    }

    for (const r of liste) {
      if (!r.tek_amir) continue
      if (!TAMAM_DURUMLAR.includes(r.durum as (typeof TAMAM_DURUMLAR)[number])) continue
      const referans = String(r.sicil_no ?? '').trim()
      if (!referans) continue
      if (await bildirimGonderildiMi(supabase, donemId, 'tek_amir', referans)) continue
      const { data: cal } = await supabase
        .from('calisan')
        .select('ad_soyad')
        .eq('sicil_no', referans)
        .maybeSingle()
      await ikSmsGonder(supabase, {
        donemId,
        bildirimTipi: 'tek_amir',
        referans,
        hedef: tekAmirHedefMetni(cal?.ad_soyad ?? referans),
        actorId: params.actorId,
        actorEmail: params.actorEmail,
      })
      denenen += 1
    }

    return { denenen }
  } catch (e) {
    console.error('PERFORMANS_IKEM_SMS_BEKLEYEN', e)
    return { denenen: 0, hata: e instanceof Error ? e.message : 'Bekleyen SMS denemesi başarısız.' }
  }
}
