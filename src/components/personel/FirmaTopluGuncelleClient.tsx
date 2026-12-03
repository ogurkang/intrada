'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import {
  FIRMA_TOPLU_ALANLAR,
  FIRMA_TOPLU_VARSAYILAN_ALANLAR,
  firmaTopluAlan,
  type FirmaTopluAlanTanım,
  type FirmaTopluSatir,
} from '@/lib/firma-toplu-guncelle-alanlar'
import { adabelGorevSecenekleri } from '@/lib/adabel-gorev-secenek'
import { GOREV_DURUMU_OPTIONS, GOREV_TURU_OPTIONS } from '@/lib/gorev-bilgileri'
import { trNormalize } from '@/lib/turkce-search'
import { baslikYazimControlledChange } from '@/lib/tr-baslik-yazim-dom'
import type { FirmaTopluKayitSatir } from '@/app/(dashboard)/firma-calisanlar/toplu-guncelle/actions'
import Modal from '@/components/ui/Modal'
import { KalemDuzenleDugmesi } from '@/components/ui/TabloIslemIkonlari'

type Props = {
  data: FirmaTopluSatir[]
  mudurluler: string[]
  gorevTanimlari: string[]
  ogrenimler: string[]
  onSatirKaydet: (
    id: number,
    degerler: Record<string, string | null>,
  ) => Promise<{ hata?: string }>
  onTopluKaydet: (
    satirlar: FirmaTopluKayitSatir[],
  ) => Promise<{ hata?: string; kaydedilen?: number }>
}

const inputCls =
  'w-full min-w-[8rem] px-2 py-1.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500'

function satirTamamMi(
  degerler: Record<string, string>,
  aktifKeys: string[],
): boolean {
  return aktifKeys.every(k => String(degerler[k] ?? '').trim() !== '')
}

