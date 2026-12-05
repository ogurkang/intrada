'use client'

import type { InputHTMLAttributes } from 'react'
import { useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import {
  AlanEtiketi,
  AramaKutusu,
  BosListeCta,
  DurumBandi,
  ExcelDugmesi,
  FormAltCubugu,
  FiltrelenebilirTh,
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
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { disDenetciGuncelle, disDenetciOlustur } from './actions'
import { DIS_DENETCI_SIFRE_MAX, DIS_DENETCI_SIFRE_MIN, disDenetciSifreHataMetni } from '@/lib/dis-denetci-sifre'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

type Denetci = {
  id: string
  kullanici_adi: string | null
  ad_soyad: string | null
  kurum_adi: string | null
  e_posta: string | null
  hesap_aktif: boolean
  updated_at: string
}

type SiralamaAnahtar = 'kullanici_adi' | 'ad_soyad' | 'kurum_adi' | 'durum'

export default function DisDenetcilerClient({ denetciler }: { denetciler: Denetci[] }) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const duzenleRef = useRef<HTMLFormElement>(null)
  const [isPending, startTransition] = useTransition()
  const [ekleAcik, setEkleAcik] = useState(false)
  const [duzenlenen, setDuzenlenen] = useState<Denetci | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [arama, setArama] = useState('')
  const [durumFiltre, setDurumFiltre] = useState<string[]>([])
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  const modalAcik = ekleAcik || duzenlenen != null
  useListeOtomatikYenile(router, { duraklat: modalAcik })

  function gonder(form: HTMLFormElement, islem: (fd: FormData) => Promise<{ hata?: string }>, basarili: () => void) {
    setHata(null)
    startTransition(async () => {
      const sonuc = await islem(new FormData(form))
      if (sonuc.hata) return setHata(sonuc.hata)
      basarili()
      router.refresh()
    })
  }

  const durumSecenekleri = useMemo(() => ['Aktif', 'Pasif'], [])

  function siralamaDegistir(anahtar: SiralamaAnahtar) {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon('asc')
    }
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    let list = [...denetciler]
    if (durumFiltre.length) {
      list = list.filter(d => durumFiltre.includes(d.hesap_aktif ? 'Aktif' : 'Pasif'))
    }
    if (q) {
      list = list.filter(
        d =>
          (d.kullanici_adi ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
          (d.ad_soyad ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
          (d.kurum_adi ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
          (d.e_posta ?? '').toLocaleLowerCase('tr-TR').includes(q),
      )
    }
    return list.sort((a, b) => {
      let cmp = 0
      if (siralama === 'durum') {
        cmp = Number(b.hesap_aktif) - Number(a.hesap_aktif)
      } else if (siralama === 'kullanici_adi') {
        cmp = (a.kullanici_adi ?? '').localeCompare(b.kullanici_adi ?? '', 'tr')
      } else if (siralama === 'kurum_adi') {
        cmp = (a.kurum_adi ?? '').localeCompare(b.kurum_adi ?? '', 'tr')
      } else {
        cmp = (a.ad_soyad ?? '').localeCompare(b.ad_soyad ?? '', 'tr')
      }
      return yon === 'asc' ? cmp : -cmp
    })
  }, [denetciler, arama, durumFiltre, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      'dis-denetciler',
      ['Kullanıcı Adı', 'Ad Soyad', 'Kurum', 'E-posta', 'Durum'],
      filtreli.map(d => [
        d.kullanici_adi ?? '',
        d.ad_soyad ?? '',
        d.kurum_adi ?? '',
        d.e_posta ?? '',
        d.hesap_aktif ? 'Aktif' : 'Pasif',
      ]),
    )
  }

  return (
    <div className="space-y-4">
      <SayfaBasligi
        baslik="Dış Denetçiler"
        aciklama="Yalnızca Denetim Yönetimi’ni görüntüleyen kurum dışı hesaplar."
      >
        <GeriDugmesi hedef="Çalışan Yetkilendirme" href="/yetkilendirme" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi etiket="Dış Denetçi Ekle" onClick={() => { setHata(null); setEkleAcik(true) }} />
      </SayfaBasligi>

      {hata && !modalAcik ? <DurumBandi tur="hata">{hata}</DurumBandi> : null}

      <AramaKutusu value={arama} onChange={v => { setArama(v); setSayfa(1) }} placeholder="Kullanıcı, ad, kurum veya e-posta ara…" />

      <ListeKarti>
        <table className="min-w-full text-sm">
          <ListeBaslikSatiri>
            <SiraNoTh />
            <SiralanabilirTh aktif={siralama === 'kullanici_adi'} yon={yon} onClick={() => siralamaDegistir('kullanici_adi')}>
              Kullanıcı Adı
            </SiralanabilirTh>
            <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
              Ad Soyad
            </SiralanabilirTh>
            <SiralanabilirTh aktif={siralama === 'kurum_adi'} yon={yon} onClick={() => siralamaDegistir('kurum_adi')}>
              Kurum
            </SiralanabilirTh>
            <Th>E-posta</Th>
            <FiltrelenebilirTh
              secenekler={durumSecenekleri}
              secili={durumFiltre}
              onChange={v => { setDurumFiltre(v); setSayfa(1) }}
              sirala={{ aktif: siralama === 'durum', yon, onClick: () => siralamaDegistir('durum') }}
            >
              Durum
            </FiltrelenebilirTh>
            <IslemlerTh />
          </ListeBaslikSatiri>
          <tbody>
            {sayfaSatirlari.length === 0 ? (
              <BosListeCta
                colSpan={7}
                metin="Henüz dış denetçi eklenmedi."
                dugme={<YeniKayitDugmesi etiket="Dış Denetçi Ekle" onClick={() => { setHata(null); setEkleAcik(true) }} />}
              />
            ) : (
              sayfaSatirlari.map((d, i) => (
                <tr key={d.id} className="border-t border-slate-100">
                  <td className="px-4 py-3 text-center text-slate-500">{(guvenliSayfa - 1) * sayfaBoyutu + i + 1}</td>
                  <td className="px-4 py-3 font-semibold text-slate-800">{d.kullanici_adi}</td>
                  <td className="px-4 py-3">{d.ad_soyad}</td>
                  <td className="px-4 py-3">{d.kurum_adi}</td>
                  <td className="px-4 py-3">{d.e_posta ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-1 text-xs font-medium ${d.hesap_aktif ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      {d.hesap_aktif ? 'Aktif' : 'Pasif'}
                    </span>
                  </td>
                  <IslemlerHucresi duzenle={{ onClick: () => { setHata(null); setDuzenlenen(d) }, title: 'Düzenle' }} />
                </tr>
              ))
            )}
          </tbody>
        </table>
      </ListeKarti>

      <Sayfalama
        sayfa={guvenliSayfa}
        toplamSayfa={toplamSayfa}
        sayfaBoyutu={sayfaBoyutu}
        toplamKayit={filtreli.length}
        onSayfa={setSayfa}
        onBoyut={v => { setSayfaBoyutu(v); setSayfa(1) }}
      />

      <Modal open={ekleAcik} onClose={() => setEkleAcik(false)} title="Dış Denetçi Ekle">
        <form ref={formRef} className="space-y-4" onSubmit={e => { e.preventDefault(); gonder(e.currentTarget, disDenetciOlustur, () => { setEkleAcik(false); formRef.current?.reset() }) }}>
          <Alan name="kullanici_adi" label="Kullanıcı Adı" required placeholder="MISAFIR2" />
          <Alan name="ad_soyad" label="Ad Soyad" required />
          <Alan name="kurum_adi" label="Kurum Adı" required placeholder="Sayıştay" />
          <Alan name="e_posta" label="E-posta (opsiyonel)" type="email" />
          <Alan name="sifre" label="İlk Şifre" type="password" required minLength={DIS_DENETCI_SIFRE_MIN} maxLength={DIS_DENETCI_SIFRE_MAX} />
          <p className="text-xs text-slate-500">{disDenetciSifreHataMetni()}</p>
          {hata ? <DurumBandi tur="hata">{hata}</DurumBandi> : null}
          <FormAltCubugu vazgec={{ onClick: () => setEkleAcik(false) }} kaydet={() => formRef.current?.requestSubmit()} kaydediliyor={isPending} />
        </form>
      </Modal>

      <Modal open={Boolean(duzenlenen)} onClose={() => setDuzenlenen(null)} title="Dış Denetçiyi Düzenle">
        {duzenlenen && (
          <form ref={duzenleRef} className="space-y-4" onSubmit={e => { e.preventDefault(); gonder(e.currentTarget, disDenetciGuncelle, () => setDuzenlenen(null)) }}>
            <input type="hidden" name="id" value={duzenlenen.id} />
            <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm"><span className="text-slate-500">Kullanıcı adı:</span> <strong>{duzenlenen.kullanici_adi}</strong></div>
            <Alan name="ad_soyad" label="Ad Soyad" required defaultValue={duzenlenen.ad_soyad ?? ''} />
            <Alan name="kurum_adi" label="Kurum Adı" required defaultValue={duzenlenen.kurum_adi ?? ''} />
            <Alan name="e_posta" label="E-posta (opsiyonel)" type="email" defaultValue={duzenlenen.e_posta ?? ''} />
            <Alan name="yeni_sifre" label="Yeni Şifre (değişmeyecekse boş)" type="password" minLength={DIS_DENETCI_SIFRE_MIN} maxLength={DIS_DENETCI_SIFRE_MAX} />
            <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" name="hesap_aktif" defaultChecked={duzenlenen.hesap_aktif} /> Hesap aktif</label>
            {hata ? <DurumBandi tur="hata">{hata}</DurumBandi> : null}
            <FormAltCubugu
              vazgec={{ onClick: () => setDuzenlenen(null) }}
              kaydet={() => duzenleRef.current?.requestSubmit()}
              kaydediliyor={isPending}
            />
          </form>
        )}
      </Modal>
    </div>
  )
}

function Alan(props: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const { label, required, ...inputProps } = props
  const id = inputProps.name ?? label
  return (
    <div>
      <AlanEtiketi htmlFor={id} zorunlu={required}>{label}</AlanEtiketi>
      <input id={id} required={required} {...inputProps} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
    </div>
  )
}