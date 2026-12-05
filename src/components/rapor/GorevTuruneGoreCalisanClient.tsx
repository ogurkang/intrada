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
import { GOREV_TURU_RAPOR_TURLERI } from '@/lib/gorev-bilgileri'
import { listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface GorevTuruSatir {
  sicil_no: string
  ad_soyad: string
  statu: string
  mudurluk: string
  gorev_turu: string
  aciklama: string
  baslangic: string
  bitis: string
}

type SortKey = 'sicil_no' | 'ad_soyad' | 'statu' | 'mudurluk' | 'gorev_turu' | 'aciklama' | 'baslangic' | 'bitis'

interface Props {
  satirlar: GorevTuruSatir[]
  tumMudurlukler: string[]
  raporBasePath: string
  excelBasePath: string
}

function turBadge(tur: string) {
  if (tur === 'Geçici Görevlendirme')
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
        Geçici
      </span>
    )
  if (tur === 'Kurum Görevlendirme')
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
        Kurum
      </span>
    )
  if (tur === 'Aylıksız İzin')
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-800">
        Aylıksız İzin
      </span>
    )
  if (tur === 'Yarı Zamanlı')
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-violet-100 text-violet-800">
        Yarı Zamanlı
      </span>
    )
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
      {tur}
    </span>
  )
}

