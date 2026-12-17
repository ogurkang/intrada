'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import ExcelJS from 'exceljs'
import { terfiSatirAnahtari, type KazancPuan, type TerfiEttirOnizlemeSatir, type TerfiKaynak } from '@/lib/terfi-ettir-hesap'
import { kazancOkMetni } from '@/lib/kazanc-vekil-mudur-fark'
import type { TeknisyenEkGostergeBaglam } from '@/lib/kazanc-teknisyen-ek-gosterge'
import { parseKidemYili, thKidemEksi5BandiMi, unvanSinifiThMi } from '@/lib/kazanc-yan-odeme'
import {
  buildHizmetBirlestirmeOnizleme,
  buildTerfiOgrenimOnizleme,
  kazancLookupFromEntries,
  ogrenimOlayEtiket,
  TERFI_OGRENIM_OLAY_SECENEKLERI,
  type TerfiOgrenimOlayTipi,
} from '@/lib/terfi-ogrenim-ettir'
import { terfiEttirKaydet, type TerfiEttirKayitSatir } from '@/app/(dashboard)/terfi/donem/actions'
import Modal from '@/components/ui/Modal'
import PersonelAramaSecim, { type PersonelAramaOge } from '@/components/bildirim/PersonelAramaSecim'

/** Tarihçe: önizleme ile aynı sütunlar, yalnızca terfi sonrası (gerçekleşen) değerler */
export type TerfiTarihceSatir = {
  id: number
  sicil_no: string
  islem_tarihi: string
  geri_alindi: boolean
  ad_soyad: string | null
  unvan_adi: string | null
  kadro_rolu: string | null
  kadro_derecesi: string | null
  ogrenim_turu: string | null
  kha_tarihi: string | null
  ekea_tarihi: string | null
  kidem_tarihi: string | null
  kidem_yili: string | null
  iyi_hal_terfi_tarihi: string | null
  dk_kha: string
  dk_ekea: string
  ek_gosterge: string
  ek_odeme: string
  oht: string
  yan_odeme: string
  sds: string
  durum: string
}

interface Props {
  donemId: number
  donemAdi: string
  terfiBas: string
  terfiBit: string
  initialRows: TerfiEttirOnizlemeSatir[]
  /** Dönem içinde terfi ettirilmiş kişilerin onceki→sonraki snapshot satırları */
  terfiEttirilenRows?: TerfiEttirOnizlemeSatir[]
  kaynaklar: TerfiKaynak[]
  kazancEntries: Array<{ key: string; puan: KazancPuan }>
  tanimOgList: { id: number; isim: string }[]
  teknisyenEkGosterge?: TeknisyenEkGostergeBaglam | null
  memurPersoneller: PersonelAramaOge[]
  islemLoglari: TerfiTarihceSatir[]
  onGeriAlTek: (donemId: number, logId: number, secenek?: { yenile?: boolean }) => Promise<{ hata?: string }>
  onGeriAlToplu: (donemId: number, logIds: number[]) => Promise<{ hata?: string; geriAlinan?: number }>
}

function fmt(iso: string) {
  try {
    return new Date(iso + 'T12:00:00').toLocaleDateString('tr-TR')
  } catch {
    return iso
  }
}

/** Liste önizlemesi (locale) */
function fmtTarih(iso: string | null | undefined) {
  if (iso == null || !String(iso).trim()) return '—'
  const d = String(iso).slice(0, 10)
  return fmt(d)
}

/** Excel: gg.aa.yyyy */
function fmtTarihGGAA(iso: string | null | undefined): string {
  if (iso == null || !String(iso).trim() || String(iso).trim() === '—') return '—'
  const s = String(iso).slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '—'
  const [y, m, d] = s.split('-')
  return `${d}.${m}.${y}`
}

function puanGoster(v: string | null | undefined) {
  return v ?? '—'
}

function durumExcelMetni(r: TerfiEttirOnizlemeSatir): string {
  const parcalar: string[] = []
  const ekle = (t: string) => {
    const s = t.trim()
    if (!s || s === '—') return
    if (parcalar.some(p => p.includes(s) || s.includes(p))) return
    parcalar.push(s)
  }
  ekle(String(r.durum ?? ''))
  if (r.ogrenim_terfi && r.ogrenim_olay) ekle(ogrenimOlayEtiket(r.ogrenim_olay))
  if (r.ogrenim_terfi && r.yeni_ogrenim_turu) ekle(`Öğrenim: ${r.yeni_ogrenim_turu}`)
  if (r.hizmet_birlestirme || String(r.th_hizmet_notu ?? '').includes('Hizmet Birleştirmesi')) {
    ekle('Hizmet Birleştirmesi Yapıldı')
  }
  return parcalar.join(' · ') || '—'
}

function durumHucreClass(durum: string, ogrenimTerfi?: boolean, hizmetBirlestirme?: boolean): string {
  if (hizmetBirlestirme) return 'bg-cyan-700 !text-white'
  if (ogrenimTerfi) return 'bg-purple-600 !text-white'
  if (durum.includes('Derece İlerledi')) return 'bg-green-100 text-green-800'
  if (durum.includes('Sadece Kademe')) return 'bg-slate-100 text-slate-700'
  if (durum.includes('Kıdem Yılı İlerledi')) return 'bg-blue-100 text-blue-700'
  if (durum.includes('TH Sınıfında 5 Yıl Geçti') || durum.includes('Sınıf Hizmet Süresi Arttı'))
    return 'bg-teal-100 text-teal-800'
  if (durum.includes('İyi Hal İlerlemesi')) return 'bg-indigo-100 text-indigo-700'
  if (durum.includes('Tavan')) return 'bg-amber-100 text-amber-900'
  if (durum.includes('Eğitim Sınırında')) return 'bg-red-100 text-red-800'
  return 'bg-slate-50 text-slate-600'
}

/** Kazanç tanımı bulunamayan satır için açıklama metni */
function kazancEksikAciklama(r: TerfiEttirOnizlemeSatir): string {
  const dereceler = r.kazanc_eksik_dereceler ?? []
  const derecePart = dereceler.length
    ? `${dereceler.join('. / ')}. derece`
    : 'ilerlediği derece'
  const ogrenim = r.yeni_ogrenim_turu ?? r.ogrenim_turu ?? 'öğrenim durumu'
  return (
    `${r.unvan_adi ?? 'Ünvan'} + ${ogrenim} için ${derecePart} kazanç bilgisi tanımlı değil. ` +
    'Ek gösterge, ek ödeme, ÖHT, yan ödeme ve SDS eski değerinde bırakıldı. ' +
    'Tanımlar › Kazanç Bilgileri ekranından tanımı girin veya değerleri elle düzeltin.'
  )
}

function durumExcelStyle(durum: string, ogrenimTerfi?: boolean, hizmetBirlestirme?: boolean): Partial<ExcelJS.Style> {
  if (hizmetBirlestirme)
    return { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0E7490' } }, font: { color: { argb: 'FFFFFFFF' }, bold: true } }
  if (ogrenimTerfi)
    return { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }, font: { color: { argb: 'FF9333EA' } } }
  if (durum.includes('Derece İlerledi'))
    return { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } }, font: { color: { argb: 'FF166534' } } }
  if (durum.includes('Sadece Kademe'))
    return { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } }, font: { color: { argb: 'FF334155' } } }
  if (durum.includes('Kıdem Yılı İlerledi'))
    return { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } }, font: { color: { argb: 'FF1D4ED8' } } }
  if (durum.includes('TH Sınıfında 5 Yıl Geçti') || durum.includes('Sınıf Hizmet Süresi Arttı'))
    return { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFCCFBF1' } }, font: { color: { argb: 'FF0F766E' } } }
  if (durum.includes('İyi Hal İlerlemesi'))
    return { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E7FF' } }, font: { color: { argb: 'FF4338CA' } } }
  if (durum.includes('Tavan'))
    return { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } }, font: { color: { argb: 'FF78350F' } } }
  if (durum.includes('Eğitim Sınırında'))
    return { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFE2E2' } }, font: { color: { argb: 'FF991B1B' } } }
  return { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }, font: { color: { argb: 'FF475569' } } }
}

