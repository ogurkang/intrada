'use client'

import { Suspense, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import {
  AlanEtiketi,
  AramaKutusu,
  BosListeCta,
  DurumBandi,
  ExcelDugmesi,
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
  YazdirDugmesi,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import {
  adabelGorevEkle,
  adabelGorevGuncelle,
  adabelGorevToggleAktif,
} from '@/app/(dashboard)/adabel/tanimlar/gorev/actions'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import {
  tanimGenericAuditDegerGoster,
  tanimGenericAuditDiffSatirlari,
} from '@/lib/tanim-generic-audit'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export type AdabelGorevSatir = {
  id: number
  isim: string
  aktif: boolean
}

type Props = {
  data: AdabelGorevSatir[]
}

type SiralamaAnahtar = 'isim' | 'durum'

export default function AdabelGorevTanimClient(props: Props) {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500 py-8">Yükleniyor…</div>}>
      <AdabelGorevTanimClientIc {...props} />
    </Suspense>
  )
}

function AdabelGorevTanimClientIc({ data }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const formRef = useRef<HTMLFormElement>(null)
  const [sunucuHata, setSunucuHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('isim')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  const yeniMod = searchParams.get('yeni') === '1'
  const duzenleId = searchParams.get('duzenle')
  const secili = useMemo(() => {
    if (!duzenleId) return null
    return data.find(d => String(d.id) === duzenleId) ?? null
  }, [data, duzenleId])
  const modalAcik = yeniMod || secili != null

  useListeOtomatikYenile(router, { duraklat: modalAcik || gecmisRefId != null })

  const yeniHref = `${pathname}?yeni=1`
  const auditEtiketler = useMemo(() => ({ isim: 'Görev Adı', aktif: 'Durum' }), [])
  const auditDiffSatirlari = useMemo(
    () => tanimGenericAuditDiffSatirlari(auditEtiketler),
    [auditEtiketler],
  )

  function kapat() {
    setSunucuHata(null)
    router.replace(pathname)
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
    let list = data
    if (q) list = list.filter(r => r.isim.toLocaleLowerCase('tr-TR').includes(q))
    return [...list].sort((a, b) => {
      const cmp =
        siralama === 'durum'
          ? Number(b.aktif) - Number(a.aktif)
          : a.isim.localeCompare(b.isim, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [data, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      'adabel-gorev-tanimlari',
      ['Görev Adı', 'Durum'],
      filtreli.map(r => [r.isim, r.aktif ? 'Aktif' : 'Pasif']),
    )
  }

  function toggle(item: AdabelGorevSatir) {
    setSunucuHata(null)
    startTransition(async () => {
      const res = await adabelGorevToggleAktif(item.id, item.aktif)
      if (res.hata) setSunucuHata(res.hata)
      else router.refresh()
    })
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSunucuHata(null)
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const res = secili ? await adabelGorevGuncelle(secili.id, fd) : await adabelGorevEkle(fd)
      if (res.hata) setSunucuHata(res.hata)
      else {
        kapat()
        router.refresh()
      }
    })
  }

  return (
    <div>
      <SayfaBasligi
        baslik="Görev Tanımları"
        aciklama={`ADABEL Personeli kartındaki «Görevi» alanı. Toplam ${data.length} kayıt.`}
      >
        <GeriDugmesi hedef="ADABEL Personeli" href="/firma-calisanlar" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YazdirDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi etiket="Görev Ekle" href={yeniHref} yeniSekme />
        <Link
          href="/adabel/tanimlar/gorev/ekle"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 text-slate-700 bg-white hover:bg-slate-50"
        >
          Toplu Ekle
        </Link>
      </SayfaBasligi>

      {sunucuHata && !modalAcik ? (
        <DurumBandi tur="hata" onKapat={() => setSunucuHata(null)}>
          {sunucuHata}
        </DurumBandi>
      ) : null}

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Görev adı ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh aktif={siralama === 'isim'} yon={yon} onClick={() => siralamaDegistir('isim')}>
            Görev Adı
          </SiralanabilirTh>
          <SiralanabilirTh
            hiza="center"
            className="w-28"
            aktif={siralama === 'durum'}
            yon={yon}
            onClick={() => siralamaDegistir('durum')}
          >
            Durum
          </SiralanabilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta
              colSpan={4}
              metin={arama.trim() ? 'Aramaya uyan kayıt yok.' : 'Henüz kayıt yok.'}
              dugme={<YeniKayitDugmesi etiket="Görev Ekle" href={yeniHref} yeniSekme />}
            />
          ) : (
            sayfaSatirlari.map((item, i) => (
              <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3 text-slate-500 tabular-nums">{(guvenliSayfa - 1) * sayfaBoyutu + i + 1}</td>
                <td className="px-4 py-3 font-medium text-slate-800">{item.isim}</td>
                <td className="px-4 py-3 text-center">
                  <button
                    type="button"
                    onClick={() => toggle(item)}
                    disabled={isPending}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 ${
                      item.aktif
                        ? 'bg-green-100 text-green-700 hover:bg-green-200'
                        : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${item.aktif ? 'bg-green-500' : 'bg-slate-400'}`} />
                    {item.aktif ? 'Aktif' : 'Pasif'}
                  </button>
                </td>
                <IslemlerHucresi
                  gecmis={{ sayi: 0, onClick: () => setGecmisRefId(String(item.id)) }}
                  duzenle={{ href: `${pathname}?duzenle=${item.id}`, title: 'Düzenle', yeniSekme: true }}
                />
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

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={[]}
        baslik="Görev Tanımları — işlem geçmişi"
        diffSatirlari={auditDiffSatirlari}
        degerGoster={tanimGenericAuditDegerGoster}
      />

      <Modal
        open={modalAcik}
        onClose={kapat}
        title={secili ? 'Görev Adını Düzenle' : 'Yeni Görev Ekle'}
        size="sm"
      >
        <form key={secili?.id ?? 'yeni'} ref={formRef} onSubmit={handleSubmit} className="space-y-4">
          <div>
            <AlanEtiketi zorunlu>Görev Adı</AlanEtiketi>
            <input
              name="isim"
              type="text"
              required
              defaultValue={secili?.isim ?? ''}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
              placeholder="Görev adı girin"
            />
          </div>
          {sunucuHata ? <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{sunucuHata}</p> : null}
          <FormAltCubugu
            vazgec={{ onClick: kapat }}
            kaydet={() => formRef.current?.requestSubmit()}
            kaydetEtiket={isPending ? 'Kaydediliyor…' : secili ? 'Güncelle' : 'Kaydet'}
            kaydediliyor={isPending}
          />
        </form>
      </Modal>
    </div>
  )
}