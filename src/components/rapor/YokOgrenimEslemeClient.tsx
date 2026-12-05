'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { GeriDugmesi, PdfDugmesi, SaltOkunurBandi, SayfaBasligi } from '@/components/ui/ListeSayfasi'
import { listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import {
  yokOgrenimEslemeTopluUygula,
  yokOgrenimEslemeUygula,
  type YokEslemeSatir,
} from '@/app/(dashboard)/rapor/yok-ogrenim-esleme/actions'
import type { YokFuzzyGuven, YokFuzzyOneri } from '@/lib/yok-fuzzy-esleme'

type Props = { baslangic: YokEslemeSatir[]; hata?: string }

const GUVEN_ETIKET: Record<YokFuzzyGuven, string> = {
  yuksek: 'Yüksek',
  orta: 'Orta',
  dusuk: 'Düşük',
  yok: 'Yok',
}

const GUVEN_RENK: Record<YokFuzzyGuven, string> = {
  yuksek: 'bg-green-100 text-green-800',
  orta: 'bg-amber-100 text-amber-900',
  dusuk: 'bg-slate-100 text-slate-700',
  yok: 'bg-red-50 text-red-700',
}

function oneriOzet(o: YokFuzzyOneri | null): string {
  if (!o) return '—'
  const prog = o.program_adi ? ` / ${o.program_adi}` : ''
  const birim = o.akademik_birim_adi && !o.program_adi ? ` / ${o.akademik_birim_adi}` : ''
  return `${o.universite_adi}${birim}${prog}`
}

export default function YokOgrenimEslemeClient({ baslangic, hata: ilkHata }: Props) {
  const router = useRouter()
  useListeOtomatikYenile(router)
  const [satirlar, setSatirlar] = useState(baslangic)
  const [secili, setSecili] = useState<Record<number, boolean>>({})
  const [secilenOneri, setSecilenOneri] = useState<Record<number, number>>({})
  /** Varsayılan: yüksek + orta (düşük gürültüyü gizler) */
  const [filtreGuven, setFiltreGuven] = useState<'hepsi' | 'yuksek_orta' | YokFuzzyGuven>('yuksek_orta')
  const [filtreTur, setFiltreTur] = useState<'hepsi' | string>('hepsi')
  const [yalnizOneri, setYalnizOneri] = useState(true)
  const [metniGuncelle, setMetniGuncelle] = useState(false)
  const [mesaj, setMesaj] = useState<string | null>(ilkHata ?? null)
  const [isPending, startTransition] = useTransition()

  const turSecenekleri = useMemo(() => {
    const set = new Set<string>()
    for (const s of satirlar) if (s.ogrenim_turu && s.ogrenim_turu !== '—') set.add(s.ogrenim_turu)
    return [...set].sort((a, b) => a.localeCompare(b, 'tr'))
  }, [satirlar])

  const sayac = useMemo(() => {
    const m = { yuksek: 0, orta: 0, dusuk: 0, onerisiz: 0, toplam: satirlar.length }
    for (const s of satirlar) {
      if (!s.oneri) m.onerisiz++
      else if (s.oneri.guven === 'yuksek') m.yuksek++
      else if (s.oneri.guven === 'orta') m.orta++
      else if (s.oneri.guven === 'dusuk') m.dusuk++
    }
    return m
  }, [satirlar])

  const filtreli = useMemo(() => {
    return satirlar.filter(s => {
      if (filtreTur !== 'hepsi' && s.ogrenim_turu !== filtreTur) return false
      if (yalnizOneri && !s.oneri) return false
      if (filtreGuven === 'hepsi') return true
      if (filtreGuven === 'yuksek_orta') {
        return s.oneri?.guven === 'yuksek' || s.oneri?.guven === 'orta'
      }
      return s.oneri?.guven === filtreGuven
    })
  }, [satirlar, filtreGuven, filtreTur, yalnizOneri])

  const yuksekOrtaIds = useMemo(
    () =>
      filtreli
        .filter(s => s.oneri && (s.oneri.guven === 'yuksek' || s.oneri.guven === 'orta'))
        .map(s => s.ogrenim_id),
    [filtreli],
  )

  const lisansIds = useMemo(
    () =>
      filtreli
        .filter(
          s =>
            s.oneri &&
            (s.oneri.guven === 'yuksek' || s.oneri.guven === 'orta') &&
            /^lisans$/i.test(s.ogrenim_turu.trim()),
        )
        .map(s => s.ogrenim_id),
    [filtreli],
  )

  function oneriSec(s: YokEslemeSatir): YokFuzzyOneri | null {
    const idx = secilenOneri[s.ogrenim_id] ?? 0
    return s.alternatifler[idx] ?? s.oneri
  }

  function uygulaTek(s: YokEslemeSatir) {
    const o = oneriSec(s)
    if (!o) {
      setMesaj('Öneri yok.')
      return
    }
    setMesaj(null)
    startTransition(async () => {
      const res = await yokOgrenimEslemeUygula({
        ogrenim_id: s.ogrenim_id,
        universite_id: o.universite_id,
        akademik_birim_id: o.akademik_birim_id,
        program_id: o.program_id,
        ogrenim_suresi_yil: o.ogrenim_suresi_yil,
        metniGuncelle,
        universite_adi: o.universite_adi,
        program_adi: o.program_adi,
        akademik_birim_adi: o.akademik_birim_adi,
      })
      if (res.hata) setMesaj(res.hata)
      else {
        setSatirlar(prev => prev.filter(x => x.ogrenim_id !== s.ogrenim_id))
        setMesaj('Eşleme uygulandı.')
      }
    })
  }

  function uygulaSecilenler(mod: 'secilen' | 'yuksek_orta' | 'lisans' = 'secilen') {
    const ids =
      mod === 'yuksek_orta'
        ? yuksekOrtaIds
        : mod === 'lisans'
          ? lisansIds
          : filtreli.filter(s => secili[s.ogrenim_id]).map(s => s.ogrenim_id)
    const rows = filtreli
      .filter(s => ids.includes(s.ogrenim_id))
      .map(s => {
        const o = oneriSec(s)
        if (!o) return null
        return {
          ogrenim_id: s.ogrenim_id,
          universite_id: o.universite_id,
          akademik_birim_id: o.akademik_birim_id,
          program_id: o.program_id,
          ogrenim_suresi_yil: o.ogrenim_suresi_yil,
          universite_adi: o.universite_adi,
          program_adi: o.program_adi,
          akademik_birim_adi: o.akademik_birim_adi,
        }
      })
      .filter((x): x is NonNullable<typeof x> => x != null)

    if (!rows.length) {
      setMesaj(
        mod === 'yuksek_orta'
          ? 'Yüksek/orta güvenli öneri yok.'
          : mod === 'lisans'
            ? 'Lisans + yüksek/orta öneri yok.'
            : 'Satır seçin.',
      )
      return
    }
    setMesaj(null)
    startTransition(async () => {
      const res = await yokOgrenimEslemeTopluUygula(rows, metniGuncelle)
      if (res.hata) setMesaj(`${res.basarili ?? 0} uygulandı; hata: ${res.hata}`)
      else {
        const done = new Set(rows.map(r => r.ogrenim_id))
        setSatirlar(prev => prev.filter(x => !done.has(x.ogrenim_id)))
        setSecili({})
        setMesaj(`${res.basarili ?? rows.length} eşleme uygulandı.`)
      }
    })
  }

  return (
    <div className="space-y-4">
      <SayfaBasligi
        baslik="YÖK Öğrenim Eşleme"
        aciklama="YÖK program veritabanı ile öğrenim kayıtlarının eşleştirilmesi (inceleme ve toplu uygulama aracı)."
      >
        <GeriDugmesi hedef="Rapor Yönetimi" href="/rapor" />
        <PdfDugmesi onClick={listeYazdir} />
      </SayfaBasligi>

      <SaltOkunurBandi />

      <div className="flex flex-wrap gap-2 text-xs">
        <span className="inline-flex px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
          Toplam <strong className="ml-1">{sayac.toplam}</strong>
        </span>
        <span className="inline-flex px-2.5 py-1 rounded-full bg-green-100 text-green-800">
          Yüksek <strong className="ml-1">{sayac.yuksek}</strong>
        </span>
        <span className="inline-flex px-2.5 py-1 rounded-full bg-amber-100 text-amber-900">
          Orta <strong className="ml-1">{sayac.orta}</strong>
        </span>
        <span className="inline-flex px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
          Düşük <strong className="ml-1">{sayac.dusuk}</strong>
        </span>
        <span className="inline-flex px-2.5 py-1 rounded-full bg-red-50 text-red-700">
          Önerisiz <strong className="ml-1">{sayac.onerisiz}</strong>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <label className="inline-flex items-center gap-1.5">
          Güven:
          <select
            className="border rounded-lg px-2 py-1 text-sm bg-white"
            value={filtreGuven}
            onChange={e => setFiltreGuven(e.target.value as typeof filtreGuven)}
          >
            <option value="yuksek_orta">Yüksek + orta</option>
            <option value="hepsi">Hepsi</option>
            <option value="yuksek">Yalnız yüksek</option>
            <option value="orta">Yalnız orta</option>
            <option value="dusuk">Yalnız düşük</option>
          </select>
        </label>
        <label className="inline-flex items-center gap-1.5">
          Tür:
          <select
            className="border rounded-lg px-2 py-1 text-sm bg-white"
            value={filtreTur}
            onChange={e => setFiltreTur(e.target.value)}
          >
            <option value="hepsi">Hepsi</option>
            {turSecenekleri.map(t => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="inline-flex items-center gap-2 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={yalnizOneri}
            onChange={e => setYalnizOneri(e.target.checked)}
          />
          Yalnız önerisi olanlar
        </label>
        <label className="inline-flex items-center gap-2 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={metniGuncelle}
            onChange={e => setMetniGuncelle(e.target.checked)}
          />
          Metni katalog adıyla güncelle
        </label>
        <div className="flex-1" />
        <button
          type="button"
          disabled={isPending}
          onClick={() => uygulaSecilenler('secilen')}
          className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm hover:bg-slate-50 disabled:opacity-50"
        >
          Seçilenleri uygula
        </button>
        <button
          type="button"
          disabled={isPending || !lisansIds.length}
          onClick={() => uygulaSecilenler('lisans')}
          className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm hover:bg-slate-50 disabled:opacity-50"
          title="Filtredeki Lisans + yüksek/orta öneriler"
        >
          Lisans yüksek/orta ({lisansIds.length})
        </button>
        <button
          type="button"
          disabled={isPending || !yuksekOrtaIds.length}
          onClick={() => uygulaSecilenler('yuksek_orta')}
          className="px-3 py-1.5 bg-slate-800 text-white rounded-lg text-sm hover:bg-slate-700 disabled:opacity-50"
        >
          Yüksek/orta uygula ({yuksekOrtaIds.length})
        </button>
      </div>

      {mesaj && (
        <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          {mesaj}
        </p>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm min-w-[1100px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-left">
              <th className="px-3 py-2 w-10">
                <input
                  type="checkbox"
                  checked={
                    filtreli.length > 0 && filtreli.every(s => secili[s.ogrenim_id] && s.oneri)
                  }
                  onChange={e => {
                    const on = e.target.checked
                    const next = { ...secili }
                    for (const s of filtreli) {
                      if (s.oneri) next[s.ogrenim_id] = on
                    }
                    setSecili(next)
                  }}
                />
              </th>
              <th className="px-3 py-2 font-semibold text-slate-600">Personel</th>
              <th className="px-3 py-2 font-semibold text-slate-600">Tür</th>
              <th className="px-3 py-2 font-semibold text-slate-600">Mevcut yer</th>
              <th className="px-3 py-2 font-semibold text-slate-600">YÖK önerisi</th>
              <th className="px-3 py-2 font-semibold text-slate-600">Güven</th>
              <th className="px-3 py-2 font-semibold text-slate-600 w-40">İşlem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtreli.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                  Eşleme adayı yok (veya filtre boş).
                </td>
              </tr>
            ) : (
              filtreli.map(s => {
                const o = oneriSec(s)
                return (
                  <tr key={s.ogrenim_id} className="hover:bg-slate-50 align-top">
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        disabled={!s.oneri}
                        checked={!!secili[s.ogrenim_id]}
                        onChange={e =>
                          setSecili(prev => ({ ...prev, [s.ogrenim_id]: e.target.checked }))
                        }
                      />
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-medium text-slate-800">{s.ad_soyad}</div>
                      <div className="font-mono text-xs text-slate-500">{s.sicil_no}</div>
                    </td>
                    <td className="px-3 py-2 text-slate-700">{s.ogrenim_turu}</td>
                    <td className="px-3 py-2 text-slate-600 whitespace-normal break-words max-w-[16rem]">
                      {s.yer}
                    </td>
                    <td className="px-3 py-2">
                      {s.alternatifler.length > 1 ? (
                        <select
                          className="w-full border rounded-lg px-2 py-1 text-xs bg-white max-w-[22rem]"
                          value={secilenOneri[s.ogrenim_id] ?? 0}
                          onChange={e =>
                            setSecilenOneri(prev => ({
                              ...prev,
                              [s.ogrenim_id]: Number(e.target.value),
                            }))
                          }
                        >
                          {s.alternatifler.map((a, i) => (
                            <option key={`${a.universite_id}-${a.program_id}-${i}`} value={i}>
                              {oneriOzet(a)} ({GUVEN_ETIKET[a.guven]} · {a.toplam_skor})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-slate-800 text-xs whitespace-normal break-words">
                          {oneriOzet(o)}
                        </span>
                      )}
                      {o && (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          üni {o.universite_skor}
                          {o.program_id != null ? ` · prog ${o.program_skor}` : ' · yalnız üniversite'}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {o ? (
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${GUVEN_RENK[o.guven]}`}
                        >
                          {GUVEN_ETIKET[o.guven]}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Öneri yok</span>
                      )}
                    </td>
                    <td className="px-3 py-2 space-y-1">
                      <button
                        type="button"
                        disabled={isPending || !o}
                        onClick={() => uygulaTek(s)}
                        className="block text-xs font-medium text-slate-800 underline disabled:opacity-40"
                      >
                        Uygula
                      </button>
                      <Link
                        href={`/bildirim/ogrenim/${s.ogrenim_id}/duzenle`}
                        target="_blank"
                        className="block text-xs text-slate-500 underline"
                      >
                        Elle düzenle
                      </Link>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
