'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

export type PpOdenekKod = { id: number; ekonomik_kod: string; hesap_adi: string; duzey1: string }
export type PpOdenekSatir = {
  id: number
  kod: string
  ad: string
  duzey1: string
  tutar: number
  sonraki1: number | null
  sonraki2: number | null
}

function sayi(v: string): number | null {
  const t = v.trim().replace(/\./g, '').replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

export default function PpOdenekClient({
  yil,
  faaliyetId,
  mudurluk,
  kodlar,
  satirlar,
  onKaydet,
}: {
  yil: number
  faaliyetId: number
  mudurluk: string
  kodlar: PpOdenekKod[]
  satirlar: PpOdenekSatir[]
  onKaydet: (input: {
    yil: number
    faaliyetId: number
    mudurluk: string
    butceKoduId: number
    tutar: number
    sonraki1: number | null
    sonraki2: number | null
  }) => Promise<{ hata?: string }>
}) {
  const router = useRouter()
  const [ara, setAra] = useState('')
  const [kodId, setKodId] = useState('')
  const [tutar, setTutar] = useState('')
  const [s1, setS1] = useState('')
  const [s2, setS2] = useState('')
  const [hata, setHata] = useState<string | null>(null)
  const [bekliyor, start] = useTransition()

  const gorunen = useMemo(() => {
    const q = ara.trim().toLocaleLowerCase('tr-TR')
    if (!q) return kodlar.slice(0, 40)
    return kodlar.filter(k => `${k.ekonomik_kod} ${k.hesap_adi}`.toLocaleLowerCase('tr-TR').includes(q)).slice(0, 40)
  }, [ara, kodlar])

  const duzey1 = useMemo(() => {
    const m = new Map<string, number>()
    for (const s of satirlar) m.set(s.duzey1 || '—', (m.get(s.duzey1 || '—') ?? 0) + s.tutar)
    return [...m.entries()]
  }, [satirlar])

  function kaydet() {
    const butceKoduId = Number(kodId)
    const tut = sayi(tutar)
    if (!Number.isFinite(butceKoduId) || tut == null) {
      setHata('Kod ve tutar girin.')
      return
    }
    setHata(null)
    start(async () => {
      const s = await onKaydet({
        yil,
        faaliyetId,
        mudurluk,
        butceKoduId,
        tutar: tut,
        sonraki1: sayi(s1),
        sonraki2: sayi(s2),
      })
      if (s.hata) setHata(s.hata)
      else {
        setTutar('')
        setS1('')
        setS2('')
        router.refresh()
      }
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        {duzey1.map(([ad, tut]) => (
          <div key={ad} className="rounded-lg bg-teal-800 text-white px-3 py-2">
            <p className="text-xs text-teal-100">1. düzey {ad}</p>
            <p className="font-semibold tabular-nums">{tut.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          </div>
        ))}
      </div>
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <input value={ara} onChange={e => setAra(e.target.value)} placeholder="Kod veya hesap adı ara" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <select value={kodId} onChange={e => setKodId(e.target.value)} className="md:col-span-2 px-2 py-2 border border-slate-300 rounded-lg text-sm bg-white">
            <option value="">Dördüncü düzey kod</option>
            {gorunen.map(k => <option key={k.id} value={k.id}>{k.ekonomik_kod} {k.hesap_adi}</option>)}
          </select>
          <input value={tutar} onChange={e => setTutar(e.target.value)} placeholder={`${yil} tutar`} className="px-2 py-2 border border-slate-300 rounded-lg text-sm" />
          <button type="button" disabled={bekliyor} onClick={kaydet} className="px-3 py-2 rounded-lg bg-slate-800 text-white text-sm">Kaydet</button>
          <input value={s1} onChange={e => setS1(e.target.value)} placeholder={`${yil + 1} tahmin`} className="px-2 py-2 border border-slate-300 rounded-lg text-sm" />
          <input value={s2} onChange={e => setS2(e.target.value)} placeholder={`${yil + 2} tahmin`} className="px-2 py-2 border border-slate-300 rounded-lg text-sm" />
        </div>
        {hata && <p className="text-sm text-red-700">{hata}</p>}
      </div>
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b">
              <th className="px-3 py-2 text-left">Kod</th>
              <th className="px-3 py-2 text-left">Hesap</th>
              <th className="px-3 py-2 text-right">{yil}</th>
              <th className="px-3 py-2 text-right">{yil + 1}</th>
              <th className="px-3 py-2 text-right">{yil + 2}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {satirlar.length === 0 ? (
              <tr><td colSpan={5} className="px-3 py-8 text-center text-slate-500">Henüz ödenek yok.</td></tr>
            ) : satirlar.map(s => (
              <tr key={s.id}>
                <td className="px-3 py-2">{s.kod}</td>
                <td className="px-3 py-2">{s.ad}</td>
                <td className="px-3 py-2 text-right tabular-nums">{s.tutar.toLocaleString('tr-TR')}</td>
                <td className="px-3 py-2 text-right tabular-nums">{s.sonraki1?.toLocaleString('tr-TR') ?? '—'}</td>
                <td className="px-3 py-2 text-right tabular-nums">{s.sonraki2?.toLocaleString('tr-TR') ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
