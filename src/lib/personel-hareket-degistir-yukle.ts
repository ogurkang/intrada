import type { Tables } from '@/types/database'
import { yukleGidisAyrilisNedenleri } from '@/lib/hareket-tanim-gidis'
import { terfiKaydiBul } from '@/lib/terfi-kadro-esleme'
import { askerlikDurumuGoster } from '@/lib/askerlik-suresi'
import { toGgAayyyy } from '@/lib/tarih'

type KH = Tables<'kadro_hareketleri'>
type TH = Tables<'terfi_hareketleri'>
export type BosKadroSecenek = Pick<
  KH,
  | 'id'
  | 'kadro_sira_no'
  | 'kadro_derecesi'
  | 'kadro_unvan_id'
  | 'gorev_unvan_id'
  | 'kadro_unvani'
  | 'gorev_unvani'
  | 'kadro_mudurlugu'
  | 'gorev_mudurlugu'
  | 'statu'
  | 'durumu'
>

const BOS_KADRO_SELECT =
  'id, kadro_sira_no, kadro_derecesi, kadro_unvan_id, gorev_unvan_id, kadro_unvani, gorev_unvani, kadro_mudurlugu, gorev_mudurlugu, statu, durumu'

async function yukleBosKadrolar(
  supabase: Awaited<ReturnType<typeof import('@/lib/supabase/server').createClient>>,
): Promise<BosKadroSecenek[]> {
  const batchSize = 1000
  let from = 0
  const out: BosKadroSecenek[] = []

  while (true) {
    const to = from + batchSize - 1
    const { data, error } = await supabase
      .from('kadro_hareketleri')
      .select(BOS_KADRO_SELECT)
      .eq('statu', 'Memur')
      .eq('durumu', 'Boş')
      .order('kadro_sira_no', { ascending: true })
      .range(from, to)
    if (error) throw error

    const rows = (data ?? []) as BosKadroSecenek[]
    out.push(...rows)
    if (rows.length < batchSize) break
    from += batchSize
  }

  return out
}

export type PersonelHareketDegistirVeri = {
  personel: Tables<'calisan'> | null
  personeller: { sicil_no: string; ad_soyad: string }[]
  ogrenimDurumu: string | null
  seciliKadro: KH | null
  seciliKadroRol: 'asil' | 'vekil'
  bosKadrolar: BosKadroSecenek[]
  mudurlukler: string[]
  unvanlar: { id: number; ad: string; sinif: string | null }[]
  onaylayan: string
  yardimcilar: { sicil: string; ad: string }[]
  terfiSon: TH | null
  gostergeler: { derece: number; kademe: number; gosterge: number }[]
  ayrilisNedenleri: string[]
  sonHareketAyrilis: { tarih: string | null; nedeni: string | null }
  islemYapanAd: string
  ikMudurAd: string
  askerlikMetni: string
}