export default function GorevTuruneGoreCalisanClient({
  satirlar,
  tumMudurlukler,
  raporBasePath: _raporBasePath,
  excelBasePath,
}: Props) {
  void _raporBasePath
  const router = useRouter()
  const [turFiltre, setTurFiltre] = useState<string[]>([])
  const [mudurlukFiltreler, setMudurlukFiltreler] = useState<string[]>([])
  const [arama, setArama] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('sicil_no')
  const [sortDir, setSortDir] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [excelYukleniyor, setExcelYukleniyor] = useState(false)

  useListeOtomatikYenile(router)

  const turSecenekleri = useMemo(
    () => [...new Set([...GOREV_TURU_RAPOR_TURLERI, ...satirlar.map(r => r.gorev_turu)])].sort((a, b) => a.localeCompare(b, 'tr')),
    [satirlar],
  )

  const handleSort = useCallback(
    (key: SortKey) => {
      if (sortKey === key) setSortDir(d => (d === 'asc' ? 'desc' : 'asc'))
      else {
        setSortKey(key)
        setSortDir('asc')
      }
      setSayfa(1)
    },
    [sortKey],
  )

  const gorunenSatirlar = useMemo(() => {
    let rows = satirlar
    if (turFiltre.length > 0) {
      const set = new Set(turFiltre)
      rows = rows.filter(r => set.has(r.gorev_turu))
    }
    if (mudurlukFiltreler.length > 0) {
      const set = new Set(mudurlukFiltreler)
      rows = rows.filter(r => set.has(r.mudurluk))
    }
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    if (q) {
      rows = rows.filter(
        r =>
          r.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
          r.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
          r.mudurluk.toLocaleLowerCase('tr-TR').includes(q) ||
          r.statu.toLocaleLowerCase('tr-TR').includes(q) ||
          r.aciklama.toLocaleLowerCase('tr-TR').includes(q),
      )
    }
    const dir = sortDir === 'asc' ? 1 : -1
    return [...rows].sort(
      (a, b) => a[sortKey].localeCompare(b[sortKey], 'tr', { numeric: sortKey === 'sicil_no' }) * dir,
    )
  }, [satirlar, turFiltre, mudurlukFiltreler, arama, sortKey, sortDir])

  const toplamSayfa = Math.max(1, Math.ceil(gorunenSatirlar.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = gorunenSatirlar.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  const excelParams = useMemo(() => {
    const p = new URLSearchParams()
    if (turFiltre.length === 1) p.set('t', turFiltre[0]!)
    if (mudurlukFiltreler.length) p.set('m', mudurlukFiltreler.join(','))
    if (arama.trim()) p.set('s', arama.trim())
    return p.toString()
  }, [turFiltre, mudurlukFiltreler, arama])

  async function excelIndir() {
    setExcelYukleniyor(true)
    try {
      const url = excelParams ? `${excelBasePath}?${excelParams}` : excelBasePath
      const res = await fetch(url)
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        alert((err as { error?: string }).error ?? 'Excel indirilemedi.')
        return
      }
      const blob = await res.blob()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'Gorev_Turune_Gore_Calisan.xlsx'
      a.click()
    } catch {
      alert('Excel indirilemedi.')
    } finally {
      setExcelYukleniyor(false)
    }
  }

  return (
    <div className="space-y-4">
      <SayfaBasligi
        baslik="Görev Türüne Göre Çalışan Bilgisi"
        aciklama='Görev türü "Çalışan" olmayan personel listesi (aylıksız izin, yarı zamanlı, görevlendirme vb.)'
      >
        <GeriDugmesi hedef="Rapor Yönetimi" href="/rapor" />
        <ExcelDugmesi
          onClick={excelIndir}
          disabled={excelYukleniyor || gorunenSatirlar.length === 0}
          etiket={excelYukleniyor ? 'Hazırlanıyor…' : 'Excel İndir'}
        />
        <PdfDugmesi onClick={listeYazdir} />
      </SayfaBasligi>

      <SaltOkunurBandi />

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Sicil, ad, müdürlük, statü veya kurum ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh
            className="w-28"
            aktif={sortKey === 'sicil_no'}
            yon={sortDir}
            onClick={() => handleSort('sicil_no')}
          >
            Sicil No
          </SiralanabilirTh>
          <SiralanabilirTh
            className="min-w-[180px]"
            aktif={sortKey === 'ad_soyad'}
            yon={sortDir}
            onClick={() => handleSort('ad_soyad')}
          >
            Adı Soyadı
          </SiralanabilirTh>
          <SiralanabilirTh className="w-28" aktif={sortKey === 'statu'} yon={sortDir} onClick={() => handleSort('statu')}>
            Statü
          </SiralanabilirTh>
          <FiltrelenebilirTh
            className="min-w-[160px]"
            secenekler={tumMudurlukler}
            secili={mudurlukFiltreler}
            onChange={v => {
              setMudurlukFiltreler(v)
              setSayfa(1)
            }}
            sirala={{ aktif: sortKey === 'mudurluk', yon: sortDir, onClick: () => handleSort('mudurluk') }}
          >
            Müdürlük
          </FiltrelenebilirTh>
          <FiltrelenebilirTh
            className="w-36"
            secenekler={turSecenekleri}
            secili={turFiltre}
            onChange={v => {
              setTurFiltre(v)
              setSayfa(1)
            }}
            sirala={{ aktif: sortKey === 'gorev_turu', yon: sortDir, onClick: () => handleSort('gorev_turu') }}
          >
            Görev Türü
          </FiltrelenebilirTh>
          <SiralanabilirTh
            className="min-w-[160px]"
            aktif={sortKey === 'aciklama'}
            yon={sortDir}
            onClick={() => handleSort('aciklama')}
          >
            Görevlendirildiği Kurum
          </SiralanabilirTh>
          <SiralanabilirTh
            hiza="center"
            className="w-28"
            aktif={sortKey === 'baslangic'}
            yon={sortDir}
            onClick={() => handleSort('baslangic')}
          >
            Başlangıç
          </SiralanabilirTh>
          <SiralanabilirTh
            hiza="center"
            className="w-28"
            aktif={sortKey === 'bitis'}
            yon={sortDir}
            onClick={() => handleSort('bitis')}
          >
            Bitiş
          </SiralanabilirTh>
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta colSpan={9} metin="Filtrelere uygun kayıt bulunamadı." />
          ) : (
            sayfaSatirlari.map((row, i) => (
              <tr key={`${row.sicil_no}-${i}`} className="hover:bg-slate-50 transition-colors">
                <td className="px-3 py-2.5 text-center tabular-nums text-slate-500 text-xs">
                  {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                </td>
                <td className="px-3 py-2.5 font-mono text-xs text-slate-700">{row.sicil_no}</td>
                <td className="px-3 py-2.5 text-slate-800 font-medium">{row.ad_soyad}</td>
                <td className="px-3 py-2.5 text-slate-600 text-xs">{row.statu || '—'}</td>
                <td className="px-3 py-2.5 text-slate-700 text-xs">{row.mudurluk || '—'}</td>
                <td className="px-3 py-2.5">{turBadge(row.gorev_turu)}</td>
                <td className="px-3 py-2.5 text-slate-700 text-xs">{row.aciklama || '—'}</td>
                <td className="px-3 py-2.5 text-center tabular-nums text-slate-600 text-xs">{row.baslangic}</td>
                <td className="px-3 py-2.5 text-center tabular-nums text-slate-600 text-xs">{row.bitis}</td>
              </tr>
            ))
          )}
        </tbody>
        {gorunenSatirlar.length > 0 && (
          <tfoot>
            <tr className="bg-slate-50 border-t-2 border-slate-200 font-semibold">
              <td colSpan={9} className="px-3 py-2.5 text-slate-700">
                Toplam ({gorunenSatirlar.length} kayıt)
              </td>
            </tr>
          </tfoot>
        )}
      </ListeKarti>

      {gorunenSatirlar.length > 0 ? (
        <Sayfalama
          sayfa={guvenliSayfa}
          toplamSayfa={toplamSayfa}
          sayfaBoyutu={sayfaBoyutu}
          toplamKayit={gorunenSatirlar.length}
          onSayfa={setSayfa}
          onBoyut={n => {
            setSayfaBoyutu(n)
            setSayfa(1)
          }}
        />
      ) : null}
    </div>
  )
}