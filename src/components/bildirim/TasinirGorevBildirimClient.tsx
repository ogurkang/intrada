'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import {
  AramaKutusu,
  BosListeCta,
  DurumBandi,
  ExcelDugmesi,
  FiltrelenebilirTh,
  GeriDugmesi,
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
  Th,
  YazdirDugmesi,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { useIntradaTabRefresh } from '@/lib/intrada-tab-sync'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import { TASINIR_GOREVI_OPTIONS } from '@/lib/tasinir-gorevi'
import {
  tasinirGorevDurumGuncelle,
  tasinirGorevEkle,
  type TasinirGorevCakismaSecim,
} from '@/app/(dashboard)/bildirim/tasinir-gorev/actions'
import type { Tables } from '@/types/database'

function tasinirAuditDiff(onceki: unknown, sonraki: unknown) {
  const o = (onceki && typeof onceki === 'object' ? onceki : {}) as Record<string, unknown>
  const s = (sonraki && typeof sonraki === 'object' ? sonraki : {}) as Record<string, unknown>
  const alanlar = new Set([...Object.keys(o), ...Object.keys(s)])
  const etiket: Record<string, string> = {
    gorev_adi: 'Görev',
    aktif: 'Aktif',
  }
  const out: { alan: string; etiket: string; onceki: unknown; sonraki: unknown }[] = []
  for (const alan of alanlar) {
    const eski = o[alan] ?? null
    const yeni = s[alan] ?? null
    if (String(eski) === String(yeni)) continue
    out.push({ alan, etiket: etiket[alan] ?? alan, onceki: eski, sonraki: yeni })
  }
  return out
}

function tasinirAuditDeger(alan: string, deger: unknown): string {
  if (deger == null || deger === '') return '—'
  if (alan === 'aktif') return deger ? 'Aktif' : 'Pasif'
  return String(deger)
}

export type TasinirGorevListeSatir = {
  id: number
  sicil_no: string
  ad_soyad: string
  gorev_adi: string
  gorev_mudurlugu: string | null
  aktif: boolean
  baslangic_tarihi: string
}

interface Props {
  kayitlar: TasinirGorevListeSatir[]
  personeller: { sicil_no: string; ad_soyad: string }[]
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
}

type SiralamaAnahtar = 'sicil_no' | 'ad_soyad' | 'gorev_adi' | 'durum'

function durumEtiket(aktif: boolean): string {
  return aktif ? 'Aktif' : 'Pasif'
}

function formatTarih(val: string | null | undefined): string {
  if (!val) return '—'
  const d = val.slice(0, 10)
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(d)
  if (!m) return val
  return `${m[3]!.padStart(2, '0')}.${m[2]!.padStart(2, '0')}.${m[1]}`
}

