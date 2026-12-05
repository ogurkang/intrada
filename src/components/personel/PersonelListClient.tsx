'use client'

import { useState, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import type { Tables } from '@/types/database'
import { personelDetayHref } from '@/lib/personel-link'
import { trNormalize } from '@/lib/turkce-search'
import {
  AramaKutusu,
  BosListeCta,
  ExcelDugmesi,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  PdfDugmesi,
  SayfaBasligi,
  Sayfalama,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  YazdirDugmesi,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

type Satir = Pick<Tables<'calisan'>, 'sicil_no' | 'public_id' | 'ad_soyad' | 'tckn' | 'dogum_tarihi'>

interface Props {
  data: Satir[]
}

type SortSutun = 'sicil_no' | 'ad_soyad' | 'tckn' | 'dogum_tarihi'

function tarihFormatla(t: string | null) {
  if (!t) return '—'
  return new Date(t).toLocaleDateString('tr-TR')
}

function tarihSiralaDegeri(t: string | null): number {
  if (!t) return Number.NaN
  const ts = Date.parse(t)
  return Number.isFinite(ts) ? ts : Number.NaN
}

/** Rakam ve metin parçalarına bölerek doğal sıralama yapar (1 < 2 < 10 < 20). */
function naturalCompare(a: string, b: string): number {
  const re = /(\d+)|(\D+)/g
  const ap = a.match(re) ?? []
  const bp = b.match(re) ?? []
  for (let i = 0; i < Math.max(ap.length, bp.length); i++) {
    const x = ap[i] ?? ''
    const y = bp[i] ?? ''
    if (x === y) continue
    const nx = parseInt(x, 10)
    const ny = parseInt(y, 10)
    if (!isNaN(nx) && !isNaN(ny)) return nx - ny
    return x.localeCompare(y, 'tr')
  }
  return 0
}

function personelSirala(liste: Satir[], sutun: SortSutun, yon: SiralamaYon): Satir[] {
  return [...liste].sort((a, b) => {
    let fark = 0
    if (sutun === 'dogum_tarihi') {
      const ta = tarihSiralaDegeri(a.dogum_tarihi)
      const tb = tarihSiralaDegeri(b.dogum_tarihi)
      const aGecerli = Number.isFinite(ta)
      const bGecerli = Number.isFinite(tb)
      if (aGecerli && bGecerli) fark = ta - tb
      else if (aGecerli !== bGecerli) fark = aGecerli ? -1 : 1
    } else {
      fark = naturalCompare(String(a[sutun] ?? ''), String(b[sutun] ?? ''))
    }
    return yon === 'asc' ? fark : -fark
  })
}

export default function PersonelListClient({ data }: Props) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [sortSutun, setSortSutun] = useState<SortSutun>('sicil_no')
  const [sortYon, setSortYon] = useState<SiralamaYon>('asc')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)

  useListeOtomatikYenile(router, { duraklat: gecmisRefId != null })

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (e.data === 'refresh') router.refresh()
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [router])

  const filtreli = useMemo(() => {
    const q = trNormalize(arama)
    if (!q) return data
    return data.filter(
      p =>
        trNormalize(p.sicil_no).includes(q) ||
        trNormalize(p.ad_soyad).includes(q) ||
        (p.tckn?.includes(q) ?? false),
    )
  }, [data, arama])

  const siraliFiltreli = useMemo(
    () => personelSirala(filtreli, sortSutun, sortYon),
    [filtreli, sortSutun, sortYon],
  )

  const toplamSayfa = Math.max(1, Math.ceil(siraliFiltreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfadaki = siraliFiltreli.slice(
    (guvenliSayfa - 1) * sayfaBoyutu,
    guvenliSayfa * sayfaBoyutu,
  )

  function siralamaDegistir(sutun: SortSutun) {
    if (sortSutun === sutun) setSortYon(y => (y === 'asc' ? 'desc' : 'asc'))
    else {
      setSortSutun(sutun)
      setSortYon('asc')
    }
    setSayfa(1)
  }

  function excelIndir() {
    listeCsvIndir(
      'calisanlar',
      ['Sicil No', 'Adı Soyadı', 'TCKN', 'Doğum Tarihi'],
      siraliFiltreli.map(p => [
        p.sicil_no,
        p.ad_soyad,
        p.tckn ?? '',
        tarihFormatla(p.dogum_tarihi),
      ]),
    )
  }

  return (
    <div>
      <SayfaBasligi baslik="Çalışanlar" aciklama={`${data.length} kayıt`}>
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YazdirDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi etiket="Yeni Personel" href="/personel/yeni" yeniSekme />
      </SayfaBasligi>

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Ad, sicil no veya TCKN ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh
            className="w-28"
            aktif={sortSutun === 'sicil_no'}
            yon={sortYon}
            onClick={() => siralamaDegistir('sicil_no')}
          >
            Sicil No
          </SiralanabilirTh>
          <SiralanabilirTh aktif={sortSutun === 'ad_soyad'} yon={sortYon} onClick={() => siralamaDegistir('ad_soyad')}>
            Adı Soyadı
          </SiralanabilirTh>
          <SiralanabilirTh
            className="w-36"
            aktif={sortSutun === 'tckn'}
            yon={sortYon}
            onClick={() => siralamaDegistir('tckn')}
          >
            TCKN
          </SiralanabilirTh>
          <SiralanabilirTh
            className="w-32"
            hiza="center"
            aktif={sortSutun === 'dogum_tarihi'}
            yon={sortYon}
            onClick={() => siralamaDegistir('dogum_tarihi')}
          >
            Doğum Tarihi
          </SiralanabilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {siraliFiltreli.length === 0 ? (
            <BosListeCta
              colSpan={6}
              metin={arama ? `"${arama}" için sonuç bulunamadı.` : 'Henüz personel kaydı yok.'}
              dugme={<YeniKayitDugmesi etiket="Yeni Personel" href="/personel/yeni" yeniSekme />}
            />
          ) : (
            sayfadaki.map((p, i) => {
              const refId = p.sicil_no
              const detayHref = personelDetayHref(p)
              return (
                <tr key={p.sicil_no} className="hover:bg-blue-50 transition-colors">
                  <td className="px-4 py-3 text-center text-xs text-slate-400 tabular-nums">
                    {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{p.sicil_no}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{p.ad_soyad}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{p.tckn ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-600 text-center">{tarihFormatla(p.dogum_tarihi)}</td>
                  <IslemlerHucresi
                    gecmis={{
                      sayi: 0,
                      onClick: () => setGecmisRefId(refId),
                      title: 'İşlem geçmişi',
                    }}
                    detay={{ href: detayHref, title: 'Personel kartı' }}
                  />
                </tr>
              )
            })
          )}
        </tbody>
      </ListeKarti>

      {siraliFiltreli.length > 0 ? (
        <Sayfalama
          sayfa={guvenliSayfa}
          toplamSayfa={toplamSayfa}
          sayfaBoyutu={sayfaBoyutu}
          toplamKayit={siraliFiltreli.length}
          onSayfa={setSayfa}
          onBoyut={n => {
            setSayfaBoyutu(n)
            setSayfa(1)
          }}
        />
      ) : null}

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={[]}
        baslik="Çalışan Kaydı Geçmişi"
        diffSatirlari={() => []}
        degerGoster={(_alan, deger) => String(deger ?? '—')}
      />

      <p className="mt-6 text-sm text-slate-500">
        Görev bilgileri personel kartında <strong className="text-slate-700">Kişisel Bilgiler</strong> sekmesinde;
        düzenleme için karttaki <strong className="text-slate-700">Değiştir</strong> ile açılan formu kullanın.
      </p>
    </div>
  )
}