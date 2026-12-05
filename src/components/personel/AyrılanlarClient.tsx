'use client'

import { useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import {
  AlanEtiketi,
  AramaKutusu,
  BosListeCta,
  DurumBandi,
  ExcelDugmesi,
  FiltrelenebilirTh,
  FormAltCubugu,
  GeriDugmesi,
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
  Th,
  YazdirDugmesi,
} from '@/components/ui/ListeSayfasi'
import { personelDetayHref } from '@/lib/personel-link'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

interface AyrılanSatır {
  sicil_no: string
  public_id: string | null
  ad_soyad: string
  statu: string | null
  kadro_unvani: string | null
  gorev_mudurlugu: string | null
  ayrilis_tarihi: string | null
  ayrilis_nedeni: string | null
}

interface Props {
  ayrilanlar: AyrılanSatır[]
  onAktifEt?: (fd: FormData) => Promise<{ hata?: string }>
}

type SiralamaAnahtar = 'ad_soyad' | 'sicil_no' | 'ayrilis_tarihi'

function tarihGoster(t: string | null) {
  if (!t) return '—'
  return new Date(t).toLocaleDateString('tr-TR')
}

export default function AyrılanlarClient({ ayrilanlar, onAktifEt }: Props) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [mudFiltre, setMudFiltre] = useState<string[]>([])
  const [statuFiltre, setStatuFiltre] = useState<string[]>([])
  const [yilFiltre, setYilFiltre] = useState<string[]>([])
  const [secili, setSecili] = useState<AyrılanSatır | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const formRef = useRef<HTMLFormElement>(null)

  useListeOtomatikYenile(router, { duraklat: secili != null })

  const mudurluler = useMemo(
    () =>
      [...new Set(ayrilanlar.map(a => a.gorev_mudurlugu?.trim() || 'Belirtilmemiş'))].sort((a, b) =>
        a.localeCompare(b, 'tr'),
      ),
    [ayrilanlar],
  )

  const statuler = useMemo(
    () =>
      [...new Set(ayrilanlar.map(a => a.statu?.trim() || '—'))].sort((a, b) => a.localeCompare(b, 'tr')),
    [ayrilanlar],
  )

  const yillar = useMemo(() => {
    const s = new Set(ayrilanlar.map(a => a.ayrilis_tarihi?.substring(0, 4)).filter(Boolean) as string[])
    return [...s].sort((a, b) => b.localeCompare(a))
  }, [ayrilanlar])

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
    const list = ayrilanlar.filter(a => {
      const mud = a.gorev_mudurlugu?.trim() || 'Belirtilmemiş'
      const statu = a.statu?.trim() || '—'
      const yil = a.ayrilis_tarihi?.substring(0, 4) ?? '—'
      if (mudFiltre.length && !mudFiltre.includes(mud)) return false
      if (statuFiltre.length && !statuFiltre.includes(statu)) return false
      if (yilFiltre.length && !yilFiltre.includes(yil)) return false
      if (!q) return true
      return (
        a.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        a.sicil_no.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'sicil_no') {
        cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      } else if (siralama === 'ayrilis_tarihi') {
        cmp = String(a.ayrilis_tarihi ?? '').localeCompare(String(b.ayrilis_tarihi ?? ''))
      } else {
        cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      }
      return yon === 'asc' ? cmp : -cmp
    })
  }, [ayrilanlar, arama, mudFiltre, statuFiltre, yilFiltre, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      'ayrilanlar',
      ['Sicil No', 'Ad Soyad', 'Statü', 'Unvan', 'Müdürlük', 'Ayrılış Tarihi', 'Ayrılış Nedeni'],
      filtreli.map(a => [
        a.sicil_no,
        a.ad_soyad,
        a.statu ?? '',
        a.kadro_unvani ?? '',
        a.gorev_mudurlugu ?? '',
        tarihGoster(a.ayrilis_tarihi),
        a.ayrilis_nedeni ?? '',
      ]),
    )
  }

  function aktifEtKaydet(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!secili || !onAktifEt) return
    setHata(null)
    const fd = new FormData(e.currentTarget)
    fd.set('sicil_no', secili.sicil_no)
    startTransition(async () => {
      const res = await onAktifEt(fd)
      if (res.hata) setHata(res.hata)
      else {
        setSecili(null)
        router.refresh()
      }
    })
  }

  const colSpan = onAktifEt ? 9 : 8
  const filtreAktif = mudFiltre.length > 0 || statuFiltre.length > 0 || yilFiltre.length > 0

  return (
    <div>
      <SayfaBasligi
        baslik="Ayrılanlar"
        aciklama={`Kurumdan ayrılan personel. Toplam ${ayrilanlar.length} kayıt.`}
      >
        <GeriDugmesi hedef="Çalışanlar" href="/personel" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YazdirDugmesi onClick={listeYazdir} />
      </SayfaBasligi>

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Ad veya sicil ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh aktif={siralama === 'sicil_no'} yon={yon} onClick={() => siralamaDegistir('sicil_no')}>
            Sicil No
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Ad Soyad
          </SiralanabilirTh>
          <FiltrelenebilirTh
            secenekler={statuler}
            secili={statuFiltre}
            onChange={v => {
              setStatuFiltre(v)
              setSayfa(1)
            }}
          >
            Statü
          </FiltrelenebilirTh>
          <Th>Unvan</Th>
          <FiltrelenebilirTh
            secenekler={mudurluler}
            secili={mudFiltre}
            onChange={v => {
              setMudFiltre(v)
              setSayfa(1)
            }}
          >
            Müdürlük
          </FiltrelenebilirTh>
          <FiltrelenebilirTh
            hiza="center"
            className="w-32"
            secenekler={yillar}
            secili={yilFiltre}
            onChange={v => {
              setYilFiltre(v)
              setSayfa(1)
            }}
            sirala={{
              aktif: siralama === 'ayrilis_tarihi',
              yon,
              onClick: () => siralamaDegistir('ayrilis_tarihi'),
            }}
          >
            Ayrılış Tarihi
          </FiltrelenebilirTh>
          <Th>Ayrılış Nedeni</Th>
          {onAktifEt ? <IslemlerTh /> : null}
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta
              colSpan={colSpan}
              metin={
                arama.trim() || filtreAktif
                  ? 'Filtre kriterlerine uygun kayıt bulunamadı.'
                  : 'Ayrılan personel kaydı yok.'
              }
            />
          ) : (
            sayfaSatirlari.map((a, i) => (
              <tr
                key={a.sicil_no}
                className="hover:bg-slate-50 transition-colors cursor-pointer"
                onClick={() => router.push(personelDetayHref(a, { kaynak: 'ayrilanlar' }))}
              >
                <td className="px-4 py-3 text-center text-xs text-slate-400 tabular-nums">
                  {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-500">{a.sicil_no}</td>
                <td className="px-4 py-3 font-medium text-slate-800">{a.ad_soyad}</td>
                <td className="px-4 py-3">
                  {a.statu ? (
                    <span className="inline-flex px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-xs font-medium">
                      {a.statu}
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="px-4 py-3 text-slate-600 text-xs">{a.kadro_unvani ?? '—'}</td>
                <td className="px-4 py-3 text-slate-600 text-xs">{a.gorev_mudurlugu ?? '—'}</td>
                <td className="px-4 py-3 text-center">
                  {a.ayrilis_tarihi ? (
                    <span className="inline-flex px-2.5 py-1 bg-red-50 text-red-700 rounded-full text-xs font-medium">
                      {tarihGoster(a.ayrilis_tarihi)}
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">{a.ayrilis_nedeni ?? '—'}</td>
                {onAktifEt ? (
                  <IslemlerHucresi
                    gecmis={{ sayi: 0, onClick: () => undefined }}
                    detay={{
                      href: personelDetayHref(a, { kaynak: 'ayrilanlar' }),
                      title: 'Personel detayı',
                      yeniSekme: true,
                    }}
                    ek={
                      <button
                        type="button"
                        onClick={() => {
                          setSecili(a)
                          setHata(null)
                        }}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-green-600 hover:bg-green-50 transition-colors"
                        title="Aktif Et"
                      >
                        <span className="text-xs font-bold">✓</span>
                      </button>
                    }
                  />
                ) : null}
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

      <Modal open={secili != null && !!onAktifEt} onClose={() => !isPending && setSecili(null)} title="Personeli Aktif Et" size="sm">
        {secili && onAktifEt ? (
          <form ref={formRef} onSubmit={aktifEtKaydet}
            className="space-y-4"
          >
            <p className="text-sm text-slate-600">
              {secili.ad_soyad} ({secili.sicil_no})
            </p>
            <div>
              <AlanEtiketi zorunlu>Kuruma Giriş Tarihi</AlanEtiketi>
              <input
                name="giris_tarihi"
                type="date"
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
              />
            </div>
            <div>
              <AlanEtiketi>Giriş Nedeni</AlanEtiketi>
              <input
                name="neden"
                type="text"
                placeholder="Atama, nakil vb."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
              />
            </div>
            {hata ? <DurumBandi tur="hata">{hata}</DurumBandi> : null}
            <FormAltCubugu
              vazgec={{
                onClick: () => {
                  if (!isPending) {
                    setSecili(null)
                    setHata(null)
                  }
                },
              }}
              kaydet={() => formRef.current?.requestSubmit()}
              kaydetEtiket={isPending ? 'Kaydediliyor…' : 'Aktif Et'}
              kaydediliyor={isPending}
            />
          </form>
        ) : null}
      </Modal>
    </div>
  )
}