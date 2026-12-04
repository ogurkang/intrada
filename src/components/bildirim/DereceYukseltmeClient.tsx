'use client'

import { useState, useTransition, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  CopKutusuSilDugmesi,
  GozDetayDugmesi,
  KalemDuzenleDugmesi,
} from '@/components/ui/TabloIslemIkonlari'
import { useIntradaTabRefresh } from '@/lib/intrada-tab-sync'
import { isoToGgAaYyyy } from '@/lib/derece-yukseltme-68b'
import { dereceYukseltmeSil } from '@/app/(dashboard)/bildirim/derece-yukseltme/actions'

export type DereceYukseltmeListeSatir = {
  id: number
  sicil_no: string
  ad_soyad: string | null
  hedef_etiket: string
  donem_sayisi: number
  toplam_etiket: string
  sart_mesaj: string
  updated_at: string
}

interface Props {
  kayitlar: DereceYukseltmeListeSatir[]
}

export default function DereceYukseltmeClient({ kayitlar }: Props) {
  const router = useRouter()
  useIntradaTabRefresh('derece-yukseltme', router)
  const [q, setQ] = useState('')
  const [hata, setHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      const src =
        typeof e.data === 'object' && e.data != null
          ? (e.data as { source?: string; type?: string }).source
          : null
      if (src?.startsWith('intrada-derece-yukseltme') && (e.data as { type?: string }).type === 'refresh') {
        router.refresh()
      }
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [router])

  const filtreli = kayitlar.filter(k => {
    const s = q.trim().toLocaleLowerCase('tr-TR')
    if (!s) return true
    return (
      k.sicil_no.includes(s) ||
      (k.ad_soyad ?? '').toLocaleLowerCase('tr-TR').includes(s) ||
      k.hedef_etiket.toLocaleLowerCase('tr-TR').includes(s)
    )
  })

  function yeniAc() {
    window.open('/bildirim/derece-yukseltme/yeni', '_blank')
  }

  function goruntule(id: number) {
    window.open(`/bildirim/derece-yukseltme/${id}`, '_blank')
  }

  function duzenle(id: number) {
    window.open(`/bildirim/derece-yukseltme/${id}/duzenle`, '_blank')
  }

  function sil(id: number) {
    if (!confirm('Bu hesaplama silinsin mi?')) return
    setHata(null)
    startTransition(async () => {
      const res = await dereceYukseltmeSil(id)
      if (res.hata) setHata(res.hata)
      else router.refresh()
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Kadro Derecesine Sayılan Süre (68/B)</h1>
          <p className="text-sm text-slate-500 mt-1">657 sayılı Kanun m.68/B hizmet süresi hesabı</p>
        </div>
        <button
          type="button"
          onClick={yeniAc}
          className="px-4 py-2 text-sm font-medium bg-slate-800 text-white rounded-lg hover:bg-slate-700"
        >
          + Yeni Hesaplama
        </button>
      </div>

      {hata && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">{hata}</div>}

      <input
        value={q}
        onChange={e => setQ(e.target.value)}
        placeholder="Ad, sicil veya hedef kadro ara…"
        className="w-full max-w-md px-3 py-2 border border-slate-300 rounded-lg text-sm"
      />

      <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2">Sicil</th>
              <th className="px-3 py-2">Ad Soyad</th>
              <th className="px-3 py-2">Hedef</th>
              <th className="px-3 py-2">Dönem</th>
              <th className="px-3 py-2">Hesaplanan süre</th>
              <th className="px-3 py-2">Şart</th>
              <th className="px-3 py-2">Güncelleme</th>
              <th className="px-3 py-2 w-28">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {filtreli.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-center text-slate-500">
                  Kayıt yok. + Yeni Hesaplama ile başlayın.
                </td>
              </tr>
            ) : (
              filtreli.map(k => (
                <tr key={k.id} className="border-t border-slate-100 hover:bg-slate-50/80">
                  <td className="px-3 py-2 font-mono text-xs">{k.sicil_no}</td>
                  <td className="px-3 py-2">{k.ad_soyad ?? '—'}</td>
                  <td className="px-3 py-2 text-slate-600">{k.hedef_etiket}</td>
                  <td className="px-3 py-2">{k.donem_sayisi}</td>
                  <td className="px-3 py-2">{k.toplam_etiket}</td>
                  <td className="px-3 py-2">{k.sart_mesaj}</td>
                  <td className="px-3 py-2 text-slate-500">{isoToGgAaYyyy(k.updated_at.slice(0, 10))}</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1">
                      <GozDetayDugmesi onClick={() => goruntule(k.id)} disabled={isPending} />
                      <KalemDuzenleDugmesi onClick={() => duzenle(k.id)} disabled={isPending} />
                      <CopKutusuSilDugmesi onClick={() => sil(k.id)} disabled={isPending} />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
