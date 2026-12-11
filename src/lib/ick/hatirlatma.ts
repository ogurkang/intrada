import type { SupabaseClient } from '@supabase/supabase-js'
import { ickBugun } from '@/lib/ick/tanim'
import { gsmNormalize, smsGonderTekMetin } from '@/lib/sms-mesajpaketi'
import { fetchSmsAyar, smsAyarHazirMi, smsAyarToConfig, smsOriginatorListesi, type SmsAyarRow } from '@/lib/sms-ayar'
import { smsLogTekKayit } from '@/lib/sms-log-kayit'

/** Tamamlanma tarihinden kaç gün önce SMS gönderilebilir hale gelir. */
export const ICK_HATIRLATMA_GUN = 10

/** İKEP hatırlatma SMS'inde kullanılan alfanümerik başlık. */
export const ICK_SMS_BASLIK = 'ADPZRIBLD'

export const ICK_SMS_METNI =
  'İKEP kapsamında Müdürlüğünüz sorumluluğunda tamamlanma tarihi yaklaşan eylemler bulunmaktadır. Bilgilerinize.'

/**
 * Test modu açıkken tüm İKEP SMS'leri yalnızca ICK_SMS_TEST_TELEFON numarasına gider
 * (performans değerlendirmedeki test hattı gibi). Test gönderimleri "gönderildi" olarak kaydedilmez.
 * Gerçek numaralara göndermek için false yapın.
 */
export const ICK_SMS_TEST_MODU = false
export const ICK_SMS_TEST_TELEFON = '05322804987'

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

/**
 * gonderilebilir: gönderim günü geldi, telefon var, daha önce gönderilmedi.
 * bekliyor: gönderim günü henüz gelmedi.
 */
export type IckGonderimDurum = 'gonderilebilir' | 'bekliyor' | 'gonderildi' | 'telefon_yok'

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
  testModu: boolean
  testTelefon: string
}

/**
 * Gönderilecek SMS tablosu: hangi eylem için kime, hangi günden itibaren SMS gönderilebileceğini listeler.
 * Hiçbir şey göndermez.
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
    testModu: ICK_SMS_TEST_MODU,
    testTelefon: ICK_SMS_TEST_TELEFON,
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
    else if (gonderimGunu > bugun && !ICK_SMS_TEST_MODU) durum = 'bekliyor'
    else durum = 'gonderilebilir'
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

export type IckSmsSecim = { eylemId: number; sicil: string }

/**
 * Koordinatörün seçtiği satırlara SMS gönderir. Seçimin geçerliliği sunucuda yeniden doğrulanır:
 * yalnızca "gonderilebilir" satırlar gider. Aynı kişiye birden çok eylem için tek SMS atılır.
 * Test modunda SMS test numarasına gider ve gönderildi kaydı tutulmaz.
 */
export async function ickSmsGonder(
  db: SupabaseClient,
  ad: (siciller: string[]) => Promise<Map<string, string>>,
  secim: IckSmsSecim[],
  aktor: { id: string; email: string | null },
): Promise<{ gonderilen: number; atlanan: number; hata?: string }> {
  if (!secim.length) return { gonderilen: 0, atlanan: 0, hata: 'Gönderilecek satır seçilmedi.' }

  const ayar = await fetchSmsAyar(db)
  if (!smsAyarHazirMi(ayar)) return { gonderilen: 0, atlanan: 0, hata: 'SMS ayarı hazır değil (İletişim Yönetimi → Tanımlar).' }
  const baslik = ickSmsBaslikCoz(ayar)
  if (!baslik.originator) return { gonderilen: 0, atlanan: 0, hata: baslik.hata }

  const test = ICK_SMS_TEST_MODU
  const testTel = test ? gsmNormalize(ICK_SMS_TEST_TELEFON) : null
  if (test && !testTel) return { gonderilen: 0, atlanan: 0, hata: 'Test telefon numarası geçersiz.' }

  const onizleme = await ickGonderimOnizleme(db, ad)
  const istenen = new Set(secim.map(s => `${s.eylemId}|${String(s.sicil).trim()}`))
  const uygun = onizleme.satirlar.filter(s => s.durum === 'gonderilebilir' && istenen.has(`${s.eylemId}|${s.sicil}`))
  const atlananSecim = istenen.size - uygun.length
  if (!uygun.length) return { gonderilen: 0, atlanan: atlananSecim, hata: 'Seçilen satırlar artık gönderilebilir durumda değil. Sayfayı yenileyin.' }

  const grup = new Map<string, { ad: string; tel: string; satirlar: typeof uygun }>()
  for (const s of uygun) {
    const g = grup.get(s.sicil) ?? { ad: s.ad, tel: s.telefon as string, satirlar: [] as typeof uygun }
    g.satirlar.push(s)
    grup.set(s.sicil, g)
  }

  const config = { ...smsAyarToConfig(ayar), originator: baslik.originator }
  let gonderilen = 0
  let atlanan = atlananSecim
  for (const [sicil, g] of grup) {
    const hedefTel = testTel ?? g.tel
    const metin = test ? `[Test: ${g.ad}] ${ICK_SMS_METNI}` : ICK_SMS_METNI
    const sonuc = await smsGonderTekMetin(config, metin, [hedefTel])
    await smsLogTekKayit(db, {
      actorId: aktor.id,
      actorEmail: aktor.email,
      aliciAd: g.ad,
      aliciSicil: sicil,
      telefon: hedefTel,
      mesaj: metin,
      originator: config.originator,
      baglam: test ? 'ick_hatirlatma_test' : 'ick_hatirlatma',
      sonuc,
    })
    if (!sonuc.ok) {
      atlanan += g.satirlar.length
      continue
    }
    if (!test) {
      await db.from('ick_hatirlatma').insert(g.satirlar.map(s => ({ eylem_id: s.eylemId, sicil_no: sicil, gun: s.gonderimGunu })))
    }
    gonderilen++
  }
  return { gonderilen, atlanan }
}