function richOk(eski: string, yeni: string): ExcelJS.CellRichTextValue {
  return {
    richText: [
      { text: `${eski} → ` },
      { font: { bold: true }, text: yeni },
    ],
  }
}

function satirKey(r: TerfiEttirOnizlemeSatir): string {
  return r.satir_id || terfiSatirAnahtari(r.sicil_no, r.terfi_id, r.kadro_rolu)
}

const PAYLASILAN_ALANLAR = new Set<keyof TerfiEttirOnizlemeSatir['payload']>([
  'kha_derece',
  'kha_kademe',
  'kha_tarihi',
  'ekea_derece',
  'ekea_kademe',
  'ekea_tarihi',
  'kidem_tarihi',
  'kidem_yili',
  'iyi_hal_terfi_tarihi',
])

function alanMetni(a: string | null | undefined, b: string | null | undefined): boolean {
  return String(a ?? '').trim() === String(b ?? '').trim()
}

function asilKariyeriniVekileYansit(rows: TerfiEttirOnizlemeSatir[]): TerfiEttirOnizlemeSatir[] {
  const asilBySicil = new Map<string, TerfiEttirOnizlemeSatir>()
  for (const r of rows) {
    if (r.kadro_rolu === 'Asil') asilBySicil.set(r.sicil_no, r)
  }
  if (!asilBySicil.size) return rows
  return rows.map(r => {
    if (r.kadro_rolu === 'Asil' || r.ogrenim_terfi) return r
    const asil = asilBySicil.get(r.sicil_no)
    if (!asil) return r
    const payload = { ...r.payload }
    for (const alan of PAYLASILAN_ALANLAR) payload[alan] = asil.payload[alan]
    return {
      ...r,
      payload,
      dk_kha_eski: asil.dk_kha_eski,
      dk_kha_yeni: asil.dk_kha_yeni,
      dk_ekea_eski: asil.dk_ekea_eski,
      dk_ekea_yeni: asil.dk_ekea_yeni,
      kha_tarihi: asil.kha_tarihi,
      ekea_tarihi: asil.ekea_tarihi,
      kidem_tarihi_eski: asil.kidem_tarihi_eski,
      kidem_tarihi_yeni: asil.kidem_tarihi_yeni,
      iyi_hal_tarihi_eski: asil.iyi_hal_tarihi_eski,
      iyi_hal_tarihi_yeni: asil.iyi_hal_tarihi_yeni,
      kidem_yili_eski: asil.kidem_yili_eski,
      kidem_yili_yeni: asil.kidem_yili_yeni,
      durum: asil.durum,
    }
  })
}

function alanUygula(
  row: TerfiEttirOnizlemeSatir,
  alan: keyof TerfiEttirOnizlemeSatir['payload'],
  deger: string,
): TerfiEttirOnizlemeSatir {
  const p = { ...row.payload, [alan]: deger || null }
  if (alan === 'kidem_yili' && unvanSinifiThMi(row.unvan_sinif) && !row.th_hizmet_baslangic) {
    const secilen = thKidemEksi5BandiMi(parseKidemYili(p.kidem_yili))
      ? p.yan_odeme_eksi5
      : row.tanim_yan_odeme_arti5
    if (String(secilen ?? '').trim()) p.yan_odeme = secilen
  }
  return {
    ...row,
    dk_kha_yeni: `${p.kha_derece}/${p.kha_kademe}`,
    dk_ekea_yeni: `${p.ekea_derece}/${p.ekea_kademe}`,
    ek_gosterge_yeni: puanGoster(p.ek_gosterge),
    ek_odeme_yeni: puanGoster(p.ek_odeme),
    oht_yeni: puanGoster(p.oht),
    yan_odeme_yeni: puanGoster(p.yan_odeme),
    yan_odeme_eksi5_yeni: puanGoster(p.yan_odeme_eksi5),
    sds_yeni: puanGoster(p.sds_orani),
    payload: p,
  }
}

