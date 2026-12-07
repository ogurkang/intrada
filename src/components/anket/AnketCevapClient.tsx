'use client'

import { useState } from 'react'
import {
  ANKET_BASLANGIC_UYARISI,
  ANKET_PUAN_OLCEK,
  anketCevapBloklari,
  type AnketCevapGorunumSoru,
  type AnketSoruTipi,
} from '@/lib/anket'
import { anketCevapGonder } from '@/app/anket/[kod]/actions'

export type AnketCevapSoru = AnketCevapGorunumSoru & { tip: AnketSoruTipi }

const inputSinif =
  'w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-slate-800'

export default function AnketCevapClient({
  kod,
  baslik,
  aciklama,
  sorular,
  onizleme = false,
}: {
  kod: string
  baslik: string
  aciklama: string
  sorular: AnketCevapSoru[]
  onizleme?: boolean
}) {
  const [basladi, setBasladi] = useState(false)
  const [secimler, setSecimler] = useState<Record<string, string[]>>({})
  const [puanlar, setPuanlar] = useState<Record<string, number>>({})
  const [metinler, setMetinler] = useState<Record<string, string>>({})
  const [hata, setHata] = useState<string | null>(null)
  const [gonderiyor, setGonderiyor] = useState(false)
  const [bitti, setBitti] = useState(false)
  const bloklar = anketCevapBloklari(sorular)
  const genis = bloklar.some(b => b.tur === 'matris')

  function tekSec(soruId: string, deger: string) {
    setSecimler(once => ({ ...once, [soruId]: [deger] }))
  }

  function cokSec(soruId: string, deger: string) {
    setSecimler(once => {
      const varOlan = once[soruId] ?? []
      const sonraki = varOlan.includes(deger) ? varOlan.filter(s => s !== deger) : [...varOlan, deger]
      return { ...once, [soruId]: sonraki }
    })
  }

  async function gonder(e: React.FormEvent) {
    e.preventDefault()
    if (gonderiyor) return
    setHata(null)
    if (onizleme) {
      setBitti(true)
      return
    }
    setGonderiyor(true)
    const sonuc = await anketCevapGonder(kod, sorular.filter(s => s.tip !== 'baslik').map(soru => ({
      soruId: soru.id,
      secimler: secimler[soru.id] ?? [],
      puan: puanlar[soru.id] ?? null,
      metin: metinler[soru.id] ?? '',
    })))
    setGonderiyor(false)
    if (sonuc.hata) {
      setHata(sonuc.hata)
      return
    }
    setBitti(true)
  }

  const kutu = genis ? 'max-w-5xl' : 'max-w-lg'

  if (bitti) {
    return (
      <div className={`mx-auto ${kutu} rounded-2xl bg-white p-8 shadow-sm`}>
        <h1 className="text-xl font-bold text-slate-800">
          {onizleme ? 'Ön izleme bitti' : 'Cevabınız kaydedildi'}
        </h1>
        <p className="mt-3 text-sm text-slate-600">
          {onizleme
            ? 'Bu bir ön izlemedir. Cevap kaydedilmedi.'
            : 'Anket isimsizdir. Adınız ve siciliniz tutulmadı.'}
        </p>
        {onizleme ? null : (
          <a
            href={`/anket/${encodeURIComponent(kod)}/pdf`}
            className="mt-5 inline-flex w-full items-center justify-center rounded-lg border border-emerald-700 py-2.5 text-sm font-medium text-emerald-800 hover:bg-emerald-50"
          >
            Soruları PDF indir
          </a>
        )}
      </div>
    )
  }

  if (!basladi) {
    return (
      <div className={`mx-auto ${kutu} rounded-2xl bg-white p-8 shadow-sm`}>
        {onizleme ? (
          <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            Ön izleme. Anket yayında olmasa da görünüm böyledir. Cevap kaydedilmez.
          </p>
        ) : null}
        <h1 className="text-xl font-bold text-slate-800">{baslik || 'Anket'}</h1>
        {aciklama ? <p className="mt-2 text-sm text-slate-600">{aciklama}</p> : null}
        <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          {ANKET_BASLANGIC_UYARISI}
        </div>
        <button
          type="button"
          onClick={() => setBasladi(true)}
          className="mt-5 w-full rounded-lg bg-slate-800 py-2.5 text-sm font-medium text-white hover:bg-slate-700"
        >
          Ankete başla
        </button>
        {onizleme ? null : (
          <a
            href={`/anket/${encodeURIComponent(kod)}/pdf`}
            className="mt-3 inline-flex w-full items-center justify-center rounded-lg border border-emerald-700 py-2.5 text-sm font-medium text-emerald-800 hover:bg-emerald-50"
          >
            Soruları PDF indir
          </a>
        )}
      </div>
    )
  }

  return (
    <form onSubmit={gonder} className={`mx-auto ${kutu} space-y-4`}>
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        {onizleme ? (
          <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            Ön izleme. Gönderince cevap kaydedilmez.
          </p>
        ) : null}
        <h1 className="text-xl font-bold text-slate-800">{baslik || 'Anket'}</h1>
        {aciklama ? <p className="mt-2 text-sm text-slate-600">{aciklama}</p> : null}
        {onizleme ? null : (
          <a
            href={`/anket/${encodeURIComponent(kod)}/pdf`}
            className="mt-4 inline-flex rounded-lg border border-emerald-700 px-3 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-50"
          >
            Soruları PDF indir
          </a>
        )}
      </div>
      {bloklar.map(blok => {
        if (blok.tur === 'baslik') {
          return (
            <section key={blok.id} className="overflow-hidden rounded-2xl bg-white shadow-sm">
              <h2 className="bg-slate-800 px-5 py-3 text-sm font-semibold text-white">{blok.metin}</h2>
            </section>
          )
        }
        if (blok.tur === 'matris') {
          const yatay = blok.secenekler.every(s => s.trim().length <= 16) && blok.secenekler.length <= 6
          const coklu = blok.tip === 'coklu_secim'
          const puanMi = blok.tip === 'puan'
          return (
            <section key={blok.id} className="overflow-x-auto rounded-2xl bg-white shadow-sm">
              <table className="min-w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="min-w-[16rem] px-4 py-3 text-left text-sm font-semibold">{blok.baslikMetin}</th>
                    {blok.secenekler.map(secenek => (
                      <th
                        key={secenek}
                        className={yatay
                          ? 'min-w-[5.5rem] px-2 py-3 text-center text-xs font-semibold'
                          : 'h-40 w-12 px-1 py-2 text-center align-bottom'}
                      >
                        {yatay ? secenek : (
                          <span
                            className="inline-block max-h-36 text-xs font-semibold leading-4"
                            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                          >
                            {secenek}
                          </span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {blok.satirlar.map(({ soru, no }, indeks) => (
                    <tr key={soru.id} className={indeks % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                      <td className="border-t border-slate-200 px-4 py-3 font-medium text-slate-800">
                        {no}. {soru.metin}
                      </td>
                      {blok.secenekler.map(secenek => {
                        const secili = puanMi
                          ? puanlar[soru.id] === Number(secenek)
                          : coklu
                            ? (secimler[soru.id] ?? []).includes(secenek)
                            : (secimler[soru.id] ?? [])[0] === secenek
                        return (
                          <td key={`${soru.id}-${secenek}`} className="border-t border-l border-slate-200 px-2 py-3 text-center">
                            <label className="inline-flex h-8 w-8 cursor-pointer items-center justify-center">
                              <input
                                type={coklu ? 'checkbox' : 'radio'}
                                name={puanMi ? `puan-${soru.id}` : coklu ? undefined : `tek-${soru.id}`}
                                required={!coklu}
                                className="sr-only"
                                aria-label={`${soru.metin}: ${secenek}`}
                                checked={secili}
                                onChange={() => {
                                  if (puanMi) setPuanlar(once => ({ ...once, [soru.id]: Number(secenek) }))
                                  else if (coklu) cokSec(soru.id, secenek)
                                  else tekSec(soru.id, secenek)
                                }}
                              />
                              <span className={`block h-4 w-4 rounded-sm border ${secili ? 'border-slate-800 bg-slate-800' : 'border-slate-400 bg-white'}`} />
                            </label>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )
        }
        const soru = blok.soru
        return (
          <section key={soru.id} className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold leading-6 text-slate-800 break-words">
              {blok.no}. {soru.metin}
            </p>
            <div className="mt-4 space-y-2">
              {soru.tip === 'metin' ? (
                <textarea
                  required
                  rows={4}
                  value={metinler[soru.id] ?? ''}
                  onChange={e => setMetinler(once => ({ ...once, [soru.id]: e.target.value }))}
                  className={inputSinif}
                />
              ) : null}
              {soru.tip === 'puan' ? (
                <div>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map(puan => {
                      const secili = puanlar[soru.id] === puan
                      return (
                        <label key={puan} className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border text-sm font-medium ${secili ? 'border-slate-800 bg-slate-800 text-white' : 'border-slate-300 text-slate-800'}`}>
                          <input
                            type="radio"
                            name={`puan-${soru.id}`}
                            className="sr-only"
                            required
                            checked={secili}
                            onChange={() => setPuanlar(once => ({ ...once, [soru.id]: puan }))}
                          />
                          {puan}
                        </label>
                      )
                    })}
                  </div>
                  <p className="mt-2 text-xs text-slate-500">{ANKET_PUAN_OLCEK}</p>
                </div>
              ) : null}
              {soru.tip === 'tek_secim' || soru.tip === 'evet_hayir' || soru.tip === 'puan_metin' ? (
                soru.secenekler.map(secenek => (
                  <label key={secenek} className="flex items-center gap-2 text-sm text-slate-800">
                    <input
                      type="radio"
                      name={`tek-${soru.id}`}
                      required
                      checked={(secimler[soru.id] ?? [])[0] === secenek}
                      onChange={() => tekSec(soru.id, secenek)}
                    />
                    {secenek}
                  </label>
                ))
              ) : null}
              {soru.tip === 'coklu_secim' ? (
                soru.secenekler.map(secenek => (
                  <label key={secenek} className="flex items-center gap-2 text-sm text-slate-800">
                    <input
                      type="checkbox"
                      checked={(secimler[soru.id] ?? []).includes(secenek)}
                      onChange={() => cokSec(soru.id, secenek)}
                    />
                    {secenek}
                  </label>
                ))
              ) : null}
            </div>
          </section>
        )
      })}
      {hata ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{hata}</p> : null}
      <button
        type="submit"
        disabled={gonderiyor}
        className="w-full rounded-lg bg-slate-800 py-2.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {gonderiyor ? 'Gönderiliyor…' : onizleme ? 'Ön izlemeyi bitir' : 'Cevapları gönder'}
      </button>
    </form>
  )
}
