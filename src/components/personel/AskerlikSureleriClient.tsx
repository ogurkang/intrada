'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { personelDetayHref } from '@/lib/personel-link'
import { trNormalize } from '@/lib/turkce-search'
import {
  askerlikSecenekleriCinsiyet,
  askerlikSuresiMetni,
  askerlikTarihGoster,
} from '@/lib/askerlik-suresi'
import type { AskerlikSureSatir } from '@/lib/askerlik-sureleri-data'
import type { AskerlikSureKayit } from '@/app/(dashboard)/personel/askerlik-sureleri/actions'

type FormDeger = {
  askerlik_durumu: string
  askerlik_baslama_tarihi: string
  askerlik_terhis_tarihi: string
}

interface Props {
  data: AskerlikSureSatir[]
  onSatirKaydet: (sicil_no: string, fd: FormData) => Promise<{ hata?: string }>
  onTopluKaydet: (satirlar: AskerlikSureKayit[]) => Promise<{ hata?: string; kaydedilen?: number }>
}

/** Doğum tarihi / kişisel düzenleme ile aynı uncontrolled type="date" sınıfları */
const tarihInputCls =
  'w-full min-w-[12rem] px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 disabled:bg-slate-50'

function toForm(p: AskerlikSureSatir): FormDeger {
  return {
    askerlik_durumu: p.askerlik_durumu ?? '',
    askerlik_baslama_tarihi: (p.askerlik_baslama_tarihi ?? '').toString().slice(0, 10),
    askerlik_terhis_tarihi: (p.askerlik_terhis_tarihi ?? '').toString().slice(0, 10),
  }
}

/** Toplu kayıtta yalnızca tamamlanmış satırlar yazılır. */
function kayitTamamMi(v: FormDeger): boolean {
  const durum = v.askerlik_durumu.trim()
  if (!durum || durum === '—') return false
  if (askerlikTarihGoster(durum)) {
    const bas = v.askerlik_baslama_tarihi.trim().slice(0, 10)
    const ter = v.askerlik_terhis_tarihi.trim().slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(bas) || !/^\d{4}-\d{2}-\d{2}$/.test(ter)) return false
    if (ter < bas) return false
  }
  return true
}

