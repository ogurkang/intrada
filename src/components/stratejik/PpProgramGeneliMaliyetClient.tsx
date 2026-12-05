'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ppRaporPara,
  type PpProgramGeneliMaliyetRapor,
} from '@/lib/pp-program-geneli-maliyet-rapor'
import { PP_RAPORLAR_BASE } from '@/lib/pp-rapor-listesi'
import PpEkranBilgi from '@/components/stratejik/PpEkranBilgi'
import { IntradaLoader } from '@/components/ui/IntradaLoader'
import { ExcelDugmesi, GeriDugmesi, ListeKarti, PdfDugmesi } from '@/components/ui/ListeSayfasi'
import { listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

const LISTE_YOL = `${PP_RAPORLAR_BASE}/program-geneli-maliyet`
const EXCEL = '/api/performans-programi/raporlar/program-geneli-maliyet/excel'

const HUCRE = 'border border-slate-300 px-3 py-2.5 align-middle text-sm'
const BASLIK = 'border border-slate-300 bg-[#9DC3E6] px-3 py-2.5 text-center text-sm font-bold text-slate-900'

export default function PpProgramGeneliMaliyetClient({
  rapor,
}: {
  rapor: PpProgramGeneliMaliyetRapor
}) {
  const router = useRouter()
  const [yukleniyor, setYukleniyor] = useState(false)

  useListeOtomatikYenile(router)

  const raporImza = `${rapor.yil}|${rapor.satirlar.length}`
  const [yukleniyorImza, setYukleniyorImza] = useState(raporImza)
  if (raporImza !== yukleniyorImza) {
    setYukleniyorImza(raporImza)
    if (yukleniyor) setYukleniyor(false)
  }

  const toplamlar = useMemo(() => ({
    yil: rapor.satirlar.reduce((a, s) => a + (s.yilTutar ?? 0), 0),
    sonraki: rapor.satirlar.reduce((a, s) => a + (s.sonrakiTutar ?? 0), 0),
    sonraki2: rapor.satirlar.reduce((a, s) => a + (s.sonraki2Tutar ?? 0), 0),
  }), [rapor.satirlar])

  function yilDegistir(y: string) {
    setYukleniyor(true)
    router.push(`${LISTE_YOL}?y=${encodeURIComponent(y)}`)
  }

  const excel = `${EXCEL}?yil=${rapor.yil}`
  const y1 = rapor.yil
  const y2 = rapor.yil + 1
  const y3 = rapor.yil + 2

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
              Program Geneli Maliyet Raporu
            </h1>
            <PpEkranBilgi maddeler={[
              { baslik: 'Yıl', metin: 'Varsayılan olarak bir sonraki takvim yılıdır. Tablo seçili yıl, yıl+1 ve yıl+2 BÜTÇE İÇİ sütunlarını gösterir.' },
              { baslik: 'Sütunlar', metin: 'Sıra No, Kodu, Program Adı ve üç yıllık maliyet başlıkları. Her satır bir programın ödenek toplamıdır (Kurum İçi hariç).' },
              { baslik: 'Excel', metin: 'Aynı düzen ve renklerle indirir.' },
            ]} />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Her satır bir programın toplam performans ödenek teklifidir.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <GeriDugmesi hedef="Raporlar" href={PP_RAPORLAR_BASE} />
          <ExcelDugmesi href={excel} />
          <PdfDugmesi onClick={listeYazdir} />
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

      <ListeKarti>
        <div className="overflow-x-auto">
        <table className="w-full min-w-[56rem] border-collapse">
          <thead>
            <tr>
              <th className={`${BASLIK} w-24`}>Sıra No</th>
              <th className={`${BASLIK} w-24`}>Kodu</th>
              <th className={BASLIK}>Program Adı</th>
              <th className={`${BASLIK} w-40`}>{y1} BÜTÇE İÇİ</th>
              <th className={`${BASLIK} w-40`}>{y2} BÜTÇE İÇİ</th>
              <th className={`${BASLIK} w-40`}>{y3} BÜTÇE İÇİ</th>
            </tr>
          </thead>
          <tbody>
            {rapor.satirlar.length === 0 ? (
              <tr>
                <td colSpan={6} className={`${HUCRE} py-10 text-center text-slate-500`}>
                  Seçilen yıl için program kaydı yok.
                </td>
              </tr>
            ) : (
              <>
                {rapor.satirlar.map((s, i) => {
                  const zemin = i % 2 === 0 ? 'bg-[#C6EFCE]' : 'bg-[#F2F2F2]'
                  return (
                    <tr key={`${s.kodu}-${s.programAdi}-${i}`}>
                      <td className={`${HUCRE} text-center tabular-nums ${zemin}`}>{s.siraNo}</td>
                      <td className={`${HUCRE} text-center tabular-nums ${zemin}`}>{s.kodu || '—'}</td>
                      <td className={`${HUCRE} ${zemin}`}>{s.programAdi}</td>
                      <td className={`${HUCRE} text-right tabular-nums font-medium ${zemin}`}>
                        {ppRaporPara(s.yilTutar)}
                      </td>
                      <td className={`${HUCRE} text-right tabular-nums font-medium ${zemin}`}>
                        {ppRaporPara(s.sonrakiTutar)}
                      </td>
                      <td className={`${HUCRE} text-right tabular-nums font-medium ${zemin}`}>
                        {ppRaporPara(s.sonraki2Tutar)}
                      </td>
                    </tr>
                  )
                })}
                <tr>
                  <td className={`${HUCRE} bg-[#9DC3E6]`} colSpan={3}>
                    <span className="block text-right font-bold text-slate-900">TOPLAM</span>
                  </td>
                  <td className={`${HUCRE} bg-[#9DC3E6] text-right tabular-nums font-bold text-slate-900`}>
                    {ppRaporPara(toplamlar.yil)}
                  </td>
                  <td className={`${HUCRE} bg-[#9DC3E6] text-right tabular-nums font-bold text-slate-900`}>
                    {ppRaporPara(toplamlar.sonraki)}
                  </td>
                  <td className={`${HUCRE} bg-[#9DC3E6] text-right tabular-nums font-bold text-slate-900`}>
                    {ppRaporPara(toplamlar.sonraki2)}
                  </td>
                </tr>
              </>
            )}
          </tbody>
        </table>
        </div>
      </ListeKarti>
    </div>
  )
}
