'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useMemo, useState } from 'react'
import {
  AramaKutusu,
  ExcelDugmesi,
  GeriDugmesi,
  ListeBaslikSatiri,
  ListeKarti,
  PdfDugmesi,
  SaltOkunurBandi,
  Sayfalama,
  SiralanabilirTh,
  SiralamaYon,
} from '@/components/ui/ListeSayfasi'
import { FIRMA_STATU_ETIKET } from '@/lib/firma-statu-etiket'
import { listeYazdir } from '@/lib/liste-ekran-aktar'
import type { RaporPeriyot, StatuCinsiyetSatir } from '@/lib/rapor-statuye-gore-cinsiyet'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface StatuyeGoreCinsiyetTabVerisi {
  periyot: RaporPeriyot
  label: string
  sonGunuEtiket: string
  satirlar: StatuCinsiyetSatir[]
  gelenler: string[]
  ayrilanlar: string[]
  /** Konuma göre rapor: müdürlük eşleşmeyen kadro/ADABEL Personeli (detay satırları) */
  konumAtanmamisListe?: string[]
}

interface Props {
  yil: number
  minYil: number
  maxYil: number
  tabs: StatuyeGoreCinsiyetTabVerisi[]
  /** Yıl seçici yönlendirmesi, örn. /rapor/konuma-gore-cinsiyet */
  raporBasePath?: string
  /** Excel indirme yolu, örn. /api/rapor/konuma-gore-cinsiyet/excel */
  excelBasePath?: string
  baslik?: string
  aciklama?: string
  aciklamaContainerClassName?: string
  tabloSatirBaslik?: string
}

type SiralamaAnahtar = 'statu' | 'kadin' | 'erkek' | 'toplam'

