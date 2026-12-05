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
  Th,
  YazdirDugmesi,
} from '@/components/ui/ListeSayfasi'
import type { RaporPeriyot } from '@/lib/rapor-statuye-gore-cinsiyet'
import type { AdabelPersonelBilgileriSatir } from '@/lib/rapor-adabel-personel-bilgileri-liste'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface AdabelPersonelBilgileriTabVerisi {
  periyot: RaporPeriyot
  label: string
  sonGunuEtiket: string
  satirlar: AdabelPersonelBilgileriSatir[]
}

interface Props {
  yil: number
  minYil: number
  maxYil: number
  tabs: AdabelPersonelBilgileriTabVerisi[]
  raporBasePath: string
  excelBasePath: string
}

type SiralamaAnahtar = 'ad_soyad' | 'sicil_no' | 'cinsiyet'

export default function AdabelPersonelBilgileriListeClient({
  yil,
  minYil,
  maxYil,
  tabs,
  raporBasePath,
  excelBasePath: _excelBasePath,
}: Props) {
  void _excelBasePath
  const router = useRouter()
  const [sekmeIndex, setSekmeIndex] = useState(0)
  const [arama, setArama] = useState('')
  const [cinsiyetFiltre, setCinsiyetFiltre] = useState<string[]>([])
  const [ogrenimFiltre, setOgrenimFiltre] = useState<string[]>([])
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad_soyad')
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

  const cinsiyetSecenekleri = useMemo(() => {
    if (!aktif) return []
    return [...new Set(aktif.satirlar.map(r => r.cinsiyet.trim() || '—'))].sort((a, b) => a.localeCompare(b, 'tr'))
  }, [aktif])

  const ogrenimSecenekleri = useMemo(() => {
    if (!aktif) return []
    return [...new Set(aktif.satirlar.map(r => r.ogrenim.trim() || '—'))].sort((a, b) => a.localeCompare(b, 'tr'))
  }, [aktif])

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
      const cinsiyet = r.cinsiyet.trim() || '—'
      const ogrenim = r.ogrenim.trim() || '—'
      if (cinsiyetFiltre.length && !cinsiyetFiltre.includes(cinsiyet)) return false
      if (ogrenimFiltre.length && !ogrenimFiltre.includes(ogrenim)) return false
      if (!q) return true
      return (
        r.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        r.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        r.tckn.toLocaleLowerCase('tr-TR').includes(q) ||
        r.gorev_yeri.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'sicil_no') cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      else if (siralama === 'cinsiyet') cmp = a.cinsiyet.localeCompare(b.cinsiyet, 'tr')
      else cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [aktif, arama, cinsiyetFiltre, ogrenimFiltre, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    if (!aktif) return
    listeCsvIndir(
      `adabel-personel-${yil}-${aktif.periyot}`,
      [
        'Sicil No',
        'Adı Soyadı',
        'TCKN',
        'Cinsiyet',
        'Doğum Tarihi',
        'Öğrenim',
        'Telefon',
        'E-Posta',
        'Kuruma Girişi',
        'Görev Yeri',
      ],
      filtreli.map(r => [
        r.sicil_no,
        r.ad_soyad,
        r.tckn,
        r.cinsiyet,
        r.dogum_tarihi,
        r.ogrenim,
        r.telefon,
        r.e_posta,
        r.kuruma_giris_tarihi,
        r.gorev_yeri,
      ]),
    )
  }

  return (
    <div className="space-y-4">
      <SayfaBasligi
        baslik="ADABEL Personel Bilgileri Listesi"
        aciklama="ADABEL (firma) personelinin kimlik, iletişim ve görev bilgileri."
      >
        <GeriDugmesi hedef="Rapor Yönetimi" href="/rapor" />
        <ExcelDugmesi
          onClick={excelIndir}
          etiket={aktif ? `Excel (${aktif.label})` : 'Excel İndir'}
        />
        <PdfDugmesi onClick={listeYazdir} />
        <YazdirDugmesi onClick={listeYazdir} />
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
                setCinsiyetFiltre([])
                setOgrenimFiltre([])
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

      {aktif ? (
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
            placeholder="Ad, sicil, TCKN veya görev yeri ara…"
          />

          <ListeKarti>
              <ListeBaslikSatiri>
                <SiraNoTh />
                <SiralanabilirTh aktif={siralama === 'sicil_no'} yon={yon} onClick={() => siralamaDegistir('sicil_no')}>
                  Sicil No
                </SiralanabilirTh>
                <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
                  Adı Soyadı
                </SiralanabilirTh>
                <Th className="w-36">TCKN</Th>
                <FiltrelenebilirTh
                  className="w-24"
                  secenekler={cinsiyetSecenekleri}
                  secili={cinsiyetFiltre}
                  onChange={v => {
                    setCinsiyetFiltre(v)
                    setSayfa(1)
                  }}
                  sirala={{ aktif: siralama === 'cinsiyet', yon, onClick: () => siralamaDegistir('cinsiyet') }}
                >
                  Cinsiyet
                </FiltrelenebilirTh>
                <Th hiza="center" className="w-28">
                  Doğum Tarihi
                </Th>
                <FiltrelenebilirTh
                  secenekler={ogrenimSecenekleri}
                  secili={ogrenimFiltre}
                  onChange={v => {
                    setOgrenimFiltre(v)
                    setSayfa(1)
                  }}
                >
                  Öğrenim
                </FiltrelenebilirTh>
                <Th className="w-32">Telefon</Th>
                <Th className="min-w-[180px]">E-Posta</Th>
                <Th hiza="center" className="w-28">
                  Kuruma Girişi
                </Th>
                <Th className="min-w-[200px]">Görev Yeri</Th>
              </ListeBaslikSatiri>
              <tbody className="divide-y divide-slate-100">
                {sayfaSatirlari.length === 0 ? (
                  <BosListeCta colSpan={11} metin="Kayıt bulunamadı." />
                ) : (
                  sayfaSatirlari.map((r, i) => (
                    <tr key={`${r.sicil_no}-${i}`} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2.5 text-center tabular-nums text-slate-600">
                        {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-700">{r.sicil_no}</td>
                      <td className="px-3 py-2.5 text-slate-800">{r.ad_soyad}</td>
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-700">{r.tckn}</td>
                      <td className="px-3 py-2.5 text-slate-700">{r.cinsiyet}</td>
                      <td className="px-3 py-2.5 text-center text-slate-700">{r.dogum_tarihi}</td>
                      <td className="px-3 py-2.5 text-slate-700">{r.ogrenim}</td>
                      <td className="px-3 py-2.5 text-slate-700">{r.telefon}</td>
                      <td className="px-3 py-2.5 text-slate-700">{r.e_posta}</td>
                      <td className="px-3 py-2.5 text-center text-slate-700">{r.kuruma_giris_tarihi}</td>
                      <td className="px-3 py-2.5 text-slate-700 whitespace-normal break-words">{r.gorev_yeri}</td>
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
      ) : null}
    </div>
  )
}