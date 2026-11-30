'use client'

import type { PpFaaliyetMaliyetSatir } from '@/lib/pp-faaliyet-maliyet-rapor'
import { ppRaporPara, type PpRaporSayi } from '@/lib/pp-mudurluk-rapor'

const HUCRE = 'border border-slate-300 px-3 py-2.5 align-middle text-sm'
const BASLIK = 'border border-slate-300 bg-[#9DC3E6] px-3 py-2.5 text-center text-sm font-bold text-slate-900'
const TOPLAM = 'bg-[#9DC3E6] font-bold text-slate-900'

function satirSinif(tur: PpFaaliyetMaliyetSatir['tur']): string {
  if (tur === 'program') return 'bg-[#C6EFCE] font-bold text-slate-900'
  if (tur === 'alt_program') return 'bg-[#E2F0D9] font-bold text-slate-900'
  return 'bg-[#F2F2F2] font-semibold text-slate-800'
}

function programTopla(satirlar: PpFaaliyetMaliyetSatir[]): {
  yil: PpRaporSayi
  sonraki: PpRaporSayi
  sonraki2: PpRaporSayi
} {
  const programlar = satirlar.filter(s => s.tur === 'program')
  const topla = (alan: 'yilTutar' | 'sonrakiTutar' | 'sonraki2Tutar'): PpRaporSayi => {
    const dolu = programlar.map(s => s[alan]).filter((n): n is number => n != null)
    return dolu.length ? dolu.reduce((a, b) => a + b, 0) : null
  }
  return { yil: topla('yilTutar'), sonraki: topla('sonrakiTutar'), sonraki2: topla('sonraki2Tutar') }
}

export default function PpFaaliyetDuzeyiMaliyetTablo({
  yil,
  satirlar,
}: {
  yil: number
  satirlar: PpFaaliyetMaliyetSatir[]
}) {
  const toplam = programTopla(satirlar)

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th colSpan={2} rowSpan={2} className={`${BASLIK} text-left`}>
              PROGRAM SINIFLANDIRMASI
            </th>
            <th className={BASLIK}>{yil}</th>
            <th className={BASLIK}>{yil + 1}</th>
            <th className={BASLIK}>{yil + 2}</th>
          </tr>
          <tr>
            <th className={BASLIK}>BÜTÇE İÇİ</th>
            <th className={BASLIK}>BÜTÇE İÇİ</th>
            <th className={BASLIK}>BÜTÇE İÇİ</th>
          </tr>
        </thead>
        <tbody>
          {satirlar.length === 0 ? (
            <tr>
              <td colSpan={5} className={`${HUCRE} py-10 text-center text-slate-500`}>
                Seçilen yıl için program / faaliyet kaydı yok.
              </td>
            </tr>
          ) : (
            <>
              {satirlar.map((s, i) => (
                <tr key={`${s.tur}-${i}`}>
                  <td className={`${HUCRE} w-36 whitespace-nowrap ${satirSinif(s.tur)}`}>
                    {s.etiket}
                  </td>
                  <td className={`${HUCRE} ${satirSinif(s.tur)}`}>
                    {s.ad}
                  </td>
                  <td className={`${HUCRE} w-36 text-center tabular-nums ${satirSinif(s.tur)}`}>
                    {ppRaporPara(s.yilTutar)}
                  </td>
                  <td className={`${HUCRE} w-36 text-center tabular-nums ${satirSinif(s.tur)}`}>
                    {ppRaporPara(s.sonrakiTutar)}
                  </td>
                  <td className={`${HUCRE} w-36 text-center tabular-nums ${satirSinif(s.tur)}`}>
                    {ppRaporPara(s.sonraki2Tutar)}
                  </td>
                </tr>
              ))}
              <tr>
                <td className={`${HUCRE} ${TOPLAM}`} colSpan={2}>TOPLAM</td>
                <td className={`${HUCRE} w-36 text-center tabular-nums ${TOPLAM}`}>
                  {ppRaporPara(toplam.yil)}
                </td>
                <td className={`${HUCRE} w-36 text-center tabular-nums ${TOPLAM}`}>
                  {ppRaporPara(toplam.sonraki)}
                </td>
                <td className={`${HUCRE} w-36 text-center tabular-nums ${TOPLAM}`}>
                  {ppRaporPara(toplam.sonraki2)}
                </td>
              </tr>
            </>
          )}
        </tbody>
      </table>
    </div>
  )
}