export default function TerfiEttirClient({
  donemId,
  donemAdi,
  terfiBas,
  terfiBit,
  initialRows,
  terfiEttirilenRows = [],
  kaynaklar,
  kazancEntries,
  tanimOgList,
  teknisyenEkGosterge,
  memurPersoneller,
  islemLoglari,
  onGeriAlTek,
}: Props) {
  const router = useRouter()
  const [satirlar, setSatirlar] = useState<TerfiEttirOnizlemeSatir[]>(() => asilKariyeriniVekileYansit(initialRows))
  const [secili, setSecili] = useState<Record<string, boolean>>({})
  const [seciliGeriAl, setSeciliGeriAl] = useState<Record<number, boolean>>({})
  const [hata, setHata] = useState<string | null>(null)
  const [basari, setBasari] = useState<string | null>(null)
  const [ilerleme, setIlerleme] = useState<{ baslik: string; yapilan: number; toplam: number } | null>(null)
  const [ogrenimModalAcik, setOgrenimModalAcik] = useState(false)
  const [ogrenimSeciliSicil, setOgrenimSeciliSicil] = useState('')
  const [ogrenimModalHata, setOgrenimModalHata] = useState<string | null>(null)
  const [hizmetModalAcik, setHizmetModalAcik] = useState(false)
  const [hizmetSeciliSicil, setHizmetSeciliSicil] = useState('')
  const [hizmetModalHata, setHizmetModalHata] = useState<string | null>(null)
  const [excelUyariAcik, setExcelUyariAcik] = useState(false)
  const mesgul = ilerleme != null
  /**
   * Excel, en az bir Terfi Ettir (geri alınmamış) kaydı varken görünür.
   * Tüm terfiler geri alınırsa kaybolur. Bekleyen satır varken tıklanınca uyarı çıkar.
   */
  const excelGorunur = terfiEttirilenRows.length > 0
  const excelIndirilebilir = excelGorunur && satirlar.length === 0
  const satirImza = initialRows
    .map(r => `${r.terfi_id ?? ''}|${r.payload.kha_tarihi}|${r.payload.kidem_tarihi}|${r.payload.iyi_hal_terfi_tarihi}|${r.dk_kha_yeni}|${r.durum}`)
    .join(';')
  useEffect(() => {
    setSatirlar(asilKariyeriniVekileYansit(initialRows))
    // Sunucu verisi değişince tablo yenilensin; imza aynı kaldıkça elle düzeltme silinmesin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [satirImza])

  const kaynakBySicil = useMemo(() => {
    const m = new Map<string, TerfiKaynak>()
    for (const k of kaynaklar) {
      if (!m.has(k.sicil_no) || k.kadro_rolu === 'Asil') m.set(k.sicil_no, k)
    }
    return m
  }, [kaynaklar])
  const kazancLookup = useMemo(() => kazancLookupFromEntries(kazancEntries), [kazancEntries])

  const kazancEksikSatirlar = useMemo(() => satirlar.filter(r => r.kazanc_tanimi_eksik), [satirlar])

  const tumSecili = useMemo(() => {
    if (!satirlar.length) return false
    return satirlar.every((r) => secili[satirKey(r)])
  }, [satirlar, secili])

  function toggleHepsi() {
    const next = !tumSecili
    const m: Record<string, boolean> = {}
    for (const r of satirlar) m[satirKey(r)] = next
    setSecili(m)
  }

  function toggleOne(key: string) {
    const row = satirlar.find(r => satirKey(r) === key)
    if (!row) return
    const next = !secili[key]
    setSecili((prev) => {
      const m = { ...prev }
      for (const r of satirlar) {
        if (r.sicil_no === row.sicil_no) m[satirKey(r)] = next
      }
      return m
    })
  }

  const aktifLogBySicil = useMemo(() => {
    const m: Record<string, number> = {}
    for (const l of islemLoglari) {
      if (!l.geri_alindi && m[l.sicil_no] == null) m[l.sicil_no] = l.id
    }
    return m
  }, [islemLoglari])

  function guncelle(key: string, alan: keyof TerfiEttirOnizlemeSatir['payload'], deger: string) {
    setSatirlar((prev) => {
      const kaynak = prev.find(row => satirKey(row) === key)
      if (!kaynak) return prev
      const eski = kaynak.payload[alan]
      const paylas = PAYLASILAN_ALANLAR.has(alan)
      return prev.map((row) => {
        if (satirKey(row) === key) return alanUygula(row, alan, deger)
        if (!paylas || row.sicil_no !== kaynak.sicil_no || row.kadro_rolu === 'Asil') return row
        if (kaynak.kadro_rolu === 'Asil' || alanMetni(row.payload[alan], eski)) return alanUygula(row, alan, deger)
        return row
      })
    })
  }

  const gruplar = useMemo(() => {
    const out: { sicil: string; satirlar: TerfiEttirOnizlemeSatir[] }[] = []
    for (const r of satirlar) {
      const son = out[out.length - 1]
      if (son && son.sicil === r.sicil_no) son.satirlar.push(r)
      else out.push({ sicil: r.sicil_no, satirlar: [r] })
    }
    return out
  }, [satirlar])

  /** Dönemde olup olmadığına bakılmadan tüm memurlar seçilebilir (2B: listede olsa da yeni satır). */
  const ogrenimAdayPersoneller = memurPersoneller

  const geriAlinabilirLoglar = useMemo(
    () => islemLoglari.filter(l => !l.geri_alindi),
    [islemLoglari],
  )

  const tumGeriAlSecili = useMemo(() => {
    if (!geriAlinabilirLoglar.length) return false
    return geriAlinabilirLoglar.every(l => seciliGeriAl[l.id])
  }, [geriAlinabilirLoglar, seciliGeriAl])

  function toggleGeriAlHepsi() {
    const next = !tumGeriAlSecili
    setSeciliGeriAl(prev => {
      const m = { ...prev }
      for (const l of geriAlinabilirLoglar) m[l.id] = next
      return m
    })
  }

  function ogrenimOlayDegistir(satirId: string, olay: TerfiOgrenimOlayTipi) {
    const mevcut = satirlar.find(r => (r.satir_id ?? satirKey(r)) === satirId)
    if (!mevcut) return
    const kaynak = kaynakBySicil.get(mevcut.sicil_no)
    if (!kaynak) return
    const yeni = buildTerfiOgrenimOnizleme({ kaynak, olay, kazancLookup, tanimOgList, teknisyenEkGosterge })
    if (!yeni) return
    yeni.satir_id = satirId
    setSatirlar(prev => prev.map(r => ((r.satir_id ?? satirKey(r)) === satirId ? yeni : r)))
  }

  function ogrenimListeyeEkle() {
    setOgrenimModalHata(null)
    if (!ogrenimSeciliSicil) {
      setOgrenimModalHata('Lütfen bir personel seçin.')
      return
    }
    const kaynak = kaynakBySicil.get(ogrenimSeciliSicil)
    if (!kaynak?.terfi_id) {
      setOgrenimModalHata('Seçilen personelin terfi kaydı bulunamadı.')
      return
    }
    const yeni = buildTerfiOgrenimOnizleme({
      kaynak,
      olay: 'hazirlik',
      kazancLookup,
      tanimOgList,
      teknisyenEkGosterge,
    })
    if (!yeni) {
      setOgrenimModalHata('Önizleme oluşturulamadı (derece/kademe bilgisi eksik olabilir).')
      return
    }
    setSatirlar(prev => [...prev, yeni].sort((a, b) =>
      a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true }),
    ))
    setSecili(prev => ({ ...prev, [ogrenimSeciliSicil]: true }))
    setOgrenimModalAcik(false)
    setOgrenimSeciliSicil('')
    setBasari(`${yeni.ad_soyad ?? yeni.sicil_no} öğrenim terfi listesine eklendi.`)
  }

  function ogrenimModalKapat() {
    setOgrenimModalAcik(false)
    setOgrenimSeciliSicil('')
    setOgrenimModalHata(null)
  }

  function hizmetListeyeEkle() {
    setHizmetModalHata(null)
    if (!hizmetSeciliSicil) {
      setHizmetModalHata('Lütfen bir personel seçin.')
      return
    }
    const kaynak = kaynakBySicil.get(hizmetSeciliSicil)
    if (!kaynak?.terfi_id) {
      setHizmetModalHata('Seçilen personelin terfi kaydı bulunamadı.')
      return
    }
    const yeni = buildHizmetBirlestirmeOnizleme(kaynak)
    if (!yeni) {
      setHizmetModalHata('Önizleme oluşturulamadı (derece/kademe bilgisi eksik olabilir).')
      return
    }
    setSatirlar(prev => [...prev, yeni].sort((a, b) =>
      a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true }),
    ))
    setSecili(prev => ({ ...prev, [hizmetSeciliSicil]: true }))
    setHizmetModalAcik(false)
    setHizmetSeciliSicil('')
    setBasari(`${yeni.ad_soyad ?? yeni.sicil_no} hizmet birleştirme ile listeye eklendi.`)
  }

  function hizmetModalKapat() {
    setHizmetModalAcik(false)
    setHizmetSeciliSicil('')
    setHizmetModalHata(null)
  }

  function ogrenimListedenCikar(satirId: string) {
    setSatirlar(prev => {
      const next = prev.filter(r => (r.satir_id ?? satirKey(r)) !== satirId)
      const kalanSiciller = new Set(next.map(r => r.sicil_no))
      setSecili(s => {
        const m = { ...s }
        for (const k of Object.keys(m)) {
          if (!kalanSiciller.has(k)) delete m[k]
        }
        return m
      })
      return next
    })
  }

  async function excelIndir() {
    if (!excelIndirilebilir) {
      setExcelUyariAcik(true)
      return
    }
    // Yalnızca bu dönemde terfi ettirilmiş (geri alınmamış) satırlar
    const tumSatirlar = [...terfiEttirilenRows].sort((a, b) =>
      a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true }),
    )

    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet('Çalışanlar', {
      views: [{ showGridLines: true }],
    })
    ws.pageSetup = {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      paperSize: 9, // A4
      horizontalCentered: true,
      margins: {
        left: 1,
        right: 1,
        top: 1,
        bottom: 1,
        header: 1,
        footer: 1,
      },
    }

    const headers = [
      'Sıra No',
      'Sicil',
      'Ad Soyad',
      'Öğrenim',
      'Ünvan',
      'Kadro derecesi',
      'KHA D/K (eski → yeni)',
      'KHA tarihi (eski → yeni)',
      'EKEA D/K (eski → yeni)',
      'EKEA tarihi (eski → yeni)',
      'Kıdem yılı (eski → yeni)',
      'Kıdem tarihi (eski → yeni)',
      'İyi Hal terfi tarihi (eski → yeni)',
      'Ek Gösterge (eski → yeni)',
      'Ek Ödeme (eski → yeni)',
      'ÖHT (eski → yeni)',
      'Yan Ödeme (eski → yeni)',
      'SDS (eski → yeni)',
      'Durum / Uyarı',
    ]
    const colCount = headers.length
    const titleStyle: Partial<ExcelJS.Style> = {
      alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
      font: { bold: true, size: 12 },
    }

    ws.mergeCells(1, 1, 1, colCount)
    ws.getCell(1, 1).value = 'T.C. ADAPAZARI BELEDİYESİ'
    ws.getCell(1, 1).style = titleStyle

    ws.mergeCells(2, 1, 2, colCount)
    ws.getCell(2, 1).value = 'İnsan Kaynakları ve Eğitim Müdürlüğü'
    ws.getCell(2, 1).style = titleStyle

    ws.mergeCells(3, 1, 3, colCount)
    ws.getCell(3, 1).value = `${donemAdi} — Terfi Durumu`
    ws.getCell(3, 1).style = titleStyle

    ws.mergeCells(4, 1, 4, colCount)
    ws.getCell(4, 1).value = `Terfi dönemi: ${fmt(terfiBas)} — ${fmt(terfiBit)}  ·  Maaş dönemi: ${fmt(terfiBas)} — ${fmt(terfiBit)}`
    ws.getCell(4, 1).style = {
      alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
      font: { size: 11 },
    }

    const headerRow = ws.getRow(5)
    headers.forEach((h, i) => {
      const c = headerRow.getCell(i + 1)
      c.value = h
      c.style = {
        font: { bold: true },
        alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
        fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } },
        border: {
          top: { style: 'thin' },
          bottom: { style: 'thin' },
          left: { style: 'thin' },
          right: { style: 'thin' },
        },
      }
    })
    headerRow.height = 60

    tumSatirlar.forEach((r, idx) => {
      const row = ws.getRow(6 + idx)
      const khaEski = fmtTarihGGAA(r.kha_tarihi)
      const khaYeni = fmtTarihGGAA(r.payload.kha_tarihi)
      const ekeaEski = fmtTarihGGAA(r.ekea_tarihi)
      const ekeaYeni = fmtTarihGGAA(r.payload.ekea_tarihi)
      const kidemEski = fmtTarihGGAA(r.kidem_tarihi_eski === '—' ? null : r.kidem_tarihi_eski)
      const kidemYeni = fmtTarihGGAA(r.kidem_tarihi_yeni === '—' ? null : r.kidem_tarihi_yeni)
      const iyiHalEski = fmtTarihGGAA(r.iyi_hal_tarihi_eski === '—' ? null : r.iyi_hal_tarihi_eski)
      const iyiHalYeni = fmtTarihGGAA(r.iyi_hal_tarihi_yeni === '—' ? null : r.iyi_hal_tarihi_yeni)

      const cells: { v: number | string | ExcelJS.CellRichTextValue; style?: Partial<ExcelJS.Style> }[] = [
        { v: idx + 1 },
        { v: r.sicil_no },
        { v: r.ad_soyad ?? '' },
        { v: r.ogrenim_turu ?? '' },
        { v: r.kadro_rolu ? `${r.unvan_adi ?? ''} (${r.kadro_rolu})` : (r.unvan_adi ?? '') },
        { v: r.kadro_derecesi ?? '' },
        { v: richOk(r.dk_kha_eski, r.dk_kha_yeni) },
        { v: richOk(khaEski, khaYeni) },
        { v: richOk(r.dk_ekea_eski, r.dk_ekea_yeni) },
        { v: richOk(ekeaEski, ekeaYeni) },
        { v: richOk(String(r.kidem_yili_eski), String(r.kidem_yili_yeni)) },
        { v: richOk(kidemEski, kidemYeni) },
        { v: richOk(iyiHalEski, iyiHalYeni) },
        { v: richOk(r.ek_gosterge_eski, r.ek_gosterge_yeni) },
        { v: richOk(r.ek_odeme_eski, r.ek_odeme_yeni) },
        { v: richOk(r.oht_eski, r.oht_yeni) },
        { v: richOk(r.yan_odeme_eski, puanGoster(r.payload.yan_odeme)) },
        { v: richOk(r.sds_eski, r.sds_yeni) },
        {
          v: durumExcelMetni(r),
          style: durumExcelStyle(r.durum, r.ogrenim_terfi, r.hizmet_birlestirme),
        },
      ]

      const centerCols = new Set([1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19])
      cells.forEach((cell, i) => {
        const c = row.getCell(i + 1)
        c.value = cell.v
        c.style = {
          alignment: {
            vertical: 'middle',
            wrapText: true,
            ...(centerCols.has(i + 1) ? { horizontal: 'center' as const } : {}),
          },
          border: {
            top: { style: 'thin' },
            bottom: { style: 'thin' },
            left: { style: 'thin' },
            right: { style: 'thin' },
          },
          ...cell.style,
        }
      })
    })

    const excelWidth = (w: number) => Number((w + 0.71).toFixed(2))
    const colWidths: Record<number, number> = {
      1: excelWidth(5),   // A
      2: excelWidth(5),   // B
      3: 22,              // C
      4: excelWidth(8),   // D
      5: excelWidth(10),  // E
      6: excelWidth(8),   // F
      7: excelWidth(8),   // G
      8: excelWidth(12),  // H
      9: excelWidth(8),   // I
      10: excelWidth(12), // J
      11: excelWidth(8),  // K
      12: excelWidth(12), // L kıdem tarihi
      13: excelWidth(14), // M iyi hal tarihi
      14: excelWidth(9),  // N ek gösterge
      15: excelWidth(8),  // O ek ödeme
      16: excelWidth(8),  // P ÖHT
      17: excelWidth(10), // Q Yan Ödeme
      18: excelWidth(8),  // R SDS
      19: excelWidth(18), // S durum
    }
    for (let i = 1; i <= colCount; i++) {
      ws.getColumn(i).width = colWidths[i] ?? 12
    }
    const centerCols = [1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]
    for (const colIdx of centerCols) {
      ws.getColumn(colIdx).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
    }

    const buf = await wb.xlsx.writeBuffer()
    const blob = new Blob([buf], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `terfi-ettir-donem-${donemId}.xlsx`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function adimAdim<T>(
    baslik: string,
    adimlar: T[],
    calistir: (adim: T, sonMu: boolean) => Promise<{ hata?: string }>,
  ): Promise<boolean> {
    setIlerleme({ baslik, yapilan: 0, toplam: adimlar.length })
    for (let i = 0; i < adimlar.length; i++) {
      const res = await calistir(adimlar[i], i === adimlar.length - 1)
      if (res.hata) {
        setHata(res.hata)
        setIlerleme({ baslik, yapilan: i, toplam: adimlar.length })
        await router.refresh()
        setIlerleme(null)
        return false
      }
      setIlerleme({ baslik, yapilan: i + 1, toplam: adimlar.length })
    }
    await router.refresh()
    setIlerleme(null)
    return true
  }

  async function terfiEttirUygula() {
    if (mesgul) return
    setHata(null)
    setBasari(null)
    const yazilacak = satirlar.filter((r) => secili[satirKey(r)] && r.terfi_id != null)
    if (!yazilacak.length) {
      setHata('Önce tabloda kaydedilecek satırları işaretleyin (terfi kaydı olan siciller).')
      return
    }
    const payload: TerfiEttirKayitSatir[] = yazilacak.map((r) => ({
      terfi_id: r.terfi_id!,
      sicil_no: r.sicil_no,
      ...r.payload,
      ogrenim_terfi: r.ogrenim_terfi,
      ogrenim_olay: r.ogrenim_olay,
      yeni_ogrenim_turu: r.yeni_ogrenim_turu,
      th_hizmet_notu: r.th_hizmet_notu ?? null,
    }))
    const oldu = await adimAdim('Terfi ettiriliyor', payload, (satir, sonMu) =>
      terfiEttirKaydet(donemId, [satir], { yenile: sonMu }),
    )
    if (oldu) {
      setBasari(`${payload.length} kayıt terfi ettirildi.`)
      setSecili({})
    }
  }

  async function handleGeriAlTek(logId: number) {
    if (mesgul) return
    if (!confirm('Bu terfi işlemi geri alınacak. Onaylıyor musunuz?')) return
    setHata(null)
    setBasari(null)
    const oldu = await adimAdim('Terfi geri alınıyor', [logId], (id, sonMu) =>
      onGeriAlTek(donemId, id, { yenile: sonMu }),
    )
    if (oldu) setBasari('Terfi kaydı geri alındı.')
  }

  async function handleGeriAlToplu() {
    if (mesgul) return
    const logIds = Object.entries(seciliGeriAl)
      .filter(([, v]) => v)
      .map(([k]) => Number(k))
      .filter((x) => Number.isFinite(x))
    if (!logIds.length) {
      setHata('Önce tarihçe listesinden geri alınacak kayıtları seçin.')
      return
    }
    if (!confirm(`${logIds.length} terfi kaydı geri alınacak. Onaylıyor musunuz?`)) return
    setHata(null)
    setBasari(null)
    const oldu = await adimAdim('Terfi geri alınıyor', logIds, (id, sonMu) =>
      onGeriAlTek(donemId, id, { yenile: sonMu }),
    )
    if (oldu) {
      setBasari(`${logIds.length} kayıt geri alındı.`)
      setSeciliGeriAl({})
    }
  }

  const yuzde = ilerleme && ilerleme.toplam > 0
    ? Math.round((ilerleme.yapilan / ilerleme.toplam) * 100)
    : 0

  return (
    <div className="mt-8">
      {ilerleme ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
            <p className="text-sm font-medium text-slate-800">{ilerleme.baslik}</p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full bg-slate-800 transition-all duration-300" style={{ width: `${yuzde}%` }} />
            </div>
            <p className="mt-3 text-center text-lg font-semibold tabular-nums text-slate-800">%{yuzde}</p>
            <p className="mt-1 text-center text-xs text-slate-500">
              {ilerleme.yapilan} / {ilerleme.toplam} adım
            </p>
          </div>
        </div>
      ) : null}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">Terfi Ettir — Önizleme</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            {donemAdi} · Terfi tarih penceresi: {fmt(terfiBas)} — {fmt(terfiBit)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {excelGorunur ? (
            <button
              type="button"
              onClick={() => void excelIndir()}
              className={`text-sm font-medium border px-4 py-2 rounded-lg shadow-sm ${
                excelIndirilebilir
                  ? 'border-slate-300 bg-white hover:bg-slate-50'
                  : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
              }`}>
              Excel indir
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setOgrenimModalHata(null)
              setOgrenimSeciliSicil('')
              setOgrenimModalAcik(true)
            }}
            className="text-sm font-medium border border-purple-300 bg-purple-50 text-purple-800 px-4 py-2 rounded-lg hover:bg-purple-100 shadow-sm">
            Öğrenim
          </button>
          <button
            type="button"
            onClick={() => {
              setHizmetModalHata(null)
              setHizmetSeciliSicil('')
              setHizmetModalAcik(true)
            }}
            className="text-sm font-medium border border-cyan-300 bg-cyan-50 text-cyan-900 px-4 py-2 rounded-lg hover:bg-cyan-100 shadow-sm">
            Hizmet Birleştirme
          </button>
          <button
            type="button"
            onClick={terfiEttirUygula}
            disabled={mesgul}
            className="text-sm font-medium text-white bg-slate-800 px-4 py-2 rounded-lg hover:bg-slate-700 disabled:opacity-50 shadow-sm">
            Terfi Ettir
          </button>
        </div>
      </div>

      <p className="text-xs text-slate-500 mb-4">
        Aynı personelin asıl ve vekil kadroları tek blokta durur. Vekilin derece, kademe ve tarihleri asıl kaydı izler ve “Asıl ile aynı” yazar. Vekilde yalnızca ünvana özel kazanç alanları ayrı durur.
        Seçip <strong>Terfi Ettir</strong> dediğinizde her kadro kaydı kendi terfi satırına yazılır. Aylıksız izindeki personel bu listeden çıkarılmaz.
      </p>

      {hata && <p className="text-sm text-red-600 bg-red-50 border border-red-100 px-3 py-2 rounded-lg mb-4">{hata}</p>}
      {basari && (
        <p className="text-sm text-green-700 bg-green-50 border border-green-100 px-3 py-2 rounded-lg mb-4">{basari}</p>
      )}

      {kazancEksikSatirlar.length > 0 && (
        <div className="text-sm text-amber-900 bg-amber-50 border border-amber-200 px-3 py-2 rounded-lg mb-4">
          <strong>{kazancEksikSatirlar.length} satırda</strong> derece ilerlediği halde ünvan + öğrenim + derece için
          kazanç bilgisi tanımı bulunamadı. Bu satırlarda ek gösterge, ek ödeme, ÖHT, yan ödeme ve SDS{' '}
          <strong>eski değerinde bırakıldı</strong>. Tanımlar › Kazanç Bilgileri ekranından eksik tanımları girip
          sayfayı yenileyin ya da değerleri aşağıdan elle düzeltin.
          <span className="block mt-1 text-xs">
            Etkilenen:{' '}
            {kazancEksikSatirlar
              .map(r => `${r.sicil_no} ${r.ad_soyad ?? ''}`.trim())
              .join(' · ')}
          </span>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-sm">
        <table className="w-full text-sm min-w-[1580px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-left">
              <th className="px-2 py-3 w-10" title="Seç">
                <input type="checkbox" checked={tumSecili} onChange={toggleHepsi} title="Tümünü seç" />
              </th>
              <th className="px-2 py-3 w-11 font-semibold text-slate-600 text-center">Sıra</th>
              <th className="px-2 py-3 font-semibold text-slate-600 min-w-[9rem]">Sicil — Ad Soyad</th>
              <th className="px-2 py-3 font-semibold text-slate-600 min-w-[7rem]">Ünvan</th>
              <th className="px-2 py-3 font-semibold text-slate-600 whitespace-nowrap">Kadro derecesi</th>
              <th className="px-2 py-3 font-semibold text-slate-600 min-w-[8rem]">Terfi tarihleri</th>
              <th className="px-2 py-3 font-semibold text-slate-600 whitespace-nowrap">Kıdem yılı</th>
              <th className="px-2 py-3 font-semibold text-slate-600 whitespace-nowrap">İyi Hal terfi tarihi</th>
              <th className="px-2 py-3 font-semibold text-slate-600">KHA D/K</th>
              <th className="px-2 py-3 font-semibold text-slate-600">EKEA D/K</th>
              <th className="px-2 py-3 font-semibold text-slate-600">Ek Gösterge</th>
              <th className="px-2 py-3 font-semibold text-slate-600">Ek Ödeme</th>
              <th className="px-2 py-3 font-semibold text-slate-600">ÖHT</th>
              <th className="px-2 py-3 font-semibold text-slate-600">Yan Ödeme</th>
              <th className="px-2 py-3 font-semibold text-slate-600">SDS</th>
              <th className="px-2 py-3 font-semibold text-slate-600">Durum / Uyarı</th>
              <th className="px-2 py-3 font-semibold text-slate-600 text-center">İşlem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {satirlar.length === 0 && (
              <tr>
                <td colSpan={17} className="px-4 py-12 text-center text-slate-400">
                  Bu dönem penceresinde terfi tarihi (KHA/EKEA) bulunan memur yok.
                </td>
              </tr>
            )}
            {gruplar.map((g, gi) => {
              const anchor = g.satirlar.find(r => r.kadro_rolu === 'Asil') ?? g.satirlar[0]
              const sirali = [anchor, ...g.satirlar.filter(r => satirKey(r) !== satirKey(anchor))]
              return sirali.map((r) => {
              const ozet = sirali.length > 1 && satirKey(r) !== satirKey(anchor)
              const ilk = satirKey(r) === satirKey(anchor)
              const ayniKha = !ozet || (alanMetni(r.payload.kha_derece, anchor.payload.kha_derece) && alanMetni(r.payload.kha_kademe, anchor.payload.kha_kademe))
              const ayniEkea = !ozet || (alanMetni(r.payload.ekea_derece, anchor.payload.ekea_derece) && alanMetni(r.payload.ekea_kademe, anchor.payload.ekea_kademe))
              const ayniTarih = !ozet || (
                alanMetni(r.payload.kha_tarihi, anchor.payload.kha_tarihi)
                && alanMetni(r.payload.ekea_tarihi, anchor.payload.ekea_tarihi)
                && alanMetni(r.payload.kidem_tarihi, anchor.payload.kidem_tarihi)
              )
              const ayniKidem = !ozet || alanMetni(r.payload.kidem_yili, anchor.payload.kidem_yili)
              const ayniIyiHal = !ozet || alanMetni(r.payload.iyi_hal_terfi_tarihi, anchor.payload.iyi_hal_terfi_tarihi)
              const ayniDurum = !ozet || r.durum === anchor.durum
              const ayniYazi = anchor.kadro_rolu === 'Asil' ? 'Asıl ile aynı' : 'Aynı'
              return (
              <tr key={satirKey(r)} className={ozet ? 'bg-amber-50/60' : 'hover:bg-slate-50/80'}>
                {ilk ? (
                <td className="px-2 py-2 align-top" rowSpan={sirali.length}>
                  <input
                    type="checkbox"
                    checked={sirali.every(s => secili[satirKey(s)])}
                    onChange={() => toggleOne(satirKey(anchor))}
                    disabled={sirali.every(s => s.terfi_id == null)}
                  />
                </td>
                ) : null}
                {ilk ? (
                <td className="px-2 py-2 align-top text-center text-slate-600 tabular-nums" rowSpan={sirali.length}>{gi + 1}</td>
                ) : null}
                {ilk ? (
                <td className="px-2 py-2 align-top" rowSpan={sirali.length}>
                  <span className="font-mono text-xs text-slate-500">{r.sicil_no}</span>
                  <br />
                  <span className="font-medium text-slate-800">{r.ad_soyad}</span>
                  {sirali.length > 1 ? (
                    <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                      {sirali.some(s => s.kadro_rolu === 'Asil')
                        ? `Asıl ve ${sirali.filter(s => s.kadro_rolu === 'Vekil').length} vekil kadro`
                        : `${sirali.length} kadro`}
                    </p>
                  ) : null}
                  {r.ogrenim_turu || r.yeni_ogrenim_turu ? (
                    <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                      Öğrenim: {r.ogrenim_turu ?? '—'}
                      {r.yeni_ogrenim_turu && r.yeni_ogrenim_turu !== r.ogrenim_turu
                        ? ` → ${r.yeni_ogrenim_turu}`
                        : ''}
                    </p>
                  ) : null}
                </td>
                ) : null}
                <td className="px-2 py-2 align-top text-slate-700">
                  {r.unvan_adi ?? '—'}
                  {r.kadro_rolu ? (
                    <span className={`block text-[10px] font-medium mt-0.5 ${r.vekil_mudur_fark_mi ? 'text-amber-700' : 'text-slate-500'}`}>
                      {r.kadro_rolu}
                      {r.vekil_mudur_fark_mi ? ' · vekalet farkı' : ''}
                    </span>
                  ) : null}
                </td>
                <td className="px-2 py-2 align-top text-slate-700 tabular-nums">{r.kadro_derecesi ?? '—'}</td>
                <td className="px-2 py-2 align-top text-[11px] leading-snug text-slate-700">
                  {ayniTarih && ozet ? (
                    <span className="text-slate-400">{ayniYazi}</span>
                  ) : (
                    <>
                      {(!ozet || !alanMetni(r.payload.kha_tarihi, anchor.payload.kha_tarihi)) && (
                        <div>
                          <span className="text-slate-400">KHA:</span> {fmtTarih(r.kha_tarihi)} → {fmtTarih(r.payload.kha_tarihi)}
                        </div>
                      )}
                      {(!ozet || !alanMetni(r.payload.ekea_tarihi, anchor.payload.ekea_tarihi)) && (
                        <div className="mt-0.5">
                          <span className="text-slate-400">EKEA:</span> {fmtTarih(r.ekea_tarihi)} → {fmtTarih(r.payload.ekea_tarihi)}
                        </div>
                      )}
                      {(!ozet || !alanMetni(r.payload.kidem_tarihi, anchor.payload.kidem_tarihi)) && (
                        <div className="mt-0.5">
                          <span className="text-slate-400">Kıdem:</span> {fmtTarih(r.kidem_tarihi_eski)} → {fmtTarih(r.payload.kidem_tarihi)}
                        </div>
                      )}
                    </>
                  )}
                </td>
                <td className="px-2 py-2 align-top text-slate-700 tabular-nums whitespace-nowrap">
                  {ayniKidem && ozet ? <span className="text-slate-400 text-[11px]">{ayniYazi}</span> : <>{r.kidem_yili_eski} → {r.kidem_yili_yeni}</>}
                </td>
                <td className="px-2 py-2 align-top text-[11px] leading-snug text-slate-700">
                  {ayniIyiHal && ozet ? (
                    <span className="text-slate-400">{ayniYazi}</span>
                  ) : (
                    <div className="tabular-nums">
                      <div>{fmtTarih(r.iyi_hal_tarihi_eski)} →</div>
                      <div>{fmtTarih(r.payload.iyi_hal_terfi_tarihi)}</div>
                    </div>
                  )}
                </td>
                <td className="px-2 py-2 align-top">
                  {ayniKha && ozet ? (
                    <span className="text-[11px] text-slate-400">{ayniYazi}</span>
                  ) : (
                    <>
                      <div className="text-[11px] text-slate-400 mb-1 whitespace-nowrap">
                        {r.dk_kha_eski} → {r.dk_kha_yeni}
                      </div>
                      <div className="flex gap-0.5 items-center flex-wrap">
                        <input
                          className="w-9 border border-slate-200 rounded px-1 py-0.5 text-xs"
                          value={r.payload.kha_derece ?? ''}
                          onChange={(e) => guncelle(satirKey(r), 'kha_derece', e.target.value)}
                        />
                        <span className="text-slate-400">/</span>
                        <input
                          className="w-9 border border-slate-200 rounded px-1 py-0.5 text-xs"
                          value={r.payload.kha_kademe ?? ''}
                          onChange={(e) => guncelle(satirKey(r), 'kha_kademe', e.target.value)}
                        />
                      </div>
                    </>
                  )}
                </td>
                <td className="px-2 py-2 align-top">
                  {ayniEkea && ozet ? (
                    <span className="text-[11px] text-slate-400">{ayniYazi}</span>
                  ) : (
                    <>
                      <div className="text-[11px] text-slate-400 mb-1 whitespace-nowrap">
                        {r.dk_ekea_eski} → {r.dk_ekea_yeni}
                      </div>
                      <div className="flex gap-0.5 items-center flex-wrap">
                        <input
                          className="w-9 border border-slate-200 rounded px-1 py-0.5 text-xs"
                          value={r.payload.ekea_derece ?? ''}
                          onChange={(e) => guncelle(satirKey(r), 'ekea_derece', e.target.value)}
                        />
                        <span className="text-slate-400">/</span>
                        <input
                          className="w-9 border border-slate-200 rounded px-1 py-0.5 text-xs"
                          value={r.payload.ekea_kademe ?? ''}
                          onChange={(e) => guncelle(satirKey(r), 'ekea_kademe', e.target.value)}
                        />
                      </div>
                    </>
                  )}
                </td>
                <td className="px-2 py-2 align-top">
                  <div className="text-[11px] text-slate-500 whitespace-nowrap">{kazancOkMetni(r.ek_gosterge_eski, r.ek_gosterge_yeni)}</div>
                  <input
                    className="w-[4.5rem] border border-slate-200 rounded px-1 py-0.5 text-xs mt-0.5"
                    value={r.payload.ek_gosterge ?? ''}
                    onChange={(e) => guncelle(satirKey(r), 'ek_gosterge', e.target.value)}
                  />
                </td>
                <td className="px-2 py-2 align-top">
                  <div className="text-[11px] text-slate-500 whitespace-nowrap">{kazancOkMetni(r.ek_odeme_eski, r.ek_odeme_yeni)}</div>
                  <input
                    className="w-[4.5rem] border border-slate-200 rounded px-1 py-0.5 text-xs mt-0.5"
                    value={r.payload.ek_odeme ?? ''}
                    onChange={(e) => guncelle(satirKey(r), 'ek_odeme', e.target.value)}
                  />
                </td>
                <td className="px-2 py-2 align-top">
                  <div className="text-[11px] text-slate-500 whitespace-nowrap">{kazancOkMetni(r.oht_eski, r.oht_yeni)}</div>
                  <input
                    className="w-[4.5rem] border border-slate-200 rounded px-1 py-0.5 text-xs mt-0.5"
                    value={r.payload.oht ?? ''}
                    onChange={(e) => guncelle(satirKey(r), 'oht', e.target.value)}
                  />
                </td>
                <td className={`px-2 py-2 align-top${String(r.yan_odeme_eski ?? '').trim() !== String(r.payload.yan_odeme ?? '').trim() ? ' bg-amber-50/80' : ''}`}>
                  <div className="text-[11px] text-slate-500 whitespace-nowrap">{kazancOkMetni(r.yan_odeme_eski, r.yan_odeme_yeni)}</div>
                  <input
                    className={`w-[4.5rem] border rounded px-1 py-0.5 text-xs mt-0.5 ${
                      String(r.yan_odeme_eski ?? '').trim() !== String(r.payload.yan_odeme ?? '').trim()
                        ? 'border-amber-300 bg-white'
                        : 'border-slate-200'
                    }`}
                    value={r.payload.yan_odeme ?? ''}
                    onChange={(e) => guncelle(satirKey(r), 'yan_odeme', e.target.value)}
                  />
                </td>
                <td className="px-2 py-2 align-top">
                  <div className="text-[11px] text-slate-500 whitespace-nowrap">{kazancOkMetni(r.sds_eski, r.sds_yeni)}</div>
                  <input
                    className="w-[4.5rem] border border-slate-200 rounded px-1 py-0.5 text-xs mt-0.5"
                    value={r.payload.sds_orani ?? ''}
                    onChange={(e) => guncelle(satirKey(r), 'sds_orani', e.target.value)}
                  />
                </td>
                <td className="px-2 py-2 align-top text-xs max-w-[10rem]">
                  {ayniDurum && ozet && !r.kazanc_tanimi_eksik ? (
                    <span className="text-[11px] text-slate-400">{ayniYazi}</span>
                  ) : r.ogrenim_terfi ? (
                    <select
                      value={r.ogrenim_olay ?? 'hazirlik'}
                      onChange={e =>
                        ogrenimOlayDegistir(r.satir_id ?? satirKey(r), e.target.value as TerfiOgrenimOlayTipi)
                      }
                      className={`w-full text-xs font-medium rounded-lg px-2 py-1.5 border-0 cursor-pointer ${durumHucreClass(r.durum, true)}`}
                      style={{ color: '#ffffff' }}
                    >
                      {TERFI_OGRENIM_OLAY_SECENEKLERI.map(opt => (
                        <option key={opt.value} value={opt.value} className="bg-white text-slate-800">
                          {opt.kisaLabel}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full ${durumHucreClass(r.durum, false, r.hizmet_birlestirme)}`}>
                      <span className="inline-block w-2 h-2 rounded-full shrink-0 bg-current opacity-60" />
                      {r.durum}
                    </span>
                  )}
                  {r.kazanc_tanimi_eksik && (
                    <span
                      title={kazancEksikAciklama(r)}
                      className="mt-1 flex items-start gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-1 text-[11px] font-medium leading-tight text-amber-900">
                      <span aria-hidden className="shrink-0">⚠</span>
                      Kazanç tanımı yok
                      {(r.kazanc_eksik_dereceler?.length ?? 0) > 0 && ` (d${r.kazanc_eksik_dereceler!.join(', d')})`}
                    </span>
                  )}
                </td>
                <td className="px-2 py-2 align-top text-center">
                  {ozet ? (
                    <span className="text-slate-300">—</span>
                  ) : r.ogrenim_terfi || r.hizmet_birlestirme ? (
                    <button
                      type="button"
                      onClick={() => ogrenimListedenCikar(r.satir_id ?? satirKey(r))}
                      className="text-xs font-medium text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded hover:bg-slate-200"
                    >
                      İptal
                    </button>
                  ) : aktifLogBySicil[r.sicil_no] ? (
                    <button
                      type="button"
                      onClick={() => handleGeriAlTek(aktifLogBySicil[r.sicil_no])}
                      disabled={mesgul}
                      className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 px-2.5 py-1 rounded hover:bg-red-100 disabled:opacity-50"
                    >
                      Terfiyi Geri Al
                    </button>
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </td>
              </tr>
              )
              })
            })}
          </tbody>
        </table>
      </div>

      <Modal open={ogrenimModalAcik} onClose={ogrenimModalKapat} title="Öğrenim Terfi — Personel Seç" size="md">
        <p className="text-sm text-slate-600 mb-4">
          Statüsü memur olan aktif personel arasından seçim yapın. Dönemde olmasa da eklenebilir; listede olsa da yeni satır açılır.
          Durum sütunundan öğrenim olayını belirleyebilirsiniz.
        </p>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">Personel</label>
        <PersonelAramaSecim
          personeller={ogrenimAdayPersoneller}
          value={ogrenimSeciliSicil}
          onChange={setOgrenimSeciliSicil}
          placeholder="Sicil veya ad soyad ile ara…"
          belirgin
        />
        {ogrenimModalHata && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-100 px-3 py-2 rounded-lg mt-3">{ogrenimModalHata}</p>
        )}
        <div className="flex justify-end gap-2 mt-5 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={ogrenimModalKapat}
            className="text-sm font-medium text-slate-600 border border-slate-300 px-4 py-2 rounded-lg hover:bg-slate-50">
            İptal
          </button>
          <button
            type="button"
            onClick={ogrenimListeyeEkle}
            className="text-sm font-medium text-white bg-purple-600 px-4 py-2 rounded-lg hover:bg-purple-700">
            Listeye Ekle
          </button>
        </div>
      </Modal>

      <Modal open={hizmetModalAcik} onClose={hizmetModalKapat} title="Hizmet Birleştirme — Personel Seç" size="md">
        <p className="text-sm text-slate-600 mb-4">
          Statüsü memur olan aktif personel arasından seçim yapın. Dönemde olmasa da eklenebilir; listede olsa da yeni satır açılır.
          Excel açıklamasına «Hizmet Birleştirmesi Yapıldı» yazılır.
        </p>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">Personel</label>
        <PersonelAramaSecim
          personeller={ogrenimAdayPersoneller}
          value={hizmetSeciliSicil}
          onChange={setHizmetSeciliSicil}
          placeholder="Sicil veya ad soyad ile ara…"
          belirgin
        />
        {hizmetModalHata && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-100 px-3 py-2 rounded-lg mt-3">{hizmetModalHata}</p>
        )}
        <div className="flex justify-end gap-2 mt-5 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={hizmetModalKapat}
            className="text-sm font-medium text-slate-600 border border-slate-300 px-4 py-2 rounded-lg hover:bg-slate-50">
            İptal
          </button>
          <button
            type="button"
            onClick={hizmetListeyeEkle}
            className="text-sm font-medium text-white bg-cyan-700 px-4 py-2 rounded-lg hover:bg-cyan-800">
            Listeye Ekle
          </button>
        </div>
      </Modal>

      <Modal open={excelUyariAcik} onClose={() => setExcelUyariAcik(false)} title="Excel İndirme" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-slate-800 leading-relaxed">
            Terfi edecek personel bulunmaktadır. Terfi Ettir düğmesine bastıktan sonra excel indirme işlemi aktif olacaktır.
          </p>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setExcelUyariAcik(false)}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg hover:bg-slate-700"
            >
              Tamam
            </button>
          </div>
        </div>
      </Modal>

      <div className="mt-6 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <label className="inline-flex items-center gap-2 text-sm text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={tumGeriAlSecili}
                onChange={toggleGeriAlHepsi}
                disabled={!geriAlinabilirLoglar.length}
                title="Tümünü seç"
              />
              Tümünü seç
            </label>
            <h3 className="text-sm font-semibold text-slate-700">Terfi Ettirilenler - Tarihçe</h3>
          </div>
          <button
            type="button"
            onClick={handleGeriAlToplu}
            disabled={mesgul || !geriAlinabilirLoglar.length}
            className="text-sm font-medium text-white bg-slate-800 px-4 py-2 rounded-lg hover:bg-slate-700 disabled:opacity-50 shadow-sm"
          >
            Seçili Terfileri Geri Al
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[1580px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left">
                <th className="px-2 py-3 w-10" title="Seç">
                  <input
                    type="checkbox"
                    checked={tumGeriAlSecili}
                    onChange={toggleGeriAlHepsi}
                    title="Tümünü seç"
                    disabled={!geriAlinabilirLoglar.length}
                  />
                </th>
                <th className="px-2 py-3 w-11 font-semibold text-slate-600 text-center">Sıra</th>
                <th className="px-2 py-3 font-semibold text-slate-600 min-w-[9rem]">Sicil — Ad Soyad</th>
                <th className="px-2 py-3 font-semibold text-slate-600 min-w-[7rem]">Ünvan</th>
                <th className="px-2 py-3 font-semibold text-slate-600 whitespace-nowrap">Kadro derecesi</th>
                <th className="px-2 py-3 font-semibold text-slate-600 min-w-[8rem]">Terfi tarihleri</th>
                <th className="px-2 py-3 font-semibold text-slate-600 whitespace-nowrap">Kıdem yılı</th>
                <th className="px-2 py-3 font-semibold text-slate-600 whitespace-nowrap">İyi Hal terfi tarihi</th>
                <th className="px-2 py-3 font-semibold text-slate-600">KHA D/K</th>
                <th className="px-2 py-3 font-semibold text-slate-600">EKEA D/K</th>
                <th className="px-2 py-3 font-semibold text-slate-600">Ek Gösterge</th>
                <th className="px-2 py-3 font-semibold text-slate-600">Ek Ödeme</th>
                <th className="px-2 py-3 font-semibold text-slate-600">ÖHT</th>
                <th className="px-2 py-3 font-semibold text-slate-600">Yan Ödeme</th>
                <th className="px-2 py-3 font-semibold text-slate-600">SDS</th>
                <th className="px-2 py-3 font-semibold text-slate-600">Durum / Uyarı</th>
                <th className="px-2 py-3 font-semibold text-slate-600 text-center">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {islemLoglari.length === 0 ? (
                <tr>
                  <td colSpan={17} className="px-4 py-8 text-center text-slate-400">
                    Bu dönem için terfi işlem geçmişi yok.
                  </td>
                </tr>
              ) : (
                islemLoglari.map((l, i) => (
                  <tr key={l.id} className={l.geri_alindi ? 'bg-slate-50/70 text-slate-500' : 'hover:bg-slate-50/80'}>
                    <td className="px-2 py-2 align-top">
                      <input
                        type="checkbox"
                        disabled={l.geri_alindi}
                        checked={!!seciliGeriAl[l.id]}
                        onChange={() => setSeciliGeriAl(p => ({ ...p, [l.id]: !p[l.id] }))}
                      />
                    </td>
                    <td className="px-2 py-2 align-top text-center text-slate-600 tabular-nums">{i + 1}</td>
                    <td className="px-2 py-2 align-top">
                      <span className="font-mono text-xs text-slate-500">{l.sicil_no}</span>
                      <br />
                      <span className="font-medium text-slate-800">{l.ad_soyad ?? '—'}</span>
                      {l.ogrenim_turu ? (
                        <p className="text-[11px] text-slate-500 mt-1 leading-snug">Öğrenim: {l.ogrenim_turu}</p>
                      ) : null}
                      <p className="text-[10px] text-slate-400 mt-1 tabular-nums">
                        {new Date(l.islem_tarihi).toLocaleString('tr-TR')}
                      </p>
                    </td>
                    <td className="px-2 py-2 align-top text-slate-700">
                      {l.unvan_adi ?? '—'}
                      {l.kadro_rolu ? (
                        <span className="block text-[10px] font-medium mt-0.5 text-slate-500">{l.kadro_rolu}</span>
                      ) : null}
                    </td>
                    <td className="px-2 py-2 align-top text-slate-700 tabular-nums">{l.kadro_derecesi ?? '—'}</td>
                    <td className="px-2 py-2 align-top text-[11px] leading-snug text-slate-700">
                      <div><span className="text-slate-400">KHA:</span> {fmtTarih(l.kha_tarihi)}</div>
                      <div className="mt-0.5"><span className="text-slate-400">EKEA:</span> {fmtTarih(l.ekea_tarihi)}</div>
                      <div className="mt-0.5"><span className="text-slate-400">Kıdem:</span> {fmtTarih(l.kidem_tarihi)}</div>
                    </td>
                    <td className="px-2 py-2 align-top text-slate-700 tabular-nums">{l.kidem_yili ?? '—'}</td>
                    <td className="px-2 py-2 align-top text-[11px] leading-snug text-slate-700 tabular-nums">
                      {fmtTarih(l.iyi_hal_terfi_tarihi)}
                    </td>
                    <td className="px-2 py-2 align-top text-slate-700 tabular-nums whitespace-nowrap">{l.dk_kha}</td>
                    <td className="px-2 py-2 align-top text-slate-700 tabular-nums whitespace-nowrap">{l.dk_ekea}</td>
                    <td className="px-2 py-2 align-top text-slate-700 tabular-nums">{l.ek_gosterge}</td>
                    <td className="px-2 py-2 align-top text-slate-700 tabular-nums">{l.ek_odeme}</td>
                    <td className="px-2 py-2 align-top text-slate-700 tabular-nums">{l.oht}</td>
                    <td className="px-2 py-2 align-top text-slate-700 tabular-nums">{l.yan_odeme}</td>
                    <td className="px-2 py-2 align-top text-slate-700 tabular-nums">{l.sds}</td>
                    <td className="px-2 py-2 align-top text-xs max-w-[10rem]">
                      {l.geri_alindi ? (
                        <span className="inline-flex px-2 py-0.5 rounded text-xs bg-slate-100 text-slate-600">Geri Alındı</span>
                      ) : (
                        <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full ${durumHucreClass(l.durum)}`}>
                          <span className="inline-block w-2 h-2 rounded-full shrink-0 bg-current opacity-60" />
                          {l.durum}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2 align-top text-center">
                      {l.geri_alindi ? (
                        <span className="text-slate-300">—</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleGeriAlTek(l.id)}
                          disabled={mesgul}
                          className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 px-2.5 py-1 rounded hover:bg-red-100 disabled:opacity-50"
                        >
                          Geri Al
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
