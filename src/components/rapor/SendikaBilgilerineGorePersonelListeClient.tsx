'use client'

import { useCallback, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AramaKutusu,
  BosListeCta,
  ExcelDugmesi,
  FiltrelenebilirTh,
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
import type { SendikaPersonelListeSatir } from '@/lib/rapor-sendika-bilgileri'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface SendikaPersonelListeTabVerisi {
  periyot: RaporPeriyot
  label: string
  sonGunuEtiket: string
  satirlar: SendikaPersonelListeSatir[]
}

interface SendikaSecenek {
  id: number
  kisa_ad: string
  statu: string
}

type SiralamaAnahtar = 'sicil_no' | 'ad_soyad' | 'mudurluk' | 'statu' | 'telefon' | 'kisa_ad'

interface Props {
  yil: number
  minYil: number
  maxYil: number
  tabs: SendikaPersonelListeTabVerisi[]
  tumSendikalar: SendikaSecenek[]
  tumStatuler: string[]
  initialSendikaIds: number[]
  initialStatuIds: string[]
}

function filtreUrlParcalari(sendikaFiltreler: number[], statuFiltreler: string[]): string {
  const p: string[] = []
  if (sendikaFiltreler.length) p.push(`s=${sendikaFiltreler.join(',')}`)
  if (statuFiltreler.length) p.push(`st=${statuFiltreler.map(encodeURIComponent).join(',')}`)
  return p.length ? `&${p.join('&')}` : ''
}

export default function SendikaBilgilerineGorePersonelListeClient({
  yil,
  minYil,
  maxYil,
  tabs,
  tumSendikalar,
  tumStatuler,
  initialSendikaIds,
  initialStatuIds,
}: Props) {
  const router = useRouter()
  const [sekmeIndex, setSekmeIndex] = useState(0)
  const [sendikaFiltreler, setSendikaFiltreler] = useState<number[]>(initialSendikaIds)
  const [statuFiltreler, setStatuFiltreler] = useState<string[]>(initialStatuIds)
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('sicil_no')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  const aktif = tabs[sekmeIndex]

  useListeOtomatikYenile(router)

  const statuSecenekleri = useMemo(() => {
    if (!aktif) return []
    return [...new Set(aktif.satirlar.map(r => r.statu.trim() || '—'))].sort((a, b) => a.localeCompare(b, 'tr'))
  }, [aktif])

  const yilDegistir = useCallback(
    (y: number) => {
      const ek = filtreUrlParcalari(sendikaFiltreler, statuFiltreler)
      router.push(`/rapor/sendika-bilgilerine-gore-personel-liste?y=${y}${ek}`)
    },
    [router, sendikaFiltreler, statuFiltreler],
  )

  const excelFiltre = filtreUrlParcalari(sendikaFiltreler, statuFiltreler)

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
    if (sendikaFiltreler.length) {
      const secili = new Set(sendikaFiltreler)
      rows = rows.filter(r => secili.has(r.sendika_id))
    }
    if (statuFiltreler.length) {
      const secili = new Set(statuFiltreler)
      rows = rows.filter(r => secili.has(r.statu))
    }
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    if (q) {
      rows = rows.filter(
        r =>
          r.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
          r.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
          r.mudurluk.toLocaleLowerCase('tr-TR').includes(q) ||
          r.kisa_ad.toLocaleLowerCase('tr-TR').includes(q),
      )
    }
    return [...rows].sort((a, b) => {
      const cmp = a[siralama].localeCompare(b[siralama], 'tr', { numeric: siralama === 'sicil_no' })
      return yon === 'asc' ? cmp : -cmp
    })
  }, [aktif, sendikaFiltreler, statuFiltreler, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  const excelHref =
    aktif &&
    `/api/rapor/sendika-bilgilerine-gore-personel-liste/excel?y=${yil}&p=${aktif.periyot === 'yillik' ? 'yillik' : aktif.periyot}${excelFiltre}`

  return (
    <div className="space-y-4">
      <SayfaBasligi
        baslik="Sendika Bilgilerine Göre Personel Listesi"
        aciklama="Seçili anlık görüntü tarihinde aktif personel. Üyeliği olmayanlar Sendikasız yazılır."
      >
        <GeriDugmesi hedef="Rapor Yönetimi" href="/rapor" />
        {excelHref ? <ExcelDugmesi href={excelHref} etiket={aktif ? `Excel (${aktif.label})` : 'Excel İndir'} /> : null}
        <PdfDugmesi onClick={listeYazdir} />
        <label className="text-sm text-slate-600 whitespace-nowrap">Sendika</label>
        <details className="relative">
          <summary className="list-none cursor-pointer min-w-[220px] max-w-[min(100vw-2rem,340px)] px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white text-slate-700">
            {sendikaFiltreler.length ? `${sendikaFiltreler.length} sendika seçili` : 'Tümü'}
          </summary>
          <div className="absolute right-0 z-10 mt-1 w-80 max-h-64 overflow-auto rounded-lg border border-slate-200 bg-white p-3 shadow-lg">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs text-slate-500">Checkbox ile seçiniz</p>
              <button type="button" onClick={() => setSendikaFiltreler([])} className="text-xs text-slate-500 hover:text-slate-700">
                Temizle
              </button>
            </div>
            <div className="space-y-1.5">
              {tumSendikalar.map(s => (
                <label key={s.id} className="inline-flex items-center gap-2 text-xs text-slate-700 w-full">
                  <input
                    type="checkbox"
                    checked={sendikaFiltreler.includes(s.id)}
                    onChange={e =>
                      setSendikaFiltreler(prev =>
                        e.target.checked ? Array.from(new Set([...prev, s.id])) : prev.filter(x => x !== s.id),
                      )
                    }
                  />
                  {s.statu ? `[${s.statu}] ${s.kisa_ad}` : s.kisa_ad}
                </label>
              ))}
            </div>
          </div>
        </details>
        <label className="text-sm text-slate-600 whitespace-nowrap">Statü</label>
        <details className="relative">
          <summary className="list-none cursor-pointer min-w-[160px] max-w-[min(100vw-2rem,240px)] px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white text-slate-700">
            {statuFiltreler.length ? `${statuFiltreler.length} statü seçili` : 'Tümü'}
          </summary>
          <div className="absolute right-0 z-10 mt-1 w-56 max-h-64 overflow-auto rounded-lg border border-slate-200 bg-white p-3 shadow-lg">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs text-slate-500">Checkbox ile seçiniz</p>
              <button type="button" onClick={() => setStatuFiltreler([])} className="text-xs text-slate-500 hover:text-slate-700">
                Temizle
              </button>
            </div>
            <div className="space-y-1.5">
              {tumStatuler.map(st => (
                <label key={st} className="inline-flex items-center gap-2 text-xs text-slate-700 w-full">
                  <input
                    type="checkbox"
                    checked={statuFiltreler.includes(st)}
                    onChange={e =>
                      setStatuFiltreler(prev =>
                        e.target.checked ? Array.from(new Set([...prev, st])) : prev.filter(x => x !== st),
                      )
                    }
                  />
                  {st}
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
            placeholder="Sicil, ad, müdürlük veya sendika ara…"
          />

          <ListeKarti>
            <ListeBaslikSatiri>
              <SiraNoTh />
              <SiralanabilirTh aktif={siralama === 'sicil_no'} yon={yon} onClick={() => siralamaDegistir('sicil_no')} className="w-32">
                Sicil No
              </SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
                Adı Soyadı
              </SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'mudurluk'} yon={yon} onClick={() => siralamaDegistir('mudurluk')}>
                Müdürlüğü
              </SiralanabilirTh>
              <FiltrelenebilirTh
                className="w-28"
                secenekler={statuSecenekleri}
                secili={statuFiltreler}
                onChange={v => {
                  setStatuFiltreler(v)
                  setSayfa(1)
                }}
                sirala={{ aktif: siralama === 'statu', yon, onClick: () => siralamaDegistir('statu') }}
              >
                Statü
              </FiltrelenebilirTh>
              <SiralanabilirTh aktif={siralama === 'telefon'} yon={yon} onClick={() => siralamaDegistir('telefon')} className="w-36">
                Cep Telefonu
              </SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'kisa_ad'} yon={yon} onClick={() => siralamaDegistir('kisa_ad')} className="w-40">
                Sendika Kısa Adı
              </SiralanabilirTh>
            </ListeBaslikSatiri>
            <tbody className="divide-y divide-slate-100">
              {sayfaSatirlari.length === 0 ? (
                <BosListeCta colSpan={7} metin="Kayıt bulunamadı." />
              ) : (
                sayfaSatirlari.map((row, i) => (
                  <tr key={`${row.sicil_no}-${i}`} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2.5 text-center tabular-nums text-slate-600">
                      {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-600">{row.sicil_no}</td>
                    <td className="px-4 py-2.5 text-slate-800">{row.ad_soyad}</td>
                    <td className="px-4 py-2.5 text-slate-700">{row.mudurluk}</td>
                    <td className="px-4 py-2.5 text-slate-700">{row.statu}</td>
                    <td className="px-4 py-2.5 text-slate-700 tabular-nums">{row.telefon}</td>
                    <td className="px-4 py-2.5 text-slate-800 font-medium">{row.kisa_ad}</td>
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
        </>
      )}
    </div>
  )
}