/** Modül düzeyinde: her render’da yeniden tanımlanınca imleç/focus kayboluyordu. */
function AskerlikAlanlar({
  p,
  v,
  disabled,
  onPatch,
}: {
  p: AskerlikSureSatir
  v: FormDeger
  disabled?: boolean
  onPatch: (patch: Partial<FormDeger>) => void
}) {
  const secenekler = askerlikSecenekleriCinsiyet(p.cinsiyet)
  const tarihAcik = askerlikTarihGoster(v.askerlik_durumu)
  const sure = tarihAcik ? askerlikSuresiMetni(v.askerlik_baslama_tarihi, v.askerlik_terhis_tarihi) : ''

  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="text-xs text-slate-600">
        Durum
        <select
          value={v.askerlik_durumu}
          disabled={disabled}
          onChange={e => {
            const d = e.target.value
            const patch: Partial<FormDeger> = { askerlik_durumu: d }
            if (!askerlikTarihGoster(d)) {
              patch.askerlik_baslama_tarihi = ''
              patch.askerlik_terhis_tarihi = ''
            }
            onPatch(patch)
          }}
          className="mt-1 block w-40 px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500 disabled:bg-slate-50"
        >
          <option value="">Seçiniz</option>
          {secenekler.map(o => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      </label>
      {tarihAcik && (
        <>
          <label className="text-xs text-slate-600 min-w-[12rem]">
            BT
            <input
              key={`${p.sicil_no}-bt-${v.askerlik_durumu}`}
              type="date"
              defaultValue={v.askerlik_baslama_tarihi || ''}
              disabled={disabled}
              onChange={e => onPatch({ askerlik_baslama_tarihi: e.target.value })}
              className={`mt-1 ${tarihInputCls}`}
            />
          </label>
          <label className="text-xs text-slate-600 min-w-[12rem]">
            TT
            <input
              key={`${p.sicil_no}-tt-${v.askerlik_durumu}`}
              type="date"
              defaultValue={v.askerlik_terhis_tarihi || ''}
              disabled={disabled}
              onChange={e => onPatch({ askerlik_terhis_tarihi: e.target.value })}
              className={`mt-1 ${tarihInputCls}`}
            />
          </label>
          <span className="text-xs text-slate-500 pb-2.5">{sure || '—'}</span>
        </>
      )}
    </div>
  )
}

export default function AskerlikSureleriClient({ data, onSatirKaydet, onTopluKaydet }: Props) {
  const router = useRouter()
  const [sekme, setSekme] = useState<'liste' | 'toplu'>('liste')
  const [arama, setArama] = useState('')
  const [duzenlenenSicil, setDuzenlenenSicil] = useState<string | null>(null)
  const [inline, setInline] = useState<Record<string, FormDeger>>({})
  const [toplu, setToplu] = useState<Record<string, FormDeger>>({})
  const [hata, setHata] = useState<string | null>(null)
  const [topluHata, setTopluHata] = useState<string | null>(null)
  const [topluBasari, setTopluBasari] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const filtreli = useMemo(() => {
    const q = trNormalize(arama)
    if (!q) return data
    return data.filter(
      p =>
        trNormalize(p.ad_soyad).includes(q) ||
        trNormalize(p.sicil_no).includes(q) ||
        String(p.tckn ?? '').includes(q),
    )
  }, [data, arama])

  function deger(p: AskerlikSureSatir, kaynak: 'inline' | 'toplu'): FormDeger {
    const map = kaynak === 'inline' ? inline : toplu
    return map[p.sicil_no] ?? toForm(p)
  }

  function setDeger(sicil: string, kaynak: 'inline' | 'toplu', patch: Partial<FormDeger>) {
    if (kaynak === 'inline') {
      setInline(prev => ({
        ...prev,
        [sicil]: { ...(prev[sicil] ?? toForm(data.find(d => d.sicil_no === sicil)!)), ...patch },
      }))
    } else {
      setToplu(prev => {
        const base = prev[sicil] ?? toForm(data.find(d => d.sicil_no === sicil)!)
        return { ...prev, [sicil]: { ...base, ...patch } }
      })
    }
  }

  function satirKaydet(p: AskerlikSureSatir) {
    const v = deger(p, 'inline')
    setHata(null)
    const fd = new FormData()
    fd.set('askerlik_durumu', v.askerlik_durumu)
    fd.set('askerlik_baslama_tarihi', v.askerlik_baslama_tarihi)
    fd.set('askerlik_terhis_tarihi', v.askerlik_terhis_tarihi)
    startTransition(async () => {
      const res = await onSatirKaydet(p.sicil_no, fd)
      if (res.hata) setHata(res.hata)
      else {
        setDuzenlenenSicil(null)
        setInline(prev => {
          const n = { ...prev }
          delete n[p.sicil_no]
          return n
        })
        router.refresh()
      }
    })
  }

  function topluSatirDegisti(p: AskerlikSureSatir): boolean {
    const v = deger(p, 'toplu')
    const o = toForm(p)
    return (
      v.askerlik_durumu !== o.askerlik_durumu ||
      v.askerlik_baslama_tarihi !== o.askerlik_baslama_tarihi ||
      v.askerlik_terhis_tarihi !== o.askerlik_terhis_tarihi
    )
  }

  function topluKaydet() {
    setTopluHata(null)
    setTopluBasari(null)
    const degisen = data.filter(topluSatirDegisti)
    const tamamlanan = degisen.filter(p => kayitTamamMi(deger(p, 'toplu')))
    const eksikSayisi = degisen.length - tamamlanan.length

    if (!tamamlanan.length) {
      setTopluHata(
        degisen.length
          ? 'Kaydedilecek tamamlanmış satır yok. Durum ve gerekli BT/TT doldurulmuş satırlar kaydedilir; diğerleri olduğu gibi kalır.'
          : 'Değişiklik yok.',
      )
      return
    }

    const satirlar = tamamlanan.map(p => {
      const v = deger(p, 'toplu')
      return {
        sicil_no: p.sicil_no,
        askerlik_durumu: v.askerlik_durumu || null,
        askerlik_baslama_tarihi: v.askerlik_baslama_tarihi || null,
        askerlik_terhis_tarihi: v.askerlik_terhis_tarihi || null,
      }
    })

    startTransition(async () => {
      const res = await onTopluKaydet(satirlar)
      if (res.hata) setTopluHata(res.hata)
      else {
        const kaydedilenSiciller = new Set(satirlar.map(s => s.sicil_no))
        // Yalnızca kaydedilenleri taslaktan düş; diğer satırlardaki girişler kalsın
        setToplu(prev => {
          const next = { ...prev }
          for (const sicil of kaydedilenSiciller) delete next[sicil]
          return next
        })
        let msg = `${res.kaydedilen ?? satirlar.length} kayıt kaydedildi; listeden düştü.`
        if (eksikSayisi > 0) {
          msg += ` ${eksikSayisi} satır eksik olduğu için atlandı (girdiğiniz değerler duruyor).`
        }
        setTopluBasari(msg)
        router.refresh()
      }
    })
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Askerlik Süreleri</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Yalnızca memur statüsündeki personel listelenir. Kaydedilenler listeden düşer; liste bitince menü kaybolur.
          </p>
          <p className="text-xs text-amber-700 mt-2">Geçici veri girişi ekranıdır.</p>
        </div>
        <div className="flex bg-slate-100 rounded-lg p-1 gap-1 shrink-0">
          <button
            type="button"
            onClick={() => { setSekme('liste'); setTopluHata(null); setTopluBasari(null) }}
            className={`px-4 py-1.5 text-sm rounded-md transition-colors ${
              sekme === 'liste' ? 'bg-white shadow text-slate-800 font-medium' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Kayıt Listesi
          </button>
          <button
            type="button"
            onClick={() => { setSekme('toplu'); setHata(null); setDuzenlenenSicil(null) }}
            className={`px-4 py-1.5 text-sm rounded-md transition-colors ${
              sekme === 'toplu' ? 'bg-white shadow text-slate-800 font-medium' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Toplu Güncelle
          </button>
        </div>
      </div>

      {sekme === 'liste' ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-100">
            <input
              value={arama}
              onChange={e => setArama(e.target.value)}
              placeholder="Ad, sicil veya TCKN ara…"
              className="w-full max-w-md px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
            />
          </div>
          {hata && <p className="mx-4 mt-3 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{hata}</p>}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-center px-3 py-3 font-semibold text-slate-600 w-14">Sıra</th>
                  <th className="text-left px-4 py-3 font-semibold text-slate-600">Sicil</th>
                  <th className="text-left px-4 py-3 font-semibold text-slate-600">Adı Soyadı</th>
                  <th className="text-left px-4 py-3 font-semibold text-slate-600">TC Kimlik No</th>
                  <th className="text-left px-4 py-3 font-semibold text-slate-600">Askerlik</th>
                  <th className="text-right px-4 py-3 font-semibold text-slate-600">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtreli.map((p, idx) => {
                  const duz = duzenlenenSicil === p.sicil_no
                  return (
                    <tr key={p.sicil_no} className={duz ? 'bg-blue-50' : 'hover:bg-slate-50'}>
                      <td className="px-3 py-3 text-center text-slate-500 tabular-nums">{idx + 1}</td>
                      <td className="px-4 py-3 font-mono text-slate-700">{p.sicil_no}</td>
                      <td className="px-4 py-3">
                        <Link
                          href={personelDetayHref(p)}
                          className="font-medium text-slate-800 hover:text-blue-700 hover:underline"
                        >
                          {p.ad_soyad}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                        {p.tckn != null && p.tckn !== '' ? String(p.tckn) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {duz ? (
                          <AskerlikAlanlar
                            p={p}
                            v={deger(p, 'inline')}
                            onPatch={patch => setDeger(p.sicil_no, 'inline', patch)}
                          />
                        ) : (
                          <span className="text-slate-600">
                            {p.askerlik_durumu || '—'}
                            {askerlikTarihGoster(p.askerlik_durumu) && (
                              <span className="text-slate-400 text-xs ml-2">
                                BT/TT eksik
                              </span>
                            )}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {duz ? (
                          <>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => satirKaydet(p)}
                              className="text-xs font-medium text-white bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded transition-colors disabled:opacity-50"
                            >
                              Kaydet
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDuzenlenenSicil(null)
                                setInline(prev => {
                                  const n = { ...prev }
                                  delete n[p.sicil_no]
                                  return n
                                })
                              }}
                              className="ml-1 text-xs font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
                            >
                              İptal
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setHata(null)
                              setDuzenlenenSicil(p.sicil_no)
                              setInline(prev => ({ ...prev, [p.sicil_no]: toForm(p) }))
                            }}
                            className="text-xs font-medium text-slate-700 border border-slate-300 px-3 py-1.5 rounded hover:bg-slate-50"
                          >
                            Düzenle
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
                {filtreli.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">Kayıt yok.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              Yalnızca tamamladığınız satırlar kaydedilir. Eksik bıraktıklarınız aynı kalır; kaydedilenler listeden düşer.
            </p>
            <button
              type="button"
              disabled={isPending}
              onClick={topluKaydet}
              className="flex items-center justify-center gap-2 bg-green-700 text-white text-sm px-4 py-2 rounded-lg hover:bg-green-800 transition-colors disabled:opacity-50 font-medium"
            >
              Toplu Kaydet
            </button>
          </div>
          {topluHata && <p className="mx-4 mt-3 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{topluHata}</p>}
          {topluBasari && <p className="mx-4 mt-3 text-sm text-green-700 bg-green-50 px-3 py-2 rounded-lg">{topluBasari}</p>}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-center px-3 py-2 font-semibold text-slate-600 w-14">Sıra</th>
                  <th className="text-left px-4 py-2 font-semibold text-slate-600">Sicil</th>
                  <th className="text-left px-4 py-2 font-semibold text-slate-600">Adı Soyadı</th>
                  <th className="text-left px-4 py-2 font-semibold text-slate-600">TC Kimlik No</th>
                  <th className="text-left px-4 py-2 font-semibold text-slate-600">Askerlik</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((p, idx) => (
                  <tr key={p.sicil_no} className={topluSatirDegisti(p) ? 'bg-blue-50' : 'hover:bg-slate-50'}>
                    <td className="px-3 py-3 text-center text-slate-500 tabular-nums">{idx + 1}</td>
                    <td className="px-4 py-3 font-mono text-slate-700">{p.sicil_no}</td>
                    <td className="px-4 py-3 text-slate-800">{p.ad_soyad}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                      {p.tckn != null && p.tckn !== '' ? String(p.tckn) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <AskerlikAlanlar
                        p={p}
                        v={deger(p, 'toplu')}
                        onPatch={patch => setDeger(p.sicil_no, 'toplu', patch)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
