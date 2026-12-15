'use client'

import { useState, useTransition, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import KadroFormModal from './KadroForm'
import { kadroDetayHref } from '@/lib/kadro-link'
import {
  isciDbExcelIndir,
  memurDbExcelIndir,
  type KadroDbUnvan,
} from '@/lib/kadro-dolu-bos-excel'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import { trNormalize } from '@/lib/turkce-search'
import type { Tables } from '@/types/database'
import {
  AramaKutusu,
  BirincilDugme,
  BosListeCta,
  DurumBandi,
  ExcelDugmesi,
  FiltrelenebilirTh,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  PdfDugmesi,
  SayfaBasligi,
  Sayfalama,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'

type Kadro   = Tables<'kadro_hareketleri'>
interface Personel { sicil_no: string; ad_soyad: string }
const trNumericCollator = new Intl.Collator('tr', { numeric: true, sensitivity: 'base' })

function kadroSiraNoSirala(a: string | null, b: string | null): number {
  const aa = (a ?? '').trim()
  const bb = (b ?? '').trim()
  if (!aa && !bb) return 0
  if (!aa) return 1
  if (!bb) return -1

  const aNum = Number.parseInt(aa, 10)
  const bNum = Number.parseInt(bb, 10)
  const aNumOk = Number.isFinite(aNum)
  const bNumOk = Number.isFinite(bNum)
  if (aNumOk && bNumOk && aNum !== bNum) return aNum - bNum

  return trNumericCollator.compare(aa, bb)
}

interface Props {
  data: Kadro[]
  personeller: Personel[]
  statuler: string[]
  mudurluler: string[]
  unvanlar: KadroDbUnvan[]
  gelisNedenleri?: string[]
  ayrilisNedenleri?: string[]
  onEkle:     (fd: FormData) => Promise<{ hata?: string }>
  onGuncelle: (id: number, fd: FormData) => Promise<{ hata?: string }>
}

function kadroDurumEtiketi(k: Kadro): 'Asil' | 'Vekil' | 'Boş' | 'İptal' {
  if (k.iptal_karar_tarihi || k.iptal_karar_no) return 'İptal'
  if (k.durumu === 'Dolu' || Boolean(k.asil)) return 'Asil'
  if (k.durumu === 'Vekil' || Boolean(k.vekil)) return 'Vekil'
  return 'Boş'
}

function txt(v: string | null | undefined): string {
  return String(v ?? '').trim()
}

const DURUM_RENK: Record<string, string> = {
  Asil:  'bg-green-100 text-green-700',
  Dolu:  'bg-green-100 text-green-700',
  Vekil: 'bg-amber-100 text-amber-700',
  Boş:   'bg-slate-100 text-slate-500',
  İptal: 'bg-black text-white',
}
const DURUM_FILTRELER = ['Tümü', 'Dolu', 'Asil', 'Vekil', 'Boş', 'İptal'] as const
type DurumFiltre = (typeof DURUM_FILTRELER)[number]

type ColumnFilterKey =
  | 'kadro_derecesi'
  | 'sinif'
  | 'kadro_gorev_unvani'
  | 'mudurluk'
  | 'statu'
  | 'asil'
  | 'vekil'
  | 'durumu'

type ColumnFilters = Record<ColumnFilterKey, string[]>

const BOS_KOLON_FILTRE: ColumnFilters = {
  kadro_derecesi: [],
  sinif: [],
  kadro_gorev_unvani: [],
  mudurluk: [],
  statu: [],
  asil: [],
  vekil: [],
  durumu: [],
}

// ─── Ana Bileşen ─────────────────────────────────────────────────────────────
export default function KadroListClient({ data, personeller, statuler, mudurluler, unvanlar, gelisNedenleri, ayrilisNedenleri, onEkle, onGuncelle }: Props) {
  const router = useRouter()
  const [durumFiltre, setDurumFiltre]  = useState<DurumFiltre>('Tümü')
  const [statuSekme, setStatuSekme]   = useState('Tümü')
  const [aramaQ, setAramaQ]           = useState('')
  const [modalAcik, setModalAcik]     = useState(false)
  const [secili, setSecili]           = useState<Kadro | null>(null)
  const [sunuciHata, setSunuciHata]   = useState<string | null>(null)
  const [isPending, startTransition]  = useTransition()
  const [kolonFiltre, setKolonFiltre] = useState<ColumnFilters>(BOS_KOLON_FILTRE)
  const [hizliFiltre, setHizliFiltre] = useState<'yok' | 'mudurler'>('yok')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [kadroSiraYon, setKadroSiraYon] = useState<SiralamaYon>('asc')

  useListeOtomatikYenile(router, { duraklat: modalAcik || gecmisRefId != null })

  const statuSekmeler = useMemo(() => {
    const benzersiz = [...new Set(data.map(k => k.statu).filter(Boolean) as string[])].sort()
    return ['Tümü', ...benzersiz]
  }, [data])

  const adMap = useMemo(() => {
    const m: Record<string, string> = {}
    personeller.forEach(p => { m[p.sicil_no] = p.ad_soyad })
    return m
  }, [personeller])

  /** Aynı unvan adı TH/SH gibi birden fazla sınıfta olabilir; sınıf unvan id ile okunur. */
  const unvanSinifById = useMemo(() => {
    const m = new Map<number, string>()
    for (const u of unvanlar) {
      const sinif = txt(u.sinif_adi)
      if (sinif) m.set(u.id, sinif)
    }
    return m
  }, [unvanlar])

  /** Id yoksa yalnızca adı tek sınıfa bağlı unvanlarda kullanılır. */
  const unvanSinifByAdTek = useMemo(() => {
    const groups = new Map<string, Set<string>>()
    for (const u of unvanlar) {
      const ad = txt(u.unvan_adi)
      const sinif = txt(u.sinif_adi)
      if (!ad || !sinif) continue
      const set = groups.get(ad) ?? new Set<string>()
      set.add(sinif)
      groups.set(ad, set)
    }
    const m = new Map<string, string>()
    for (const [ad, set] of groups) {
      if (set.size === 1) m.set(ad, [...set][0]!)
    }
    return m
  }, [unvanlar])

  const kadroFallbackBySiraNo = useMemo(() => {
    const m = new Map<string, { unvan: string; gorevUnvan: string; mudurluk: string; gorevMudurluk: string }>()
    for (const k of data) {
      const sira = txt(k.kadro_sira_no)
      if (!sira || m.has(sira)) continue
      const unvan = txt(k.kadro_unvani)
      const gorevUnvan = txt(k.gorev_unvani)
      const mudurluk = txt(k.kadro_mudurlugu)
      const gorevMudurluk = txt(k.gorev_mudurlugu)
      if (!unvan && !gorevUnvan && !mudurluk && !gorevMudurluk) continue
      m.set(sira, { unvan, gorevUnvan, mudurluk, gorevMudurluk })
    }
    return m
  }, [data])

  function kadroUnvanMetni(k: Kadro): { unvan: string; gorevUnvan: string } {
    const unvan = txt(k.kadro_unvani)
    const gorevUnvan = txt(k.gorev_unvani)
    if (unvan || gorevUnvan) return { unvan, gorevUnvan }
    const fb = kadroFallbackBySiraNo.get(txt(k.kadro_sira_no))
    return { unvan: fb?.unvan ?? '', gorevUnvan: fb?.gorevUnvan ?? '' }
  }

  function kadroSinifMetni(k: Kadro): string {
    if (k.kadro_unvan_id != null) {
      const s = unvanSinifById.get(k.kadro_unvan_id)
      if (s) return s
    }
    if (k.gorev_unvan_id != null) {
      const s = unvanSinifById.get(k.gorev_unvan_id)
      if (s) return s
    }
    const unvan = kadroUnvanMetni(k)
    return unvanSinifByAdTek.get(unvan.unvan) ?? unvanSinifByAdTek.get(unvan.gorevUnvan) ?? '—'
  }

  function kadroMudurlukMetni(k: Kadro): { mudurluk: string; gorevMudurluk: string } {
    const mudurluk = txt(k.kadro_mudurlugu)
    const gorevMudurluk = txt(k.gorev_mudurlugu)
    if (mudurluk || gorevMudurluk) return { mudurluk, gorevMudurluk }
    const fb = kadroFallbackBySiraNo.get(txt(k.kadro_sira_no))
    return { mudurluk: fb?.mudurluk ?? '', gorevMudurluk: fb?.gorevMudurluk ?? '' }
  }

  const filtreOpsiyonlari = useMemo(() => {
    const degerler = {
      kadro_derecesi: new Set<string>(),
      sinif: new Set<string>(),
      kadro_gorev_unvani: new Set<string>(),
      mudurluk: new Set<string>(),
      statu: new Set<string>(),
      asil: new Set<string>(),
      vekil: new Set<string>(),
      durumu: new Set<string>(),
    }

    for (const k of data) {
      if (k.kadro_derecesi) degerler.kadro_derecesi.add(k.kadro_derecesi)

      degerler.sinif.add(kadroSinifMetni(k))

      const unvan = [k.kadro_unvani, k.gorev_unvani]
        .filter(Boolean)
        .map(x => String(x).trim())
        .filter(Boolean)
        .join(' / ')
      if (unvan) degerler.kadro_gorev_unvani.add(unvan)

      const mudurluk = [k.kadro_mudurlugu, k.gorev_mudurlugu]
        .filter(Boolean)
        .map(x => String(x).trim())
        .filter(Boolean)
        .join(' / ')
      if (mudurluk) degerler.mudurluk.add(mudurluk)

      if (k.statu) degerler.statu.add(k.statu)
      if (k.asil) degerler.asil.add(`${adMap[k.asil] ?? k.asil} (${k.asil})`)
      if (k.vekil) degerler.vekil.add(`${adMap[k.vekil] ?? k.vekil} (${k.vekil})`)
      degerler.durumu.add(kadroDurumEtiketi(k))
    }

    return {
      kadro_derecesi: [...degerler.kadro_derecesi].sort((a, b) => trNumericCollator.compare(a, b)),
      sinif: [...degerler.sinif].sort((a, b) => a.localeCompare(b, 'tr')),
      kadro_gorev_unvani: [...degerler.kadro_gorev_unvani].sort((a, b) => a.localeCompare(b, 'tr')),
      mudurluk: [...degerler.mudurluk].sort((a, b) => a.localeCompare(b, 'tr')),
      statu: [...degerler.statu].sort((a, b) => a.localeCompare(b, 'tr')),
      asil: [...degerler.asil].sort((a, b) => a.localeCompare(b, 'tr')),
      vekil: [...degerler.vekil].sort((a, b) => a.localeCompare(b, 'tr')),
      durumu: [...degerler.durumu].sort((a, b) => a.localeCompare(b, 'tr')),
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- kadroSinifMetni data türevi
  }, [data, adMap, unvanSinifById, unvanSinifByAdTek])

  const filtreli = useMemo(() => {
    let list = [...data]
    if (statuSekme !== 'Tümü') list = list.filter(k => k.statu === statuSekme)
    if (durumFiltre !== 'Tümü') {
      list = list.filter(k => {
        const etiket = kadroDurumEtiketi(k)
        if (durumFiltre === 'Dolu') return etiket === 'Asil' || etiket === 'Vekil'
        if (durumFiltre === 'Asil') return etiket === 'Asil'
        if (durumFiltre === 'Vekil') return etiket === 'Vekil'
        if (durumFiltre === 'İptal') return etiket === 'İptal'
        return etiket === 'Boş'
      })
    }
    if (aramaQ.trim()) {
      const q = trNormalize(aramaQ)
      list = list.filter(k =>
        trNormalize(k.kadro_sira_no).includes(q) ||
        trNormalize(k.kadro_unvani).includes(q) ||
        trNormalize(k.gorev_unvani).includes(q) ||
        trNormalize(k.kadro_mudurlugu).includes(q) ||
        (k.asil ? trNormalize(adMap[k.asil] ?? k.asil).includes(q) : false) ||
        (k.vekil ? trNormalize(adMap[k.vekil] ?? k.vekil).includes(q) : false) ||
        trNormalize(k.statu).includes(q)
      )
    }
    if (kolonFiltre.kadro_derecesi.length > 0) {
      list = list.filter(k => kolonFiltre.kadro_derecesi.includes(k.kadro_derecesi ?? ''))
    }
    if (kolonFiltre.sinif.length > 0) {
      list = list.filter(k => kolonFiltre.sinif.includes(kadroSinifMetni(k)))
    }
    if (kolonFiltre.kadro_gorev_unvani.length > 0) {
      list = list.filter(k => {
        const unvan = [k.kadro_unvani, k.gorev_unvani]
          .filter(Boolean)
          .map(x => String(x).trim())
          .filter(Boolean)
          .join(' / ')
        return kolonFiltre.kadro_gorev_unvani.includes(unvan)
      })
    }
    if (kolonFiltre.mudurluk.length > 0) {
      list = list.filter(k => {
        const mudurluk = [k.kadro_mudurlugu, k.gorev_mudurlugu]
          .filter(Boolean)
          .map(x => String(x).trim())
          .filter(Boolean)
          .join(' / ')
        return kolonFiltre.mudurluk.includes(mudurluk)
      })
    }
    if (kolonFiltre.statu.length > 0) {
      list = list.filter(k => kolonFiltre.statu.includes(k.statu ?? ''))
    }
    if (kolonFiltre.asil.length > 0) {
      list = list.filter(k => kolonFiltre.asil.includes(k.asil ? `${adMap[k.asil] ?? k.asil} (${k.asil})` : ''))
    }
    if (kolonFiltre.vekil.length > 0) {
      list = list.filter(k => kolonFiltre.vekil.includes(k.vekil ? `${adMap[k.vekil] ?? k.vekil} (${k.vekil})` : ''))
    }
    if (kolonFiltre.durumu.length > 0) {
      list = list.filter(k => kolonFiltre.durumu.includes(kadroDurumEtiketi(k)))
    }
    if (hizliFiltre === 'mudurler') {
      list = list.filter(k => trNormalize(k.kadro_unvani ?? '').includes('mudur'))
    }
    list.sort((a, b) => {
      const byKadroNo = kadroSiraNoSirala(a.kadro_sira_no, b.kadro_sira_no)
      const cmp = byKadroNo !== 0 ? byKadroNo : (a.kadro_unvani ?? '').localeCompare(b.kadro_unvani ?? '', 'tr')
      return kadroSiraYon === 'asc' ? cmp : -cmp
    })
    return list
  // eslint-disable-next-line react-hooks/exhaustive-deps -- kadroSinifMetni/kadroUnvanMetni data türevi
  }, [data, statuSekme, durumFiltre, aramaQ, adMap, kolonFiltre, hizliFiltre, kadroSiraYon, unvanSinifById, unvanSinifByAdTek, kadroFallbackBySiraNo])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  useEffect(() => {
    setSayfa(1)
  }, [statuSekme, durumFiltre, aramaQ, kolonFiltre, hizliFiltre, kadroSiraYon])

  function kadroSiraSiralamaDegistir() {
    setKadroSiraYon(v => (v === 'asc' ? 'desc' : 'asc'))
    setSayfa(1)
  }

  function listeExcelIndir() {
    void listeCsvIndir(
      'kadro-hareketleri',
      [
        'Kadro Sıra No',
        'Kadro Derecesi',
        'Sınıf',
        'Kadro Ünvanı',
        'Müdürlük',
        'Statü',
        'Asil',
        'Vekil',
        'Durum',
      ],
      filtreli.map(k => {
        const unvan = kadroUnvanMetni(k)
        const mud = kadroMudurlukMetni(k)
        const unvanSatir = [unvan.unvan, unvan.gorevUnvan].filter(Boolean).join(' / ') || '—'
        const mudSatir = [mud.mudurluk, mud.gorevMudurluk].filter(Boolean).join(' / ') || '—'
        return [
          k.kadro_sira_no ?? '',
          k.kadro_derecesi ?? '',
          kadroSinifMetni(k),
          unvanSatir,
          mudSatir,
          k.statu ?? '',
          k.asil ? `${adMap[k.asil] ?? k.asil} (${k.asil})` : '',
          k.vekil ? `${adMap[k.vekil] ?? k.vekil} (${k.vekil})` : '',
          kadroDurumEtiketi(k),
        ]
      }),
      { baslik: 'Kadro Hareketleri', sheetName: 'Kadro' },
    )
  }

  async function normKadroExcelIndir() {
    const XLSX = await import('xlsx-js-style')
    const baslik = 'Adapazarı Belediyesi - Norm Kadro Defteri'
    const FONT_PT = 12

    /** Excel: kadro ünvanı / müdürlük + personel; Statü ve Durum yok */
    const kolonBasliklari = [
      'Sıra No',
      'Kadro Sıra No',
      'Kadro Derecesi',
      'Sınıf',
      'Kadro Ünvanı',
      'Kadro Müdürlüğü',
      'Asil Personel',
      'Vekil Personel',
    ]

    const excelKayitlari = filtreli.filter(k => !(k.iptal_karar_tarihi || k.iptal_karar_no))
    const satirlar = excelKayitlari.map((k, idx) => {
      const kadroUnvani = (k.kadro_unvani ?? '').trim() || '—'
      const kadroMudurlugu = (k.kadro_mudurlugu ?? '').trim() || '—'
      const sinif = kadroSinifMetni(k)
      const asil = k.asil ? `${adMap[k.asil] ?? k.asil}\n${k.asil}` : '—'
      const vekil = k.vekil ? `${adMap[k.vekil] ?? k.vekil}\n${k.vekil}` : '—'

      return [
        idx + 1,
        k.kadro_sira_no ?? '—',
        k.kadro_derecesi ?? '—',
        sinif,
        kadroUnvani,
        kadroMudurlugu,
        asil,
        vekil,
      ]
    })

    const aoa: (string | number)[][] = [[baslik], kolonBasliklari, ...satirlar]

    const ws = XLSX.utils.aoa_to_sheet(aoa)
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 7 } }]
    ws['!cols'] = [
      { wch: 5 },
      { wch: 10 },
      { wch: 10 },
      { wch: 14 },
      { wch: 28 },
      { wch: 22 },
      { wch: 22 },
      { wch: 22 },
    ]
    ws['!pageSetup'] = {
      orientation: 'landscape',
      paperSize: 9,
      fitToWidth: 1,
      fitToHeight: 0,
    }

    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1')
    const HEADER_ROW = 1
    for (let R = 0; R <= range.e.r; R++) {
      for (let C = 0; C <= range.e.c; C++) {
        const addr = XLSX.utils.encode_cell({ r: R, c: C })
        if (!ws[addr]) continue
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const cell = ws[addr] as any
        const isTitle = R === 0
        const isHeader = R === HEADER_ROW
        const isData = R > HEADER_ROW
        const abcCenter = isData && C <= 2

        let horizontal: 'left' | 'center' | 'right' = 'left'
        if (isTitle) horizontal = 'center'
        else if (isHeader) horizontal = C <= 2 ? 'center' : 'left'
        else if (abcCenter) horizontal = 'center'

        cell.s = {
          alignment: {
            vertical: 'top',
            horizontal,
            wrapText: true,
          },
          border: {
            top: { style: 'thin', color: { rgb: 'D1D5DB' } },
            bottom: { style: 'thin', color: { rgb: 'D1D5DB' } },
            left: { style: 'thin', color: { rgb: 'D1D5DB' } },
            right: { style: 'thin', color: { rgb: 'D1D5DB' } },
          },
          font: {
            name: 'Calibri',
            sz: FONT_PT,
            bold: isTitle || isHeader,
            color: { rgb: '1F2937' },
          },
        }
        if (isHeader) {
          cell.s.fill = { patternType: 'solid', fgColor: { rgb: 'E5E7EB' } }
        }
      }
    }

    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Norm Kadro')
    XLSX.writeFile(wb, `norm-kadro-defteri-${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  function yeniEkleAc()       { setSecili(null); setSunuciHata(null); setModalAcik(true) }
  function duzenleAc(k: Kadro){ setSecili(k);    setSunuciHata(null); setModalAcik(true) }
  function kapat()             { setModalAcik(false); setSecili(null); setSunuciHata(null) }

  async function handleSubmit(fd: FormData) {
    setSunuciHata(null)
    startTransition(async () => {
      const res = secili ? await onGuncelle(secili.id, fd) : await onEkle(fd)
      if (res.hata) setSunuciHata(res.hata)
      else kapat()
    })
  }

  const istatistik = useMemo(() => ({
    asil:  data.filter(k => !k.ayrilis_tarihi && kadroDurumEtiketi(k) === 'Asil').length,
    vekil: data.filter(k => !k.ayrilis_tarihi && kadroDurumEtiketi(k) === 'Vekil').length,
    bos:   data.filter(k => !k.ayrilis_tarihi && kadroDurumEtiketi(k) === 'Boş').length,
  }), [data])

  return (
    <div>
      <SayfaBasligi baslik="Kadro Hareketleri" aciklama="Pozisyon atama ve görev kayıtları">
        <ExcelDugmesi onClick={listeExcelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <BirincilDugme onClick={() => void memurDbExcelIndir(data, unvanlar)}>Memur DB</BirincilDugme>
        <BirincilDugme onClick={() => void isciDbExcelIndir(data, unvanlar)}>İşçi DB</BirincilDugme>
        <BirincilDugme onClick={() => void normKadroExcelIndir()}>Norm Kadro Excel</BirincilDugme>
        <YeniKayitDugmesi onClick={yeniEkleAc} etiket="Yeni Kayıt" />
      </SayfaBasligi>

      <AramaKutusu
        value={aramaQ}
        onChange={v => {
          setAramaQ(v)
          setSayfa(1)
        }}
        placeholder="Kadro sıra no, ünvan, müdürlük veya personel ara…"
      />

      {sunuciHata && !modalAcik ? (
        <DurumBandi tur="hata" onKapat={() => setSunuciHata(null)}>
          {sunuciHata}
        </DurumBandi>
      ) : null}

      {/* Statü Sekmeleri */}
      <div className="border-b border-slate-200 mb-5 overflow-x-auto">
        <div className="flex min-w-max gap-0">
          {statuSekmeler.map(s => (
            <button key={s} onClick={() => { setStatuSekme(s); setDurumFiltre('Tümü') }}
              className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                statuSekme === s
                  ? 'border-slate-800 text-slate-800'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}>
              {s}
              <span className="ml-1.5 text-xs text-slate-400">
                ({s === 'Tümü'
                  ? data.length
                  : data.filter(k => k.statu === s).length})
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Özet kartlar */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-slate-800">{istatistik.asil}</p>
          <p className="text-xs text-slate-500 mt-0.5">Asil</p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-slate-800">{istatistik.vekil}</p>
          <p className="text-xs text-slate-500 mt-0.5">Vekil</p>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-slate-800">{istatistik.bos}</p>
          <p className="text-xs text-slate-500 mt-0.5">Boş</p>
        </div>
      </div>

      {/* Filtre çubuğu */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        {DURUM_FILTRELER.map(d => (
          <button key={d} onClick={() => setDurumFiltre(d)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
              durumFiltre === d ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-300 hover:border-slate-400'
            }`}>
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setKolonFiltre(BOS_KOLON_FILTRE)}
          className="px-3 py-1.5 text-xs font-medium rounded-lg border bg-white text-slate-600 border-slate-300 hover:border-slate-400"
        >
          Sütun filtrelerini temizle
        </button>
        <div className="inline-flex items-center gap-2 text-xs text-slate-500 ml-1 border-l border-slate-300 pl-3">
          <button
            type="button"
            onClick={() => setHizliFiltre(prev => (prev === 'mudurler' ? 'yok' : 'mudurler'))}
            className={`px-2 py-1 rounded border ${
              hizliFiltre === 'mudurler'
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white text-slate-600 border-slate-300 hover:border-slate-400'
            }`}
          >
            Müdürler
          </button>
        </div>
        <span className="text-xs text-slate-400 ml-1">{filtreli.length} kayıt</span>
      </div>

      <div className="overflow-x-auto">
        <ListeKarti>
          <ListeBaslikSatiri>
            <SiraNoTh />
            <SiralanabilirTh
              className="w-24"
              aktif
              yon={kadroSiraYon}
              onClick={kadroSiraSiralamaDegistir}
            >
              Kadro Sıra No
            </SiralanabilirTh>
            <FiltrelenebilirTh
              className="w-24"
              secenekler={filtreOpsiyonlari.kadro_derecesi}
              secili={kolonFiltre.kadro_derecesi}
              onChange={v => {
                setKolonFiltre(prev => ({ ...prev, kadro_derecesi: v }))
                setSayfa(1)
              }}
            >
              Kadro Derecesi
            </FiltrelenebilirTh>
            <FiltrelenebilirTh
              className="w-28"
              secenekler={filtreOpsiyonlari.sinif}
              secili={kolonFiltre.sinif}
              onChange={v => {
                setKolonFiltre(prev => ({ ...prev, sinif: v }))
                setSayfa(1)
              }}
            >
              Sınıf
            </FiltrelenebilirTh>
            <FiltrelenebilirTh
              secenekler={filtreOpsiyonlari.kadro_gorev_unvani}
              secili={kolonFiltre.kadro_gorev_unvani}
              onChange={v => {
                setKolonFiltre(prev => ({ ...prev, kadro_gorev_unvani: v }))
                setSayfa(1)
              }}
            >
              Kadro / Görev Ünvanı
            </FiltrelenebilirTh>
            <FiltrelenebilirTh
              secenekler={filtreOpsiyonlari.mudurluk}
              secili={kolonFiltre.mudurluk}
              onChange={v => {
                setKolonFiltre(prev => ({ ...prev, mudurluk: v }))
                setSayfa(1)
              }}
            >
              Müdürlük
            </FiltrelenebilirTh>
            <FiltrelenebilirTh
              secenekler={filtreOpsiyonlari.statu}
              secili={kolonFiltre.statu}
              onChange={v => {
                setKolonFiltre(prev => ({ ...prev, statu: v }))
                setSayfa(1)
              }}
            >
              Statü
            </FiltrelenebilirTh>
            <FiltrelenebilirTh
              secenekler={filtreOpsiyonlari.asil}
              secili={kolonFiltre.asil}
              onChange={v => {
                setKolonFiltre(prev => ({ ...prev, asil: v }))
                setSayfa(1)
              }}
            >
              Asil Personel
            </FiltrelenebilirTh>
            <FiltrelenebilirTh
              secenekler={filtreOpsiyonlari.vekil}
              secili={kolonFiltre.vekil}
              onChange={v => {
                setKolonFiltre(prev => ({ ...prev, vekil: v }))
                setSayfa(1)
              }}
            >
              Vekil Personel
            </FiltrelenebilirTh>
            <FiltrelenebilirTh
              hiza="center"
              className="w-24"
              secenekler={filtreOpsiyonlari.durumu}
              secili={kolonFiltre.durumu}
              onChange={v => {
                setKolonFiltre(prev => ({ ...prev, durumu: v }))
                setSayfa(1)
              }}
            >
              Durum
            </FiltrelenebilirTh>
            <IslemlerTh />
          </ListeBaslikSatiri>
          <tbody className="divide-y divide-slate-100">
            {filtreli.length === 0 ? (
              <BosListeCta
                colSpan={11}
                metin={aramaQ ? 'Arama sonucu bulunamadı.' : 'Kadro kaydı yok.'}
                dugme={<YeniKayitDugmesi onClick={yeniEkleAc} etiket="Yeni Kayıt" />}
              />
            ) : (
              sayfaSatirlari.map((k, idx) => {
                const unvan = kadroUnvanMetni(k)
                const mudurluk = kadroMudurlukMetni(k)
                const sira = (guvenliSayfa - 1) * sayfaBoyutu + idx + 1
                return (
                  <tr key={k.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-slate-500 tabular-nums">{sira}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{k.kadro_sira_no ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-600 text-xs tabular-nums">{k.kadro_derecesi ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-600 text-xs">{kadroSinifMetni(k)}</td>
                    <td className="px-4 py-3">
                      <span className="font-medium text-slate-800">{unvan.unvan || '—'}</span>
                      {unvan.gorevUnvan && unvan.gorevUnvan !== unvan.unvan ? (
                        <span className="block text-xs text-slate-400">→ {unvan.gorevUnvan}</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-xs">
                      {mudurluk.mudurluk || '—'}
                      {mudurluk.gorevMudurluk && mudurluk.gorevMudurluk !== mudurluk.mudurluk ? (
                        <span className="block text-slate-400">→ {mudurluk.gorevMudurluk}</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-slate-500 text-xs">{k.statu ?? '—'}</td>
                    <td className="px-4 py-3">
                      {k.asil ? (
                        <>
                          <span className="font-medium text-slate-800">{adMap[k.asil] ?? k.asil}</span>
                          <span className="block text-xs text-slate-400 font-mono">{k.asil}</span>
                        </>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {k.vekil ? (
                        <>
                          <span className="font-medium text-slate-800">{adMap[k.vekil] ?? k.vekil}</span>
                          <span className="block text-xs text-slate-400 font-mono">{k.vekil}</span>
                        </>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${DURUM_RENK[kadroDurumEtiketi(k)] ?? ''}`}
                      >
                        {kadroDurumEtiketi(k)}
                      </span>
                    </td>
                    <IslemlerHucresi
                      gecmis={{
                        sayi: 0,
                        onClick: () => setGecmisRefId(String(k.id)),
                        title: 'Kadro kaydı geçmişi',
                      }}
                      duzenle={{ onClick: () => duzenleAc(k), title: 'Düzenle' }}
                      detay={{ href: kadroDetayHref(k), title: 'Detay' }}
                    />
                  </tr>
                )
              })
            )}
          </tbody>
        </ListeKarti>
      </div>

      {filtreli.length > 0 ? (
        <Sayfalama
          sayfa={guvenliSayfa}
          toplamSayfa={toplamSayfa}
          sayfaBoyutu={sayfaBoyutu}
          toplamKayit={filtreli.length}
          onSayfa={setSayfa}
          onBoyut={n => {
            setSayfaBoyutu(n)
            setSayfa(1)
          }}
        />
      ) : null}

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={[]}
        baslik="Kadro Kaydı Geçmişi"
        diffSatirlari={() => []}
        degerGoster={(_alan, deger) => String(deger ?? '—')}
      />

      <KadroFormModal
        open={modalAcik} onClose={kapat} onSubmit={handleSubmit}
        isPending={isPending} sunuciHata={sunuciHata}
        personeller={personeller} statuler={statuler} mudurluler={mudurluler}
        unvanlar={unvanlar}
        gelisNedenleri={gelisNedenleri}
        ayrilisNedenleri={ayrilisNedenleri}
        secili={secili}
      />
    </div>
  )
}
