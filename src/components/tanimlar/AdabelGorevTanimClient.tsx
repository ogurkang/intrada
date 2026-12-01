'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import Modal from '@/components/ui/Modal'
import { adabelGorevGuncelle, adabelGorevToggleAktif } from '@/app/(dashboard)/adabel/tanimlar/gorev/actions'

export type AdabelGorevSatir = {
  id: number
  isim: string
  aktif: boolean
}

type Props = {
  data: AdabelGorevSatir[]
}

export default function AdabelGorevTanimClient({ data }: Props) {
  const router = useRouter()
  const [duzenleKayit, setDuzenleKayit] = useState<AdabelGorevSatir | null>(null)
  const [sunucuHata, setSunucuHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function duzenleKaydet(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!duzenleKayit) return
    setSunucuHata(null)
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const res = await adabelGorevGuncelle(duzenleKayit.id, fd)
      if (res.hata) setSunucuHata(res.hata)
      else {
        setDuzenleKayit(null)
        router.refresh()
      }
    })
  }

  function toggle(item: AdabelGorevSatir) {
    setSunucuHata(null)
    startTransition(async () => {
      const res = await adabelGorevToggleAktif(item.id, item.aktif)
      if (res.hata) setSunucuHata(res.hata)
      else router.refresh()
    })
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6 gap-4">
        <h1 className="text-2xl font-bold text-slate-800">Görev Tanımları</h1>
        <Link
          href="/adabel/tanimlar/gorev/ekle"
          className="flex items-center gap-2 bg-slate-800 text-white text-sm px-4 py-2 rounded-lg hover:bg-slate-700 transition-colors font-medium shrink-0"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Görev Ekle
        </Link>
      </div>

      {sunucuHata && !duzenleKayit && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">{sunucuHata}</div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-5 py-3 font-semibold text-slate-600 w-16">#</th>
              <th className="text-left px-5 py-3 font-semibold text-slate-600">Görev Adı</th>
              <th className="text-center px-5 py-3 font-semibold text-slate-600 w-28">Durum</th>
              <th className="text-right px-5 py-3 font-semibold text-slate-600 w-28">İşlem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.length === 0 && (
              <tr>
                <td colSpan={4} className="text-center py-12 text-slate-400">
                  Henüz kayıt yok. «Görev Ekle» ile başlayın.
                </td>
              </tr>
            )}
            {data.map((item, i) => (
              <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-5 py-3 text-slate-400 tabular-nums">{i + 1}</td>
                <td className="px-5 py-3 font-medium text-slate-800">{item.isim}</td>
                <td className="px-5 py-3 text-center">
                  <button
                    type="button"
                    onClick={() => toggle(item)}
                    disabled={isPending}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium
                                transition-colors disabled:opacity-50 ${
                      item.aktif
                        ? 'bg-green-100 text-green-700 hover:bg-green-200'
                        : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${item.aktif ? 'bg-green-500' : 'bg-slate-400'}`} />
                    {item.aktif ? 'Aktif' : 'Pasif'}
                  </button>
                </td>
                <td className="px-5 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => {
                      setDuzenleKayit(item)
                      setSunucuHata(null)
                    }}
                    className="text-sm text-slate-600 hover:text-slate-900 font-medium px-3 py-1.5 rounded-lg hover:bg-slate-100"
                  >
                    Düzenle
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.length > 0 && (
          <div className="px-5 py-3 border-t border-slate-100 text-xs text-slate-400">
            Toplam {data.length} kayıt
          </div>
        )}
      </div>

      <Modal
        open={duzenleKayit != null}
        onClose={() => setDuzenleKayit(null)}
        title="Görev Adını Düzenle"
        size="sm"
      >
        {duzenleKayit && (
          <form onSubmit={duzenleKaydet} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Görev Adı</label>
              <input
                name="isim"
                type="text"
                required
                defaultValue={duzenleKayit.isim}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
              />
            </div>
            {sunucuHata && (
              <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{sunucuHata}</p>
            )}
            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setDuzenleKayit(null)}
                className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg hover:bg-slate-700 disabled:opacity-50"
              >
                {isPending ? 'Kaydediliyor…' : 'Güncelle'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
