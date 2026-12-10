import type { SupabaseClient } from '@supabase/supabase-js'
import { ickBugun } from '@/lib/ick/tanim'
import { gsmNormalize, smsGonderTekMetin } from '@/lib/sms-mesajpaketi'
import { fetchSmsAyar, smsAyarHazirMi, smsAyarToConfig, smsOriginatorListesi, type SmsAyarRow } from '@/lib/sms-ayar'
import { smsLogTekKayit } from '@/lib/sms-log-kayit'

/** Tamamlanma tarihinden kaç gün önce SMS gider. */
export const ICK_HATIRLATMA_GUN = 10

/** İKEP hatırlatma SMS'inde kullanılan alfanümerik başlık. */
export const ICK_SMS_BASLIK = 'ADPZRIBLD'

export const ICK_SMS_METNI =
  'İKEP kapsamında Müdürlüğünüz sorumluluğunda tamamlanma tarihi yaklaşan eylemler bulunmaktadır. Bilgilerinize.'

/** SMS başlığını çözer; tanımlarda yoksa net hata döner. */
export function ickSmsBaslikCoz(ayar: SmsAyarRow | null): { originator?: string; hata?: string } {
  if (smsOriginatorListesi(ayar).includes(ICK_SMS_BASLIK)) return { originator: ICK_SMS_BASLIK }
  return {
    hata:
      `SMS başlığı "${ICK_SMS_BASLIK}" tanımlı değil. İletişim Yönetimi → Tanımlar ekranında ` +
      `Originator, Originator2 veya Originator3 alanlarından birine ${ICK_SMS_BASLIK} ekleyin.`,
  }
}

function gunEkle(iso: string, gun: number): string {
  const [y, a, g] = iso.split('-').map(Number)
  const d = new Date(Date.UTC(y, a - 1, g))
  d.setUTCDate(d.getUTCDate() + gun)
  return d.toISOString().slice(0, 10)
}

type Eylem = { id: number; kod_norm: string; termin_guncel: string }
type Kisi = { eylem_id: number; sicil_no: string; ad_soyad: string }

