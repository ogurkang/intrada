'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { PpMudurlukPfButceSatir, PpMudurlukPfButceRapor } from '@/lib/pp-mudurluk-pf-butce-rapor'
import { ppKodSirala } from '@/lib/pp-iliski'
import { ppRaporPara } from '@/lib/pp-mudurluk-rapor'
import { PP_RAPORLAR_BASE } from '@/lib/pp-rapor-listesi'
import { listeExcelIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import PpEkranBilgi from '@/components/stratejik/PpEkranBilgi'
import { IntradaLoader } from '@/components/ui/IntradaLoader'
import {
  ExcelDugmesi,
  FiltrelenebilirTh,
  GeriDugmesi,
  PdfDugmesi,
  SiralanabilirTh,
  type SiralamaYon,
} from '@/components/ui/ListeSayfasi'

const LISTE_YOL = `${PP_RAPORLAR_BASE}/mudurluge-gore-performans-faaliyet-butcesi`
const HUCRE = 'border border-slate-300 px-3 py-2 text-sm text-slate-800'
const BASLIK = 'border border-slate-300 bg-[#9DC3E6] px-3 py-2.5 text-center text-sm font-bold text-slate-900'

type SiralaAlan =
  | 'mudurluk'
  | 'faaliyetKodu'
  | 'faaliyetAdi'
  | 'butceKodu'
  | 'butceAciklama'
  | 'tutar'

function benzersiz(list: string[]): string[] {
  return [...new Set(list.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'))
}

function karsilastir(
  a: PpMudurlukPfButceSatir,
  b: PpMudurlukPfButceSatir,
  alan: SiralaAlan,
  yon: SiralamaYon,
): number {
  const carpan = yon === 'desc' ? -1 : 1
  let diff = 0
  switch (alan) {
    case 'mudurluk':
      diff = a.mudurluk.localeCompare(b.mudurluk, 'tr')
      break
    case 'faaliyetKodu':
      diff = ppKodSirala(a.faaliyetKodu, b.faaliyetKodu)
      break
    case 'faaliyetAdi':
      diff = a.faaliyetAdi.localeCompare(b.faaliyetAdi, 'tr')
      break
    case 'butceKodu':
      diff = a.butceKodu.localeCompare(b.butceKodu, 'tr')
      break
    case 'butceAciklama':
      diff = a.butceAciklama.localeCompare(b.butceAciklama, 'tr')
      break
    case 'tutar':
      diff = (a.tutar ?? 0) - (b.tutar ?? 0)
      break
  }
  if (diff !== 0) return diff * carpan
  // Kararlı yedek: faaliyet kodu
  return ppKodSirala(a.faaliyetKodu, b.faaliyetKodu)
}

export default function PpMudurlukPfButceClient({ rapor }: { rapor: PpMudurlukPfButceRapor }) {
  const router = useRouter()
  const [yukleniyor, setYukleniyor] = useState(false)
  const [filtreMudurluk, setFiltreMudurluk] = useState<string[]>([])
  const [filtreFaaliyet, setFiltreFaaliyet] = useState<string[]>([])
  const [filtreButce, setFiltreButce] = useState<string[]>([])
  const [sirala, setSirala] = useState<SiralaAlan>('faaliyetKodu')
  const [yon, setYon] = useState<SiralamaYon>('asc')

  const raporImza = `${rapor.yil}|${rapor.satirlar.length}`
  const [yukleniyorImza, setYukleniyorImza] = useState(raporImza)
  if (raporImza !== yukleniyorImza) {
    setYukleniyorImza(raporImza)
    if (yukleniyor) setYukleniyor(false)
  }

  const mudurlukSecenek = useMemo(
    () => benzersiz(rapor.satirlar.map(s => s.mudurluk)),
    [rapor.satirlar],
  )
  const faaliyetSecenek = useMemo(
    () => benzersiz(rapor.satirlar.map(s => `${s.faaliyetKodu} — ${s.faaliyetAdi}`)),
    [rapor.satirlar],
  )
  const butceSecenek = useMemo(
    () => benzersiz(rapor.satirlar.map(s => `${s.butceKodu} — ${s.butceAciklama}`)),
    [rapor.satirlar],
  )

  const satirlar = useMemo(() => {
    const filtreli = rapor.satirlar.filter(s => {
      if (filtreMudurluk.length && !filtreMudurluk.includes(s.mudurluk)) return false
      const fKey = `${s.faaliyetKodu} — ${s.faaliyetAdi}`
      if (filtreFaaliyet.length && !filtreFaaliyet.includes(fKey)) return false
      const bKey = `${s.butceKodu} — ${s.butceAciklama}`
      if (filtreButce.length && !filtreButce.includes(bKey)) return false
      return true
    })
    return [...filtreli].sort((a, b) => karsilastir(a, b, sirala, yon))
  }, [rapor.satirlar, filtreMudurluk, filtreFaaliyet, filtreButce, sirala, yon])

  const toplam = useMemo(
    () => satirlar.reduce((a, s) => a + (s.tutar ?? 0), 0),
    [satirlar],
  )

  function sutunSirala(alan: SiralaAlan) {
    if (sirala === alan) {
      setYon(y => (y === 'asc' ? 'desc' : 'asc'))
    } else {
      setSirala(alan)
      setYon(alan === 'tutar' ? 'desc' : 'asc')
    }
  }

  function yilDegistir(y: string) {
    setYukleniyor(true)
    router.push(`${LISTE_YOL}?y=${encodeURIComponent(y)}`)
  }

  async function excelIndir() {
    await listeExcelIndir(
      `mudurluge-gore-pf-butce-${rapor.yil}`,
      ['Müdürlük', 'Faaliyet Kodu', 'Faaliyet Adı', 'Bütçe Kodu', 'Bütçe Açıklaması', 'Teklif Tutarı'],
      satirlar.map(s => [
        s.mudurluk,
        s.faaliyetKodu,
        s.faaliyetAdi,
        s.butceKodu,
        s.butceAciklama,
        s.tutar ?? '',
      ]),
      {
        baslik: 'Müdürlüğe Göre Performans Faaliyet Bütçesi',
        donemEtiket: `Yıl: ${rapor.yil}`,
        sheetName: 'PF Bütçe',
      },
    )
  }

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

      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-800">
              Müdürlüğe Göre Performans Faaliyet Bütçesi
            </h1>
            <PpEkranBilgi
              maddeler={[
                { baslik: 'Yıl', metin: 'Varsayılan bir sonraki takvim yılıdır.' },
                {
                  baslik: 'Satırlar',
                  metin: 'Her ödenek kalemi ayrı satırdır; kurum içi faaliyetler dahil edilmez.',
                },
                {
                  baslik: 'Sıralama',
                  metin: 'Varsayılan faaliyet kodudur. Sütun başlığına tıklayarak A–Z / Z–A (tutarda az–çok) sıralayın.',
                },
                {
                  baslik: 'Filtre',
                  metin: 'Müdürlük, faaliyet ve bütçe kodu sütun başlıklarından süzülür. Excel/PDF görünür satırları alır.',
                },
              ]}
            />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Müdürlük, performans faaliyeti ve bütçe kalemi bazında ödenek teklifi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <GeriDugmesi hedef="Raporlar" href={PP_RAPORLAR_BASE} />
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <span className="font-medium">Yıl</span>
            <select
              className="border border-slate-300 rounded-lg px-2 py-1.5 text-sm bg-white"
              value={rapor.yil}
              onChange={e => yilDegistir(e.target.value)}
            >
              {rapor.yillar.map(y => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <ExcelDugmesi onClick={() => void excelIndir()} />
          <PdfDugmesi onClick={listeYazdir} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600 print:hidden">
        <span>
          Satır: <strong className="text-slate-800">{satirlar.length}</strong>
          {satirlar.length !== rapor.satirlar.length ? (
            <span className="text-slate-400"> / {rapor.satirlar.length}</span>
          ) : null}
        </span>
        <span>
          Toplam teklif: <strong className="text-slate-800 tabular-nums">{ppRaporPara(toplam)}</strong>
        </span>
        {(filtreMudurluk.length || filtreFaaliyet.length || filtreButce.length) ? (
          <button
            type="button"
            className="text-xs font-medium text-slate-600 underline hover:text-slate-900"
            onClick={() => {
              setFiltreMudurluk([])
              setFiltreFaaliyet([])
              setFiltreButce([])
            }}
          >
            Filtreleri temizle
          </button>
        ) : null}
        <Link href={PP_RAPORLAR_BASE} className="sr-only">
          Raporlar
        </Link>
      </div>

      <div className="overflow-x-auto overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[960px] border-collapse">
          <thead>
            <tr>
              <FiltrelenebilirTh
                className={BASLIK}
                secenekler={mudurlukSecenek}
                secili={filtreMudurluk}
                onChange={setFiltreMudurluk}
                sirala={{
                  aktif: sirala === 'mudurluk',
                  yon,
                  onClick: () => sutunSirala('mudurluk'),
                }}
              >
                Müdürlük
              </FiltrelenebilirTh>
              <SiralanabilirTh
                className={BASLIK}
                aktif={sirala === 'faaliyetKodu'}
                yon={yon}
                onClick={() => sutunSirala('faaliyetKodu')}
              >
                Faaliyet Kodu
              </SiralanabilirTh>
              <FiltrelenebilirTh
                className={BASLIK}
                secenekler={faaliyetSecenek}
                secili={filtreFaaliyet}
                onChange={setFiltreFaaliyet}
                sirala={{
                  aktif: sirala === 'faaliyetAdi',
                  yon,
                  onClick: () => sutunSirala('faaliyetAdi'),
                }}
              >
                Faaliyet Adı
              </FiltrelenebilirTh>
              <FiltrelenebilirTh
                className={BASLIK}
                secenekler={butceSecenek}
                secili={filtreButce}
                onChange={setFiltreButce}
                sirala={{
                  aktif: sirala === 'butceKodu',
                  yon,
                  onClick: () => sutunSirala('butceKodu'),
                }}
              >
                Bütçe Kodu
              </FiltrelenebilirTh>
              <SiralanabilirTh
                className={BASLIK}
                aktif={sirala === 'butceAciklama'}
                yon={yon}
                onClick={() => sutunSirala('butceAciklama')}
              >
                Bütçe Açıklaması
              </SiralanabilirTh>
              <SiralanabilirTh
                className={BASLIK}
                hiza="right"
                aktif={sirala === 'tutar'}
                yon={yon}
                onClick={() => sutunSirala('tutar')}
              >
                Teklif Tutarı
              </SiralanabilirTh>
            </tr>
          </thead>
          <tbody>
            {!satirlar.length ? (
              <tr>
                <td colSpan={6} className={`${HUCRE} text-center text-slate-500 py-10`}>
                  Seçilen yıl / filtre için satır yok.
                </td>
              </tr>
            ) : (
              satirlar.map((s, i) => (
                <tr key={`${s.mudurluk}-${s.faaliyetKodu}-${s.butceKodu}-${i}`}>
                  <td className={HUCRE}>{s.mudurluk}</td>
                  <td className={`${HUCRE} font-mono text-xs whitespace-nowrap text-center`}>{s.faaliyetKodu}</td>
                  <td className={HUCRE}>{s.faaliyetAdi}</td>
                  <td className={`${HUCRE} font-mono text-xs whitespace-nowrap`}>{s.butceKodu}</td>
                  <td className={HUCRE}>{s.butceAciklama}</td>
                  <td className={`${HUCRE} text-right tabular-nums whitespace-nowrap`}>
                    {ppRaporPara(s.tutar)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {satirlar.length ? (
            <tfoot>
              <tr>
                <td colSpan={5} className={`${HUCRE} font-bold text-right`}>
                  Toplam
                </td>
                <td className={`${HUCRE} font-bold text-right tabular-nums`}>{ppRaporPara(toplam)}</td>
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
    </div>
  )
}
