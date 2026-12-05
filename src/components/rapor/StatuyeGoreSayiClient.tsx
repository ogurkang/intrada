'use client'

import { useCallback, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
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
import type { RaporPeriyot } from '@/lib/rapor-statuye-gore-cinsiyet'
import type { StatuSayiSatir } from '@/lib/rapor-statuye-gore-sayi'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface StatuyeGoreSayiTabVerisi {
  periyot: RaporPeriyot
  label: string
  sonGunuEtiket: string
  satirlar: StatuSayiSatir[]
  gelenler: string[]
  ayrilanlar: string[]
}

interface Props {
  yil: number
  minYil: number
  maxYil: number
  tabs: StatuyeGoreSayiTabVerisi[]
  raporBasePath?: string
  baslik?: string
  aciklama?: string
}

type SiralamaAnahtar = 'statu' | 'sayi'

function satirVurgusu(etiket: string): string {
  if (etiket === FIRMA_STATU_ETIKET) return 'bg-amber-50/80'
  if (etiket === 'Tanımda olmayan statü') return 'bg-orange-50/50'
  return ''
}

export default function StatuyeGoreSayiClient({
  yil,
  minYil,
  maxYil,
  tabs,
  raporBasePath = '/rapor/statuye-gore-sayi',
  baslik = 'Statüye Göre Sayı Durumu Raporu',
  aciklama = 'Anlık görüntü tarihinde aktif kadro asıl personeli ve ADABEL Personeli; statü başına toplam sayı.',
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
    if (!aktif) return [] as StatuSayiSatir[]
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    const list = aktif.satirlar.filter(r => {
      if (!q) return true
      return r.statuEtiket.toLocaleLowerCase('tr-TR').includes(q)
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'sayi') cmp = a.sayi - b.sayi
      else cmp = a.statuEtiket.localeCompare(b.statuEtiket, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [aktif, arama, siralama, yon])

  const genelToplam = useMemo(() => filtreli.reduce((a, s) => a + s.sayi, 0), [filtreli])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  const excelHref =
    aktif &&
    `/api/rapor/statuye-gore-sayi/excel?y=${yil}&p=${aktif.periyot === 'yillik' ? 'yillik' : aktif.periyot}`

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{baslik}</h1>
          {aciklama ? <p className="text-sm text-slate-500 mt-0.5">{aciklama}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <GeriDugmesi hedef="Rapor Yönetimi" href="/rapor" />
          {excelHref ? (
            <ExcelDugmesi href={excelHref} etiket={aktif ? `Excel (${aktif.label})` : 'Excel İndir'} />
          ) : (
            <ExcelDugmesi href="/api/rapor/statuye-gore-sayi/excel" disabled />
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
            placeholder="Statü ara…"
          />

          <ListeKarti>
            <ListeBaslikSatiri>
              <SiralanabilirTh aktif={siralama === 'statu'} yon={yon} onClick={() => siralamaDegistir('statu')}>
                Statü
              </SiralanabilirTh>
              <SiralanabilirTh
                hiza="center"
                className="w-28"
                aktif={siralama === 'sayi'}
                yon={yon}
                onClick={() => siralamaDegistir('sayi')}
              >
                Sayı
              </SiralanabilirTh>
            </ListeBaslikSatiri>
            <tbody>
              {sayfaSatirlari.map((row, ri) => (
                <tr key={`${row.statuEtiket}-${ri}`} className={`border-b border-slate-100 ${satirVurgusu(row.statuEtiket)}`}>
                  <td className="px-4 py-2.5 text-slate-800 font-medium">{row.statuEtiket}</td>
                  <td className="px-3 py-2.5 text-center tabular-nums text-slate-800">{row.sayi}</td>
                </tr>
              ))}
              <tr className="bg-slate-100 font-semibold border-t-2 border-slate-200">
                <td className="px-4 py-3 text-slate-900">Toplam</td>
                <td className="px-3 py-3 text-center tabular-nums text-slate-900">{genelToplam}</td>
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
            Sayılar, seçili anlık görüntü tarihinde aktif olan kadro asıl personeli ve ADABEL Personeli kayıtlarını kapsar. Yaş
            hesabı bu raporda kullanılmaz. Gelenler / ayrılanlar diğer statü raporlarıyla aynı dönem mantığındadır.
          </p>
        </>
      )}
    </div>
  )
}