export default function FirmaTopluGuncelleClient({
  data,
  mudurluler,
  gorevTanimlari,
  ogrenimler,
  onSatirKaydet,
  onTopluKaydet,
}: Props) {
  const [sekme, setSekme] = useState<'liste' | 'toplu'>('liste')
  const [liste, setListe] = useState(data)
  const [aktifAlanlar, setAktifAlanlar] = useState<string[]>([...FIRMA_TOPLU_VARSAYILAN_ALANLAR])
  const [form, setForm] = useState<Record<number, Record<string, string>>>(() => {
    const bas: Record<number, Record<string, string>> = {}
    for (const s of data) {
      bas[s.id] = {}
      for (const a of FIRMA_TOPLU_ALANLAR) {
        bas[s.id]![a.key] = s.degerler[a.key] ?? ''
      }
    }
    return bas
  })
  const [duzenlenenId, setDuzenlenenId] = useState<number | null>(null)
  const [baslikModal, setBaslikModal] = useState(false)
  const [baslikSecim, setBaslikSecim] = useState<string[]>([])
  const [arama, setArama] = useState('')
  const [hata, setHata] = useState<string | null>(null)
  const [mesaj, setMesaj] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const aktifTanimlar = useMemo(
    () => aktifAlanlar.map(k => firmaTopluAlan(k)).filter(Boolean) as FirmaTopluAlanTanım[],
    [aktifAlanlar],
  )

  const eklenebilir = useMemo(
    () => FIRMA_TOPLU_ALANLAR.filter(a => !aktifAlanlar.includes(a.key)),
    [aktifAlanlar],
  )

  const filtreli = useMemo(() => {
    const q = trNormalize(arama)
    if (!q) return liste
    return liste.filter(
      s =>
        trNormalize(s.ad_soyad).includes(q) ||
        trNormalize(s.sira_no ?? '').includes(q) ||
        trNormalize(s.degerler.sicil_no ?? '').includes(q),
    )
  }, [liste, arama])

  function secenekler(tanim: FirmaTopluAlanTanım, mevcut?: string): string[] {
    switch (tanim.secenekKaynak) {
      case 'mudurluk':
        return adabelGorevSecenekleri(mudurluler, mevcut)
      case 'gorev':
        return adabelGorevSecenekleri(gorevTanimlari, mevcut)
      case 'ogrenim':
        return adabelGorevSecenekleri(ogrenimler, mevcut)
      case 'cinsiyet':
        return ['Erkek', 'Kadın']
      case 'gorev_turu':
        return [...GOREV_TURU_OPTIONS]
      case 'gorev_durumu':
        return [...GOREV_DURUMU_OPTIONS]
      case 'evet_hayir':
        return ['evet', 'hayir']
      default:
        return []
    }
  }

  function secenekEtiket(tanim: FirmaTopluAlanTanım, v: string): string {
    if (tanim.secenekKaynak === 'evet_hayir') {
      if (v === 'evet') return 'Evet'
      if (v === 'hayir') return 'Hayır'
    }
    return v
  }

  function gosterimDeger(s: FirmaTopluSatir, tanim: FirmaTopluAlanTanım): string {
    const ham = form[s.id]?.[tanim.key] ?? s.degerler[tanim.key] ?? ''
    if (!ham.trim()) return '—'
    if (tanim.tur === 'select') return secenekEtiket(tanim, ham)
    return ham
  }

  function patchSatir(id: number, key: string, value: string) {
    setForm(prev => ({
      ...prev,
      [id]: { ...(prev[id] ?? {}), [key]: value },
    }))
  }

  function degerlerPayload(id: number): Record<string, string | null> {
    const v = form[id] ?? {}
    const out: Record<string, string | null> = {}
    for (const k of aktifAlanlar) {
      const t = String(v[k] ?? '').trim()
      out[k] = t || null
    }
    return out
  }

  function handleSatirKaydet(id: number) {
    const degerler = degerlerPayload(id)
    if (!satirTamamMi(
      Object.fromEntries(Object.entries(degerler).map(([k, v]) => [k, v ?? ''])),
      aktifAlanlar,
    )) {
      setHata('Satırda seçili başlıkların tümü doldurulmalıdır.')
      return
    }
    setHata(null)
    setMesaj(null)
    startTransition(async () => {
      const res = await onSatirKaydet(id, degerler)
      if (res.hata) setHata(res.hata)
      else {
        setListe(prev => prev.filter(s => s.id !== id))
        setDuzenlenenId(null)
        setMesaj('Kayıt güncellendi; personel listeden çıkarıldı.')
      }
    })
  }

  function handleTopluKaydet() {
    const hazir: FirmaTopluKayitSatir[] = []
    for (const s of liste) {
      const degerler = degerlerPayload(s.id)
      if (
        satirTamamMi(
          Object.fromEntries(Object.entries(degerler).map(([k, v]) => [k, v ?? ''])),
          aktifAlanlar,
        )
      ) {
        hazir.push({ id: s.id, degerler })
      }
    }
    if (!hazir.length) {
      setHata('Kaydedilecek tamamlanmış satır yok. Seçili başlıkların tümünü doldurun.')
      return
    }
    setHata(null)
    setMesaj(null)
    startTransition(async () => {
      const res = await onTopluKaydet(hazir)
      if (res.hata) setHata(res.hata)
      else {
        const ids = new Set(hazir.map(h => h.id))
        setListe(prev => prev.filter(s => !ids.has(s.id)))
        setMesaj(`${res.kaydedilen ?? hazir.length} personel kaydedildi ve listeden çıkarıldı.`)
      }
    })
  }

  function baslikModalAc() {
    setBaslikSecim([])
    setBaslikModal(true)
  }

  function baslikEkleOnay() {
    if (!baslikSecim.length) {
      setBaslikModal(false)
      return
    }
    setAktifAlanlar(prev => [...prev, ...baslikSecim.filter(k => !prev.includes(k))])
    setBaslikModal(false)
  }

  function baslikKaldir(key: string) {
    if ((FIRMA_TOPLU_VARSAYILAN_ALANLAR as readonly string[]).includes(key)) return
    setAktifAlanlar(prev => prev.filter(k => k !== key))
  }

  function alanHucre(s: FirmaTopluSatir, tanim: FirmaTopluAlanTanım) {
    const val = form[s.id]?.[tanim.key] ?? ''
    if (tanim.tur === 'select') {
      const opts = secenekler(tanim, val)
      return (
        <select
          value={val}
          disabled={isPending}
          onChange={e => patchSatir(s.id, tanim.key, e.target.value)}
          className={inputCls}
        >
          <option value="">—</option>
          {opts.map(o => (
            <option key={o} value={o}>{secenekEtiket(tanim, o)}</option>
          ))}
        </select>
      )
    }
    if (tanim.tur === 'date') {
      return (
        <input
          type="date"
          value={val}
          disabled={isPending}
          onChange={e => patchSatir(s.id, tanim.key, e.target.value)}
          className={inputCls}
        />
      )
    }
    if (tanim.baslikYazim) {
      return (
        <input
          type="text"
          value={val}
          disabled={isPending}
          onChange={e => baslikYazimControlledChange(e, v => patchSatir(s.id, tanim.key, v))}
          className={inputCls}
        />
      )
    }
    return (
      <input
        type={tanim.tur === 'email' ? 'email' : tanim.tur === 'tel' ? 'tel' : 'text'}
        value={val}
        disabled={isPending}
        maxLength={tanim.tur === 'tckn' ? 11 : undefined}
        inputMode={tanim.tur === 'tckn' ? 'numeric' : undefined}
        onChange={e => {
          let v = e.target.value
          if (tanim.tur === 'tckn') v = v.replace(/\D/g, '').slice(0, 11)
          patchSatir(s.id, tanim.key, v)
        }}
        className={`${inputCls}${tanim.tur === 'tckn' ? ' font-mono' : ''}`}
      />
    )
  }

  const tabloBaslik = (
    <tr className="bg-slate-50 border-b border-slate-100 text-left">
      <th className="px-3 py-2.5 font-semibold text-slate-600 w-16">Sıra No</th>
      <th className="px-3 py-2.5 font-semibold text-slate-600 min-w-[10rem]">Adı Soyadı</th>
      {aktifTanimlar.map(a => (
        <th key={a.key} className="px-3 py-2.5 font-semibold text-slate-600 min-w-[10rem]">
          {a.etiket}
        </th>
      ))}
      {sekme === 'liste' && (
        <th className="px-3 py-2.5 font-semibold text-slate-600 w-28 text-right">İşlemler</th>
      )}
    </tr>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Toplu Güncelleme</h1>
          <p className="text-sm text-slate-500 mt-0.5">{liste.length} personel</p>
        </div>
        <div className="flex flex-wrap items-start gap-3 sm:justify-end">
          <div className="flex bg-slate-100 rounded-lg p-1 gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSekme('liste')
                setHata(null)
                setMesaj(null)
              }}
              className={`px-4 py-1.5 text-sm rounded-md transition-colors ${
                sekme === 'liste' ? 'bg-white shadow text-slate-800 font-medium' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Kayıt Listesi
            </button>
            <button
              type="button"
              onClick={() => {
                setSekme('toplu')
                setDuzenlenenId(null)
                setHata(null)
                setMesaj(null)
              }}
              className={`px-4 py-1.5 text-sm rounded-md transition-colors ${
                sekme === 'toplu' ? 'bg-white shadow text-slate-800 font-medium' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Toplu Güncelle
            </button>
          </div>
          <div className="flex flex-col items-stretch gap-2 shrink-0">
            <Link
              href="/firma-calisanlar"
              className="inline-flex items-center justify-center text-sm font-medium text-white bg-slate-800 px-4 py-2 rounded-lg hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              &lt; ADABEL Personeli
            </Link>
            <button
              type="button"
              onClick={baslikModalAc}
              disabled={!eklenebilir.length}
              className="px-3 py-2 text-sm font-medium border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
            >
              Başlık Ekle
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5">
          {aktifTanimlar.map(a => (
            <span
              key={a.key}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-slate-100 text-slate-700 rounded-md"
            >
              {a.etiket}
              {!(FIRMA_TOPLU_VARSAYILAN_ALANLAR as readonly string[]).includes(a.key) && (
                <button
                  type="button"
                  onClick={() => baslikKaldir(a.key)}
                  className="text-slate-400 hover:text-slate-700"
                  aria-label={`${a.etiket} kaldır`}
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
        <input
          value={arama}
          onChange={e => setArama(e.target.value)}
          placeholder="Ara…"
          className="ml-auto w-48 px-3 py-2 border border-slate-300 rounded-lg text-sm"
        />
        {sekme === 'toplu' && (
          <button
            type="button"
            disabled={isPending || liste.length === 0}
            onClick={handleTopluKaydet}
            className="px-4 py-2 text-sm font-medium text-white bg-green-700 rounded-lg hover:bg-green-800 disabled:opacity-50"
          >
            {isPending ? 'Kaydediliyor…' : 'Toplu Kaydet'}
          </button>
        )}
      </div>

      {hata && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{hata}</p>}
      {mesaj && <p className="text-sm text-slate-700 bg-slate-50 px-3 py-2 rounded-lg">{mesaj}</p>}

      {liste.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-12 text-center text-slate-500">
          Güncellenecek personel kalmadı. Bu sayfa açık kalır; yeni kayıtlar için ADABEL Personeli listesini yenileyebilirsiniz.
        </div>
      ) : sekme === 'liste' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>{tabloBaslik}</thead>
              <tbody className="divide-y divide-slate-100">
                {filtreli.map((s, i) => {
                  const duz = duzenlenenId === s.id
                  return (
                    <tr key={s.id} className={duz ? 'bg-blue-50' : 'hover:bg-slate-50/80'}>
                      <td className="px-3 py-2 text-slate-500 font-mono text-xs">{i + 1}</td>
                      <td className="px-3 py-2 font-medium text-slate-800">{s.ad_soyad}</td>
                      {aktifTanimlar.map(a => (
                        <td key={a.key} className="px-3 py-2">
                          {duz ? alanHucre(s, a) : (
                            <span className="text-slate-600">{gosterimDeger(s, a)}</span>
                          )}
                        </td>
                      ))}
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        {duz ? (
                          <>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleSatirKaydet(s.id)}
                              className="text-xs font-medium text-white bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded transition-colors disabled:opacity-50"
                            >
                              Kaydet
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDuzenlenenId(null)
                                const orijinal = liste.find(x => x.id === s.id)
                                if (orijinal) {
                                  setForm(prev => {
                                    const next = { ...prev }
                                    const sat: Record<string, string> = {}
                                    for (const a of FIRMA_TOPLU_ALANLAR) {
                                      sat[a.key] = orijinal.degerler[a.key] ?? ''
                                    }
                                    next[s.id] = sat
                                    return next
                                  })
                                }
                              }}
                              className="ml-1 text-xs font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
                            >
                              İptal
                            </button>
                          </>
                        ) : (
                          <KalemDuzenleDugmesi
                            onClick={() => {
                              setHata(null)
                              setDuzenlenenId(s.id)
                            }}
                          />
                        )}
                      </td>
                    </tr>
                  )
                })}
                {filtreli.length === 0 && (
                  <tr>
                    <td colSpan={3 + aktifTanimlar.length} className="px-4 py-8 text-center text-slate-400">
                      Kayıt yok.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-100">
            <p className="text-sm text-slate-600">
              Yalnızca tamamladığınız satırlar kaydedilir. Kaydedilenler listeden düşer.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>{tabloBaslik}</thead>
              <tbody className="divide-y divide-slate-100">
                {filtreli.map((s, i) => (
                  <tr key={s.id} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2 text-slate-500 font-mono text-xs">{i + 1}</td>
                    <td className="px-3 py-2 font-medium text-slate-800">{s.ad_soyad}</td>
                    {aktifTanimlar.map(a => (
                      <td key={a.key} className="px-3 py-2">{alanHucre(s, a)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={baslikModal} onClose={() => setBaslikModal(false)} title="Başlık Ekle">
        <p className="text-sm text-slate-600 mb-3">
          Yeni personel formundaki alanlardan (Ad Soyad hariç) listeye eklenecek başlıkları seçin.
        </p>
        {eklenebilir.length === 0 ? (
          <p className="text-sm text-slate-500">Eklenebilecek başlık kalmadı.</p>
        ) : (
          <ul className="space-y-2 max-h-72 overflow-y-auto mb-4">
            {eklenebilir.map(a => (
              <li key={a.key}>
                <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={baslikSecim.includes(a.key)}
                    onChange={e => {
                      setBaslikSecim(prev =>
                        e.target.checked ? [...prev, a.key] : prev.filter(k => k !== a.key),
                      )
                    }}
                    className="rounded border-slate-300"
                  />
                  {a.etiket}
                </label>
              </li>
            ))}
          </ul>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setBaslikModal(false)}
            className="px-4 py-2 text-sm border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            İptal
          </button>
          <button
            type="button"
            onClick={baslikEkleOnay}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg hover:bg-slate-700"
          >
            Ekle
          </button>
        </div>
      </Modal>
    </div>
  )
}
