'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'

export type PpMaliyetFaaliyet = {
  id: number
  kodu: string
  faaliyet_adi: string
  program: string
  alt: string
  tutar: number
}

export default function PpMaliyetClient({
  yil,
  secici,
  mudurluk,
  secenekler,
  satirlar,
}: {
  yil: number
  secici: boolean
  mudurluk: string
  secenekler: string[]
  satirlar: PpMaliyetFaaliyet[]
}) {
  const router = useRouter()
  return (
    <div className="space-y-5">
      <Link href="/stratejik-yonetim/performans-programi/islemler" className="text-sm text-slate-500 hover:text-slate-700">
        ← İşlemler
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{yil} maliyet girişi</h1>
          <p className="text-sm text-slate-600 mt-1">Seçilen müdürlüğe bağlanan faaliyetler. Tutar, dördüncü düzey kodların toplamıdır.</p>
        </div>
        {secici && (
          <label className="text-sm text-slate-700">
            Müdürlük
            <select
              value={mudurluk}
              onChange={e => router.push(`/stratejik-yonetim/performans-programi/islemler/${yil}/maliyet?m=${encodeURIComponent(e.target.value)}`)}
              className="mt-1 block min-w-[260px] px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Seçin</option>
              {secenekler.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-3 py-3 text-left">Kod</th>
              <th className="px-3 py-3 text-left">Faaliyet</th>
              <th className="px-3 py-3 text-left">Program / alt program</th>
              <th className="px-3 py-3 text-right">Toplam</th>
              <th className="px-3 py-3 text-center w-28">İşlem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!mudurluk ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Müdürlük seçin.</td></tr>
            ) : satirlar.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Bu müdürlüğe bağlı faaliyet yok. Tanımlar → İlişkilendirme ekranından bağlayın.</td></tr>
            ) : satirlar.map(s => (
              <tr key={s.id}>
                <td className="px-3 py-2.5 text-slate-600">{s.kodu}</td>
                <td className="px-3 py-2.5 font-medium text-slate-800">{s.faaliyet_adi}</td>
                <td className="px-3 py-2.5 text-slate-600">{s.program}{s.alt ? ` / ${s.alt}` : ''}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{s.tutar.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                <td className="px-3 py-2.5 text-center">
                  <Link href={`/stratejik-yonetim/performans-programi/islemler/${yil}/maliyet/${s.id}?m=${encodeURIComponent(mudurluk)}`} className="text-sm text-indigo-700 hover:underline">
                    Ödenek
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