export default function TasinirGorevBildirimClient({
  kayitlar,
  personeller,
  auditLoglarByRefId = {},
}: Props) {
  const router = useRouter()
  useIntradaTabRefresh('tasinir-gorev', router)

  const [arama, setArama] = useState('')
  const [ekleAcik, setEkleAcik] = useState(false)
  const [sicilArama, setSicilArama] = useState('')
  const [secilenSicil, setSecilenSicil] = useState('')
  const [aramaAcik, setAramaAcik] = useState(false)
  const [gorev, setGorev] = useState('')
  const [duzenle, setDuzenle] = useState<TasinirGorevListeSatir | null>(null)
  const [duzenleAktif, setDuzenleAktif] = useState(true)
  const [hata, setHata] = useState<string | null>(null)
  const [uyari, setUyari] = useState<string | null>(null)
  const [tamam, setTamam] = useState<string | null>(null)
  const [bekleyen, setBekleyen] = useState<'ekle' | 'durum' | null>(null)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [durumFiltre, setDurumFiltre] = useState<string[]>([])
  const [gorevFiltre, setGorevFiltre] = useState<string[]>([])
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [isPending, startTransition] = useTransition()

  const gorevSecenekleri = useMemo(
    () => Array.from(new Set(kayitlar.map(k => k.gorev_adi))).sort((a, b) => a.localeCompare(b, 'tr')),
    [kayitlar],
  )
  const durumSecenekleri = useMemo(() => ['Aktif', 'Pasif'], [])

  const modalAcik = ekleAcik || duzenle != null || uyari != null || tamam != null

  useListeOtomatikYenile(router, { duraklat: modalAcik || gecmisRefId != null })

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (e.data === 'refresh') router.refresh()
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [router])

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) {
      setYon(v => (v === 'asc' ? 'desc' : 'asc'))
      setSayfa(1)
      return
    }
    setSiralama(anahtar)
    setYon('asc')
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    const q = arama.toLocaleLowerCase('tr-TR')
    const list = kayitlar.filter(k => {
      if (durumFiltre.length && !durumFiltre.includes(durumEtiket(k.aktif))) return false
      if (gorevFiltre.length && !gorevFiltre.includes(k.gorev_adi)) return false
      if (!q) return true
      return (
        k.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        k.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        k.gorev_adi.toLocaleLowerCase('tr-TR').includes(q) ||
        (k.gorev_mudurlugu ?? '').toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      if ((siralama === 'sicil_no' || siralama === 'ad_soyad') && a.aktif !== b.aktif) {
        return a.aktif ? -1 : 1
      }
      let cmp = 0
      if (siralama === 'sicil_no') cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      else if (siralama === 'gorev_adi') cmp = a.gorev_adi.localeCompare(b.gorev_adi, 'tr')
      else if (siralama === 'durum') cmp = durumEtiket(a.aktif).localeCompare(durumEtiket(b.aktif), 'tr')
      else cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [kayitlar, arama, siralama, yon, durumFiltre, gorevFiltre])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      'tasinir-gorev',
      ['Sicil', 'Ad Soyad', 'Görev', 'Müdürlük', 'Durum', 'Başlangıç'],
      filtreli.map(k => [
        k.sicil_no,
        k.ad_soyad,
        k.gorev_adi,
        k.gorev_mudurlugu ?? '',
        k.aktif ? 'Aktif' : 'Pasif',
        formatTarih(k.baslangic_tarihi),
      ]),
    )
  }

  const filtreliPersonel = personeller
    .filter(
      p =>
        !sicilArama.trim() ||
        p.sicil_no.includes(sicilArama) ||
        p.ad_soyad.toLocaleLowerCase('tr-TR').includes(sicilArama.toLocaleLowerCase('tr-TR')),
    )
    .slice(0, 8)

  const secilen = personeller.find(p => p.sicil_no === secilenSicil)

  function kapatEkle() {
    setEkleAcik(false)
    setSecilenSicil('')
    setSicilArama('')
    setGorev('')
    setHata(null)
  }

  function handleEkle() {
    setHata(null)
    startTransition(async () => {
      const res = await tasinirGorevEkle(secilenSicil, gorev)
      if (res.hata) setHata(res.hata)
      else if (res.uyari) {
        setBekleyen('ekle')
        setUyari(res.uyari)
      } else if (res.tamam) {
        kapatEkle()
        setTamam(res.tamam)
        router.refresh()
      }
    })
  }

  function handleDurumKaydet() {
    if (!duzenle) return
    setHata(null)
    startTransition(async () => {
      const res = await tasinirGorevDurumGuncelle(duzenle.id, duzenleAktif)
      if (res.hata) setHata(res.hata)
      else if (res.uyari) {
        setBekleyen('durum')
        setUyari(res.uyari)
      } else {
        setDuzenle(null)
        if (res.tamam) setTamam(res.tamam)
        router.refresh()
      }
    })
  }

  function uyariHayir() {
    setUyari(null)
    setBekleyen(null)
  }

  function uyariSec(secim: TasinirGorevCakismaSecim) {
    const u = uyari
    setUyari(null)
    if (!u) return
    startTransition(async () => {
      if (bekleyen === 'ekle') {
        const res = await tasinirGorevEkle(secilenSicil, gorev, secim)
        setBekleyen(null)
        if (res.hata) setHata(res.hata)
        else {
          kapatEkle()
          if (res.tamam) setTamam(res.tamam)
          router.refresh()
        }
      } else if (bekleyen === 'durum' && duzenle) {
        const res = await tasinirGorevDurumGuncelle(duzenle.id, duzenleAktif, secim)
        setBekleyen(null)
        if (res.hata) setHata(res.hata)
        else {
          setDuzenle(null)
          if (res.tamam) setTamam(res.tamam)
          router.refresh()
        }
      }
    })
  }

  return (
    <div>
      <SayfaBasligi
        baslik="Taşınır Görev Bildirimi"
        aciklama="Taşınır Kayıt ve Kontrol yetkilileri. Pasif görevliler listede kalır."
      >
        <GeriDugmesi hedef="Bildirim Modülü" href="/bildirim" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YazdirDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi
          etiket="Yeni Personel Ekle"
          onClick={() => {
            setHata(null)
            setEkleAcik(true)
          }}
        />
      </SayfaBasligi>

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Ad, sicil, görev veya müdürlük ara…"
      />

      <ListeKarti>
          <ListeBaslikSatiri>
            <SiraNoTh />
            <SiralanabilirTh aktif={siralama === 'sicil_no'} yon={yon} onClick={() => siralamaDegistir('sicil_no')}>
              Sicil No
            </SiralanabilirTh>
            <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
              Ad Soyad
            </SiralanabilirTh>
            <FiltrelenebilirTh
              secenekler={gorevSecenekleri}
              secili={gorevFiltre}
              onChange={v => {
                setGorevFiltre(v)
                setSayfa(1)
              }}
            >
              <button
                type="button"
                onClick={() => siralamaDegistir('gorev_adi')}
                className={`inline-flex items-center gap-1 hover:text-slate-800 ${siralama === 'gorev_adi' ? 'text-slate-800' : ''}`}
                title="Sırala"
              >
                <span>Taşınır Görevi</span>
                <span className="text-[10px] leading-none" aria-hidden>
                  {siralama === 'gorev_adi' ? (yon === 'asc' ? '▲' : '▼') : '↕'}
                </span>
              </button>
            </FiltrelenebilirTh>
            <Th>Müdürlük</Th>
            <FiltrelenebilirTh
              hiza="center"
              secenekler={durumSecenekleri}
              secili={durumFiltre}
              onChange={v => {
                setDurumFiltre(v)
                setSayfa(1)
              }}
            >
              <button
                type="button"
                onClick={() => siralamaDegistir('durum')}
                className={`inline-flex items-center gap-1 hover:text-slate-800 ${siralama === 'durum' ? 'text-slate-800' : ''}`}
                title="Sırala"
              >
                <span>Durum</span>
                <span className="text-[10px] leading-none" aria-hidden>
                  {siralama === 'durum' ? (yon === 'asc' ? '▲' : '▼') : '↕'}
                </span>
              </button>
            </FiltrelenebilirTh>
            <Th hiza="center">Başlangıç</Th>
            <IslemlerTh />
          </ListeBaslikSatiri>
          <tbody className="divide-y divide-slate-100">
            {filtreli.length === 0 ? (
              <BosListeCta
                colSpan={8}
                metin="Kayıt bulunamadı."
                dugme={
                  <YeniKayitDugmesi
                    etiket="Yeni Personel Ekle"
                    onClick={() => {
                      setHata(null)
                      setEkleAcik(true)
                    }}
                  />
                }
              />
            ) : null}
            {sayfaSatirlari.map((row, idx) => {
              const refId = String(row.id)
              return (
                <tr key={row.id} className={row.aktif ? 'hover:bg-slate-50' : 'bg-slate-50/80 text-slate-500'}>
                  <td className="px-4 py-3 tabular-nums">{(guvenliSayfa - 1) * sayfaBoyutu + idx + 1}</td>
                  <td className="px-4 py-3 font-mono text-xs">{row.sicil_no}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{row.ad_soyad}</td>
                  <td className="px-4 py-3">{row.gorev_adi}</td>
                  <td className="px-4 py-3">{row.gorev_mudurlugu || '—'}</td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                        row.aktif ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {row.aktif ? 'Aktif' : 'Pasif'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center tabular-nums">{formatTarih(row.baslangic_tarihi)}</td>
                  <IslemlerHucresi
                    gecmis={{
                      sayi: (auditLoglarByRefId[refId] ?? []).length,
                      onClick: () => setGecmisRefId(refId),
                      title: 'Değişiklik geçmişi',
                    }}
                    duzenle={{
                      onClick: () => {
                        setHata(null)
                        setDuzenle(row)
                        setDuzenleAktif(row.aktif)
                      },
                      title: 'Düzenle',
                    }}
                  />
                </tr>
              )
            })}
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

      <Modal open={ekleAcik} onClose={kapatEkle} title="Yeni Personel Ekle" size="md">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Personel</label>
            {secilen ? (
              <div className="flex items-center justify-between p-3 border border-green-300 bg-green-50 rounded-lg">
                <div>
                  <span className="font-medium text-slate-800">{secilen.ad_soyad}</span>
                  <span className="text-xs text-slate-500 ml-2 font-mono">{secilen.sicil_no}</span>
                </div>
                <button type="button" onClick={() => setSecilenSicil('')} className="text-xs text-slate-600">
                  Değiştir
                </button>
              </div>
            ) : (
              <div className="relative">
                <input
                  placeholder="İsim veya sicil ara…"
                  value={sicilArama}
                  onChange={e => {
                    setSicilArama(e.target.value)
                    setAramaAcik(true)
                  }}
                  onFocus={() => setAramaAcik(true)}
                  onBlur={() => setTimeout(() => setAramaAcik(false), 200)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                {aramaAcik && filtreliPersonel.length > 0 && (
                  <ul className="absolute z-20 left-0 right-0 mt-1 border border-slate-200 rounded-lg max-h-48 overflow-y-auto bg-white shadow-lg">
                    {filtreliPersonel.map(p => (
                      <li key={p.sicil_no}>
                        <button
                          type="button"
                          className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50"
                          onMouseDown={() => {
                            setSecilenSicil(p.sicil_no)
                            setSicilArama('')
                            setAramaAcik(false)
                          }}
                        >
                          {p.ad_soyad} <span className="text-slate-400 font-mono text-xs ml-1">{p.sicil_no}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Taşınır Görevi</label>
            <select
              value={gorev}
              onChange={e => setGorev(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="">Seçiniz</option>
              {TASINIR_GOREVI_OPTIONS.map(opt => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
          {hata ? <DurumBandi tur="hata">{hata}</DurumBandi> : null}
          <div className="flex justify-end gap-2 pt-1 border-t border-slate-100">
            <button type="button" onClick={kapatEkle} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              İptal
            </button>
            <button
              type="button"
              disabled={isPending || !secilenSicil || !gorev}
              onClick={handleEkle}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg disabled:opacity-50"
            >
              {isPending ? 'Kaydediliyor…' : 'Kaydet'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={!!duzenle}
        onClose={() => setDuzenle(null)}
        title="Görev Durumu"
        size="sm"
      >
        {duzenle && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              {duzenle.sicil_no} — {duzenle.ad_soyad}
              <span className="block mt-1">{duzenle.gorev_adi}</span>
            </p>
            <label className="block text-sm font-medium text-slate-700">
              Durum
              <select
                value={duzenleAktif ? 'aktif' : 'pasif'}
                onChange={e => setDuzenleAktif(e.target.value === 'aktif')}
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              >
                <option value="aktif">Aktif</option>
                <option value="pasif">Pasif</option>
              </select>
            </label>
            {hata ? <DurumBandi tur="hata">{hata}</DurumBandi> : null}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDuzenle(null)} className="px-4 py-2 text-sm border rounded-lg">
                İptal
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleDurumKaydet}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg disabled:opacity-50"
              >
                {isPending ? 'Kaydediliyor…' : 'Kaydet'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!uyari} onClose={uyariHayir} title="Uyarı" size="md">
        <div className="space-y-4">
          <p className="text-sm text-slate-700">{uyari}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={uyariHayir}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-500 rounded-lg hover:bg-slate-600"
            >
              Hayır
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => uyariSec('devret')}
              className="px-4 py-2 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 disabled:opacity-50"
            >
              {isPending ? 'Kaydediliyor…' : 'Görevi Devret'}
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => uyariSec('evet')}
              className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              {isPending ? 'Kaydediliyor…' : 'Evet'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={!!tamam} onClose={() => setTamam(null)} title="Bilgi" size="md">
        <div className="space-y-4">
          {tamam ? <DurumBandi tur="basari">{tamam}</DurumBandi> : null}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setTamam(null)}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg"
            >
              Tamam
            </button>
          </div>
        </div>
      </Modal>

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisRefId ? (auditLoglarByRefId[gecmisRefId] ?? []) : []}
        baslik="Taşınır Görev Geçmişi"
        diffSatirlari={tasinirAuditDiff}
        degerGoster={tasinirAuditDeger}
      />
    </div>
  )
}
