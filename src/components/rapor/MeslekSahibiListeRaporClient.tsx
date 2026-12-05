'use client'

import { useCallback, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AramaKutusu,
  BosListeCta,
  ExcelDugmesi,
  GeriDugmesi,
  ListeBaslikSatiri,
  ListeKarti,
  PdfDugmesi,
  SaltOkunurBandi,
  SayfaBasligi,
  Sayfalama,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
} from '@/components/ui/ListeSayfasi'
import { listeYazdir } from '@/lib/liste-ekran-aktar'
import type { RaporPeriyot } from '@/lib/rapor-statuye-gore-cinsiyet'
import type { MeslekSahibiListeSatir } from '@/lib/rapor-meslek-sahibi-liste'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface MeslekSahibiListeTabVerisi {
  periyot: RaporPeriyot
  label: string
  sonGunuEtiket: string
  satirlar: MeslekSahibiListeSatir[]
  gelenler: string[]
  ayrilanlar: string[]
}

type SiralamaAnahtar = 'sicil_no' | 'ad_soyad' | 'meslek_adi'

interface Props {
  yil: number
  minYil: number
  maxYil: number
  tabs: MeslekSahibiListeTabVerisi[]
  raporBasePath: string
  excelBasePath?: string
  baslik: string
  aciklama: string
  aciklamaContainerClassName?: string
  altNot?: string
}

export default function MeslekSahibiListeRaporClient({
  yil,
  minYil,
  maxYil,
  tabs,
  raporBasePath,
  excelBasePath,
  baslik,
  aciklama,
  aciklamaContainerClassName,
  altNot,
}: Props) {
  const router = useRouter()
  const [sekmeIndex, setSekmeIndex] = useState(0)
  const [meslekFiltreler, setMeslekFiltreler] = useState<string[]>([])
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('sicil_no')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  const aktif = tabs[sekmeIndex]

  useListeOtomatikYenile(router)

  const meslekSecenekleri = useMemo(() => {
    if (!aktif?.satirlar.length) return [] as string[]
    const s = new Set<string>()
    for (const r of aktif.satirlar) {
      if (r.meslek_adi.trim()) s.add(r.meslek_adi.trim())
    }
    return [...s].sort((a, b) => a.localeCompare(b, 'tr'))
  }, [aktif])

  const yilDegistir = useCallback(
    (y: number) => {
      router.push(`${raporBasePath}?y=${y}`)
    },
    [router, raporBasePath],
  )

  const excelMeslek = meslekFiltreler.length ? `&m=${encodeURIComponent(meslekFiltreler.join(','))}` : ''

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon('asc')
    }
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    if (!aktif) return []
    let rows = aktif.satirlar
    if (meslekFiltreler.length) {
      const set = new Set(meslekFiltreler.map(m => m.trim()))
      rows = rows.filter(r => set.has(r.meslek_adi.trim()))
    }
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    if (q) {
      rows = rows.filter(
        r =>
          r.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
          r.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
          r.meslek_adi.toLocaleLowerCase('tr-TR').includes(q),
      )
    }
    return [...rows].sort((a, b) => {
      const cmp = a[siralama].localeCompare(b[siralama], 'tr', { numeric: siralama === 'sicil_no' })
      return yon === 'asc' ? cmp : -cmp
    })
  }, [aktif, meslekFiltreler, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  const excelHref =
    aktif && excelBasePath
      ? `${excelBasePath}?y=${yil}&p=${aktif.periyot === 'yillik' ? 'yillik' : aktif.periyot}${excelMeslek}`
      : null

  const bosMetin =
    aktif && aktif.satirlar.length === 0
      ? 'Bu dönem ve tarih için meslek bilgisi kayıtlı personel yok.'
      : 'Seçilen meslek için kayıt yok.'

  return (
    <div className={`space-y-4 ${aciklamaContainerClassName ?? ''}`}>
      <SayfaBasligi baslik={baslik} aciklama={aciklama}>
        <GeriDugmesi hedef="Rapor Yönetimi" href="/rapor" />
        {excelHref ? <ExcelDugmesi href={excelHref} etiket={aktif ? `Excel (${aktif.label})` : 'Excel İndir'} /> : null}
        <PdfDugmesi onClick={listeYazdir} />
        <label className="text-sm text-slate-600 whitespace-nowrap">Meslek</label>
        <details className="relative">
          <summary className="list-none cursor-pointer min-w-[220px] max-w-[min(100vw-2rem,320px)] px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white text-slate-700">
            {meslekFiltreler.length ? `${meslekFiltreler.length} meslek seçili` : 'Tümü'}
          </summary>
          <div className="absolute right-0 z-10 mt-1 w-80 max-h-64 overflow-auto rounded-lg border border-slate-200 bg-white p-3 shadow-lg">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs text-slate-500">Checkbox ile seçiniz</p>
              <button type="button" onClick={() => setMeslekFiltreler([])} className="text-xs text-slate-500 hover:text-slate-700">
                Temizle
              </button>
            </div>
            <div className="space-y-1.5">
              {meslekSecenekleri.map(m => (
                <label key={m} className="inline-flex items-center gap-2 text-xs text-slate-700 w-full">
                  <input
                    type="checkbox"
                    checked={meslekFiltreler.includes(m)}
                    onChange={e =>
                      setMeslekFiltreler(prev =>
                        e.target.checked ? Array.from(new Set([...prev, m])) : prev.filter(x => x !== m),
                      )
                    }
                  />
                  {m}
                </label>
              ))}
            </div>
          </div>
        </details>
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
      </SayfaBasligi>

      <SaltOkunurBandi />

      <div className="border-b border-slate-200 overflow-x-auto">
        <nav className="flex gap-0 min-w-max" aria-label="Dönem sekmeleri">
          {tabs.map((t, i) => (
            <button
              key={`${t.label}-${i}`}
              type="button"
              onClick={() => {
                setSekmeIndex(i)
                setMeslekFiltreler([])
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
            placeholder="Sicil, ad veya meslek ara…"
          />

          <ListeKarti>
            <ListeBaslikSatiri>
              <SiraNoTh />
              <SiralanabilirTh aktif={siralama === 'sicil_no'} yon={yon} onClick={() => siralamaDegistir('sicil_no')} className="w-28">
                Sicil No
              </SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
                Ad Soyad
              </SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'meslek_adi'} yon={yon} onClick={() => siralamaDegistir('meslek_adi')}>
                Meslek Adı
              </SiralanabilirTh>
            </ListeBaslikSatiri>
            <tbody className="divide-y divide-slate-100">
              {sayfaSatirlari.length === 0 ? (
                <BosListeCta colSpan={4} metin={bosMetin} />
              ) : (
                sayfaSatirlari.map((row, i) => (
                  <tr key={`${row.sicil_no}-${row.ad_soyad}-${row.meslek_adi}-${i}`} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2.5 text-center tabular-nums text-slate-600">
                      {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-700">{row.sicil_no}</td>
                    <td className="px-4 py-2.5 text-slate-800">{row.ad_soyad}</td>
                    <td className="px-4 py-2.5 text-slate-700 whitespace-normal break-words">{row.meslek_adi}</td>
                  </tr>
                ))
              )}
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

          {altNot ? <p className="text-xs text-slate-500">{altNot}</p> : null}
        </>
      )}
    </div>
  )
}