export async function yuklePersonelHareketDegistirVeri(
  supabase: Awaited<ReturnType<typeof import('@/lib/supabase/server').createClient>>,
  sicil_no: string | null,
  opts?: { yeniKayit?: boolean; hafif?: boolean; seciliKadroId?: number; seciliRol?: string },
): Promise<PersonelHareketDegistirVeri> {
  const yeniKayit = opts?.yeniKayit ?? false
  const hafif = opts?.hafif ?? false
  const sicil = sicil_no?.trim() ?? ''
  const seciliKadroId = opts?.seciliKadroId ?? NaN
  const seciliRol = String(opts?.seciliRol ?? '').trim().toLowerCase()

  const [
    personelRes,
    kadroRes,
    mudurlukRes,
    unvanRes,
    ogrenimRes,
    sonHareketRes,
    tumBosKadrolar,
    gostergeRes,
    personelListeRes,
  ] = await Promise.all([
    sicil
      ? supabase.from('calisan').select('*').eq('sicil_no', sicil).maybeSingle()
      : Promise.resolve({ data: null as Tables<'calisan'> | null }),
    sicil
      ? supabase
          .from('kadro_hareketleri')
          .select('*')
          .or(`asil.eq.${sicil},vekil.eq.${sicil}`)
          .is('ayrilis_tarihi', null)
          .eq('statu', 'Memur')
      : Promise.resolve({ data: [] as KH[] }),
    supabase.from('tanim_mudurluk').select('mudurluk_adi').eq('aktif', true).order('mudurluk_adi'),
    supabase.from('tanim_unvan').select('id, unvan_adi, sinif_adi').eq('aktif', true).order('sira_no'),
    sicil
      ? supabase
          .from('calisan_ogrenim')
          .select('ogrenim_turu, okul_adi, bolum, meslegi, mezuniyet_tarihi, mezuniyet_yili, varsayilan, kayit_zamani')
          .eq('sicil_no', sicil)
          .eq('aktif', true)
          .order('varsayilan', { ascending: false })
          .order('kayit_zamani', { ascending: false })
          .limit(1)
      : Promise.resolve({
          data: [] as {
            ogrenim_turu?: string | null
            okul_adi?: string | null
            bolum?: string | null
            meslegi?: string | null
            mezuniyet_tarihi?: string | null
            mezuniyet_yili?: number | null
            varsayilan?: boolean | null
          }[],
        }),
    sicil
      ? supabase
          .from('personel_hareketleri')
          .select('ayrilis_tarihi, ayrilis_nedeni')
          .eq('sicil_no', sicil)
          .order('kayit_zamani', { ascending: false })
          .limit(1)
      : Promise.resolve({ data: [] as { ayrilis_tarihi: string | null; ayrilis_nedeni: string | null }[] }),
    hafif ? Promise.resolve([] as BosKadroSecenek[]) : yukleBosKadrolar(supabase),
    supabase.from('tanim_gosterge').select('derece, kademe, gosterge').eq('aktif', true),
    supabase.from('calisan').select('sicil_no, ad_soyad').order('ad_soyad'),
  ])

  const personel = personelRes.data ?? null
  const kadrolar = (kadroRes.data ?? []) as KH[]
  const personeller = (personelListeRes.data ?? []) as { sicil_no: string; ad_soyad: string }[]
  const sonHareketRaw = ((sonHareketRes.data ?? [])[0] ?? null) as { ayrilis_tarihi: string | null; ayrilis_nedeni: string | null } | null

  const vekiller = kadrolar.filter(k => (k.vekil ?? '').trim() === sicil)
  const asiller = kadrolar.filter(k => (k.asil ?? '').trim() === sicil)
  const kadroListesi = [...vekiller, ...asiller]
  if (kadroListesi.length === 0) kadroListesi.push(...kadrolar)

  const seciliKadroHam =
    !yeniKayit && sicil
      ? ((Number.isFinite(seciliKadroId) && seciliKadroId > 0
          ? kadroListesi.find(k => {
              if (k.id !== seciliKadroId) return false
              if (seciliRol === 'vekil') return (k.vekil ?? '').trim() === sicil
              if (seciliRol === 'asil') return (k.asil ?? '').trim() === sicil
              return true
            })
          : undefined) ?? kadroListesi[0] ?? null)
      : null

  const terfiRol = seciliKadroHam
    ? (seciliRol === 'vekil' ? 'vekil' : 'asil')
    : null
  const terfiSon = sicil
    ? await terfiKaydiBul(supabase, sicil, {
        kadro_id: seciliKadroHam?.id ?? null,
        kadro_rol: terfiRol,
        kadro_sira_no: seciliKadroHam?.kadro_sira_no ?? null,
      })
    : null

  const bosKadrolar = tumBosKadrolar

  const mudurlukler = (mudurlukRes.data ?? []).map(m => m.mudurluk_adi).filter(Boolean)
  const unvanlar = (unvanRes.data ?? []).map(u => ({ id: u.id, ad: u.unvan_adi, sinif: u.sinif_adi })).filter(u => u.ad)

  const { data: baskanKadro } = await supabase
    .from('kadro_hareketleri')
    .select('asil')
    .ilike('kadro_unvani', '%Belediye Başkanı%')
    .is('ayrilis_tarihi', null)
    .limit(1)
    .maybeSingle()
  const { data: yardimciKadrolar } = await supabase
    .from('kadro_hareketleri')
    .select('asil')
    .ilike('kadro_unvani', '%Belediye Başkan Yardımcısı%')
    .is('ayrilis_tarihi', null)

  const baskanSicil = (baskanKadro as { asil?: string } | null)?.asil ?? ''
  const yardimciSiciller = [...new Set((yardimciKadrolar ?? []).map((y: { asil: string | null }) => (y.asil ?? '').trim()).filter(Boolean))]

  const { data: calisanAdlar } = await supabase
    .from('calisan')
    .select('sicil_no, ad_soyad')
    .in('sicil_no', [baskanSicil, ...yardimciSiciller].filter(Boolean))

  const adMap: Record<string, string> = {}
  ;(calisanAdlar ?? []).forEach((c: { sicil_no: string; ad_soyad: string | null }) => {
    adMap[c.sicil_no] = c.ad_soyad ?? c.sicil_no
  })

  const ogrenim = (ogrenimRes.data ?? [])[0] as {
    ogrenim_turu?: string | null
    okul_adi?: string | null
    bolum?: string | null
    meslegi?: string | null
    mezuniyet_tarihi?: string | null
    mezuniyet_yili?: number | null
    varsayilan?: boolean | null
  } | undefined
  const ogrenimParcalar: string[] = []
  if (ogrenim?.ogrenim_turu) ogrenimParcalar.push(String(ogrenim.ogrenim_turu))
  if (ogrenim?.okul_adi) ogrenimParcalar.push(String(ogrenim.okul_adi))
  if (ogrenim?.bolum) ogrenimParcalar.push(String(ogrenim.bolum))
  if (ogrenim?.meslegi) ogrenimParcalar.push(String(ogrenim.meslegi))
  const mezuniyet =
    ogrenim?.mezuniyet_tarihi
      ? toGgAayyyy(ogrenim.mezuniyet_tarihi)
      : ogrenim?.mezuniyet_yili
        ? `01.01.${ogrenim.mezuniyet_yili}`
        : ''
  if (mezuniyet) ogrenimParcalar.push(`Mezuniyet: ${mezuniyet}`)
  if (ogrenim?.varsayilan) ogrenimParcalar.push('(Varsayılan Öğrenim)')
  const ogrenimDurumu = ogrenimParcalar.length ? ogrenimParcalar.join(' — ') : null

  const ayrilisNedenleri = await yukleGidisAyrilisNedenleri(supabase)

  const {
    data: { user },
  } = await supabase.auth.getUser()
  let islemYapanAd = ''
  if (user?.id) {
    const { data: profil } = await supabase
      .from('app_profiles')
      .select('ad_soyad, sicil_no')
      .eq('id', user.id)
      .maybeSingle()
    islemYapanAd = String(profil?.ad_soyad ?? '').trim()
    if (!islemYapanAd && profil?.sicil_no) {
      const { data: c } = await supabase
        .from('calisan')
        .select('ad_soyad')
        .eq('sicil_no', profil.sicil_no)
        .maybeSingle()
      islemYapanAd = String(c?.ad_soyad ?? '').trim()
    }
  }

  const { data: ikMudurKadro } = await supabase
    .from('kadro_hareketleri')
    .select('asil, gorev_unvani, kadro_unvani')
    .is('ayrilis_tarihi', null)
    .or(
      'kadro_unvani.ilike.%İnsan Kaynakları ve Eğitim Müdürü%,gorev_unvani.ilike.%İnsan Kaynakları ve Eğitim Müdürü%,kadro_unvani.ilike.%İnsan Kaynakları%Müdür%,gorev_unvani.ilike.%İnsan Kaynakları%Müdür%',
    )
    .limit(5)
  let ikMudurAd = ''
  for (const row of ikMudurKadro ?? []) {
    const unvan = `${row.kadro_unvani ?? ''} ${row.gorev_unvani ?? ''}`
    if (/eğitim\s*müdür/i.test(unvan) || /insan\s*kaynakları.*müdür/i.test(unvan)) {
      const sic = String(row.asil ?? '').trim()
      if (!sic) continue
      const { data: c } = await supabase.from('calisan').select('ad_soyad').eq('sicil_no', sic).maybeSingle()
      ikMudurAd = String(c?.ad_soyad ?? '').trim()
      if (ikMudurAd) break
    }
  }

  const askerlikMetni = personel
    ? askerlikDurumuGoster(
        personel.askerlik_durumu,
        (personel as Tables<'calisan'>).askerlik_baslama_tarihi,
        (personel as Tables<'calisan'>).askerlik_terhis_tarihi,
      )
    : ''

  return {
    personel,
    personeller,
    ogrenimDurumu,
    seciliKadro: seciliKadroHam,
    seciliKadroRol: seciliRol === 'vekil' ? 'vekil' : 'asil',
    bosKadrolar,
    mudurlukler,
    unvanlar,
    onaylayan: adMap[baskanSicil] ?? baskanSicil,
    yardimcilar: yardimciSiciller.map(s => ({ sicil: s, ad: adMap[s] ?? s })),
    terfiSon,
    islemYapanAd,
    ikMudurAd,
    askerlikMetni,
    gostergeler: (gostergeRes.data ?? []) as { derece: number; kademe: number; gosterge: number }[],
    ayrilisNedenleri,
    sonHareketAyrilis: {
      tarih: sonHareketRaw?.ayrilis_tarihi ?? null,
      nedeni: sonHareketRaw?.ayrilis_nedeni ?? null,
    },
  }
}
