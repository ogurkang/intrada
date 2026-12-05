'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ppEkoProgramSatirToplam,
  ppRaporPara,
  type PpEkoProgramMaliyetRapor,
} from '@/lib/pp-eko-program-maliyet-rapor'
import { PP_RAPORLAR_BASE } from '@/lib/pp-rapor-listesi'
import PpEkranBilgi from '@/components/stratejik/PpEkranBilgi'
import { IntradaLoader } from '@/components/ui/IntradaLoader'

const LISTE_YOL = `${PP_RAPORLAR_BASE}/ekonomik-siniflandirma-program-maliyeti`
const EXCEL = '/api/performans-programi/raporlar/ekonomik-siniflandirma-program-maliyeti/excel'

const HUCRE = 'border border-slate-300 px-2.5 py-2 align-middle text-sm'
const BASLIK = 'border border-slate-300 bg-[#9DC3E6] px-2.5 py-2 text-center text-sm font-bold text-slate-900'

export default function PpEkoProgramMaliyetClient({
  rapor,
}: {
  rapor: PpEkoProgramMaliyetRapor
}) {
  const router = useRouter()
  const [yukleniyor, setYukleniyor] = useState(false)
  const programIds = useMemo(() => rapor.programlar.map(p => p.id), [rapor.programlar])
  const raporImza = `${rapor.yil}|${rapor.satirlar.length}|${rapor.programlar.length}`
  const [yukleniyorImza, setYukleniyorImza] = useState(raporImza)
  if (raporImza !== yukleniyorImza) {
    setYukleniyorImza(raporImza)
    if (yukleniyor) setYukleniyor(false)
  }

  const kolonToplam = useMemo(() => {
    const out: Record<number, number | null> = {}
    for (const p of rapor.programlar) {
      const dolu = rapor.satirlar.map(s => s.tutarlar[p.id]).filter((n): n is number => n != null)
      out[p.id] = dolu.length ? dolu.reduce((a, b) => a + b, 0) : null
    }
    return out
  }, [rapor.programlar, rapor.satirlar])

  const genelToplam = useMemo(() => {
    const dolu = Object.values(kolonToplam).filter((n): n is number => n != null)
    return dolu.length ? dolu.reduce((a, b) => a + b, 0) : null
  }, [kolonToplam])

  function yilDegistir(y: string) {
    setYukleniyor(true)
    router.push(`${LISTE_YOL}?y=${encodeURIComponent(y)}`)
  }

  const excel = `${EXCEL}?yil=${rapor.yil}`
  const colSpan = 2 + rapor.programlar.length + 1

  return (
    <div className="space-y-6 relative">
      {yukleniyor ? (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-white/75 backdrop-blur-[1px]"
          role="alert"
          aria-busy="true"
          aria-label="Rapor yükleniyor"
        >
          <IntradaLoader label="Rapor yükleniyor" />
        </div>
      ) : null}

      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-800">
              Ekonomik Sınıflandırma Program Maliyeti
            </h1>
            <PpEkranBilgi maddeler={[
              { baslik: 'Yıl', metin: 'Yalnızca seçili yılın (t) bütçe teklifi (t_butce) gösterilir.' },
              { baslik: 'Dikey', metin: 'Ekonomik sınıflandırma 1. düzey (01–09).' },
              { baslik: 'Yatay', metin: 'Tüm program adları; her hücre o programın ilgili ekonomik düzey tutarıdır.' },
              { baslik: 'Excel', metin: 'Aynı düzenle indirir.' },
            ]} />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Ekonomik 1. düzey × programlar; yalnızca {rapor.yil} yılı.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href={PP_RAPORLAR_BASE}
            className="inline-flex items-center rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            ← Raporlar
          </Link>
          <a
            href={excel}
            className="inline-flex items-center rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600"
          >
            Excel İndir
          </a>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-white p-4">
        <label className="text-sm text-slate-700">
          <span className="mb-1 block font-medium">Yıl</span>
          <select
            value={rapor.yil}
            onChange={e => yilDegistir(e.target.value)}
            className="min-w-[7rem] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {rapor.yillar.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[64rem] border-collapse">
          <thead>
            <tr>
              <th className={`${BASLIK} w-16`}>Kod</th>
              <th className={`${BASLIK} min-w-[12rem] text-left`}>Ekonomik Sınıflandırma</th>
              {rapor.programlar.map(p => (
                <th key={p.id} className={`${BASLIK} min-w-[8rem] text-xs leading-tight`}>
                  {p.ad}
                </th>
              ))}
              <th className={`${BASLIK} w-28`}>TOPLAM</th>
            </tr>
          </thead>
          <tbody>
            {rapor.programlar.length === 0 ? (
              <tr>
                <td colSpan={Math.max(colSpan, 3)} className={`${HUCRE} py-10 text-center text-slate-500`}>
                  Seçilen yıl için program ödeneği yok.
                </td>
              </tr>
            ) : (
              <>
                {rapor.satirlar.map((s, i) => {
                  const zemin = i % 2 === 0 ? 'bg-[#C6EFCE]' : 'bg-[#F2F2F2]'
                  return (
                    <tr key={s.ekoKod}>
                      <td className={`${HUCRE} text-center font-mono text-xs ${zemin}`}>{s.ekoKod}</td>
                      <td className={`${HUCRE} ${zemin}`}>{s.ekoAd}</td>
                      {rapor.programlar.map(p => (
                        <td key={p.id} className={`${HUCRE} text-right tabular-nums ${zemin}`}>
                          {ppRaporPara(s.tutarlar[p.id] ?? null)}
                        </td>
                      ))}
                      <td className={`${HUCRE} text-right tabular-nums font-semibold ${zemin}`}>
                        {ppRaporPara(ppEkoProgramSatirToplam(s, programIds))}
                      </td>
                    </tr>
                  )
                })}
                <tr>
                  <td className={`${HUCRE} bg-[#9DC3E6]`} />
                  <td className={`${HUCRE} bg-[#9DC3E6] text-right font-bold text-slate-900`}>TOPLAM</td>
                  {rapor.programlar.map(p => (
                    <td key={p.id} className={`${HUCRE} bg-[#9DC3E6] text-right tabular-nums font-bold text-slate-900`}>
                      {ppRaporPara(kolonToplam[p.id] ?? null)}
                    </td>
                  ))}
                  <td className={`${HUCRE} bg-[#9DC3E6] text-right tabular-nums font-bold text-slate-900`}>
                    {ppRaporPara(genelToplam)}
                  </td>
                </tr>
              </>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
