'use client'

import { useMemo, useState, useTransition } from 'react'
import Modal from '@/components/ui/Modal'
import { useRouter } from 'next/navigation'
import { trNormalize } from '@/lib/turkce-search'

export type AdabelGorevSatir = {
  id: number
  isim: string
  aktif: boolean
}

type Props = {
  data: AdabelGorevSatir[]
  onTopluEkle: (isimler: string[]) => Promise<{ hata?: string; eklenen?: number; atlanan?: number }>
  onGuncelle: (id: number, formData: FormData) => Promise<{ hata?: string }>
  onToggle: (id: number, mevcutAktif: boolean) => Promise<{ hata?: string }>
}

function satirlarAyikla(metin: string): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const ham of metin.split(/\r?\n/)) {
    const isim = ham.trim().replace(/\s+/g, ' ')
    if (!isim) continue
    const key = isim.toLocaleLowerCase('tr-TR')
    if (seen.has(key)) continue
    seen.add(key)
    out.push(isim)
  }
  return out
}

export default function AdabelGorevTanimClient({ data, onTopluEkle, onGuncelle, onToggle }: Props) {
  const router = useRouter()
  const [topluMetin, setTopluMetin] = useState('')
  const [arama, setArama] = useState('')
  const [sunucuHata, setSunucuHata] = useState<string | null>(null)
  const [basari, setBasari] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [duzenleKayit, setDuzenleKayit] = useState<AdabelGorevSatir | null>(null)
  const [duzenleHata, setDuzenleHata] = useState<string | null>(null)

  const onizleme = useMemo(() => satirlarAyikla(topluMetin), [topluMetin])

  const filtreli = useMemo(() => {
    const q = trNormalize(arama)
    if (!q) return data
    return data.filter(d => trNormalize(d.isim).includes(q))
  }, [data, arama])

  function topluKaydet() {
    setSunucuHata(null)
    setBasari(null)
    const isimler = satirlarAyikla(topluMetin)
    if (!isimler.length) {
      setSunucuHata('En az bir görev adı girin (her satıra bir ad).')
      return
    }
    startTransition(async () => {
      const res = await onTopluEkle(isimler)
      if (res.hata) setSunucuHata(res.hata)
      else {
        const ek = res.eklenen ?? isimler.length
        const at = res.atlanan ?? 0
        setBasari(
          at > 0
            ? `${ek} görev eklendi; ${at} ad zaten vardı, atlandı.`
            : `${ek} görev eklendi.`,
        )
        setTopluMetin('')
        router.refresh()
      }
    })
  }

  function toggle(item: AdabelGorevSatir) {
    setSunucuHata(null)
    startTransition(async () => {
      const res = await onToggle(item.id, item.aktif)
      if (res.hata) setSunucuHata(res.hata)
      else router.refresh()
    })
  }

  function duzenleKaydet(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!duzenleKayit) return
    setDuzenleHata(null)
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const res = await onGuncelle(duzenleKayit.id, fd)
      if (res.hata) setDuzenleHata(res.hata)
      else {
        setDuzenleKayit(null)
        router.refresh()
      }
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Görev Tanımları</h1>
        <p className="mt-1 text-sm text-slate-600">
          Her satıra bir görev adı yazın; toplu ekleyin. Liste ADABEL Personeli «Görevi» alanına düşer.
        </p>
      </div>

      <section className="w-full rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Toplu Ekle</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Boş satırlar yok sayılır; aynı ad bir kez eklenir.
            </p>
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            {onizleme.length > 0 ? `${onizleme.length} aday satır` : '—'}
          </p>
        </div>
        <textarea
          value={topluMetin}
          onChange={e => {
            setTopluMetin(e.target.value)
            setSunucuHata(null)
            setBasari(null)
          }}
          rows={10}
          placeholder={'Örnek:\nŞoför\nTemizlik Görevlisi\nGüvenlik'}
          className="w-full min-h-[12rem] rounded-lg border border-slate-300 px-3 py-2.5 text-sm
                     font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-slate-500
                     focus:border-transparent bg-white resize-y"
        />
        {sunucuHata && (
          <p className="mt-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {sunucuHata}
          </p>
        )}
        {basari && (
          <p className="mt-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            {basari}
          </p>
        )}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setTopluMetin('')
              setSunucuHata(null)
              setBasari(null)
            }}
            disabled={isPending || !topluMetin}
            className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-300 rounded-lg
                       hover:bg-slate-50 disabled:opacity-40"
          >
            Temizle
          </button>
          <button
            type="button"
            onClick={topluKaydet}
            disabled={isPending || onizleme.length === 0}
            className="px-5 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg
                       hover:bg-slate-700 disabled:opacity-50"
          >
            {isPending ? 'Kaydediliyor…' : `Toplu Ekle${onizleme.length ? ` (${onizleme.length})` : ''}`}
          </button>
        </div>
      </section>

      <section className="w-full rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-slate-100 bg-slate-50/80">
          <h2 className="text-sm font-semibold text-slate-700">Kayıtlı görevler</h2>
          <input
            type="search"
            value={arama}
            onChange={e => setArama(e.target.value)}
            placeholder="Listede ara…"
            className="w-full sm:w-56 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm
                       focus:outline-none focus:ring-1 focus:ring-slate-500 bg-white"
          />
        </div>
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
            {filtreli.length === 0 && (
              <tr>
                <td colSpan={4} className="text-center py-12 text-slate-400">
                  {data.length === 0
                    ? 'Henüz görev yok. Yukarıdaki toplu ekleme alanını kullanın.'
                    : 'Aramayla eşleşen kayıt yok.'}
                </td>
              </tr>
            )}
            {filtreli.map((item, i) => (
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
                      setDuzenleHata(null)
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
            {arama.trim() && filtreli.length !== data.length ? ` · Gösterilen ${filtreli.length}` : ''}
          </div>
        )}
      </section>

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
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm
                           focus:outline-none focus:ring-2 focus:ring-slate-500"
              />
            </div>
            {duzenleHata && (
              <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{duzenleHata}</p>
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
