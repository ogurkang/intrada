'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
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
  SiralanabilirTh,
  SiralamaYon,
} from '@/components/ui/ListeSayfasi'
import {
  OGRENIM_TUTARLILIK_ETIKET,
  type OgrenimTutarlilikSatir,
  type OgrenimTutarlilikTur,
} from '@/lib/ogrenim-tutarlilik'
import { listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

type SiralamaAnahtar = 'tur' | 'sicil_no' | 'ad_soyad' | 'unvan' | 'ogrenim_turu' | 'yer' | 'aciklama'

interface Props {
  satirlar: OgrenimTutarlilikSatir[]
}

export default function OgrenimIsaretTutarlilikClient({ satirlar }: Props) {
  const router = useRouter()
  const [turFiltre, setTurFiltre] = useState<string[]>([])
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('tur')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  useListeOtomatikYenile(router)

  const turSecenekleri = useMemo(
    () => (Object.keys(OGRENIM_TUTARLILIK_ETIKET) as OgrenimTutarlilikTur[]).map(t => OGRENIM_TUTARLILIK_ETIKET[t]),
    [],
  )

  const sayac = useMemo(() => {
    const m = {} as Partial<Record<OgrenimTutarlilikTur, number>>
    for (const s of satirlar) m[s.tur] = (m[s.tur] ?? 0) + 1
    return m
  }, [satirlar])

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon('asc')
    }
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    let rows = satirlar
    if (turFiltre.length) {
      const etiketToTur = new Map(
        (Object.keys(OGRENIM_TUTARLILIK_ETIKET) as OgrenimTutarlilikTur[]).map(t => [OGRENIM_TUTARLILIK_ETIKET[t], t]),
      )
      const turSet = new Set(turFiltre.map(e => etiketToTur.get(e)).filter(Boolean) as OgrenimTutarlilikTur[])
      rows = rows.filter(r => turSet.has(r.tur))
    }
    if (q) {
      rows = rows.filter(
        r =>
          OGRENIM_TUTARLILIK_ETIKET[r.tur].toLocaleLowerCase('tr-TR').includes(q) ||
          r.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
          r.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
          r.unvan.toLocaleLowerCase('tr-TR').includes(q) ||
          r.ogrenim_turu.toLocaleLowerCase('tr-TR').includes(q) ||
          r.yer.toLocaleLowerCase('tr-TR').includes(q) ||
          r.aciklama.toLocaleLowerCase('tr-TR').includes(q),
      )
    }
    return [...rows].sort((a, b) => {
      let av = ''
      let bv = ''
      if (siralama === 'tur') {
        av = OGRENIM_TUTARLILIK_ETIKET[a.tur]
        bv = OGRENIM_TUTARLILIK_ETIKET[b.tur]
      } else {
        av = a[siralama]
        bv = b[siralama]
      }
      const cmp = av.localeCompare(bv, 'tr', { numeric: siralama === 'sicil_no' })
      return yon === 'asc' ? cmp : -cmp
    })
  }, [satirlar, turFiltre, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  return (
    <div className="space-y-4">
      <SayfaBasligi
        baslik="Öğrenim İşaret Tutarlılığı"
        aciklama="Unvan × öğrenim işaretleri ve YÖK bağlantısı olmayan kayıtlar (Faz 4). Otomatik düzeltme yok; inceleme listesidir. Düzenleme Öğrenim Bildirimi’nden."
      >
        <GeriDugmesi hedef="Rapor Yönetimi" href="/rapor" />
        <ExcelDugmesi disabled onClick={() => {}} />
        <PdfDugmesi onClick={listeYazdir} />
      </SayfaBasligi>

      <SaltOkunurBandi />

      <div className="flex flex-wrap gap-2 text-xs">
        {(Object.keys(OGRENIM_TUTARLILIK_ETIKET) as OgrenimTutarlilikTur[]).map(t => (
          <span key={t} className="inline-flex px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
            {OGRENIM_TUTARLILIK_ETIKET[t]}: <strong className="ml-1">{sayac[t] ?? 0}</strong>
          </span>
        ))}
      </div>

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Sicil, ad, unvan veya not ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <FiltrelenebilirTh
            secenekler={turSecenekleri}
            secili={turFiltre}
            onChange={v => {
              setTurFiltre(v)
              setSayfa(1)
            }}
            sirala={{ aktif: siralama === 'tur', yon, onClick: () => siralamaDegistir('tur') }}
          >
            Tür
          </FiltrelenebilirTh>
          <SiralanabilirTh aktif={siralama === 'sicil_no'} yon={yon} onClick={() => siralamaDegistir('sicil_no')}>
            Sicil
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Ad Soyad
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'unvan'} yon={yon} onClick={() => siralamaDegistir('unvan')}>
            Unvan
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'ogrenim_turu'} yon={yon} onClick={() => siralamaDegistir('ogrenim_turu')}>
            Öğrenim
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'yer'} yon={yon} onClick={() => siralamaDegistir('yer')}>
            Okul / Akademik Birim / Bölüm
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'aciklama'} yon={yon} onClick={() => siralamaDegistir('aciklama')}>
            Not
          </SiralanabilirTh>
          <th className="px-3 py-3 text-left font-semibold text-slate-700 w-24">İşlem</th>
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta colSpan={8} metin="İnceleme satırı yok." />
          ) : (
            sayfaSatirlari.map(s => (
              <tr key={`${s.tur}-${s.ogrenim_id}`} className="hover:bg-slate-50/80">
                <td className="px-3 py-2.5 text-xs text-slate-600 max-w-[11rem]">{OGRENIM_TUTARLILIK_ETIKET[s.tur]}</td>
                <td className="px-3 py-2.5 font-mono text-xs text-slate-700">{s.sicil_no}</td>
                <td className="px-3 py-2.5 font-medium text-slate-800">{s.ad_soyad}</td>
                <td className="px-3 py-2.5 text-slate-700">{s.unvan}</td>
                <td className="px-3 py-2.5 text-slate-700">{s.ogrenim_turu}</td>
                <td className="px-3 py-2.5 text-slate-600 whitespace-normal break-words max-w-xs">{s.yer}</td>
                <td className="px-3 py-2.5 text-xs text-slate-500 max-w-[14rem]">{s.aciklama}</td>
                <td className="px-3 py-2.5">
                  <Link
                    href={`/bildirim/ogrenim/${s.ogrenim_id}/duzenle`}
                    target="_blank"
                    className="text-xs font-medium text-slate-800 underline"
                  >
                    Düzenle
                  </Link>
                </td>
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
    </div>
  )
}