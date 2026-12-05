'use client'

import Link from 'next/link'
import { useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import TerfiDonemGecmisPanel from '@/components/terfi/TerfiDonemGecmisPanel'
import {
  AlanEtiketi,
  AramaKutusu,
  BosListeCta,
  DurumBandi,
  ExcelDugmesi,
  FiltrelenebilirTh,
  FormAltCubugu,
  GeriDugmesi,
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
import type { Tables } from '@/types/database'
import { broadcastIntradaRefresh, useIntradaTabRefresh } from '@/lib/intrada-tab-sync'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

type TD = Tables<'terfi_donem'> & { kayit_sayisi?: number }
type AuditLog = Tables<'personel_audit_log'>

interface Props {
  donemler: TD[]
  auditLoglarByDonemId: Record<string, AuditLog[]>
  onEkle: (fd: FormData) => Promise<{ hata?: string }>
  onGuncelle: (id: number, fd: FormData) => Promise<{ hata?: string }>
  onKapat: (id: number) => Promise<{ hata?: string }>
  onAc: (id: number) => Promise<{ hata?: string }>
}

type SiralamaAnahtar = 'donem_adi' | 'baslangic_tarihi' | 'durum'
type OnayIslem = { tur: 'kapat' | 'ac'; id: number; etiket: string }

function tarih(t: string | null) {
  if (!t) return '—'
  return new Date(t).toLocaleDateString('tr-TR')
}

export default function TerfiDonemClient({
  donemler,
  auditLoglarByDonemId,
  onEkle,
  onGuncelle,
  onKapat,
  onAc,
}: Props) {
  const router = useRouter()
  useIntradaTabRefresh('terfi', router)

  const [yilFiltre, setYilFiltre] = useState(new Date().getFullYear())
  const [arama, setArama] = useState('')
  const [durumFiltre, setDurumFiltre] = useState<string[]>([])
  const [formAcik, setFormAcik] = useState(false)
  const [seciliDonem, setSeciliDonem] = useState<TD | null>(null)
  const [gecmisDonem, setGecmisDonem] = useState<TD | null>(null)
  const [onayIslem, setOnayIslem] = useState<OnayIslem | null>(null)
  const [sunuciHata, setSunuciHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('baslangic_tarihi')
  const [yon, setYon] = useState<SiralamaYon>('desc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const formRef = useRef<HTMLFormElement>(null)

  const modalAcik = formAcik || onayIslem != null || gecmisDonem != null
  useListeOtomatikYenile(router, { duraklat: modalAcik })

  const tumYillar = useMemo(() => {
    const s = new Set(donemler.map(d => d.yil))
    s.add(new Date().getFullYear())
    return Array.from(s).sort((a, b) => b - a)
  }, [donemler])

  const durumSecenekleri = useMemo(() => ['Açık', 'Kapalı'], [])

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon('asc')
    }
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    let list = donemler.filter(d => d.yil === yilFiltre)
    if (durumFiltre.length) list = list.filter(d => durumFiltre.includes(d.durum))
    if (q) {
      list = list.filter(d => {
        const ad = (d.donem_adi ?? `${d.yil} Dönemi`).toLocaleLowerCase('tr-TR')
        return ad.includes(q) || String(d.sira_no ?? '').toLocaleLowerCase('tr-TR').includes(q)
      })
    }
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'durum') cmp = a.durum.localeCompare(b.durum, 'tr')
      else if (siralama === 'baslangic_tarihi') {
        cmp = String(a.baslangic_tarihi ?? '').localeCompare(String(b.baslangic_tarihi ?? ''))
      } else {
        const adA = a.donem_adi ?? `${a.yil} Dönemi`
        const adB = b.donem_adi ?? `${b.yil} Dönemi`
        cmp = adA.localeCompare(adB, 'tr')
      }
      return yon === 'asc' ? cmp : -cmp
    })
  }, [donemler, yilFiltre, arama, durumFiltre, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      `terfi-donem-${yilFiltre}`,
      ['Sıra No', 'Dönem Adı', 'Başlangıç', 'Bitiş', 'Durum'],
      filtreli.map(row => [
        row.sira_no ?? '',
        row.donem_adi ?? `${row.yil} Dönemi`,
        tarih(row.baslangic_tarihi),
        tarih(row.bitis_tarihi),
        row.durum,
      ]),
    )
  }

  function yeniEkleAc() {
    setSeciliDonem(null)
    setSunuciHata(null)
    setFormAcik(true)
  }
  function duzenleAc(d: TD) {
    setSeciliDonem(d)
    setSunuciHata(null)
    setFormAcik(true)
  }
  function formKapat() {
    setFormAcik(false)
    setSeciliDonem(null)
    setSunuciHata(null)
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSunuciHata(null)
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const res = seciliDonem ? await onGuncelle(seciliDonem.id, fd) : await onEkle(fd)
      if (res.hata) setSunuciHata(res.hata)
      else {
        formKapat()
        broadcastIntradaRefresh('terfi')
        router.refresh()
      }
    })
  }

  function onaylaDurumIslem() {
    if (!onayIslem) return
    const { tur, id } = onayIslem
    startTransition(async () => {
      const res = tur === 'kapat' ? await onKapat(id) : await onAc(id)
      setOnayIslem(null)
      if (res.hata) setSunuciHata(res.hata)
      else {
        broadcastIntradaRefresh('terfi')
        router.refresh()
      }
    })
  }

  const d = seciliDonem
  const buYil = new Date().getFullYear()

  return (
    <div>
      <SayfaBasligi
        baslik="Terfi Hareketleri"
        aciklama="Dönem bazlı terfi işlemleri — Terfi Ettir önizlemesi"
      >
        <GeriDugmesi hedef="Terfi" href="/terfi" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YazdirDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi etiket="Yeni Dönem" onClick={yeniEkleAc} />
        <Link
          href="/terfi/bilgiler"
          className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 text-slate-700 bg-white hover:bg-slate-50"
        >
          Terfi Bilgileri
        </Link>
      </SayfaBasligi>

      {sunuciHata && !formAcik && !onayIslem ? (
        <DurumBandi tur="hata" onKapat={() => setSunuciHata(null)}>
          {sunuciHata}
        </DurumBandi>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <label className="inline-flex items-center gap-2 text-sm text-slate-600">
          Yıl
          <select
            value={yilFiltre}
            onChange={e => {
              setYilFiltre(Number(e.target.value))
              setSayfa(1)
            }}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
          >
            {tumYillar.map(y => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
      </div>

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Dönem adı veya sıra no ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <Th className="w-24">Dönem Sıra</Th>
          <SiralanabilirTh aktif={siralama === 'donem_adi'} yon={yon} onClick={() => siralamaDegistir('donem_adi')}>
            Dönem Adı
          </SiralanabilirTh>
          <SiralanabilirTh
            hiza="center"
            className="w-28"
            aktif={siralama === 'baslangic_tarihi'}
            yon={yon}
            onClick={() => siralamaDegistir('baslangic_tarihi')}
          >
            Başlangıç
          </SiralanabilirTh>
          <Th hiza="center" className="w-28">
            Bitiş
          </Th>
          <FiltrelenebilirTh
            hiza="center"
            className="w-24"
            secenekler={durumSecenekleri}
            secili={durumFiltre}
            onChange={v => {
              setDurumFiltre(v)
              setSayfa(1)
            }}
            sirala={{ aktif: siralama === 'durum', yon, onClick: () => siralamaDegistir('durum') }}
          >
            Durum
          </FiltrelenebilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta
              colSpan={8}
              metin={`${yilFiltre} yılında dönem kaydı yok.`}
              dugme={<YeniKayitDugmesi etiket="Yeni Dönem" onClick={yeniEkleAc} />}
            />
          ) : (
            sayfaSatirlari.map((row, i) => {
              const auditSayi = (auditLoglarByDonemId[String(row.id)] ?? []).length
              const etiket = row.donem_adi ?? `${row.yil} Dönemi`
              return (
                <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 text-center text-xs text-slate-400 tabular-nums">
                    {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{row.sira_no ?? '—'}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{etiket}</td>
                  <td className="px-4 py-3 text-center text-xs text-slate-500 tabular-nums">
                    {tarih(row.baslangic_tarihi)}
                  </td>
                  <td className="px-4 py-3 text-center text-xs text-slate-500 tabular-nums">{tarih(row.bitis_tarihi)}</td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${
                        row.durum === 'Açık' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {row.durum}
                    </span>
                  </td>
                  <IslemlerHucresi
                    gecmis={{
                      sayi: auditSayi,
                      onClick: () => setGecmisDonem(row),
                      title: 'Dönem işlem geçmişi',
                    }}
                    duzenle={{ onClick: () => duzenleAc(row), title: 'Düzenle' }}
                    detay={{ href: `/terfi/donem/${row.id}`, title: 'Dönem detayı', yeniSekme: true }}
                    ek={
                      row.durum === 'Açık' ? (
                        <button
                          type="button"
                          onClick={() =>
                            setOnayIslem({ tur: 'kapat', id: row.id, etiket })
                          }
                          disabled={isPending}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-red-600 hover:bg-red-50 transition-colors disabled:opacity-40"
                          title="Kapat"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
                            />
                          </svg>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setOnayIslem({ tur: 'ac', id: row.id, etiket })}
                          disabled={isPending}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-green-600 hover:bg-green-50 transition-colors disabled:opacity-40"
                          title="Aç"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                            />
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
          onBoyut={n => {
            setSayfaBoyutu(n)
            setSayfa(1)
          }}
        />
      ) : null}

      <Modal open={formAcik} onClose={formKapat} title={d ? 'Dönem Düzenle' : 'Yeni Dönem Ekle'} size="sm">
        <form ref={formRef} onSubmit={handleSubmit}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-4">
            <div>
              <AlanEtiketi zorunlu>Yıl</AlanEtiketi>
              <input
                name="yil"
                type="number"
                required
                defaultValue={d?.yil ?? buYil}
                min={2000}
                max={2100}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
              />
            </div>
            <div>
              <AlanEtiketi>Sıra No</AlanEtiketi>
              <input
                name="sira_no"
                type="text"
                defaultValue={d?.sira_no ?? ''}
                placeholder="2026/1"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
              />
            </div>
          </div>
          <div>
            <AlanEtiketi>Dönem Adı</AlanEtiketi>
            <input
              name="donem_adi"
              type="text"
              defaultValue={d?.donem_adi ?? ''}
              placeholder="Mart–Nisan 2026"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <AlanEtiketi zorunlu>Başlangıç</AlanEtiketi>
              <input
                name="baslangic_tarihi"
                type="date"
                required
                defaultValue={d?.baslangic_tarihi?.slice(0, 10) ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
              />
            </div>
            <div>
              <AlanEtiketi zorunlu>Bitiş</AlanEtiketi>
              <input
                name="bitis_tarihi"
                type="date"
                required
                defaultValue={d?.bitis_tarihi?.slice(0, 10) ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
              />
            </div>
          </div>
          {sunuciHata && formAcik ? <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{sunuciHata}</p> : null}
          <FormAltCubugu
            vazgec={{ onClick: formKapat }}
            kaydet={() => formRef.current?.requestSubmit()}
            kaydetEtiket={isPending ? 'Kaydediliyor…' : d ? 'Güncelle' : 'Kaydet'}
            kaydediliyor={isPending}
          />
        </form>
      </Modal>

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

      <TerfiDonemGecmisPanel
        acik={gecmisDonem != null}
        onKapat={() => setGecmisDonem(null)}
        auditLoglar={gecmisDonem ? (auditLoglarByDonemId[String(gecmisDonem.id)] ?? []) : []}
        baslik={
          gecmisDonem ? `Dönem Geçmişi — ${gecmisDonem.donem_adi ?? `${gecmisDonem.yil} Dönemi`}` : undefined
        }
      />
    </div>
  )
}