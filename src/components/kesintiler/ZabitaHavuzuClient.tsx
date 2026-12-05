'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { ZabitaHavuzSatir } from '@/lib/ayy-zabita-havuz'
import { ayyZabitaHavuzuTopluKaydet } from '@/app/(dashboard)/kesintiler/zabita-havuz-actions'
import {
  AramaKutusu,
  BosListeCta,
  DurumBandi,
  ExcelDugmesi,
  FormAltCubugu,
  GeriDugmesi,
  ListeBaslikSatiri,
  ListeKarti,
  PdfDugmesi,
  SayfaBasligi,
  Sayfalama,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  Th,
  YazdirDugmesi,
} from '@/components/ui/ListeSayfasi'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

interface Props {
  satirlar: ZabitaHavuzSatir[]
  closeAfterSave?: boolean
}

type SiralamaAnahtar = 'sicil_no' | 'ad_soyad' | 'kural'

export default function ZabitaHavuzuClient({ satirlar: baslangic, closeAfterSave = false }: Props) {
  const router = useRouter()
  const [satirlar, setSatirlar] = useState(baslangic)
  const [kaydedildi, setKaydedildi] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  useListeOtomatikYenile(router, { duraklat: isPending })

  useEffect(() => {
    setSatirlar(baslangic)
  }, [baslangic])

  const aciklama = closeAfterSave
    ? 'Varsayılan: zabıta kesinti kuralları (takvim günü, 30 gün tabanı). Havuzdan çıkardığınız siciller diğer memurlar gibi normal kesinti (çalışma günü, dönem YG−IZ) ile hesaplanır. Kaydet sonrası bu sekme kapanır.'
    : 'Varsayılan: zabıta kesinti kuralları (takvim günü, 30 gün tabanı). Havuzdan çıkardığınız siciller diğer memurlar gibi normal kesinti (çalışma günü, dönem YG−IZ) ile hesaplanır.'

  function guncelle(sicil_no: string, zabitaKesintiAktif: boolean) {
    setKaydedildi(false)
    setHata(null)
    setSatirlar(prev => prev.map(r => (r.sicil_no === sicil_no ? { ...r, zabitaKesintiAktif } : r)))
  }

  function toggle(r: ZabitaHavuzSatir) {
    guncelle(r.sicil_no, !r.zabitaKesintiAktif)
  }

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
    const list = satirlar.filter(r => {
      if (!q) return true
      const kural = r.zabitaKesintiAktif ? 'zabıta' : 'normal'
      return (
        r.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        r.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        kural.includes(q)
      )
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'sicil_no') cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      else if (siralama === 'kural') cmp = Number(b.zabitaKesintiAktif) - Number(a.zabitaKesintiAktif)
      else cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [satirlar, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      'zabita-havuzu-ayy',
      ['Sicil', 'Ad Soyad', 'Kural'],
      filtreli.map(r => [r.sicil_no, r.ad_soyad, r.zabitaKesintiAktif ? 'Zabıta' : 'Normal']),
    )
  }

  function kaydet() {
    const normalSiciller = satirlar.filter(r => !r.zabitaKesintiAktif).map(r => r.sicil_no)
    setHata(null)
    setKaydedildi(false)
    startTransition(async () => {
      const res = await ayyZabitaHavuzuTopluKaydet(normalSiciller)
      if (res.hata) {
        setHata(res.hata)
        return
      }
      setKaydedildi(true)
      if (closeAfterSave) {
        window.close()
        return
      }
      router.refresh()
    })
  }

  const bosMetin = arama.trim()
    ? 'Aramaya uyan personel yok.'
    : 'Aktif kadroda Zabıta Müdürlüğü / zabıta unvanı eşleşen personel bulunamadı.'

  return (
    <div className="space-y-4">
      <SayfaBasligi baslik="Zabıta Havuzu (AYY)" aciklama={aciklama}>
        <GeriDugmesi hedef="Kesintiler" href="/kesintiler" />
        <ExcelDugmesi onClick={excelIndir} disabled={satirlar.length === 0} />
        <PdfDugmesi onClick={listeYazdir} disabled={satirlar.length === 0} />
        <YazdirDugmesi onClick={listeYazdir} disabled={satirlar.length === 0} />
      </SayfaBasligi>

      {hata ? (
        <DurumBandi tur="hata" onKapat={() => setHata(null)}>
          {hata}
        </DurumBandi>
      ) : null}
      {kaydedildi && !closeAfterSave ? (
        <DurumBandi tur="basari" onKapat={() => setKaydedildi(false)}>
          Kayıtlar güncellendi.
        </DurumBandi>
      ) : null}

      {satirlar.length === 0 ? (
        <ListeKarti>
          <ListeBaslikSatiri>
            <SiraNoTh />
            <Th className="w-28">Sicil</Th>
            <Th>Ad Soyad</Th>
            <Th hiza="center" className="w-28">
              Kural
            </Th>
            <Th className="w-52">İşlem</Th>
          </ListeBaslikSatiri>
          <tbody>
            <BosListeCta colSpan={5} metin={bosMetin} />
          </tbody>
        </ListeKarti>
      ) : (
        <>
          <AramaKutusu
            value={arama}
            onChange={v => {
              setArama(v)
              setSayfa(1)
            }}
            placeholder="Sicil, ad soyad veya kural ara…"
          />

          <ListeKarti>
            <ListeBaslikSatiri>
              <SiraNoTh />
              <SiralanabilirTh
                className="w-28"
                aktif={siralama === 'sicil_no'}
                yon={yon}
                onClick={() => siralamaDegistir('sicil_no')}
              >
                Sicil
              </SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
                Ad Soyad
              </SiralanabilirTh>
              <SiralanabilirTh
                hiza="center"
                className="w-28"
                aktif={siralama === 'kural'}
                yon={yon}
                onClick={() => siralamaDegistir('kural')}
              >
                Kural
              </SiralanabilirTh>
              <Th className="w-52">İşlem</Th>
            </ListeBaslikSatiri>
            <tbody className="divide-y divide-slate-100">
              {sayfaSatirlari.length === 0 ? (
                <BosListeCta colSpan={5} metin={bosMetin} />
              ) : (
                sayfaSatirlari.map((r, i) => (
                  <tr key={r.sicil_no} className="hover:bg-slate-50 transition-colors">
                    <td className="px-3 py-2.5 text-center tabular-nums text-slate-600">
                      {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-slate-700">{r.sicil_no}</td>
                    <td className="px-3 py-2.5 text-slate-800">{r.ad_soyad}</td>
                    <td className="px-3 py-2.5 text-center">
                      {r.zabitaKesintiAktif ? (
                        <span className="text-xs font-medium text-violet-700 bg-violet-100 px-2 py-0.5 rounded">
                          Zabıta
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                          Normal
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => toggle(r)}
                        className="text-xs font-medium text-slate-700 underline-offset-2 hover:underline disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
                      >
                        {r.zabitaKesintiAktif ? 'Havuzdan çıkar (normal kesinti)' : 'Zabıta kesintisine geri al'}
                      </button>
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

          <p className="text-xs text-slate-500">Değişiklikleri uygulamak için kaydedin.</p>

          <FormAltCubugu
            vazgec={
              closeAfterSave
                ? { onClick: () => window.close() }
                : { href: '/kesintiler' }
            }
            kaydet={kaydet}
            kaydetEtiket="Kaydet"
            kaydediliyor={isPending}
          />
        </>
      )}
    </div>
  )
}