'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { adabelGorevTopluEkle } from '@/app/(dashboard)/adabel/tanimlar/gorev/actions'

type BosSatir = { isim: string }

function bosSatir(): BosSatir {
  return { isim: '' }
}

interface Props {
  saltOkunur?: boolean
  onBasarili?: () => void
  redirectTo?: string
}

export default function AdabelGorevTopluEkleForm({
  saltOkunur = false,
  onBasarili,
  redirectTo,
}: Props) {
  const router = useRouter()
  const [sunucuHata, setSunucuHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [ekleSatirlar, setEkleSatirlar] = useState<BosSatir[]>([bosSatir(), bosSatir()])

  function satirEkle() {
    setEkleSatirlar(s => [...s, bosSatir()])
  }

  function satirSil(idx: number) {
    setEkleSatirlar(s => (s.length <= 1 ? s : s.filter((_, i) => i !== idx)))
  }

  function ekleSatirDegistir(idx: number, patch: Partial<BosSatir>) {
    setEkleSatirlar(s => s.map((row, i) => (i === idx ? { ...row, ...patch } : row)))
  }

  function topluKaydet() {
    setSunucuHata(null)
    const isimler: string[] = []
    for (const r of ekleSatirlar) {
      const isim = r.isim.trim()
      if (!isim) continue
      isimler.push(isim)
    }
    if (!isimler.length) {
      setSunucuHata('En az bir görev adı girilmelidir.')
      return
    }
    startTransition(async () => {
      const res = await adabelGorevTopluEkle(isimler)
      if (res.hata) setSunucuHata(res.hata)
      else {
        onBasarili?.()
        if (redirectTo) router.push(redirectTo)
        else setEkleSatirlar([bosSatir(), bosSatir()])
      }
    })
  }

  return (
    <div>
      {sunucuHata && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">
          {sunucuHata}
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[70vh] overflow-y-auto pr-1">
        {ekleSatirlar.map((satir, idx) => (
          <div
            key={idx}
            className="flex flex-wrap items-end gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50/60"
          >
            <label className="flex flex-col gap-1 text-xs text-slate-600 flex-1 min-w-[12rem]">
              <span className="font-medium">Görev Adı</span>
              <input
                type="text"
                className="border border-slate-300 rounded-lg px-2 py-1.5 text-sm bg-white w-full"
                value={satir.isim}
                onChange={e => ekleSatirDegistir(idx, { isim: e.target.value })}
                placeholder="Görev adı"
              />
            </label>
            {ekleSatirlar.length > 1 && (
              <button
                type="button"
                onClick={() => satirSil(idx)}
                className="text-red-600 hover:text-red-800 text-xs font-medium px-2 py-1"
              >
                Satırı kaldır
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2 justify-between">
        <button
          type="button"
          onClick={satirEkle}
          className="text-sm text-slate-700 border border-slate-300 rounded-lg px-3 py-2 hover:bg-slate-50"
        >
          + Satır ekle
        </button>
        <button
          type="button"
          disabled={isPending || saltOkunur}
          onClick={topluKaydet}
          className="text-sm bg-slate-800 text-white px-4 py-2 rounded-lg hover:bg-slate-700 disabled:opacity-50"
        >
          {isPending ? 'Kaydediliyor…' : 'Kaydet'}
        </button>
      </div>
    </div>
  )
}