/** Tamamlanma tarihine 10 gün kalan tek tarihli eylemin müdürlük koordinatörüne ve işlemcisine bir kez SMS gider. */
export async function ickHatirlatmaCalistir(db: SupabaseClient): Promise<{ gonderilen: number; atlanan: number; hata?: string }> {
  const ayar = await fetchSmsAyar(db)
  if (!smsAyarHazirMi(ayar)) return { gonderilen: 0, atlanan: 0, hata: 'SMS ayarı hazır değil.' }
  const baslik = ickSmsBaslikCoz(ayar)
  if (!baslik.originator) return { gonderilen: 0, atlanan: 0, hata: baslik.hata }
  const hedef = gunEkle(ickBugun(), ICK_HATIRLATMA_GUN)
  const { data: eylemData, error } = await db
    .from('ick_eylem')
    .select('id, kod_norm, termin_guncel, durum, termin_tipi')
    .eq('termin_tipi', 'tek')
    .eq('termin_guncel', hedef)
    .not('durum', 'in', '(tamamlandi,iptal,devredildi)')
  if (error) return { gonderilen: 0, atlanan: 0, hata: error.message }
  const eylemler = ((eylemData ?? []) as Eylem[]).filter(e => e.termin_guncel)
  if (!eylemler.length) return { gonderilen: 0, atlanan: 0 }

  const idler = eylemler.map(e => e.id)
  const { data: kisiData, error: kErr } = await db.from('ick_eylem_kisi').select('eylem_id, sicil_no, ad_soyad').in('eylem_id', idler)
  if (kErr) return { gonderilen: 0, atlanan: 0, hata: kErr.message }
  const kisiler = (kisiData ?? []) as Kisi[]
  const telefon = await ickTelefonlar(db, kisiler.map(k => k.sicil_no))

  const kod = new Map(eylemler.map(e => [e.id, e.kod_norm]))
  const grup = new Map<string, { ad: string; tel: string; kodlar: string[]; eylemler: number[] }>()
  let atlanan = 0
  for (const k of kisiler) {
    const tel = telefon.get(k.sicil_no)
    if (!tel) {
      atlanan++
      continue
    }
    const { data: varMi } = await db
      .from('ick_hatirlatma')
      .select('id')
      .eq('eylem_id', k.eylem_id)
      .eq('sicil_no', k.sicil_no)
      .eq('gun', hedef)
      .maybeSingle()
    if (varMi) continue
    const anahtar = `${k.sicil_no}|${tel}`
    const mevcut = grup.get(anahtar) ?? { ad: k.ad_soyad, tel, kodlar: [] as string[], eylemler: [] as number[] }
    const eylemKod = kod.get(k.eylem_id)
    if (eylemKod && !mevcut.eylemler.includes(k.eylem_id)) {
      mevcut.kodlar.push(eylemKod)
      mevcut.eylemler.push(k.eylem_id)
    }
    grup.set(anahtar, mevcut)
  }

  const config = { ...smsAyarToConfig(ayar), originator: baslik.originator }
  let gonderilen = 0
  for (const [anahtar, alici] of grup) {
    const sicil = anahtar.split('|')[0]
    const metin = ICK_SMS_METNI
    const sonuc = await smsGonderTekMetin(config, metin, [alici.tel])
    if (!sonuc.ok) {
      atlanan++
      continue
    }
    await db.from('ick_hatirlatma').insert(alici.eylemler.map(eylem_id => ({ eylem_id, sicil_no: sicil, gun: hedef })))
    await smsLogTekKayit(db, {
      actorId: null as unknown as string,
      actorEmail: null,
      aliciAd: alici.ad,
      aliciSicil: sicil,
      telefon: alici.tel,
      mesaj: metin,
      originator: config.originator,
      baglam: 'ick_hatirlatma',
      sonuc,
    })
    gonderilen++
  }
  return { gonderilen, atlanan }
}

/** sicil → normalize GSM. Önce calisan, sonra firma_calisanlar. */
async function ickTelefonlar(db: SupabaseClient, siciller: string[]): Promise<Map<string, string>> {
  const liste = [...new Set(siciller.map(s => String(s).trim()).filter(Boolean))]
  const telefon = new Map<string, string>()
  if (!liste.length) return telefon
  const [calisan, firma] = await Promise.all([
    db.from('calisan').select('sicil_no, telefon').in('sicil_no', liste),
    db.from('firma_calisanlar').select('sicil_no, telefon').in('sicil_no', liste),
  ])
  for (const r of (calisan.data ?? []) as { sicil_no: string; telefon: string | null }[]) {
    const n = gsmNormalize(r.telefon)
    if (n) telefon.set(String(r.sicil_no).trim(), n)
  }
  for (const r of (firma.data ?? []) as { sicil_no: string | null; telefon: string | null }[]) {
    const s = String(r.sicil_no ?? '').trim()
    if (!s || telefon.has(s)) continue
    const n = gsmNormalize(r.telefon)
    if (n) telefon.set(s, n)
  }
  return telefon
}

export type IckGonderimDurum = 'gonderilecek' | 'gonderildi' | 'telefon_yok' | 'gecti'

export type IckGonderimSatir = {
  eylemId: number
  eylemKod: string
  mudurluk: string
  tamamlanma: string
  gonderimGunu: string
  rol: string
  sicil: string
  ad: string
  telefon: string | null
  durum: IckGonderimDurum
}

export type IckGonderimOnizleme = {
  satirlar: IckGonderimSatir[]
  baslik: string
  baslikHata: string | null
  ayarHazir: boolean
  metin: string
  bugun: string
  gecmisTerminliAcikEylem: number
}

