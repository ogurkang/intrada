'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  PP_PROGRAM_GENELI_EKO_SUTUNLAR,
  ppProgramGeneliEkoSatirToplam,
  ppRaporPara,
  type PpProgramGeneliEkoRapor,
  type PpProgramGeneliEkoSatir,
} from '@/lib/pp-program-geneli-eko-rapor'
import { PP_RAPORLAR_BASE } from '@/lib/pp-rapor-listesi'
import PpEkranBilgi from '@/components/stratejik/PpEkranBilgi'
import { IntradaLoader } from '@/components/ui/IntradaLoader'
import { ExcelDugmesi, GeriDugmesi, ListeKarti, PdfDugmesi } from '@/components/ui/ListeSayfasi'
import { listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

const LISTE_YOL = `${PP_RAPORLAR_BASE}/program-geneli-ekonomik-siniflandirma`
const EXCEL = '/api/performans-programi/raporlar/program-geneli-ekonomik-siniflandirma/excel'

const HUCRE = 'border border-slate-300 px-2.5 py-2 align-middle text-sm'
const BASLIK = 'border border-slate-300 bg-[#9DC3E6] px-2.5 py-2 text-center text-sm font-bold text-slate-900'

function satirSinif(tur: PpProgramGeneliEkoSatir['tur']): string {
  if (tur === 'program') return 'bg-[#C6EFCE] font-bold text-slate-900'
  if (tur === 'mudurluk') return 'bg-[#BDD7EE] font-semibold text-slate-900'
  if (tur === 'gosterge') return 'bg-[#E2F0D9] font-semibold text-slate-900'
  return 'bg-[#F2F2F2] text-slate-800'
}

export default function PpProgramGeneliEkoClient({
  rapor,
}: {
  rapor: PpProgramGeneliEkoRapor
}) {
  const router = useRouter()
  const [yukleniyor, setYukleniyor] = useState(false)
  const sutunlar = rapor.sutunlar.length ? rapor.sutunlar : PP_PROGRAM_GENELI_EKO_SUTUNLAR

  useListeOtomatikYenile(router)

  const raporImza = `${rapor.yil}|${rapor.satirlar.length}`
  const [yukleniyorImza, setYukleniyorImza] = useState(raporImza)
  if (raporImza !== yukleniyorImza) {
    setYukleniyorImza(raporImza)
    if (yukleniyor) setYukleniyor(false)
  }

  const genelToplam = useMemo(() => {
    const programlar = rapor.satirlar.filter(s => s.tur === 'program')
    const out = {} as Record<string, number | null>
    for (const k of sutunlar) {
      const dolu = programlar.map(s => s.tutarlar[k]).filter((n): n is number => n != null)
      out[k] = dolu.length ? dolu.reduce((a, b) => a + b, 0) : null
    }
    return out
  }, [rapor.satirlar, sutunlar])

  function yilDegistir(y: string) {
    setYukleniyor(true)
    router.push(`${LISTE_YOL}?y=${encodeURIComponent(y)}`)
  }

  const excel = `${EXCEL}?yil=${rapor.yil}`
  const colSpan = 3 + sutunlar.length + 1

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
              Program Geneli Ekonomik Sınıflandırma Tablosu
            </h1>
            <PpEkranBilgi maddeler={[
              { baslik: 'Yıl', metin: 'Varsayılan olarak bir sonraki takvim yılıdır. Tutarlar seçili yılın t bütçe teklifidir.' },
              { baslik: 'Dikey', metin: 'Program → Müdürlük → Gösterge (koduyla) → Ödenek kodu ve adı.' },
              { baslik: 'Yatay', metin: 'Ekonomik sınıflandırma 1. düzey (01–09); her ödenek satırı kendi düzey sütununda yer alır.' },
              { baslik: 'Excel', metin: 'Aynı düzenle indirir.' },
            ]} />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Program, gösterge ve ödenek kırılımında ekonomik 1. düzey tutarları.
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
        <table className="w-full min-w-[72rem] border-collapse">
          <thead>
            <tr>
              <th rowSpan={2} className={`${BASLIK} w-24`}>Türü</th>
              <th rowSpan={2} className={`${BASLIK} w-28`}>Kod</th>
              <th rowSpan={2} className={`${BASLIK} min-w-[14rem]`}>Ad</th>
              {sutunlar.map(k => (
                <th key={k} className={`${BASLIK} w-28 text-xs`}>{k}</th>
              ))}
              <th rowSpan={2} className={`${BASLIK} w-28`}>TOPLAM</th>
            </tr>
            <tr>
              {sutunlar.map(k => (
                <th key={`ad-${k}`} className={`${BASLIK} text-[10px] font-semibold leading-tight`}>
                  {rapor.sutunAdlari[k] ?? k}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rapor.satirlar.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className={`${HUCRE} py-10 text-center text-slate-500`}>
                  Seçilen yıl için ödenek kaydı yok.
                </td>
              </tr>
            ) : (
              <>
                {rapor.satirlar.map((s, i) => {
                  const z = satirSinif(s.tur)
                  return (
                    <tr key={`${s.tur}-${s.kod}-${s.ad}-${i}`}>
                      <td className={`${HUCRE} whitespace-nowrap ${z}`}>{s.etiket}</td>
                      <td className={`${HUCRE} text-center font-mono text-xs ${z}`}>{s.kod || ''}</td>
                      <td className={`${HUCRE} ${z}`}>{s.ad}</td>
                      {sutunlar.map(k => (
                        <td key={k} className={`${HUCRE} text-right tabular-nums ${z}`}>
                          {ppRaporPara(s.tutarlar[k])}
                        </td>
                      ))}
                      <td className={`${HUCRE} text-right tabular-nums font-semibold ${z}`}>
                        {ppRaporPara(ppProgramGeneliEkoSatirToplam(s.tutarlar))}
                      </td>
                    </tr>
                  )
                })}
                <tr>
                  <td className={`${HUCRE} bg-[#9DC3E6]`} colSpan={3}>
                    <span className="block text-right font-bold text-slate-900">GENEL TOPLAM</span>
                  </td>
                  {sutunlar.map(k => (
                    <td key={k} className={`${HUCRE} bg-[#9DC3E6] text-right tabular-nums font-bold text-slate-900`}>
                      {ppRaporPara(genelToplam[k] ?? null)}
                    </td>
                  ))}
                  <td className={`${HUCRE} bg-[#9DC3E6] text-right tabular-nums font-bold text-slate-900`}>
                    {ppRaporPara(
                      Object.values(genelToplam).reduce<number | null>((a, b) => {
                        if (b == null) return a
                        return (a ?? 0) + b
                      }, null),
                    )}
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
