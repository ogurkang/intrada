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
  Th,
} from '@/components/ui/ListeSayfasi'
import { listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface MaasOncesiSatir {
  sicil_no: string
  ad_soyad: string
  unvan: string
  ayrilis: string
  baslama: string
  vekil_ad_soyad: string
  _ay?: number
}

export interface MaasOncesiTabVerisi {
  ay: number | 'yillik'
  label: string
  satirlar: MaasOncesiSatir[]
}

type SiralamaAnahtar = 'sicil_no' | 'ad_soyad' | 'unvan' | 'ayrilis' | 'baslama' | 'vekil_ad_soyad'

interface Props {
  yil: number
  minYil: number
  maxYil: number
  tabs: MaasOncesiTabVerisi[]
}

const AY_TAM = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']

function tarihFmt(t: string) {
  try {
    return new Date(t + 'T00:00:00').toLocaleDateString('tr-TR')
  } catch {
    return t
  }
}

export default function MaasOncesiIzinliMudurlerClient({ yil, minYil, maxYil, tabs }: Props) {
  const router = useRouter()
  const [sekmeIndex, setSekmeIndex] = useState(0)
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('sicil_no')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [excelYukleniyor, setExcelYukleniyor] = useState(false)

  const aktif = tabs[sekmeIndex]
  const isYillik = aktif?.ay === 'yillik'

  useListeOtomatikYenile(router)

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
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    const list = aktif.satirlar.filter(r => {
      if (!q) return true
      return (
        r.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        r.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        r.unvan.toLocaleLowerCase('tr-TR').includes(q) ||
        r.vekil_ad_soyad.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      const cmp = a[siralama].localeCompare(b[siralama], 'tr', { numeric: siralama === 'sicil_no' })
      return yon === 'asc' ? cmp : -cmp
    })
  }, [aktif, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  const yilDegistir = useCallback(
    (y: number) => {
      router.push(`/rapor/maas-oncesi-izinli-mudurler?y=${y}`)
    },
    [router],
  )

  async function excelIndir() {
    if (!aktif) return
    setExcelYukleniyor(true)
    try {
      const ayParam = isYillik ? '' : `&ay=${aktif.ay}`
      const res = await fetch(`/api/rapor/maas-oncesi-izinli-mudurler/excel?y=${yil}${ayParam}`)
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        alert((err as { error?: string }).error ?? 'Excel indirilemedi.')
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `Maas_Oncesi_Izinli_Mudurler_${yil}_${aktif.label}.xlsx`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      alert('Excel indirilemedi.')
    } finally {
      setExcelYukleniyor(false)
    }
  }

  const bosMetin = isYillik
    ? `${yil} yılında 10–14 tarih aralığında izinli müdür bulunamadı.`
    : `${aktif?.label ?? ''} ${yil} ayında 10–14 tarih aralığında izinli müdür bulunamadı.`

  const colSpan = isYillik ? 8 : 7

  return (
    <div className="space-y-4">
      <SayfaBasligi baslik="Maaş Öncesi İzinli Müdürler Raporu" aciklama="Her ayın 10–14. günlerinde izinli olan müdür unvanlı personel">
        <GeriDugmesi hedef="Rapor Yönetimi" href="/rapor" />
        <ExcelDugmesi
          onClick={excelIndir}
          disabled={excelYukleniyor || filtreli.length === 0}
          etiket={excelYukleniyor ? 'Hazırlanıyor…' : aktif ? `Excel (${aktif.label})` : 'Excel İndir'}
        />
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
          <AramaKutusu
            value={arama}
            onChange={v => {
              setArama(v)
              setSayfa(1)
            }}
            placeholder="Sicil, ad, unvan veya vekil ara…"
          />

          <ListeKarti>
            <ListeBaslikSatiri>
              <SiraNoTh />
              {isYillik ? <Th className="w-24">Ay</Th> : null}
              <SiralanabilirTh aktif={siralama === 'sicil_no'} yon={yon} onClick={() => siralamaDegistir('sicil_no')} className="w-24">
                Sicil No
              </SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
                Adı Soyadı
              </SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'unvan'} yon={yon} onClick={() => siralamaDegistir('unvan')}>
                Unvanı
              </SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'ayrilis'} yon={yon} onClick={() => siralamaDegistir('ayrilis')} className="w-32">
                Ayrılış
              </SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'baslama'} yon={yon} onClick={() => siralamaDegistir('baslama')} className="w-32">
                Başlama
              </SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'vekil_ad_soyad'} yon={yon} onClick={() => siralamaDegistir('vekil_ad_soyad')}>
                Vekalet
              </SiralanabilirTh>
            </ListeBaslikSatiri>
            <tbody className="divide-y divide-slate-100">
              {sayfaSatirlari.length === 0 ? (
                <BosListeCta colSpan={colSpan} metin={bosMetin} />
              ) : (
                sayfaSatirlari.map((s, i) => (
                  <tr key={`${s.sicil_no}-${s.ayrilis}-${i}`} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2.5 text-center tabular-nums text-slate-500">
                      {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                    </td>
                    {isYillik && (
                      <td className="px-4 py-2.5 text-slate-600 text-xs font-medium">{s._ay ? AY_TAM[s._ay - 1] : ''}</td>
                    )}
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{s.sicil_no}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-800">{s.ad_soyad}</td>
                    <td className="px-4 py-2.5 text-slate-600">{s.unvan}</td>
                    <td className="px-4 py-2.5 tabular-nums text-slate-600">{tarihFmt(s.ayrilis)}</td>
                    <td className="px-4 py-2.5 tabular-nums text-slate-600">{tarihFmt(s.baslama)}</td>
                    <td className="px-4 py-2.5 text-slate-700">{s.vekil_ad_soyad}</td>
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