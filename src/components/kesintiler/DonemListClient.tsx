'use client'

import { useRef, useState, useTransition, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import {
  AlanEtiketi,
  AramaKutusu,
  BosListeCta,
  DurumBandi,
  ExcelDugmesi,
  FormAltCubugu,
  FiltrelenebilirTh,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  PdfDugmesi,
  SayfaBasligi,
  Sayfalama,
  SilOnayIcerik,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  Th,
  YazdirDugmesi,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { kesintiDonemAuditDiffSatirlari, kesintiDonemAuditDegerGoster } from '@/lib/kesinti-donem-audit'
import { broadcastIntradaRefresh, useIntradaTabRefresh } from '@/lib/intrada-tab-sync'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

type DonemSortSutun = 'sira_no' | 'donem_adi' | 'donem_turu' | 'baslangic_tarihi' | 'bitis_tarihi' | 'durum'
type OnayIslem = { tur: 'kapat' | 'ac'; id: number; etiket: string }

// ─── Tipler ──────────────────────────────────────────────────────────────────

export interface Donem {
  id:               number
  yil:              number
  sira_no:          string | null
  donem_adi:        string | null
  donem_turu?:      'normal' | 'fark' | string | null
  baslangic_tarihi: string
  bitis_tarihi:     string
  durum:            'Açık' | 'Kapalı'
  created_at:       string
  secim_sayisi?:    number
}

export interface IzinSatir {
  sira_no:   string | null
  sicil_no:  string | null
  ad_soyad:  string | null
  tur:       string | null
  baslama:   string | null
  ayrilis:   string | null
  gun:       number | null
}

interface Props {
  baslik:      string
  kod:         string
  donemler:    Donem[]
  /** Opsiyonel: Başlık altında gösterilecek kural metni (örn. İZY için) */
  kuralMetni?: string
  /** true ise Seçim sütunu ve SecimModal gizlenir (IZY, IVY detay sayfasında seçim yapıldığı için) */
  hideSecimColumn?: boolean
  onEkle:      (fd: FormData) => Promise<{ hata?: string; uyari?: string; donemId?: number; aradaKalan?: boolean }>
  onGuncelle:  (id: number, fd: FormData) => Promise<{ hata?: string }>
  onKapat:     (id: number) => Promise<{ hata?: string }>
  onAc:        (id: number) => Promise<{ hata?: string }>
  onSecimGetir:(donem_id: number) => Promise<{ izinler: IzinSatir[]; secimler: { izin_sira_no: string; dahil: boolean }[] }>
  onSecimKaydet:(donem_id: number, secimler: { izin_sira_no: string; dahil: boolean }[]) => Promise<{ hata?: string }>
  /** Detay sayfası varsa base URL (örn. "/kesintiler/ayy"). Eklenince tabloya Hesap butonu eklenir. */
  detayBase?:  string
  /** AYY: kapalı dönem tarihîdir; yeniden aç butonu gizlenir. */
  kapaliDonemAcilamaz?: boolean
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
}

function tarih(t: string | null) {
  if (!t) return '—'
  return new Date(t).toLocaleDateString('tr-TR')
}

// ─── Seçim Modalı ────────────────────────────────────────────────────────────
function SecimModal({
  open, onClose, donem, onGetir, onKaydet, onKaydetSonrasi,
}: {
  open: boolean; onClose: () => void; donem: Donem | null
  onGetir: (id: number) => Promise<{ izinler: IzinSatir[]; secimler: { izin_sira_no: string; dahil: boolean }[] }>
  onKaydet: (id: number, s: { izin_sira_no: string; dahil: boolean }[]) => Promise<{ hata?: string }>
  onKaydetSonrasi?: () => void
}) {
  const [yukleniyor, setYukleniyor] = useState(false)
  const [izinler, setIzinler]       = useState<IzinSatir[]>([])
  const [secimler, setSecimler]     = useState<Map<string, boolean>>(new Map())
  const [hata, setHata]             = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  async function yukle() {
    if (!donem) return
    setYukleniyor(true)
    setHata(null)
    const { izinler: izL, secimler: secL } = await onGetir(donem.id)
    const sMap = new Map<string, boolean>()
    secL.forEach(s => sMap.set(s.izin_sira_no, s.dahil))
    // Henüz seçim kaydı olmayan izinleri de dahil et (varsayılan: dahil)
    izL.forEach(iz => { if (iz.sira_no && !sMap.has(iz.sira_no)) sMap.set(iz.sira_no, true) })
    setIzinler(izL)
    setSecimler(sMap)
    setYukleniyor(false)
  }

  // Modal açıldığında izinleri yükle
  useEffect(() => {
    if (!open || !donem) return
    void yukle()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- donem kimliği yeterli
  }, [open, donem?.id])

  function toggle(sira_no: string) {
    setSecimler(prev => {
      const next = new Map(prev)
      next.set(sira_no, !prev.get(sira_no))
      return next
    })
  }

  function hepsiniSec(dahil: boolean) {
    setSecimler(prev => {
      const next = new Map(prev)
      izinler.forEach(iz => { if (iz.sira_no) next.set(iz.sira_no, dahil) })
      return next
    })
  }

  function kaydet() {
    if (!donem) return
    setHata(null)
    startTransition(async () => {
      const payload = Array.from(secimler.entries()).map(([izin_sira_no, dahil]) => ({ izin_sira_no, dahil }))
      const res = await onKaydet(donem.id, payload)
      if (res.hata) setHata(res.hata)
      else {
        onClose()
        onKaydetSonrasi?.()
      }
    })
  }

  const dahilSayisi = Array.from(secimler.values()).filter(Boolean).length

  return (
    <Modal open={open} onClose={onClose} title={donem ? `Seçim Yönetimi — ${donem.donem_adi ?? donem.sira_no ?? donem.id}` : ''} size="lg">
      {yukleniyor ? (
        <p className="text-center py-8 text-slate-400">İzin kayıtları yükleniyor…</p>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-600">
              {tarih(donem?.baslangic_tarihi ?? null)} – {tarih(donem?.bitis_tarihi ?? null)} arasındaki izinler
            </p>
            <div className="flex gap-2">
              <button onClick={() => hepsiniSec(true)}
                className="text-xs px-3 py-1.5 border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-600">Tümünü Dahil Et</button>
              <button onClick={() => hepsiniSec(false)}
                className="text-xs px-3 py-1.5 border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-600">Tümünü Çıkar</button>
            </div>
          </div>

          {izinler.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-6">Bu dönem aralığında izin kaydı bulunamadı.</p>
          ) : (
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="w-10 px-3 py-2.5 text-center">
                      <span className="text-slate-400 font-medium">{dahilSayisi}/{izinler.length}</span>
                    </th>
                    <th className="text-left px-3 py-2.5 font-semibold text-slate-600">Sıra No</th>
                    <th className="text-left px-3 py-2.5 font-semibold text-slate-600">Personel</th>
                    <th className="text-left px-3 py-2.5 font-semibold text-slate-600">Tür</th>
                    <th className="text-left px-3 py-2.5 font-semibold text-slate-600">Başlangıç</th>
                    <th className="text-left px-3 py-2.5 font-semibold text-slate-600">Bitiş</th>
                    <th className="text-right px-3 py-2.5 font-semibold text-slate-600">Gün</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                  {izinler.map(iz => {
                    const dahil = iz.sira_no ? (secimler.get(iz.sira_no) ?? true) : true
                    return (
                      <tr key={iz.sira_no} className={`transition-colors ${dahil ? 'hover:bg-slate-50' : 'bg-slate-50 opacity-50'}`}>
                        <td className="px-3 py-2 text-center">
                          <input type="checkbox" checked={dahil}
                            onChange={() => iz.sira_no && toggle(iz.sira_no)}
                            className="w-4 h-4 rounded border-slate-300 text-slate-800" />
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-500">{iz.sira_no ?? '—'}</td>
                        <td className="px-3 py-2 font-medium text-slate-800">{iz.ad_soyad ?? iz.sicil_no ?? '—'}</td>
                        <td className="px-3 py-2 text-slate-600">{iz.tur ?? '—'}</td>
                        <td className="px-3 py-2 tabular-nums text-slate-500">{tarih(iz.baslama)}</td>
                        <td className="px-3 py-2 tabular-nums text-slate-500">{tarih(iz.ayrilis)}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-medium text-slate-700">{iz.gun ?? '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {hata && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{hata}</p>}

          <div className="flex justify-end gap-3 pt-1">
            <button type="button" onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors">İptal</button>
            <button type="button" onClick={kaydet} disabled={isPending}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg hover:bg-slate-700 transition-colors disabled:opacity-50">
              {isPending ? 'Kaydediliyor…' : `Seçimi Kaydet (${dahilSayisi} dahil)`}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}

// ─── Dönem Formu ─────────────────────────────────────────────────────────────
function DonemForm({
  open, onClose, secili, onSubmit, isPending, hata, showDonemTuru = false,
}: {
  open: boolean; onClose: () => void; secili: Donem | null
  onSubmit: (fd: FormData) => Promise<void>; isPending: boolean; hata: string | null; showDonemTuru?: boolean
}) {
  const d = secili
  const buYil = new Date().getFullYear()
  const formRef = useRef<HTMLFormElement>(null)

  return (
    <Modal open={open} onClose={onClose} title={d ? 'Dönem Düzenle' : 'Yeni Dönem Ekle'} size="sm">
      <form
        ref={formRef}
        onSubmit={async e => { e.preventDefault(); await onSubmit(new FormData(e.currentTarget)) }}
        className="space-y-4"
      >
        <div className="grid grid-cols-2 gap-4">
          <div>
            <AlanEtiketi zorunlu>Yıl</AlanEtiketi>
            <input name="yil" type="number" required defaultValue={d?.yil ?? buYil} min={2000} max={2100}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500" />
          </div>
          <div>
            <AlanEtiketi>Sıra No</AlanEtiketi>
            <input name="sira_no" type="text" defaultValue={d?.sira_no ?? ''}
              placeholder="2024/1"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500" />
          </div>
        </div>
        <div>
          <AlanEtiketi>Dönem Adı</AlanEtiketi>
          <input name="donem_adi" type="text" defaultValue={d?.donem_adi ?? ''}
            placeholder="Ocak 2024"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500" />
        </div>
        {showDonemTuru && (
          <div>
            <AlanEtiketi zorunlu>Dönem Türü</AlanEtiketi>
            <select
              name="donem_turu"
              required
              defaultValue={String(d?.donem_turu ?? 'normal')}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
            >
              <option value="normal">Normal</option>
              <option value="fark">Fark</option>
            </select>
            <p className="text-xs text-slate-400 mt-1">OD/SD zinciri yalnızca aynı tür dönemler arasında işler.</p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <AlanEtiketi zorunlu>Başlangıç</AlanEtiketi>
            <input name="baslangic_tarihi" type="date" required defaultValue={d?.baslangic_tarihi ?? ''}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500" />
          </div>
          <div>
            <AlanEtiketi zorunlu>Bitiş</AlanEtiketi>
            <input name="bitis_tarihi" type="date" required defaultValue={d?.bitis_tarihi ?? ''}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500" />
          </div>
        </div>

        {hata ? <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{hata}</p> : null}

        <FormAltCubugu
          vazgec={{ onClick: onClose }}
          kaydet={() => formRef.current?.requestSubmit()}
          kaydetEtiket={isPending ? 'Kaydediliyor…' : d ? 'Güncelle' : 'Kaydet'}
          kaydediliyor={isPending}
        />
      </form>
    </Modal>
  )
}

// ─── Ana Bileşen ─────────────────────────────────────────────────────────────
export default function DonemListClient({
  baslik, kod, donemler, onEkle, onGuncelle, onKapat, onAc, onSecimGetir, onSecimKaydet, detayBase, kuralMetni, hideSecimColumn, kapaliDonemAcilamaz = false,
  auditLoglarByRefId = {},
}: Props) {
  const showDonemTuru = kod === 'AYY'
  const router = useRouter()
  useIntradaTabRefresh('kesintiler', router)

  const [yilFiltre, setYilFiltre]     = useState(new Date().getFullYear())
  const [arama, setArama]             = useState('')
  const [durumFiltre, setDurumFiltre] = useState<string[]>([])
  const [turFiltre, setTurFiltre]     = useState<string[]>([])
  const [formAcik, setFormAcik]       = useState(false)
  const [secimAcik, setSecimAcik]     = useState(false)
  const [seciliDonem, setSeciliDonem] = useState<Donem | null>(null)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [onayIslem, setOnayIslem]     = useState<OnayIslem | null>(null)
  const [sunuciHata, setSunuciHata]   = useState<string | null>(null)
  const [uyariPopup, setUyariPopup]   = useState<{
    baslik?: string
    metin: string
    donemId?: number
    aradaKalan?: boolean
  } | null>(null)
  const [isPending, startTransition]  = useTransition()
  const [sortSutun, setSortSutun]     = useState<DonemSortSutun>('baslangic_tarihi')
  const [sortYon, setSortYon]         = useState<SiralamaYon>('desc')
  const [sayfa, setSayfa]             = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  const modalAcik = formAcik || secimAcik || onayIslem != null || gecmisRefId != null || uyariPopup != null
  useListeOtomatikYenile(router, { duraklat: modalAcik })

  const durumSecenekleri = useMemo(() => ['Açık', 'Kapalı'], [])
  const turSecenekleri = useMemo(() => ['Normal', 'Fark'], [])

  function handleSutunTikla(sutun: DonemSortSutun) {
    if (sortSutun === sutun) setSortYon(y => y === 'asc' ? 'desc' : 'asc')
    else { setSortSutun(sutun); setSortYon('asc') }
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    let list = donemler.filter(d => d.yil === yilFiltre)
    if (durumFiltre.length) list = list.filter(d => durumFiltre.includes(d.durum))
    if (showDonemTuru && turFiltre.length) {
      list = list.filter(d => {
        const etiket = String(d.donem_turu ?? 'normal') === 'fark' ? 'Fark' : 'Normal'
        return turFiltre.includes(etiket)
      })
    }
    if (q) {
      list = list.filter(d =>
        (d.donem_adi ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        (d.sira_no ?? '').toLocaleLowerCase('tr-TR').includes(q)
      )
    }
    return [...list].sort((a, b) => {
      let fark = 0
      if (sortSutun === 'sira_no') {
        fark = (a.sira_no ?? '').localeCompare(b.sira_no ?? '', 'tr', { numeric: true })
      } else if (sortSutun === 'donem_adi') {
        fark = (a.donem_adi ?? '').localeCompare(b.donem_adi ?? '', 'tr')
      } else if (sortSutun === 'donem_turu') {
        fark = String(a.donem_turu ?? 'normal').localeCompare(String(b.donem_turu ?? 'normal'), 'tr')
      } else if (sortSutun === 'baslangic_tarihi') {
        fark = a.baslangic_tarihi.localeCompare(b.baslangic_tarihi)
      } else if (sortSutun === 'bitis_tarihi') {
        fark = a.bitis_tarihi.localeCompare(b.bitis_tarihi)
      } else if (sortSutun === 'durum') {
        fark = a.durum.localeCompare(b.durum, 'tr')
      }
      return sortYon === 'asc' ? fark : -fark
    })
  }, [donemler, yilFiltre, arama, durumFiltre, turFiltre, showDonemTuru, sortSutun, sortYon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  const tumYillar = useMemo(() => {
    const yillar = new Set(donemler.map(d => d.yil))
    yillar.add(new Date().getFullYear())
    return Array.from(yillar).sort((a, b) => b - a)
  }, [donemler])

  function yeniEkleAc()           { setSeciliDonem(null); setSunuciHata(null); setFormAcik(true) }
  function duzenleAc(d: Donem)    { setSeciliDonem(d);    setSunuciHata(null); setFormAcik(true) }
  function secimAc(d: Donem)      { setSeciliDonem(d); setSecimAcik(true) }
  function formKapat()            { setFormAcik(false); setSeciliDonem(null); setSunuciHata(null) }

  async function handleSubmit(fd: FormData) {
    setSunuciHata(null)
    startTransition(async () => {
      if (seciliDonem) {
        const res = await onGuncelle(seciliDonem.id, fd)
        if (res.hata) setSunuciHata(res.hata)
        else {
          formKapat()
          broadcastIntradaRefresh('kesintiler')
          router.refresh()
        }
        return
      }

      const res = await onEkle(fd)
      if (res.hata) setSunuciHata(res.hata)
      else {
        formKapat()
        broadcastIntradaRefresh('kesintiler')
        router.refresh()
        if (res.uyari) {
          setUyariPopup({
            metin: res.uyari,
            donemId: res.donemId,
            aradaKalan: res.aradaKalan === true,
          })
        }
      }
    })
  }

  function kapatTikla(d: Donem) {
    if (kapaliDonemAcilamaz) {
      setUyariPopup({
        baslik: 'Dönem Kapatma',
        metin: 'Yeni bir dönem açtığınızda açık dönem kendiliğinden kapanacaktır.',
      })
      return
    }
    setOnayIslem({ tur: 'kapat', id: d.id, etiket: d.donem_adi ?? `${d.yil} Dönemi` })
  }

  function acTikla(d: Donem) {
    if (kapaliDonemAcilamaz) {
      setUyariPopup({
        baslik: 'Dönem Açma',
        metin: 'Kapalı dönem yeniden açılamaz. İşlemlerinizi aktif dönem içerisinde gerçekleştiriniz.',
      })
      return
    }
    setOnayIslem({ tur: 'ac', id: d.id, etiket: d.donem_adi ?? `${d.yil} Dönemi` })
  }

  function onaylaDurumIslem() {
    if (!onayIslem) return
    const { tur, id } = onayIslem
    startTransition(async () => {
      const res = tur === 'kapat' ? await onKapat(id) : await onAc(id)
      setOnayIslem(null)
      if (res.hata) setSunuciHata(res.hata)
      else {
        broadcastIntradaRefresh('kesintiler')
        router.refresh()
      }
    })
  }

  function excelIndir() {
    const basliklar = showDonemTuru
      ? ['Sıra No', 'Dönem Adı', 'Tür', 'Başlangıç', 'Bitiş', 'Durum', 'Seçim']
      : ['Sıra No', 'Dönem Adı', 'Başlangıç', 'Bitiş', 'Durum', 'Seçim']
    listeCsvIndir(
      `kesinti-donem-${kod}-${yilFiltre}`,
      hideSecimColumn ? basliklar.slice(0, -1) : basliklar,
      filtreli.map(d => {
        const turEtiket = String(d.donem_turu ?? 'normal') === 'fark' ? 'Fark' : 'Normal'
        const row = [
          d.sira_no ?? '',
          d.donem_adi ?? `${d.yil} Dönemi`,
          ...(showDonemTuru ? [turEtiket] : []),
          tarih(d.baslangic_tarihi),
          tarih(d.bitis_tarihi),
          d.durum,
        ]
        if (!hideSecimColumn) row.push(d.secim_sayisi != null ? String(d.secim_sayisi) : '')
        return row
      }),
    )
  }

  const acikSayisi = donemler.filter(d => d.durum === 'Açık' && d.yil === yilFiltre).length
  const colSpan = 7 + (showDonemTuru ? 1 : 0) + (hideSecimColumn ? 0 : 1)

  return (
    <div>
      <SayfaBasligi
        baslik={baslik}
        aciklama={
          acikSayisi > 0
            ? `${yilFiltre} yılı — ${acikSayisi} açık dönem`
            : `${yilFiltre} yılı — açık dönem yok`
        }
      >
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YazdirDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi etiket="Yeni Dönem" onClick={yeniEkleAc} />
      </SayfaBasligi>

      {kuralMetni ? (
        <p className="text-sm leading-6 text-slate-600 mb-4 max-w-4xl">{kuralMetni}</p>
      ) : null}

      {sunuciHata && !formAcik && !onayIslem ? (
        <DurumBandi tur="hata" onKapat={() => setSunuciHata(null)}>{sunuciHata}</DurumBandi>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <label className="inline-flex items-center gap-2 text-sm text-slate-600">
          Yıl
          <select
            value={yilFiltre}
            onChange={e => { setYilFiltre(Number(e.target.value)); setSayfa(1) }}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
          >
            {tumYillar.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      </div>

      <AramaKutusu
        value={arama}
        onChange={v => { setArama(v); setSayfa(1) }}
        placeholder="Dönem adı veya sıra no…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh className="w-24" aktif={sortSutun === 'sira_no'} yon={sortYon} onClick={() => handleSutunTikla('sira_no')}>
            Dönem Sıra
          </SiralanabilirTh>
          <SiralanabilirTh aktif={sortSutun === 'donem_adi'} yon={sortYon} onClick={() => handleSutunTikla('donem_adi')}>
            Dönem Adı
          </SiralanabilirTh>
          {showDonemTuru ? (
            <FiltrelenebilirTh
              hiza="center"
              className="w-24"
              secenekler={turSecenekleri}
              secili={turFiltre}
              onChange={v => { setTurFiltre(v); setSayfa(1) }}
              sirala={{ aktif: sortSutun === 'donem_turu', yon: sortYon, onClick: () => handleSutunTikla('donem_turu') }}
            >
              Tür
            </FiltrelenebilirTh>
          ) : null}
          <SiralanabilirTh hiza="center" className="w-28" aktif={sortSutun === 'baslangic_tarihi'} yon={sortYon} onClick={() => handleSutunTikla('baslangic_tarihi')}>
            Başlangıç
          </SiralanabilirTh>
          <SiralanabilirTh hiza="center" className="w-28" aktif={sortSutun === 'bitis_tarihi'} yon={sortYon} onClick={() => handleSutunTikla('bitis_tarihi')}>
            Bitiş
          </SiralanabilirTh>
          {!hideSecimColumn ? <Th hiza="center" className="w-20">Seçim</Th> : null}
          <FiltrelenebilirTh
            hiza="center"
            className="w-24"
            secenekler={durumSecenekleri}
            secili={durumFiltre}
            onChange={v => { setDurumFiltre(v); setSayfa(1) }}
            sirala={{ aktif: sortSutun === 'durum', yon: sortYon, onClick: () => handleSutunTikla('durum') }}
          >
            Durum
          </FiltrelenebilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta
              colSpan={colSpan}
              metin={`${yilFiltre} yılında dönem kaydı yok.`}
              dugme={<YeniKayitDugmesi etiket="Yeni Dönem" onClick={yeniEkleAc} />}
            />
          ) : (
            sayfaSatirlari.map((d, i) => {
              const etiket = d.donem_adi ?? `${d.yil} Dönemi`
              const auditSayi = (auditLoglarByRefId[String(d.id)] ?? []).length
              return (
                <tr
                  key={d.id}
                  className={`hover:bg-slate-50 transition-colors ${detayBase ? 'cursor-pointer' : ''}`}
                  onClick={detayBase ? (e) => {
                    if ((e.target as HTMLElement).closest('button, a')) return
                    router.push(`${detayBase}/${d.id}`)
                  } : undefined}
                >
                  <td className="px-4 py-3 text-center text-xs text-slate-400 tabular-nums">
                    {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{d.sira_no ?? '—'}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{etiket}</td>
                  {showDonemTuru ? (
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                        String(d.donem_turu ?? 'normal') === 'fark' ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'
                      }`}>
                        {String(d.donem_turu ?? 'normal') === 'fark' ? 'Fark' : 'Normal'}
                      </span>
                    </td>
                  ) : null}
                  <td className="px-4 py-3 text-center text-xs text-slate-500 tabular-nums">{tarih(d.baslangic_tarihi)}</td>
                  <td className="px-4 py-3 text-center text-xs text-slate-500 tabular-nums">{tarih(d.bitis_tarihi)}</td>
                  {!hideSecimColumn ? (
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => secimAc(d)}
                        className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                      >
                        {d.secim_sayisi != null ? `${d.secim_sayisi} kayıt` : 'Yönet'}
                      </button>
                    </td>
                  ) : null}
                  <td className="px-4 py-3 text-center">
                    <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${
                      d.durum === 'Açık' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                    }`}>
                      {d.durum}
                    </span>
                  </td>
                  <IslemlerHucresi
                    gecmis={{
                      sayi: auditSayi,
                      onClick: () => setGecmisRefId(String(d.id)),
                      title: 'Dönem işlem geçmişi',
                    }}
                    duzenle={{ onClick: () => duzenleAc(d), title: 'Düzenle' }}
                    detay={
                      detayBase
                        ? { href: `${detayBase}/${d.id}`, title: 'Detay', yeniSekme: false }
                        : undefined
                    }
                    ek={
                      d.durum === 'Açık' ? (
                        <button
                          type="button"
                          onClick={() => kapatTikla(d)}
                          disabled={isPending}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-red-600 hover:bg-red-50 transition-colors disabled:opacity-40"
                          title="Kapat"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                          </svg>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => acTikla(d)}
                          disabled={isPending}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-green-600 hover:bg-green-50 transition-colors disabled:opacity-40"
                          title="Aç"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </button>
                      )
                    }
                  />
                </tr>
              )
            })
          )}
        </tbody>
      </ListeKarti>

      {filtreli.length > 0 ? (
        <Sayfalama
          sayfa={guvenliSayfa}
          toplamSayfa={toplamSayfa}
          sayfaBoyutu={sayfaBoyutu}
          toplamKayit={filtreli.length}
          onSayfa={setSayfa}
          onBoyut={n => { setSayfaBoyutu(n); setSayfa(1) }}
        />
      ) : null}

      <Modal open={onayIslem != null} onClose={() => !isPending && setOnayIslem(null)} title="Onay" size="sm">
        {onayIslem ? (
          <SilOnayIcerik
            kayitAdi={onayIslem.etiket}
            aciklama={
              onayIslem.tur === 'kapat'
                ? `«${onayIslem.etiket}» kapatılacak. Onaylıyor musunuz?`
                : `«${onayIslem.etiket}» tekrar açılacak. Onaylıyor musunuz?`
            }
            onIptal={() => setOnayIslem(null)}
            onOnay={onaylaDurumIslem}
            yukleniyor={isPending}
            onayEtiket={onayIslem.tur === 'kapat' ? 'Kapat' : 'Aç'}
          />
        ) : null}
      </Modal>

      <DonemForm
        open={formAcik} onClose={formKapat} secili={seciliDonem}
        onSubmit={handleSubmit} isPending={isPending} hata={sunuciHata} showDonemTuru={showDonemTuru}
      />

      {!hideSecimColumn && (
        <SecimModal
          open={secimAcik} onClose={() => setSecimAcik(false)}
          donem={seciliDonem}
          onGetir={onSecimGetir}
          onKaydet={onSecimKaydet}
          onKaydetSonrasi={() => {
            broadcastIntradaRefresh('kesintiler')
            router.refresh()
          }}
        />
      )}

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisRefId ? (auditLoglarByRefId[gecmisRefId] ?? []) : []}
        baslik={`${baslik} — Dönem Geçmişi`}
        diffSatirlari={kesintiDonemAuditDiffSatirlari}
        degerGoster={kesintiDonemAuditDegerGoster}
      />

      <Modal
        open={uyariPopup != null}
        onClose={() => setUyariPopup(null)}
        title={
          uyariPopup?.baslik
            ?? (uyariPopup?.aradaKalan ? 'Arada Kalan İzin' : 'Arada Kalan Kontrolü')
        }
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">{uyariPopup?.metin}</p>
          <div className="flex flex-wrap justify-end gap-2">
            {uyariPopup?.aradaKalan && detayBase && uyariPopup.donemId != null ? (
              <>
                <button
                  type="button"
                  onClick={() => setUyariPopup(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Kapat
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = uyariPopup.donemId
                    setUyariPopup(null)
                    if (id != null) router.push(`${detayBase}/${id}`)
                  }}
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg hover:bg-slate-700"
                >
                  Dönem Detayına Git
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setUyariPopup(null)}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg hover:bg-slate-700"
              >
                Tamam
              </button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  )
}
