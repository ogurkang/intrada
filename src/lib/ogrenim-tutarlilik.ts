import { ogrenimLisansOnlisansGrubuMu, yuksekLisansVeyaDoktoraMi } from '@/lib/kazanc-ogrenim-sec'
import { ogrenimYeriGoster } from '@/lib/ogrenim-yeri-goster'

/** Kazanç/öğrenim işaret × unvan tutarlılık (Faz 4). */

export type OgrenimTutarlilikTur =
  | 'teknisyen_kii_bos'
  | 'tekniker_teknik_bos'
  | 'yok_esleme_aday'

export type OgrenimTutarlilikSatir = {
  tur: OgrenimTutarlilikTur
  sicil_no: string
  ad_soyad: string
  unvan: string
  ogrenim_turu: string
  yer: string
  ogrenim_id: number
  aciklama: string
}

export const OGRENIM_TUTARLILIK_ETIKET: Record<OgrenimTutarlilikTur, string> = {
  teknisyen_kii_bos: 'Teknisyen + yüksek öğrenim, kadrosu ile ilgili boş',
  tekniker_teknik_bos: 'Tekniker + varsayılan, teknik öğrenim boş',
  yok_esleme_aday: 'Okul/bölüm var, YÖK program bağlantısı yok',
}

type OgrenimRow = {
  id: number
  sicil_no: string
  ogrenim_turu: string | null
  okul_adi: string | null
  bolum: string | null
  varsayilan: boolean | null
  kadrosu_ile_ilgili: boolean | null
  teknik_ogrenim: boolean | null
  yok_program_id: number | null
  yok_akademik_birim?: { adi?: string | null } | null
}

type KadroRow = {
  sicil_no: string
  unvan: string
}

function unvanTeknisyenMi(u: string): boolean {
  return /teknisyen/i.test(u) && !/tekniker/i.test(u)
}

function unvanTeknikerMi(u: string): boolean {
  return /tekniker/i.test(u)
}

function yuksekOgrenimMi(tur: string | null | undefined): boolean {
  return ogrenimLisansOnlisansGrubuMu(tur) || yuksekLisansVeyaDoktoraMi(tur)
}

/** Aktif kadrodaki unvan + öğrenim satırlarından tutarlılık listesi. */
export function ogrenimTutarlilikSatirlari(opts: {
  ogrenimler: OgrenimRow[]
  kadroBySicil: Map<string, KadroRow>
  adBySicil: Map<string, string>
}): OgrenimTutarlilikSatir[] {
  const out: OgrenimTutarlilikSatir[] = []
  for (const o of opts.ogrenimler) {
    const sicil = String(o.sicil_no ?? '').trim()
    if (!sicil) continue
    const kadro = opts.kadroBySicil.get(sicil)
    if (!kadro) continue
    const unvan = kadro.unvan
    const ad = opts.adBySicil.get(sicil) ?? '—'
    const yer = ogrenimYeriGoster({
      okul_adi: o.okul_adi,
      akademik_birim_adi: o.yok_akademik_birim?.adi ?? null,
      bolum: o.bolum,
    })
    const tur = o.ogrenim_turu ?? '—'

    if (o.varsayilan && unvanTeknisyenMi(unvan) && yuksekOgrenimMi(o.ogrenim_turu) && !o.kadrosu_ile_ilgili) {
      out.push({
        tur: 'teknisyen_kii_bos',
        sicil_no: sicil,
        ad_soyad: ad,
        unvan,
        ogrenim_turu: tur,
        yer,
        ogrenim_id: o.id,
        aciklama:
          'İnceleme: kadrosu ile ilgili boş — bilinçli (Bilgisayar İşletmeni yolu) veya eksik işaret olabilir.',
      })
    }

    if (o.varsayilan && unvanTeknikerMi(unvan) && !o.teknik_ogrenim) {
      out.push({
        tur: 'tekniker_teknik_bos',
        sicil_no: sicil,
        ad_soyad: ad,
        unvan,
        ogrenim_turu: tur,
        yer,
        ogrenim_id: o.id,
        aciklama: 'İnceleme: Tekniker unvanında varsayılan satırda teknik öğrenim işareti yok.',
      })
    }

    if (
      (String(o.okul_adi ?? '').trim() || String(o.bolum ?? '').trim()) &&
      o.yok_program_id == null &&
      yuksekOgrenimMi(o.ogrenim_turu)
    ) {
      out.push({
        tur: 'yok_esleme_aday',
        sicil_no: sicil,
        ad_soyad: ad,
        unvan,
        ogrenim_turu: tur,
        yer,
        ogrenim_id: o.id,
        aciklama: 'YÖK program FK yok; fuzzy eşleme / elle bağlama adayı.',
      })
    }
  }

  return out.sort((a, b) => {
    if (a.tur !== b.tur) return a.tur.localeCompare(b.tur, 'tr')
    return a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
  })
}
