'use client'

import { useRef, useState, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import type { Tables } from '@/types/database'
import { dogrulaAyrilisAlanlari } from '@/lib/personel-ayrilis'
import { trNormalize } from '@/lib/turkce-search'
import {
  PERSONEL_HAREKET_SABLON_SAYFA,
  PERSONEL_HAREKET_SABLON_URL,
  personelHareketAtanmaAilesiMi,
  personelHareketExcelDoldurExcelJs,
  personelHareketFormVerisiOlustur,
  personelHareketWordBelgesi,
  type GostergeKayit,
} from '@/lib/personel-hareket-belge'
import { personelHareketPersonelYukle, personelHareketKazancKiyasla } from '@/app/(dashboard)/personel-hareketleri/actions'
import type { BosKadroSecenek } from '@/lib/personel-hareket-degistir-yukle'
import Modal from '@/components/ui/Modal'
import type { PersonelHareketKazancKiyasSonuc } from '@/lib/personel-hareket-kazanc-kiyas'

type Calisan = Tables<'calisan'>
type KH = Tables<'kadro_hareketleri'>
type TH = Tables<'terfi_hareketleri'>

type DurumBilgi = {
  gorev_yeri: string
  unvan: string
  sinif: string
  kadro_derecesi: string
  kadro_sira_no: string
  kadro_durumu: string
  kha_derece: string
  kha_kademe: string
  kha_tarihi: string
  ekea_derece: string
  ekea_kademe: string
  ekea_tarihi: string
  kidem_yili: string
  kidem_tarihi: string
  iyi_hal_terfi_tarihi: string
  ek_gosterge: string
  ek_odeme: string
  oht: string
  igz: string
  sds_orani: string
}

const BOS_DURUM: DurumBilgi = {
  gorev_yeri: '',
  unvan: '',
  sinif: '',
  kadro_derecesi: '',
  kadro_sira_no: '',
  kadro_durumu: '',
  kha_derece: '',
  kha_kademe: '',
  kha_tarihi: '',
  ekea_derece: '',
  ekea_kademe: '',
  ekea_tarihi: '',
  kidem_yili: '',
  kidem_tarihi: '',
  iyi_hal_terfi_tarihi: '',
  ek_gosterge: '',
  ek_odeme: '',
  oht: '',
  igz: '',
  sds_orani: '',
}

function unvanSinifBul(
  unvanlar: { id: number; ad: string; sinif: string | null }[],
  k: {
    kadro_unvan_id?: number | null
    gorev_unvan_id?: number | null
    kadro_unvani?: string | null
    gorev_unvani?: string | null
  },
): string {
  if (k.kadro_unvan_id != null) {
    const s = unvanlar.find(u => u.id === k.kadro_unvan_id)?.sinif
    if (s) return s
  }
  if (k.gorev_unvan_id != null) {
    const s = unvanlar.find(u => u.id === k.gorev_unvan_id)?.sinif
    if (s) return s
  }
  const ad = (k.kadro_unvani ?? k.gorev_unvani ?? '').trim()
  if (!ad) return ''
  const ayniAd = unvanlar.filter(u => u.ad === ad && u.sinif)
  return ayniAd.length === 1 ? (ayniAd[0]!.sinif ?? '') : ''
}

function durumTerfiAlanlari(t: TH | null): Partial<DurumBilgi> {
  if (!t) return {}
  return {
    kha_derece: String(t.kha_derece ?? ''),
    kha_kademe: String(t.kha_kademe ?? ''),
    kha_tarihi: t.kha_tarihi ?? '',
    ekea_derece: String(t.ekea_derece ?? ''),
    ekea_kademe: String(t.ekea_kademe ?? ''),
    ekea_tarihi: t.ekea_tarihi ?? '',
    kidem_yili: String(t.kidem_yili ?? ''),
    kidem_tarihi: t.kidem_tarihi ?? '',
    iyi_hal_terfi_tarihi: t.iyi_hal_terfi_tarihi ?? '',
    ek_gosterge: String(t.ek_gosterge ?? ''),
    ek_odeme: String(t.ek_odeme ?? ''),
    oht: String(t.oht ?? ''),
    igz: String(t.yan_odeme ?? ''),
    sds_orani: String(t.sds_orani ?? ''),
  }
}

interface Props {
  personel: Calisan | null
  personeller?: { sicil_no: string; ad_soyad: string }[]
  ogrenimDurumu?: string | null
  seciliKadro: KH | null
  seciliKadroRol: 'asil' | 'vekil'
  bosKadrolar: BosKadroSecenek[]
  mudurlukler: string[]
  unvanlar: { id: number; ad: string; sinif: string | null }[]
  onaylayan: string
  yardimcilar: { sicil: string; ad: string }[]
  terfiSon: TH | null
  gostergeler: GostergeKayit[]
  ayrilisNedenleri: string[]
  sonHareketAyrilis?: { tarih: string | null; nedeni: string | null }
  islemYapanAd?: string
  ikMudurAd?: string
  askerlikMetni?: string
  popup?: boolean
  yeniKayit?: boolean
  initialHareketTipi?: string
  initialSicil?: string
  saltOkunur?: boolean
  onKaydet: (fd: FormData) => Promise<{ hata?: string }>
}

export default function PersonelHareketiDegistirClient({
  personel,
  personeller = [],
  ogrenimDurumu = null,
  seciliKadro,
  seciliKadroRol,
  bosKadrolar,
  mudurlukler,
  unvanlar,
  onaylayan,
  yardimcilar,
  terfiSon,
  gostergeler,
  ayrilisNedenleri,
  sonHareketAyrilis,
  islemYapanAd = '',
  ikMudurAd = '',
  askerlikMetni = '',
  popup = false,
  yeniKayit = false,
  initialHareketTipi = '',
  initialSicil = '',
  saltOkunur = false,
  onKaydet,
}: Props) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [isPending, setIsPending] = useState(false)
  const [kaydedildi, setKaydedildi] = useState(false)
  const [kadroSecModalAcik, setKadroSecModalAcik] = useState(false)
  const [kadroArama, setKadroArama] = useState('')
  const [yeniBolumKey, setYeniBolumKey] = useState(0)
  const [personelArama, setPersonelArama] = useState('')
  const [personelAramaAcik, setPersonelAramaAcik] = useState(false)
  const [personelState, setPersonelState] = useState<Calisan | null>(personel)
  const [ogrenimState, setOgrenimState] = useState<string | null>(ogrenimDurumu)
  const [askerlikState, setAskerlikState] = useState(askerlikMetni)
  const [islemYapanState] = useState(islemYapanAd)
  const [ikMudurState] = useState(ikMudurAd)
  const [eskiSinifEdit, setEskiSinifEdit] = useState('')
  const [eskiGorevEdit, setEskiGorevEdit] = useState('')
  const [eskiUnvanEdit, setEskiUnvanEdit] = useState('')
  const [bosKadrolarState, setBosKadrolarState] = useState(bosKadrolar)
  const [terfiSonState, setTerfiSonState] = useState<TH | null>(terfiSon)
  const [hareketTipiState, setHareketTipiState] = useState(initialHareketTipi)
  const [personelYukleniyor, setPersonelYukleniyor] = useState(false)
  const bekleyenFdRef = useRef<FormData | null>(null)
  const [kiyasAcik, setKiyasAcik] = useState(false)
  const [kiyasSonuc, setKiyasSonuc] = useState<PersonelHareketKazancKiyasSonuc | null>(null)

  const personelAktif = personelState
  // İlk Atanma / Atanma aynı aile: eski 9–11 textbox; kadrosuz yeni kayıtta da açık
  const eskiDuzenlenebilir =
    personelHareketAtanmaAilesiMi(hareketTipiState) || yeniKayit || !seciliKadro

  const { eski, yeni } = useMemo(() => {
    if (yeniKayit) {
      return { eski: BOS_DURUM, yeni: BOS_DURUM }
    }

    const k = seciliKadro

    const mud = k?.gorev_mudurlugu ?? k?.kadro_mudurlugu ?? ''
    const unvan = k?.gorev_unvani ?? k?.kadro_unvani ?? ''
    const sinif = unvanSinifBul(unvanlar, {
      kadro_unvan_id: k?.kadro_unvan_id,
      gorev_unvan_id: k?.gorev_unvan_id,
      kadro_unvani: k?.kadro_unvani,
      gorev_unvani: k?.gorev_unvani,
    })
    const derece = String(k?.kadro_derecesi ?? '')
    const siraNo = String(k?.kadro_sira_no ?? '')
    const kadroDurumu = k?.durumu ?? ''
    const terfi = {
      kha_derece: String(terfiSonState?.kha_derece ?? ''),
      kha_kademe: String(terfiSonState?.kha_kademe ?? ''),
      kha_tarihi: terfiSonState?.kha_tarihi ?? '',
      ekea_derece: String(terfiSonState?.ekea_derece ?? ''),
      ekea_kademe: String(terfiSonState?.ekea_kademe ?? ''),
      ekea_tarihi: terfiSonState?.ekea_tarihi ?? '',
      kidem_yili: String(terfiSonState?.kidem_yili ?? ''),
      kidem_tarihi: terfiSonState?.kidem_tarihi ?? '',
      iyi_hal_terfi_tarihi: terfiSonState?.iyi_hal_terfi_tarihi ?? '',
      ek_gosterge: String(terfiSonState?.ek_gosterge ?? ''),
      ek_odeme: String(terfiSonState?.ek_odeme ?? ''),
      oht: String(terfiSonState?.oht ?? ''),
      igz: String(terfiSonState?.yan_odeme ?? ''),
      sds_orani: String(terfiSonState?.sds_orani ?? ''),
    }

    return {
      eski: {
        gorev_yeri: mud,
        unvan,
        sinif,
        kadro_derecesi: derece,
        kadro_sira_no: siraNo,
        kadro_durumu: kadroDurumu,
        ...terfi,
      },
      yeni: {
        gorev_yeri: mud,
        unvan,
        sinif,
        kadro_derecesi: derece,
        kadro_sira_no: siraNo,
        kadro_durumu: kadroDurumu,
        ...terfi,
      },
    }
  }, [seciliKadro, unvanlar, terfiSonState, yeniKayit])

  const filtreliPersoneller = useMemo(() => {
    const q = trNormalize(personelArama)
    if (!q) return personeller.slice(0, 12)
    return personeller
      .filter(p => trNormalize(p.sicil_no).includes(q) || trNormalize(p.ad_soyad).includes(q))
      .slice(0, 12)
  }, [personeller, personelArama])

  const formKilitli = saltOkunur
  const detayKilitli = saltOkunur || (yeniKayit && !personelAktif)

  const dogumTarihiFmt = personelAktif?.dogum_tarihi ? new Date(personelAktif.dogum_tarihi).toLocaleDateString('tr-TR') : ''
  const dogumYeriTarihi = personelAktif ? [personelAktif.dogum_yeri, dogumTarihiFmt].filter(Boolean).join(' ') : ''
  const [yeniGorevYeriState, setYeniGorevYeriState] = useState(yeniKayit ? '' : (yeni.gorev_yeri ?? ''))
  const [yeniKadroIdState, setYeniKadroIdState] = useState<number | null>(yeniKayit ? null : (seciliKadro?.id ?? null))
  const [yeniKadroSiraNoState, setYeniKadroSiraNoState] = useState(yeniKayit ? '' : (yeniKadroIdState ? (seciliKadro?.kadro_sira_no ?? '') : ''))
  const [yeniKadroDurumuState, setYeniKadroDurumuState] = useState(yeniKayit ? '' : (seciliKadro?.durumu ?? ''))
  const [yeniUnvanState, setYeniUnvanState] = useState(yeniKayit ? '' : (yeni.unvan ?? ''))
  const [yeniSinifState, setYeniSinifState] = useState(yeniKayit ? '' : (yeni.sinif ?? ''))
  const [yeniKadroDerecesiState, setYeniKadroDerecesiState] = useState(yeniKayit ? '' : (yeni.kadro_derecesi ?? ''))
  const [yeniKadroRolState, setYeniKadroRolState] = useState<'asil' | 'vekil'>(yeniKayit ? 'asil' : seciliKadroRol)
  const [yeniGirisVarsayilan, setYeniGirisVarsayilan] = useState<DurumBilgi>(yeniKayit ? BOS_DURUM : yeni)
  /** İlişkilendirilen kadroyu boşalt: kaydetmede kazanç kıyası / terfi hesabı yok. */
  const [kadroBosaltildi, setKadroBosaltildi] = useState(false)

  useEffect(() => {
    if (!yeniKayit) return
    const terfiAlan = durumTerfiAlanlari(terfiSonState)
    setYeniGirisVarsayilan(prev => ({ ...prev, ...terfiAlan }))
    setYeniBolumKey(k => k + 1)
  }, [terfiSonState, yeniKayit])

  function kadroRolDegistir(rol: 'asil' | 'vekil') {
    setYeniKadroRolState(rol)
    kadroyuBosalt({ kayitYolu: false })
  }

  async function personelSec(sicil: string) {
    const ozet = personeller.find(p => p.sicil_no === sicil)
    if (ozet) {
      setPersonelState({
        sicil_no: ozet.sicil_no,
        ad_soyad: ozet.ad_soyad,
      } as Calisan)
    }
    setPersonelYukleniyor(true)
    setHata(null)
    try {
      const res = await personelHareketPersonelYukle(sicil)
      if (res.hata) {
        setHata(res.hata)
        return
      }
      if (res.personel) setPersonelState(res.personel)
      if (res.ogrenimDurumu !== undefined) setOgrenimState(res.ogrenimDurumu ?? null)
      if (res.askerlikMetni !== undefined) setAskerlikState(res.askerlikMetni ?? '')
      if (res.bosKadrolar) setBosKadrolarState(res.bosKadrolar)
      if (res.terfiSon !== undefined) setTerfiSonState(res.terfiSon ?? null)
      setPersonelArama('')
      setPersonelAramaAcik(false)
      const q = new URLSearchParams()
      q.set('yeni', '1')
      if (hareketTipiState) q.set('hareket_tipi', hareketTipiState)
      if (popup) q.set('popup', '1')
      window.history.replaceState(null, '', `/personel-hareketleri/${encodeURIComponent(sicil)}/degistir?${q}`)
    } finally {
      setPersonelYukleniyor(false)
    }
  }

  function personelDegistir() {
    setPersonelState(null)
    setOgrenimState(null)
    setTerfiSonState(null)
    const q = new URLSearchParams()
    if (popup) q.set('popup', '1')
    if (hareketTipiState) q.set('hareket_tipi', hareketTipiState)
    const qs = q.toString()
    window.history.replaceState(null, '', `/personel-hareketleri/ekle${qs ? `?${qs}` : ''}`)
  }

  useEffect(() => {
    if (!yeniKayit || personelState || !initialSicil) return
    if (!personeller.some(p => p.sicil_no === initialSicil)) {
      setHata(`Sicil ${initialSicil} personel listesinde bulunamadı.`)
      return
    }
    void personelSec(initialSicil)
    // İlk açılışta yönlendirmeden gelen personeli bir kez yükler.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSicil, yeniKayit])

  const bosKadrolarSirali = useMemo(() => {
    return [...bosKadrolarState].sort((a, b) => {
      const aNo = Number.parseInt(String(a.kadro_sira_no ?? '').replace(/[^\d-]/g, ''), 10)
      const bNo = Number.parseInt(String(b.kadro_sira_no ?? '').replace(/[^\d-]/g, ''), 10)
      const aOk = Number.isFinite(aNo)
      const bOk = Number.isFinite(bNo)
      if (aOk && bOk) return aNo - bNo
      if (aOk) return -1
      if (bOk) return 1
      return String(a.kadro_sira_no ?? '').localeCompare(String(b.kadro_sira_no ?? ''), 'tr')
    })
  }, [bosKadrolarState])
  const bosKadrolarFiltreli = useMemo(() => {
    const q = kadroArama.trim().toLocaleLowerCase('tr-TR')
    if (!q) return bosKadrolarSirali
    return bosKadrolarSirali.filter(k => {
      const sira = String(k.kadro_sira_no ?? '').toLocaleLowerCase('tr-TR')
      const derece = String(k.kadro_derecesi ?? '').toLocaleLowerCase('tr-TR')
      const unvan = String(k.kadro_unvani ?? k.gorev_unvani ?? '').toLocaleLowerCase('tr-TR')
      return sira.includes(q) || derece.includes(q) || unvan.includes(q)
    })
  }, [bosKadrolarSirali, kadroArama])

  function kadroSec(kadro: BosKadroSecenek | Pick<KH, 'id' | 'kadro_sira_no' | 'kadro_derecesi' | 'kadro_unvan_id' | 'gorev_unvan_id' | 'kadro_unvani' | 'gorev_unvani' | 'kadro_mudurlugu' | 'gorev_mudurlugu' | 'durumu'>) {
    const unvan = kadro.kadro_unvani ?? kadro.gorev_unvani ?? ''
    const sinif = unvanSinifBul(unvanlar, kadro)
    setKadroBosaltildi(false)
    setYeniKadroIdState(kadro.id)
    setYeniKadroSiraNoState(kadro.kadro_sira_no ?? '')
    setYeniKadroDurumuState(kadro.durumu ?? '')
    setYeniUnvanState(unvan)
    setYeniSinifState(sinif)
    setYeniKadroDerecesiState(kadro.kadro_derecesi ?? '')
    setYeniGorevYeriState(kadro.gorev_mudurlugu ?? kadro.kadro_mudurlugu ?? '')
    setKadroSecModalAcik(false)
  }

  function kadroyuBosalt(opts?: { kayitYolu?: boolean }) {
    const kayitYolu = opts?.kayitYolu === true
    setYeniKadroIdState(null)
    setYeniKadroSiraNoState('')
    setYeniKadroDurumuState('')
    setYeniUnvanState('')
    setYeniSinifState('')
    setYeniKadroDerecesiState('')
    setYeniGorevYeriState('')
    // Kaydet yolu: YENİ bölümünün tamamı boşalsın; terfi/kazanç hesabı yapılmaz.
    setYeniGirisVarsayilan({ ...BOS_DURUM })
    setYeniBolumKey(k => k + 1)
    setKadroBosaltildi(kayitYolu)
    setKadroSecModalAcik(false)
  }

  function kaydetGonder(fd: FormData) {
    setIsPending(true)
    onKaydet(fd).then(res => {
      setIsPending(false)
      if (res.hata) setHata(res.hata)
      else {
        setKaydedildi(true)
        try {
          if (typeof window !== 'undefined' && window.opener) {
            window.opener.postMessage({ source: 'intrada-personel-hareketleri', type: 'refresh' }, window.location.origin)
          }
        } catch {
          if (typeof window !== 'undefined' && window.opener) {
            window.opener.postMessage({ source: 'intrada-personel-hareketleri', type: 'refresh' }, '*')
          }
        }
      }
    })
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (saltOkunur) return
    if (!personelAktif) {
      setHata('Lütfen kişisel bilgiler bölümünden personel seçiniz.')
      return
    }
    setHata(null)
    const fd = new FormData(e.currentTarget)
    const hareketTipi = String(fd.get('hareket_tipi') ?? '').trim()
    if (!hareketTipi) {
      setHata('Hareket Tipi seçimini tamamlayınız.')
      return
    }
    const ayrilisHata = dogrulaAyrilisAlanlari(
      String(fd.get('ayrilis_tarihi') ?? '').trim() || null,
      String(fd.get('ayrilis_nedeni') ?? '').trim() || null,
    )
    if (ayrilisHata) {
      setHata(ayrilisHata)
      return
    }
    setIsPending(true)
    fd.set('sicil_no', personelAktif.sicil_no)
    fd.set('kadro_sira_no', yeniKadroSiraNoState)
    if (kadroBosaltildi) {
      fd.set('kadro_bosalt', '1')
      fd.set('yeni_kadro_id', '')
      fd.set('kadro_sira_no', '')
      fd.set('yeni_unvan', '')
      fd.set('yeni_sinif', '')
      fd.set('yeni_kadro_derecesi', '')
      fd.set('yeni_gorev_yeri', '')
      fd.set('yeni_kha_derece', '')
      fd.set('yeni_kha_kademe', '')
      fd.set('yeni_kha_tarihi', '')
      fd.set('yeni_ekea_derece', '')
      fd.set('yeni_ekea_kademe', '')
      fd.set('yeni_ekea_tarihi', '')
      fd.set('yeni_kidem_yili', '')
      fd.set('yeni_kidem_tarihi', '')
      fd.set('yeni_iyi_hal_terfi_tarihi', '')
      fd.set('yeni_ek_gosterge', '')
      fd.set('yeni_ek_odeme', '')
      fd.set('yeni_oht', '')
      fd.set('yeni_igz', '')
      fd.set('yeni_sds_orani', '')
      kaydetGonder(fd)
      return
    }
    fd.set('kadro_bosalt', '0')
    personelHareketKazancKiyasla(fd).then(res => {
      if (res.hata) {
        setIsPending(false)
        setHata(res.hata)
        return
      }
      setKiyasSonuc({
        aciklama: res.aciklama ?? null,
        satirlar: res.satirlar ?? [],
        tumuUygun: res.tumuUygun === true,
      })
      bekleyenFdRef.current = fd
      setKiyasAcik(true)
      setIsPending(false)
    }).catch(() => {
      setIsPending(false)
      setHata('Kazanç kural karşılaştırması yapılamadı.')
    })
  }

  function kiyasEvet() {
    const fd = bekleyenFdRef.current
    setKiyasAcik(false)
    bekleyenFdRef.current = null
    if (fd) kaydetGonder(fd)
  }

  function kiyasHayir() {
    setKiyasAcik(false)
    bekleyenFdRef.current = null
  }

  function handleKapat() {
    if (popup && typeof window !== 'undefined' && window.opener) {
      window.close()
      return
    }
    router.push('/personel-hareketleri')
  }

  function formVerisiOlustur() {
    if (!formRef.current || !personelAktif) return null
    const fd = new FormData(formRef.current)
    const eskiExport = eskiDuzenlenebilir
      ? {
          ...eski,
          sinif: eskiSinifEdit,
          gorev_yeri: eskiGorevEdit,
          unvan: eskiUnvanEdit,
        }
      : eski
    return personelHareketFormVerisiOlustur({
      fd,
      personel: personelAktif,
      dogumYeriTarihi,
      ogrenimDurumu: ogrenimState,
      onaylayan,
      yardimcilar,
      eski: eskiExport,
      yeniGorevYeri: yeniGorevYeriState,
      yeniUnvan: yeniUnvanState,
      yeniSinif: yeniSinifState,
      yeniKadroDerecesi: yeniKadroDerecesiState,
      gostergeler,
      askerlikMetni: askerlikState,
      islemYapanAd: islemYapanState,
      ikMudurAd: ikMudurState,
    })
  }

  async function handleExcelIndir() {
    const veri = formVerisiOlustur()
    if (!veri || !personelAktif) return
    setHata(null)

    try {
      const ExcelJS = (await import('exceljs')).default
      const resp = await fetch(PERSONEL_HAREKET_SABLON_URL)
      if (!resp.ok) {
        setHata(`Excel şablonu bulunamadı: ${PERSONEL_HAREKET_SABLON_URL}`)
        return
      }
      const buffer = await resp.arrayBuffer()
      const wb = new ExcelJS.Workbook()
      await wb.xlsx.load(buffer)
      const ws =
        wb.getWorksheet(PERSONEL_HAREKET_SABLON_SAYFA) ?? wb.worksheets[0]
      if (!ws) {
        setHata('Excel şablonunda veri sayfası bulunamadı.')
        return
      }

      personelHareketExcelDoldurExcelJs(ws, veri)
      const out = await wb.xlsx.writeBuffer()
      const blob = new Blob([out], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `personel-hareketi-${personelAktif.sicil_no}.xlsx`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('PERSONEL_HAREKET_EXCEL_HATA', err)
      setHata('Excel belgesi oluşturulamadı.')
    }
  }

  async function handleWordIndir() {
    const veri = formVerisiOlustur()
    if (!veri || !personelAktif) return
    setHata(null)
    try {
      const { Packer } = await import('docx')
      const doc = personelHareketWordBelgesi(veri)
      const blob = await Packer.toBlob(doc)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `personel-hareketi-${personelAktif.sicil_no}.docx`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('PERSONEL_HAREKET_WORD_HATA', err)
      setHata('Word belgesi oluşturulamadı.')
    }
  }

  return (
    <div>
      <div className="flex items-start justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-800">
          {yeniKayit ? 'Personel Hareketi - Yeni Kayıt' : 'Personel Hareketi - Değiştir'}
        </h1>
        <Link href="/personel-hareketleri"
          className="flex items-center gap-2 border border-slate-300 text-slate-700 text-sm px-4 py-2 rounded-lg hover:bg-slate-50 transition-colors">
          ← Listeye Dön
        </Link>
      </div>

      <form ref={formRef} onSubmit={handleSubmit} className="space-y-6">
        {saltOkunur && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Bu personelin aktif kadro/vekalet kaydı bulunmadığı için form salt okunur açıldı.
            Excel ve Word indirilebilir, değişiklik kaydedilemez.
          </div>
        )}
        {yeniKayit && !saltOkunur && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
            {personelAktif
              ? 'Yeni personel hareketi oluşturuyorsunuz. ESKİ alan boş; YENİ bölümünü doldurup kaydedin. Boş kadro seçimi ile personeli kadroya atayabilirsiniz.'
              : 'Kişisel bilgiler bölümünden personel seçin; ardından YENİ bölümünü doldurarak kayıt oluşturun.'}
          </div>
        )}
        {kaydedildi && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            Kayıt başarıyla tamamlandı. İsterseniz belgeyi indirip ardından formu kapatabilirsiniz.
          </div>
        )}
        <fieldset disabled={formKilitli} className="space-y-6 disabled:opacity-95">
        {/* Hareket Tipi */}
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-semibold text-slate-700 mb-3">Hareket Tipi</h2>
          <div className="flex flex-wrap gap-4">
            {[
              { v: 'IlkAtanma', l: 'İlk Atanma' },
              { v: 'Atanma', l: 'Atanma' },
              { v: 'YerDegistirme', l: 'Yer Değiştirme' },
              { v: 'Yukselme', l: 'Yükselme' },
            ].map(({ v, l }) => (
              <label key={v} className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="hareket_tipi" value={v}
                  checked={hareketTipiState === v}
                  onChange={() => setHareketTipiState(v)}
                  className="rounded border-slate-300 text-slate-600 focus:ring-slate-500" />
                <span className="text-sm text-slate-700">{l}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Kişisel Bilgiler */}
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-semibold text-slate-700 mb-3">Kişisel Bilgiler</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">1. Adı, Soyadı</label>
              {yeniKayit && !personelAktif ? (
                <div className="relative">
                  <input
                    type="text"
                    placeholder={personelYukleniyor ? 'Personel yükleniyor…' : 'İsim veya sicil no ile ara…'}
                    value={personelArama}
                    disabled={personelYukleniyor}
                    onChange={e => { setPersonelArama(e.target.value); setPersonelAramaAcik(true) }}
                    onFocus={() => setPersonelAramaAcik(true)}
                    onBlur={() => setTimeout(() => setPersonelAramaAcik(false), 200)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white"
                  />
                  {personelAramaAcik && filtreliPersoneller.length > 0 && (
                    <ul className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                      {filtreliPersoneller.map(p => (
                        <li key={p.sicil_no}>
                          <button
                            type="button"
                            onMouseDown={() => personelSec(p.sicil_no)}
                            className="w-full text-left px-3 py-2 hover:bg-slate-50 text-sm"
                          >
                            <span className="font-medium text-slate-800">{p.ad_soyad}</span>
                            <span className="text-slate-400 text-xs ml-2">{p.sicil_no}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <input type="text" value={personelAktif?.ad_soyad ?? (personelYukleniyor ? 'Yükleniyor…' : '')} readOnly
                    className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg text-sm bg-slate-50" />
                  {yeniKayit && personelAktif && (
                    <button type="button" onClick={personelDegistir}
                      className="text-xs text-slate-500 hover:text-slate-700 whitespace-nowrap px-2 py-1 border border-slate-200 rounded">
                      Değiştir
                    </button>
                  )}
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">2. Sicil No</label>
              <input type="text" value={personelAktif?.sicil_no ?? ''} readOnly
                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm bg-slate-50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">3. Doğum Yeri ve Tarihi</label>
              <input type="text" value={dogumYeriTarihi} readOnly
                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm bg-slate-50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">5. Adaylık Süresi</label>
              <input name="adaylik_suresi" type="text" placeholder="Örn: 1 yıl"
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">6. Asalet Tarihi</label>
              <input name="asli_memuriyete_atanma_tarihi" type="text" readOnly value=""
                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm bg-slate-50 text-slate-400"
                title="Asalet tarihi boş bırakılır" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">7. Öğrenim Durumu</label>
              <input type="text" value={ogrenimState ?? ''} readOnly
                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm bg-slate-50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">8. Askerlik Durumu</label>
              <input type="text" value={askerlikState || personelAktif?.askerlik_durumu || ''} readOnly
                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm bg-slate-50" />
            </div>
          </div>
        </div>
        </fieldset>

        <fieldset disabled={detayKilitli} className="space-y-6 disabled:opacity-95">
        {/* Durum Bilgileri ESKİ / YENİ */}
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Durum Bilgileri</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-slate-50 rounded-lg p-4">
              <h3 className="text-xs font-semibold text-slate-500 uppercase mb-3">ESKİ</h3>
              <div className="space-y-2 text-sm">
                {eskiDuzenlenebilir ? (
                  <div className="space-y-2">
                    <p className="text-[11px] text-slate-500">
                      İlk hareket: 9–11 alanlarını metin olarak girin.
                    </p>
                    <div>
                      <label className="text-slate-400 text-xs block mb-0.5">9. Sınıfı</label>
                      <input
                        type="text"
                        value={eskiSinifEdit}
                        onChange={e => setEskiSinifEdit(e.target.value)}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 text-xs block mb-0.5">10. Görev Yeri</label>
                      <input
                        type="text"
                        value={eskiGorevEdit}
                        onChange={e => setEskiGorevEdit(e.target.value)}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 text-xs block mb-0.5">11. Unvanı</label>
                      <input
                        type="text"
                        value={eskiUnvanEdit}
                        onChange={e => setEskiUnvanEdit(e.target.value)}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm bg-white"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                <div className="border border-slate-200 rounded bg-white px-2 py-1.5">
                  <span className="text-slate-400 text-xs block">Görev Müdürlüğü</span>
                  <span className="text-slate-700">{eski.gorev_yeri || '—'}</span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  <div className="border border-slate-200 rounded bg-white px-2 py-1.5"><span className="text-slate-400 text-xs block">Unvanı</span><span className="text-slate-700">{eski.unvan || '—'}</span></div>
                  <div className="border border-slate-200 rounded bg-white px-2 py-1.5"><span className="text-slate-400 text-xs block">Sınıfı</span><span className="text-slate-700">{eski.sinif || '—'}</span></div>
                  <div className="border border-slate-200 rounded bg-white px-2 py-1.5"><span className="text-slate-400 text-xs block">Kadro Derecesi</span><span className="text-slate-700">{eski.kadro_derecesi || '—'}</span></div>
                  <div className="border border-slate-200 rounded bg-white px-2 py-1.5"><span className="text-slate-400 text-xs block">Kadro Sıra No</span><span className="text-slate-700">{eski.kadro_sira_no || '—'}</span></div>
                  <div className="border border-slate-200 rounded bg-white px-2 py-1.5"><span className="text-slate-400 text-xs block">Durumu</span><span className="text-slate-700">{eski.kadro_durumu || '—'}</span></div>
                </div>
                  </>
                )}
                {!eskiDuzenlenebilir && (
                <>
                <div className="grid grid-cols-2 gap-2">
                  <div className="border border-slate-200 rounded bg-white px-2 py-1.5"><span className="text-slate-400 text-xs block">KHA D/K</span><span className="text-slate-700">{[eski.kha_derece, eski.kha_kademe].filter(Boolean).join('/') || '—'}</span></div>
                  <div className="border border-slate-200 rounded bg-white px-2 py-1.5"><span className="text-slate-400 text-xs block">KHA Tarihi</span><span className="text-slate-700">{eski.kha_tarihi ? new Date(eski.kha_tarihi).toLocaleDateString('tr-TR') : '—'}</span></div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="border border-slate-200 rounded bg-white px-2 py-1.5"><span className="text-slate-400 text-xs block">EKEA D/K</span><span className="text-slate-700">{[eski.ekea_derece, eski.ekea_kademe].filter(Boolean).join('/') || '—'}</span></div>
                  <div className="border border-slate-200 rounded bg-white px-2 py-1.5"><span className="text-slate-400 text-xs block">EKEA Tarihi</span><span className="text-slate-700">{eski.ekea_tarihi ? new Date(eski.ekea_tarihi).toLocaleDateString('tr-TR') : '—'}</span></div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="border border-slate-200 rounded bg-white px-2 py-1.5"><span className="text-slate-400 text-xs block">Kıdem Yılı</span><span className="text-slate-700">{eski.kidem_yili || '—'}</span></div>
                  <div className="border border-slate-200 rounded bg-white px-2 py-1.5"><span className="text-slate-400 text-xs block">Kıdem Tarihi</span><span className="text-slate-700">{eski.kidem_tarihi ? new Date(eski.kidem_tarihi).toLocaleDateString('tr-TR') : '—'}</span></div>
                  <div className="border border-slate-200 rounded bg-white px-2 py-1.5"><span className="text-slate-400 text-xs block">İyi Hal Tarihi</span><span className="text-slate-700">{eski.iyi_hal_terfi_tarihi ? new Date(eski.iyi_hal_terfi_tarihi).toLocaleDateString('tr-TR') : '—'}</span></div>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  <div className="border border-slate-200 rounded bg-white px-2 py-1.5"><span className="text-slate-400 text-xs block">Ek Gösterge</span><span className="text-slate-700">{eski.ek_gosterge || '—'}</span></div>
                  <div className="border border-slate-200 rounded bg-white px-2 py-1.5"><span className="text-slate-400 text-xs block">Ek Ödeme</span><span className="text-slate-700">{eski.ek_odeme || '—'}</span></div>
                  <div className="border border-slate-200 rounded bg-white px-2 py-1.5"><span className="text-slate-400 text-xs block">ÖHT</span><span className="text-slate-700">{eski.oht || '—'}</span></div>
                  <div className="border border-slate-200 rounded bg-white px-2 py-1.5"><span className="text-slate-400 text-xs block">Yan Ödeme</span><span className="text-slate-700">{eski.igz || '—'}</span></div>
                  <div className="border border-slate-200 rounded bg-white px-2 py-1.5"><span className="text-slate-400 text-xs block">SDS</span><span className="text-slate-700">{eski.sds_orani || '—'}</span></div>
                </div>
                </>
                )}
              </div>
            </div>
            <div key={yeniBolumKey}>
              <h3 className="text-xs font-semibold text-indigo-600 uppercase mb-3">YENİ</h3>
              <div className="space-y-2">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Kadro İlişki Tipi</label>
                  <div className="flex flex-wrap gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={yeniKadroRolState === 'asil'}
                        onChange={() => kadroRolDegistir('asil')}
                        className="rounded border-slate-300 text-slate-600 focus:ring-slate-500"
                      />
                      <span className="text-sm text-slate-700">Asil</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={yeniKadroRolState === 'vekil'}
                        onChange={() => kadroRolDegistir('vekil')}
                        className="rounded border-slate-300 text-slate-600 focus:ring-slate-500"
                      />
                      <span className="text-sm text-slate-700">Vekil</span>
                    </label>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Aynı ilişki tipi (asil veya vekil) zaten varsa kadro değişikliği olarak işlenir. Yoksa yeni atama yazılır; diğer tipteki kadro durur.
                  </p>
                  <input type="hidden" name="yeni_kadro_rol" value={yeniKadroRolState} />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-0.5">Görev Müdürlüğü</label>
                  <select name="yeni_gorev_yeri" value={yeniGorevYeriState} onChange={(e) => setYeniGorevYeriState(e.target.value)}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm">
                    <option value="">Seçiniz</option>
                    {mudurlukler.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  <div>
                    <div className="flex items-center justify-between mb-0.5 gap-2">
                      <label className="block text-xs text-slate-500">Unvanı</label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => kadroyuBosalt({ kayitYolu: true })}
                          className="text-xs font-medium text-amber-700 hover:underline whitespace-nowrap"
                          title="YENİ alanlarını boşaltır; kaydette kadro ilişkisi kopar, hesap yapılmaz"
                        >
                          İlişkilendirilen kadroyu boşalt
                        </button>
                        <span className="text-xs font-medium text-indigo-600 whitespace-nowrap">Seçim Yap</span>
                      </div>
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={() => setKadroSecModalAcik(true)}
                        className="w-full text-left px-2 py-1.5 border border-slate-300 rounded text-sm bg-white hover:bg-slate-50"
                      >
                        {yeniUnvanState || 'Kadro Seç (açılır pencereden)'}
                      </button>
                    </div>
                    {kadroBosaltildi ? (
                      <p className="mt-1 text-[11px] text-amber-700">
                        Kadro ilişkisi boşaltıldı. Kaydet ile personel bu unvan/kadrodan çıkarılır; kazanç hesabı yapılmaz.
                      </p>
                    ) : null}
                    <input type="hidden" name="yeni_unvan" value={yeniUnvanState} />
                    <input type="hidden" name="kadro_bosalt" value={kadroBosaltildi ? '1' : '0'} />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-0.5">Sınıfı</label>
                    <input name="yeni_sinif" value={yeniSinifState} readOnly
                      className="w-full px-2 py-1.5 border border-slate-200 rounded text-sm bg-slate-50" />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-0.5">Kadro Derecesi</label>
                    <input name="yeni_kadro_derecesi" type="text" value={yeniKadroDerecesiState} readOnly
                      className="w-full px-2 py-1.5 border border-slate-200 rounded text-sm bg-slate-50" />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-0.5">Kadro Sıra No</label>
                    <input type="text" value={yeniKadroSiraNoState} readOnly
                      className="w-full px-2 py-1.5 border border-slate-200 rounded text-sm bg-slate-50" />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-0.5">Durumu</label>
                    <input type="text" value={yeniKadroDurumuState} readOnly
                      className="w-full px-2 py-1.5 border border-slate-200 rounded text-sm bg-slate-50" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="grid grid-cols-2 gap-1">
                    <div>
                      <label className="block text-xs text-slate-500 mb-0.5">KHA D/K (D)</label>
                      <input name="yeni_kha_derece" type="text" defaultValue={yeniGirisVarsayilan.kha_derece}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-0.5">KHA D/K (K)</label>
                      <input name="yeni_kha_kademe" type="text" defaultValue={yeniGirisVarsayilan.kha_kademe}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-0.5">KHA Tarihi</label>
                    <input name="yeni_kha_tarihi" type="date" defaultValue={(yeniGirisVarsayilan.kha_tarihi ?? '').toString().slice(0, 10)}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="grid grid-cols-2 gap-1">
                    <div>
                      <label className="block text-xs text-slate-500 mb-0.5">EKEA D/K (D)</label>
                      <input name="yeni_ekea_derece" type="text" defaultValue={yeniGirisVarsayilan.ekea_derece}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-0.5">EKEA D/K (K)</label>
                      <input name="yeni_ekea_kademe" type="text" defaultValue={yeniGirisVarsayilan.ekea_kademe}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-0.5">EKEA Tarihi</label>
                    <input name="yeni_ekea_tarihi" type="date" defaultValue={(yeniGirisVarsayilan.ekea_tarihi ?? '').toString().slice(0, 10)}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs text-slate-500 mb-0.5">Kıdem Yılı</label>
                    <input name="yeni_kidem_yili" type="text" defaultValue={yeniGirisVarsayilan.kidem_yili}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-0.5">Kıdem Tarihi</label>
                    <input name="yeni_kidem_tarihi" type="date" defaultValue={(yeniGirisVarsayilan.kidem_tarihi ?? '').toString().slice(0, 10)}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-0.5">İyi Hal Tarihi</label>
                    <input name="yeni_iyi_hal_terfi_tarihi" type="date" defaultValue={(yeniGirisVarsayilan.iyi_hal_terfi_tarihi ?? '').toString().slice(0, 10)}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm" />
                  </div>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  <div>
                    <label className="block text-xs text-slate-500 mb-0.5">Ek Gösterge</label>
                    <input name="yeni_ek_gosterge" type="text" defaultValue={yeniGirisVarsayilan.ek_gosterge}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-0.5">Ek Ödeme</label>
                    <input name="yeni_ek_odeme" type="text" defaultValue={yeniGirisVarsayilan.ek_odeme}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-0.5">ÖHT</label>
                    <input name="yeni_oht" type="text" defaultValue={yeniGirisVarsayilan.oht}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-0.5">Yan Ödeme</label>
                    <input name="yeni_igz" type="text" defaultValue={yeniGirisVarsayilan.igz}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-0.5">SDS</label>
                    <input name="yeni_sds_orani" type="text" defaultValue={yeniGirisVarsayilan.sds_orani}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Hidden ESKİ values for form submit */}
        <input type="hidden" name="eski_gorev_yeri" value={eskiDuzenlenebilir ? eskiGorevEdit : eski.gorev_yeri} />
        <input type="hidden" name="eski_unvan" value={eskiDuzenlenebilir ? eskiUnvanEdit : eski.unvan} />
        <input type="hidden" name="eski_sinif" value={eskiDuzenlenebilir ? eskiSinifEdit : eski.sinif} />
        <input type="hidden" name="eski_kadro_derecesi" value={eski.kadro_derecesi} />
        <input type="hidden" name="eski_kha_derece" value={eski.kha_derece} />
        <input type="hidden" name="eski_kha_kademe" value={eski.kha_kademe} />
        <input type="hidden" name="eski_ekea_derece" value={eski.ekea_derece} />
        <input type="hidden" name="eski_ekea_kademe" value={eski.ekea_kademe} />
        <input type="hidden" name="eski_kidem_yili" value={eski.kidem_yili} />
        <input type="hidden" name="eski_oht" value={eski.oht} />
        <input type="hidden" name="eski_igz" value={eski.igz} />
        <input type="hidden" name="eski_ek_odeme" value={eski.ek_odeme} />
        <input type="hidden" name="eski_ek_gosterge" value={eski.ek_gosterge} />
        <input type="hidden" name="eski_sds_orani" value={eski.sds_orani} />
        <input type="hidden" name="onceki_kadro_id" value={seciliKadro?.id ?? ''} />
        <input
          type="hidden"
          name="onceki_kadro_rol"
          value={seciliKadro ? seciliKadroRol : 'asil'}
        />
        <input type="hidden" name="yeni_kadro_id" value={yeniKadroIdState ?? ''} />

        {/* Dayanak ve Açıklama */}
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Dayanağı</label>
              <input name="dayanak" type="text" defaultValue="657 Sayılı Memurlar Yasasının 68. maddesi gereği"
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Açıklama</label>
              <input name="aciklama" type="text" placeholder="Gereğinde yapılacak açıklama"
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm" />
            </div>
          </div>
        </div>

        {/* Teklif eden / Onaylayan */}
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">16. Teklif eden</label>
              <select name="teklif_eden"
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm">
                <option value="">Seçiniz</option>
                {yardimcilar.map(y => (
                  <option key={y.sicil} value={y.sicil}>{y.ad}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">17. Onaylayan (Belediye Başkanı)</label>
              <p className="py-1.5 text-sm font-medium text-slate-700">{onaylayan || '—'}</p>
              <input type="hidden" name="onaylayan" value={onaylayan} />
            </div>
          </div>
        </div>

        {/* Tarih ve Kayıt */}
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">İşe başladığı tarih</label>
              <input name="ise_baslama_tarihi" type="date"
                defaultValue={(
                  yeniKayit
                    ? (personelAktif?.memuriyet_tarihi ?? personelAktif?.kuruma_giris_tarihi ?? '')
                    : (seciliKadro?.memuriyet_tarihi ?? '')
                ).toString().slice(0, 10)}
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Ayrıldığı tarih</label>
              <input name="ayrilis_tarihi" type="date"
                defaultValue={(
                  yeniKayit ? '' : (sonHareketAyrilis?.tarih ?? seciliKadro?.ayrilis_tarihi ?? '')
                ).toString().slice(0, 10)}
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Ayrılış Nedeni</label>
              <select name="ayrilis_nedeni" defaultValue={yeniKayit ? '' : (sonHareketAyrilis?.nedeni ?? '')}
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white">
                <option value="">Seçiniz</option>
                {ayrilisNedenleri.map(n => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Kayıt Tarihi</label>
              <input name="kayit_tarihi" type="date" defaultValue="" readOnly
                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm bg-slate-50 text-slate-400"
                title="Belgede boş bırakılır" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Kayıt No</label>
              <input type="text" readOnly value=""
                className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm bg-slate-50 text-slate-400"
                title="Belgede boş bırakılır" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Yürürlük Tarihi</label>
              <input name="yururluk_tarihi" type="date"
                defaultValue={(
                  yeniKayit
                    ? ''
                    : (seciliKadro?.memuriyet_tarihi ?? seciliKadro?.kuruma_giris_tarihi ?? '')
                ).toString().slice(0, 10)}
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
            </div>
          </div>
          <div className="mt-3">
            <label className="block text-xs font-medium text-slate-500 mb-1">Dağıtım (Müdürlükler)</label>
            <div className="flex flex-wrap gap-3">
              {mudurlukler.map(m => (
                <label key={m} className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" name="dagitim_mudurlukleri" value={m}
                    className="rounded border-slate-300 text-slate-600" />
                  <span className="text-sm text-slate-700">{m}</span>
                </label>
              ))}
            </div>
            <p className="text-xs text-slate-400 mt-1">Seçilen müdürlükler noktalı virgülle birleştirilerek kaydedilir.</p>
          </div>
        </div>

        </fieldset>

        <div className="flex justify-end gap-3">
          <Link href="/personel-hareketleri"
            className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50">
            İptal
          </Link>
          <button type="submit" disabled={isPending || detayKilitli}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg hover:bg-slate-700 disabled:opacity-50">
            {isPending ? 'Kaydediliyor…' : 'Kaydet'}
          </button>
          {kaydedildi && (
            <button
              type="button"
              onClick={handleKapat}
              className="px-4 py-2 text-sm font-medium text-rose-700 border border-rose-300 rounded-lg hover:bg-rose-50"
            >
              Kapat
            </button>
          )}
          <button
            type="button"
            onClick={handleWordIndir}
            className="px-4 py-2 text-sm font-medium text-indigo-700 border border-indigo-300 rounded-lg hover:bg-indigo-50"
          >
            Word İndir
          </button>
          <button
            type="button"
            onClick={handleExcelIndir}
            className="px-4 py-2 text-sm font-medium text-emerald-700 border border-emerald-300 rounded-lg hover:bg-emerald-50"
          >
            Excel İndir
          </button>
        </div>
      </form>

      {kadroSecModalAcik && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-4xl max-h-[80vh] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-700">Yeni Kadro Seçimi (Memur · durumu Boş)</h3>
              <button type="button" onClick={() => setKadroSecModalAcik(false)} className="text-sm text-slate-500 hover:text-slate-700">Kapat</button>
            </div>
            <div className="px-4 py-3 border-b border-slate-100 space-y-2">
              <button type="button" onClick={() => kadroyuBosalt({ kayitYolu: true })} className="px-3 py-1.5 rounded border border-amber-300 text-amber-700 hover:bg-amber-50">
                İlişkilendirilen kadroyu boşalt
              </button>
              <input
                type="text"
                value={kadroArama}
                onChange={(e) => setKadroArama(e.target.value)}
                placeholder="Hızlı arama: Kadro Sıra No / Kadro Derecesi / Kadro Unvanı"
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
              />
            </div>
            <div className="overflow-auto max-h-[55vh]">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="text-left px-3 py-2">Kadro Sıra No</th>
                    <th className="text-left px-3 py-2">Kadro Derecesi</th>
                    <th className="text-left px-3 py-2">Kadro Unvanı</th>
                    <th className="text-left px-3 py-2 w-28">İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bosKadrolarFiltreli.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-8 text-center text-slate-400">Uygun boş kadro bulunamadı.</td>
                    </tr>
                  ) : bosKadrolarFiltreli.map(k => (
                    <tr key={k.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2">{k.kadro_sira_no ?? '—'}</td>
                      <td className="px-3 py-2">{k.kadro_derecesi ?? '—'}</td>
                      <td className="px-3 py-2">{k.kadro_unvani ?? k.gorev_unvani ?? '—'}</td>
                      <td className="px-3 py-2">
                        <button type="button" onClick={() => kadroSec(k)} className="px-2 py-1 rounded border border-indigo-300 text-indigo-700 hover:bg-indigo-50">
                          Seç
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-end">
              <button type="button" onClick={() => setKadroSecModalAcik(false)} className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50">
                Tamam
              </button>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(hata)}
        onClose={() => setHata(null)}
        title="Uyarı"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700 whitespace-pre-wrap">{hata}</p>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setHata(null)}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg hover:bg-slate-700"
            >
              Tamam
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={kiyasAcik}
        onClose={kiyasHayir}
        title={kiyasSonuc?.aciklama?.includes('Vekalet farkı') ? 'Vekalet farkı karşılaştırması' : 'Kazanç kural karşılaştırması'}
        size="lg"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Girilen kazanç değerleri kural sonucu ile karşılaştırıldı. Kaydı işlemek için Evet, vazgeçmek için Hayır.
          </p>
          {kiyasSonuc?.aciklama && (
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              {kiyasSonuc.aciklama}
            </p>
          )}
          {kiyasSonuc && kiyasSonuc.satirlar.length > 0 && (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="text-left px-3 py-2 font-semibold text-slate-600">Alan</th>
                    <th className="text-left px-3 py-2 font-semibold text-slate-600">Giriş</th>
                    <th className="text-left px-3 py-2 font-semibold text-slate-600">
                      {kiyasSonuc?.aciklama?.includes('Vekalet farkı') ? 'Alınması gereken fark' : 'Kural'}
                    </th>
                    <th className="text-left px-3 py-2 font-semibold text-slate-600">Sonuç</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {kiyasSonuc.satirlar.map(s => (
                    <tr key={s.alan}>
                      <td className="px-3 py-2 text-slate-700">{s.alan}</td>
                      <td className="px-3 py-2 font-mono text-slate-800">{s.giris}</td>
                      <td className="px-3 py-2 font-mono text-slate-800">{s.kural}</td>
                      <td className="px-3 py-2">
                        {s.uygun ? (
                          <span className="text-green-700 font-medium">Uygun</span>
                        ) : (
                          <span className="text-red-700 font-medium">Değil</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={kiyasHayir}
              className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Hayır
            </button>
            <button
              type="button"
              onClick={kiyasEvet}
              disabled={isPending}
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-600 disabled:opacity-50"
            >
              Evet
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