/**
 * Gönderilecek SMS tablosu (önizleme): SMS göndermez, yalnızca cron'un gelecekte kimlere
 * hangi gün SMS atacağını gösterir.
 */
export async function ickGonderimOnizleme(
  db: SupabaseClient,
  ad: (siciller: string[]) => Promise<Map<string, string>>,
): Promise<IckGonderimOnizleme> {
  const bugun = ickBugun()
  const ayar = await fetchSmsAyar(db)
  const baslik = ickSmsBaslikCoz(ayar)
  const sonuc: IckGonderimOnizleme = {
    satirlar: [],
    baslik: ICK_SMS_BASLIK,
    baslikHata: baslik.originator ? null : (baslik.hata ?? null),
    ayarHazir: smsAyarHazirMi(ayar),
    metin: ICK_SMS_METNI,
    bugun,
    gecmisTerminliAcikEylem: 0,
  }

  const { data: eylemData } = await db
    .from('ick_eylem')
    .select('id, kod_norm, termin_guncel, sorumlu_metin, durum, termin_tipi')
    .eq('termin_tipi', 'tek')
    .not('termin_guncel', 'is', null)
    .not('durum', 'in', '(tamamlandi,iptal,devredildi)')
  const tum = (eylemData ?? []) as { id: number; kod_norm: string; termin_guncel: string; sorumlu_metin: string | null }[]
  sonuc.gecmisTerminliAcikEylem = tum.filter(e => e.termin_guncel < bugun).length
  const eylemler = tum.filter(e => e.termin_guncel >= bugun)
  if (!eylemler.length) return sonuc

  const idler = eylemler.map(e => e.id)
  const { data: kisiData } = await db.from('ick_eylem_kisi').select('eylem_id, sicil_no, rol').in('eylem_id', idler)
  const kisiler = (kisiData ?? []) as { eylem_id: number; sicil_no: string; rol: string }[]
  const siciller = kisiler.map(k => String(k.sicil_no).trim())
  const [telefon, adlar, gonderilmis] = await Promise.all([
    ickTelefonlar(db, siciller),
    ad([...new Set(siciller)]),
    db.from('ick_hatirlatma').select('eylem_id, sicil_no, gun').in('eylem_id', idler),
  ])
  const gonderildiSet = new Set(
    ((gonderilmis.data ?? []) as { eylem_id: number; sicil_no: string; gun: string }[]).map(r => `${r.eylem_id}|${String(r.sicil_no).trim()}|${r.gun}`),
  )
  const eylemById = new Map(eylemler.map(e => [e.id, e]))

  for (const k of kisiler) {
    const e = eylemById.get(k.eylem_id)
    if (!e) continue
    const sicil = String(k.sicil_no).trim()
    const gonderimGunu = gunEkle(e.termin_guncel, -ICK_HATIRLATMA_GUN)
    const tel = telefon.get(sicil) ?? null
    let durum: IckGonderimDurum
    if (gonderildiSet.has(`${e.id}|${sicil}|${gonderimGunu}`)) durum = 'gonderildi'
    else if (!tel) durum = 'telefon_yok'
    else if (gonderimGunu < bugun) durum = 'gecti'
    else durum = 'gonderilecek'
    sonuc.satirlar.push({
      eylemId: e.id,
      eylemKod: e.kod_norm,
      mudurluk: String(e.sorumlu_metin ?? '').trim(),
      tamamlanma: e.termin_guncel,
      gonderimGunu,
      rol: k.rol === 'mudurluk_koordinatoru' ? 'Müdürlük koordinatörü' : 'Müdürlük işlemcisi',
      sicil,
      ad: adlar.get(sicil) ?? 'Ad soyad yok',
      telefon: tel,
      durum,
    })
  }
  sonuc.satirlar.sort((a, b) => a.gonderimGunu.localeCompare(b.gonderimGunu) || a.eylemKod.localeCompare(b.eylemKod, 'tr') || a.ad.localeCompare(b.ad, 'tr'))
  return sonuc
}