export default function StatuyeGoreCinsiyetClient({
  yil,
  minYil,
  maxYil,
  tabs,
  raporBasePath = '/rapor/statuye-gore-cinsiyet',
  excelBasePath = '/api/rapor/statuye-gore-cinsiyet/excel',
  baslik = 'Statüye Göre Cinsiyet Raporu',
  aciklama = 'Aylık sekmelerde liste, o ayın son günü itibarıyla aktif personeli gösterir. YILLIK sekme: yıl sonu (31 Aralık) anlık görüntüsü.',
  aciklamaContainerClassName,
  tabloSatirBaslik = 'Statü',
}: Props) {
  const router = useRouter()
  const [sekmeIndex, setSekmeIndex] = useState(0)
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('statu')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  const aktif = tabs[sekmeIndex]

  useListeOtomatikYenile(router)

  const yilDegistir = useCallback(
    (y: number) => {
      router.push(`${raporBasePath}?y=${y}`)
    },
    [router, raporBasePath],
  )

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon(anahtar === 'statu' ? 'asc' : 'desc')
    }
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    if (!aktif) return [] as StatuCinsiyetSatir[]
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    const list = aktif.satirlar.filter(r => {
      if (!q) return true
      return r.statuEtiket.toLocaleLowerCase('tr-TR').includes(q)
    })
    return [...list].sort((a, b) => {
      const topA = a.kadin + a.erkek
      const topB = b.kadin + b.erkek
      let cmp = 0
      if (siralama === 'kadin') cmp = a.kadin - b.kadin
      else if (siralama === 'erkek') cmp = a.erkek - b.erkek
      else if (siralama === 'toplam') cmp = topA - topB
      else cmp = a.statuEtiket.localeCompare(b.statuEtiket, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [aktif, arama, siralama, yon])

  const toplamlar = useMemo(() => {
    let toplamK = 0
    let toplamE = 0
    for (const s of filtreli) {
      toplamK += s.kadin
      toplamE += s.erkek
    }
    return { toplamK, toplamE, genel: toplamK + toplamE }
  }, [filtreli])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  const excelHref =
    aktif &&
    `${excelBasePath}?y=${yil}&p=${aktif.periyot === 'yillik' ? 'yillik' : aktif.periyot}`

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div className={aciklamaContainerClassName}>
          <h1 className="text-2xl font-bold text-slate-800">{baslik}</h1>
          {aciklama ? <p className="text-sm text-slate-500 mt-0.5">{aciklama}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <GeriDugmesi hedef="Rapor Yönetimi" href="/rapor" />
          {excelHref ? (
            <ExcelDugmesi href={excelHref} etiket={aktif ? `Excel (${aktif.label})` : 'Excel İndir'} />
          ) : (
            <ExcelDugmesi href={excelBasePath} disabled />
          )}
          <PdfDugmesi onClick={listeYazdir} />
          <label className="inline-flex items-center gap-2 text-sm text-slate-600">
            Yıl
            <select
              value={yil}
              onChange={e => yilDegistir(Number(e.target.value))}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
            >
              {Array.from({ length: maxYil - minYil + 1 }, (_, i) => minYil + i).map(y => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <SaltOkunurBandi />

      <div className="border-b border-slate-200 overflow-x-auto">
        <nav className="flex gap-0 min-w-max" aria-label="Dönem sekmeleri">
          {tabs.map((t, i) => (
            <button
              key={`${t.label}-${i}`}
              type="button"
              onClick={() => {
                setSekmeIndex(i)
                setSayfa(1)
                setArama('')
              }}
              className={`px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${
                sekmeIndex === i
                  ? 'border-teal-600 text-teal-800 bg-teal-50/50'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {aktif && (
        <>
          <p className="text-xs text-slate-500">
            Anlık görüntü tarihi: <strong className="text-slate-700">{aktif.sonGunuEtiket}</strong>
          </p>

          <AramaKutusu
            value={arama}
            onChange={v => {
              setArama(v)
              setSayfa(1)
            }}
            placeholder={`${tabloSatirBaslik} ara…`}
          />

          <ListeKarti>
            <ListeBaslikSatiri>
              <SiralanabilirTh aktif={siralama === 'statu'} yon={yon} onClick={() => siralamaDegistir('statu')}>
                {tabloSatirBaslik}
              </SiralanabilirTh>
              <SiralanabilirTh
                hiza="center"
                className="w-24"
                aktif={siralama === 'kadin'}
                yon={yon}
                onClick={() => siralamaDegistir('kadin')}
              >
                Kadın
              </SiralanabilirTh>
              <SiralanabilirTh
                hiza="center"
                className="w-24"
                aktif={siralama === 'erkek'}
                yon={yon}
                onClick={() => siralamaDegistir('erkek')}
              >
                Erkek
              </SiralanabilirTh>
              <SiralanabilirTh
                hiza="center"
                className="w-28"
                aktif={siralama === 'toplam'}
                yon={yon}
                onClick={() => siralamaDegistir('toplam')}
              >
                Toplam
              </SiralanabilirTh>
            </ListeBaslikSatiri>
            <tbody>
              {sayfaSatirlari.map((row, ri) => {
                const satirTop = row.kadin + row.erkek
                const vurgu =
                  row.statuEtiket === FIRMA_STATU_ETIKET
                    ? 'bg-amber-50/80'
                    : row.statuEtiket === 'Tanımda olmayan statü' || row.statuEtiket === 'Konum atanmamış'
                      ? 'bg-orange-50/50'
                      : ''
                return (
                  <tr key={`${row.statuEtiket}-${ri}`} className={`border-b border-slate-100 ${vurgu}`}>
                    <td className="px-4 py-2.5 text-slate-800">{row.statuEtiket}</td>
                    <td className="px-3 py-2.5 text-center tabular-nums text-slate-800">{row.kadin}</td>
                    <td className="px-3 py-2.5 text-center tabular-nums text-slate-800">{row.erkek}</td>
                    <td className="px-3 py-2.5 text-center tabular-nums font-medium text-slate-900">{satirTop}</td>
                  </tr>
                )
              })}
              <tr className="bg-slate-100 font-semibold border-t-2 border-slate-200">
                <td className="px-4 py-3 text-slate-900">Toplam</td>
                <td className="px-3 py-3 text-center tabular-nums text-slate-900">{toplamlar.toplamK}</td>
                <td className="px-3 py-3 text-center tabular-nums text-slate-900">{toplamlar.toplamE}</td>
                <td className="px-3 py-3 text-center tabular-nums text-slate-900">{toplamlar.genel}</td>
              </tr>
            </tbody>
          </ListeKarti>

          {filtreli.length > 0 ? (
            <Sayfalama
              sayfa={guvenliSayfa}
              toplamSayfa={toplamSayfa}
              sayfaBoyutu={sayfaBoyutu}
              toplamKayit={filtreli.length}
              onSayfa={setSayfa}
              onBoyut={n => {
                setSayfaBoyutu(n)
                setSayfa(1)
              }}
            />
          ) : null}

          {aktif.konumAtanmamisListe && aktif.konumAtanmamisListe.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
              <h3 className="text-sm font-semibold text-slate-800 mb-2">Konum atanmamış personel</h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                Tanımlar {'>'} Müdürlük listesinde eşleşmeyen görev/kadro müdürlüğü veya boş müdürlük.{' '}
                <span className="text-slate-500">(Virgülle ayrılmış)</span>
              </p>
              <p className="text-sm text-slate-800 mt-2 leading-relaxed">{aktif.konumAtanmamisListe.join(', ')}</p>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-slate-800 mb-2">Gelenler:</h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                {aktif.gelenler.length > 0 ? aktif.gelenler.join(', ') : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-slate-800 mb-2">Ayrılanlar:</h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                {aktif.ayrilanlar.length > 0 ? aktif.ayrilanlar.join(', ') : '—'}
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            Kadın/Erkek sayıları yalnızca bu değerlerle kayıtlı personeli içerir. Gelenler: seçili dönemde kuruma giriş
            veya personel hareketlerinde işe başlama tarihi olanlar. Ayrılanlar: kadro/firma ayrılış tarihi veya
            personel hareketlerinde ayrılış tarihi (ör. «Ayrılanlar» ekranıyla uyumlu) aynı döneme düşenler.
          </p>
        </>
      )}
    </div>
  )
}