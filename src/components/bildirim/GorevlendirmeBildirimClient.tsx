'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { personelDetayHref } from '@/lib/personel-link'
import { trNormalize } from '@/lib/turkce-search'

type Satir = {
  sicil_no: string
  public_id: string
  ad_soyad: string
  tckn: string | null
  gorev_yeri: string | null
  gorev_turu: string | null
  gorev_durumu: string | null
}

export default function GorevlendirmeBildirimClient({ data }: { data: Satir[] }) {
  const [arama, setArama] = useState('')

  const filtreli = useMemo(() => {
    const q = trNormalize(arama)
    if (!q) return data
    return data.filter(
      p =>
        trNormalize(p.ad_soyad).includes(q) ||
        trNormalize(p.sicil_no).includes(q) ||
        trNormalize(p.gorev_yeri ?? '').includes(q) ||
        String(p.tckn ?? '').includes(q),
    )
  }, [data, arama])

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Görevlendirme Bildirimi</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Görev ve hizmet bilgileri bu ekrandan güncellenir. Personel kartındaki Görevlendirme sekmesi salt okunurdur.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <input
            value={arama}
            onChange={e => setArama(e.target.value)}
            placeholder="Ad, sicil, görev yeri veya TCKN ara…"
            className="w-full max-w-md px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Sicil</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Adı Soyadı</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Görev Yeri</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Görev Türü</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Durum</th>
                <th className="text-right px-4 py-3 font-semibold text-slate-600">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtreli.map(p => (
                <tr key={p.sicil_no} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-slate-700">{p.sicil_no}</td>
                  <td className="px-4 py-3">
                    <Link
                      href={personelDetayHref(p, { sekme: 'gorevlendirme' })}
                      className="font-medium text-slate-800 hover:text-blue-700 hover:underline"
                    >
                      {p.ad_soyad}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{p.gorev_yeri || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{p.gorev_turu || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{p.gorev_durumu || '—'}</td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/bildirim/gorevlendirme/${encodeURIComponent(p.sicil_no)}`}
                      className="text-xs font-medium text-slate-700 border border-slate-300 px-3 py-1.5 rounded hover:bg-slate-50"
                    >
                      Değiştir
                    </Link>
                  </td>
                </tr>
              ))}
              {filtreli.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">Kayıt yok.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
