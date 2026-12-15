'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import type { PerformansSonucMesajPersonelSatir } from '@/lib/performans-sonuc-mesaj-alici'
import {
  performansSonucMesajAliciKaydet,
  performansSonucMesajMetinKaydet,
} from '@/app/(dashboard)/performans/tanimlar/sonuc-mesaji/actions'

interface Props {
  smsMetin: string
  tumSatirlar: PerformansSonucMesajPersonelSatir[]
  seciliSiciller: string[]
  isAdmin: boolean
}

export default function PerformansSonucMesajiClient({
  smsMetin,
  tumSatirlar,
  seciliSiciller,
  isAdmin,
}: Props) {
  const router = useRouter()
  const [sekme, setSekme] = useState<'liste' | 'toplu'>('liste')
  const [metin, setMetin] = useState(smsMetin)
  const [seciliListKeyler, setSeciliListKeyler] = useState<string[]>(seciliSiciller)
  const [filtre, setFiltre] = useState('')
  const [kayitArama, setKayitArama] = useState('')
  const [secilenArama, setSecilenArama] = useState('')
  const [seciliMudurlukler, setSeciliMudurlukler] = useState<string[]>([])
  const [seciliKayitKey, setSeciliKayitKey] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [mesaj, setMesaj] = useState<string | null>(null)
  const [hata, setHata] = useState<string | null>(null)

  const tumByKey = useMemo(
    () => new Map(tumSatirlar.map(s => [s.kayit_key, s] as const)),
    [tumSatirlar],
  )
  const seciliSet = useMemo(() => new Set(seciliListKeyler), [seciliListKeyler])

  const mudurlukler = useMemo(() => {
    const s = new Set<string>()
    for (const r of tumSatirlar) {
      if (r.mudurluk.trim() && r.mudurluk !== '—') s.add(r.mudurluk)
    }
    return [...s].sort((a, b) => a.localeCompare(b, 'tr'))
  }, [tumSatirlar])

  const kayitListesi = useMemo(
    () =>
      seciliListKeyler
        .map(k => tumByKey.get(k))
        .filter((x): x is PerformansSonucMesajPersonelSatir => !!x),
    [seciliListKeyler, tumByKey],
  )

  const numarali = useMemo(() => {
    const q = filtre.trim().toLocaleLowerCase('tr-TR')
    const mudSet = seciliMudurlukler.length ? new Set(seciliMudurlukler) : null
    const list = kayitListesi.filter(r => {
      if (mudSet && !mudSet.has(r.mudurluk)) return false
      if (!q) return true
      return (
        r.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        r.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        r.mudurluk.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    return list.map((r, i) => ({ ...r, siraNo: i + 1 }))
  }, [kayitListesi, filtre, seciliMudurlukler])

  const solAdaylar = useMemo(() => {
    const q = kayitArama.trim().toLocaleLowerCase('tr-TR')
    const mudSet = seciliMudurlukler.length ? new Set(seciliMudurlukler) : null
    return tumSatirlar.filter(r => {
      if (seciliSet.has(r.kayit_key)) return false
      if (mudSet && !mudSet.has(r.mudurluk)) return false
      if (!q) return true
      return (
        r.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        r.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        r.mudurluk.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
  }, [tumSatirlar, seciliSet, kayitArama, seciliMudurlukler])

  const sagSecili = useMemo(
    () =>
      seciliListKeyler
        .map(k => tumByKey.get(k))
        .filter((x): x is PerformansSonucMesajPersonelSatir => !!x),
    [seciliListKeyler, tumByKey],
  )

  const secilenFiltreli = useMemo(() => {
    const q = secilenArama.trim().toLocaleLowerCase('tr-TR')
    if (!q) return sagSecili
    return sagSecili.filter(
      r =>
        r.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        r.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        r.mudurluk.toLocaleLowerCase('tr-TR').includes(q),
    )
  }, [sagSecili, secilenArama])

  function sagaEkle(kayitKey: string) {
    setSeciliListKeyler(prev => (prev.includes(kayitKey) ? prev : [...prev, kayitKey]))
  }

  function soldanCikar(kayitKey: string) {
    setSeciliListKeyler(prev => prev.filter(k => k !== kayitKey))
  }

  function siradaTasi(kayitKey: string, yon: 'yukari' | 'asagi') {
    setSeciliListKeyler(prev => {
      const idx = prev.indexOf(kayitKey)
      if (idx < 0) return prev
      const hedef = yon === 'yukari' ? idx - 1 : idx + 1
      if (hedef < 0 || hedef >= prev.length) return prev
      const next = [...prev]
      const tmp = next[idx]
      next[idx] = next[hedef]
      next[hedef] = tmp
      return next
    })
  }

  function metinKaydet() {
    setHata(null)
    setMesaj(null)
    startTransition(async () => {
      const r = await performansSonucMesajMetinKaydet(metin)
      if (r.hata) setHata(r.hata)
      else {
        setMesaj('Sonuç mesajı metni kaydedildi.')
        router.refresh()
      }
    })
  }

  function aliciKaydet() {
    setHata(null)
    setMesaj(null)
    startTransition(async () => {
      const r = await performansSonucMesajAliciKaydet(seciliListKeyler)
      if (r.hata) setHata(r.hata)
      else {
        const parcalar = [
          r.kayitSayisi != null
            ? `Alıcı listesi kaydedildi (${r.kayitSayisi} kişi).`
            : 'Alıcı listesi kaydedildi.',
        ]
        if (r.bekleyenDenenen && r.bekleyenDenenen > 0) {
          parcalar.push(
            `Tamamlanmış ${r.bekleyenDenenen} müdürlük/personel için sonuç SMS denemesi yapıldı.`,
          )
        }
        setMesaj(parcalar.join(' '))
        router.refresh()
      }
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <Link
            href="/performans/tanimlar"
            className="text-sm text-slate-500 hover:text-slate-700 inline-flex items-center gap-1 mb-2"
          >
            ← Tanımlar
          </Link>
          <h1 className="text-2xl font-bold text-slate-800">Sonuç Mesajı Tanımı</h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Bir müdürlüğün (veya tek amir personelin) değerlendirmesi tamamlanınca İnsan Kaynakları ve Eğitim
            Müdürlüğü tarafına gidecek SMS metni ve alıcıları. Alıcı ekleme/çıkarma, Görev Yerine Göre Personel
            Listesi ile aynı yöntemdedir.
          </p>
        </div>
        <div className="flex bg-slate-100 rounded-lg p-1 gap-1 shrink-0">
          <button
            type="button"
            className={`px-4 py-1.5 text-sm rounded-md ${sekme === 'liste' ? 'bg-white shadow' : ''}`}
            onClick={() => setSekme('liste')}
          >
            Kayıt Listesi
          </button>
          <button
            type="button"
            className={`px-4 py-1.5 text-sm rounded-md ${sekme === 'toplu' ? 'bg-white shadow' : ''}`}
            onClick={() => setSekme('toplu')}
          >
            Toplu Güncelle
          </button>
        </div>
      </div>

      {(hata || mesaj) && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            hata
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {hata ?? mesaj}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="font-semibold text-slate-800">Sonuç mesajı metni</h2>
        <p className="text-xs text-slate-500">
          Değişkenler: {'{ad_soyad}'}, {'{hedef}'} — örnek hedef: «Emlak ve İstimlak Müdürlüğünün»
        </p>
        <textarea
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[100px]"
          value={metin}
          disabled={!isAdmin}
          onChange={e => setMetin(e.target.value)}
        />
        {isAdmin && (
          <button
            type="button"
            disabled={isPending}
            onClick={metinKaydet}
            className="rounded-lg bg-slate-800 text-white px-4 py-2 text-sm font-medium hover:bg-slate-700 disabled:opacity-50"
          >
            Metni Kaydet
          </button>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm text-slate-600">Ara</label>
        <input
          type="search"
          value={filtre}
          onChange={e => setFiltre(e.target.value)}
          placeholder="Ad, sicil veya müdürlük…"
          className="min-w-[220px] max-w-md px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500"
        />
        <details className="relative">
          <summary className="list-none cursor-pointer px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white text-slate-700">
            Müdürlük {seciliMudurlukler.length ? `(${seciliMudurlukler.length})` : '(Tümü)'}
          </summary>
          <div className="absolute left-0 z-10 mt-1 w-72 max-h-64 overflow-auto rounded-lg border border-slate-200 bg-white p-3 shadow-lg">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs text-slate-500">Checkbox ile seçiniz</p>
              <button
                type="button"
                onClick={() => setSeciliMudurlukler([])}
                className="text-xs text-slate-500 hover:text-slate-700"
              >
                Temizle
              </button>
            </div>
            <div className="space-y-1.5">
              {mudurlukler.map(m => (
                <label key={m} className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={seciliMudurlukler.includes(m)}
                    onChange={e =>
                      setSeciliMudurlukler(prev =>
                        e.target.checked
                          ? Array.from(new Set([...prev, m]))
                          : prev.filter(x => x !== m),
                      )
                    }
                  />
                  {m}
                </label>
              ))}
            </div>
          </div>
        </details>
        <span className="text-xs text-slate-500">
          {numarali.length} / {kayitListesi.length} alıcı
        </span>
      </div>

      {sekme === 'toplu' ? (
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
          <p className="text-sm text-slate-600">
            Soldaki Personel Listesi kaynaktır. İsme tıklayarak sağdaki alıcı listesine ekleyin; sağdaki isme
            çift tıklayarak çıkarın.
          </p>
          {!isAdmin && (
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Alıcı listesini yalnızca yönetici kaydedebilir.
            </p>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            <div className="border border-slate-200 rounded-lg">
              <div className="px-3 py-2 border-b bg-slate-50 text-sm font-medium text-slate-700">
                Personel Listesi ({solAdaylar.length})
              </div>
              <div className="p-2 border-b">
                <input
                  type="search"
                  value={kayitArama}
                  onChange={e => setKayitArama(e.target.value)}
                  placeholder="Ad, sicil veya müdürlük ara…"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="max-h-[420px] overflow-auto p-2 space-y-1">
                {solAdaylar.map(r => (
                  <button
                    type="button"
                    key={r.kayit_key}
                    onClick={() => isAdmin && sagaEkle(r.kayit_key)}
                    disabled={!isAdmin}
                    className="w-full text-left text-sm p-2 rounded border border-transparent bg-white hover:bg-slate-50 disabled:opacity-60"
                  >
                    {r.ad_soyad}{' '}
                    <span className="text-slate-500">
                      ({r.mudurluk}
                      {r.telefon !== '—' ? ` · ${r.telefon}` : ''})
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="border border-slate-200 rounded-lg">
              <div className="px-3 py-2 border-b bg-slate-50 text-sm font-medium text-slate-700">
                Alıcı Listesi ({sagSecili.length})
              </div>
              <div className="p-2 border-b">
                <input
                  type="search"
                  value={secilenArama}
                  onChange={e => setSecilenArama(e.target.value)}
                  placeholder="Ad, sicil veya müdürlük ara…"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="max-h-[420px] overflow-auto p-2 space-y-1">
                {secilenFiltreli.map(r => {
                  const idxGlobal = seciliListKeyler.indexOf(r.kayit_key)
                  const secili = seciliKayitKey === r.kayit_key
                  return (
                    <div
                      key={r.kayit_key}
                      onClick={() => setSeciliKayitKey(r.kayit_key)}
                      onDoubleClick={() => isAdmin && soldanCikar(r.kayit_key)}
                      className={`w-full text-sm p-2 rounded border cursor-pointer ${
                        secili
                          ? 'border-teal-600 ring-2 ring-teal-600 ring-inset bg-teal-50'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-medium text-slate-800">
                          {r.ad_soyad}{' '}
                          <span className="text-slate-500 font-normal">
                            ({r.mudurluk}
                            {r.telefon !== '—' ? ` · ${r.telefon}` : ''})
                          </span>
                        </div>
                        {isAdmin && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation()
                                siradaTasi(r.kayit_key, 'yukari')
                              }}
                              disabled={!secili || idxGlobal === 0}
                              className="px-2 py-1 text-xs rounded border border-slate-300 disabled:opacity-40"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation()
                                siradaTasi(r.kayit_key, 'asagi')
                              }}
                              disabled={!secili || idxGlobal === seciliListKeyler.length - 1}
                              className="px-2 py-1 text-xs rounded border border-slate-300 disabled:opacity-40"
                            >
                              ↓
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
                {secilenFiltreli.length === 0 && (
                  <p className="text-xs text-slate-400 text-center py-6">
                    Alıcı yok. Soldan personel ekleyin.
                  </p>
                )}
              </div>
            </div>
          </div>
          {isAdmin && (
            <div className="pt-2 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={aliciKaydet}
                disabled={isPending}
                className="px-5 py-2.5 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-600 disabled:opacity-50"
              >
                {isPending ? 'Kaydediliyor…' : 'Alıcı Listesini Kaydet'}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left">
                <th className="px-3 py-3 font-semibold text-slate-700 w-14">Sıra No</th>
                <th className="px-3 py-3 font-semibold text-slate-700">Sicil No</th>
                <th className="px-3 py-3 font-semibold text-slate-700">Adı Soyadı</th>
                <th className="px-3 py-3 font-semibold text-slate-700">Müdürlük</th>
                <th className="px-3 py-3 font-semibold text-slate-700">Telefon</th>
              </tr>
            </thead>
            <tbody>
              {numarali.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    {seciliListKeyler.length
                      ? 'Filtreye uyan alıcı yok.'
                      : 'Alıcı listesi boş. Toplu Güncelle sekmesinden personel ekleyin.'}
                  </td>
                </tr>
              ) : (
                numarali.map(r => (
                  <tr key={`${r.kayit_key}-${r.siraNo}`} className="border-b border-slate-100">
                    <td className="px-3 py-2.5 tabular-nums text-slate-600">{r.siraNo}</td>
                    <td className="px-3 py-2.5 font-mono text-xs">{r.sicil_no}</td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{r.ad_soyad}</td>
                    <td className="px-3 py-2.5 text-slate-800">{r.mudurluk}</td>
                    <td className="px-3 py-2.5 text-slate-800">{r.telefon}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
