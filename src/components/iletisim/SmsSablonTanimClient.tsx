'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import { SMS_SABLON_TURLERI, SMS_SABLON_DEGISKENLERI, sablonTurEtiket } from '@/lib/sms-sablon'
import {
  AramaKutusu,
  BosListeCta,
  ExcelDugmesi,
  GeriDugmesi,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  PdfDugmesi,
  SayfaBasligi,
  Sayfalama,
  SilOnayIcerik,
  SiralanabilirTh,
  SiralamaYon,
  SiraNoTh,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface SablonGorunum {
  id: number
  tur: string
  baslik: string
  metin: string
  aktif: boolean
}

interface Props {
  sablonlar: SablonGorunum[]
  onKaydet: (fd: FormData) => Promise<{ hata?: string; ok?: boolean }>
  onSil: (id: number) => Promise<{ hata?: string; ok?: boolean }>
}

const BOS: SablonGorunum = { id: 0, tur: 'genel', baslik: '', metin: '', aktif: true }

type SiralamaAnahtar = 'baslik' | 'tur'

export default function SmsSablonTanimClient({ sablonlar, onKaydet, onSil }: Props) {
  const router = useRouter()
  const [duzenle, setDuzenle] = useState<SablonGorunum | null>(null)
  const [silAday, setSilAday] = useState<SablonGorunum | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('baslik')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [isPending, startTransition] = useTransition()

  const modalAcik = duzenle != null || silAday != null
  useListeOtomatikYenile(router, { duraklat: modalAcik })

  function kaydet(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setHata(null)
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const res = await onKaydet(fd)
      if (res.hata) setHata(res.hata)
      else {
        setDuzenle(null)
        router.refresh()
      }
    })
  }

  function silTamam() {
    if (!silAday) return
    startTransition(async () => {
      const res = await onSil(silAday.id)
      if (res.hata) setHata(res.hata)
      else {
        setSilAday(null)
        router.refresh()
      }
    })
  }

  function siralamaDegistir(k: SiralamaAnahtar) {
    if (siralama === k) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(k)
      setYon('asc')
    }
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    let list = [...sablonlar]
    if (q) {
      list = list.filter(
        s =>
          s.baslik.toLocaleLowerCase('tr-TR').includes(q) ||
          s.metin.toLocaleLowerCase('tr-TR').includes(q) ||
          sablonTurEtiket(s.tur).toLocaleLowerCase('tr-TR').includes(q),
      )
    }
    return list.sort((a, b) => {
      const cmp =
        siralama === 'tur'
          ? sablonTurEtiket(a.tur).localeCompare(sablonTurEtiket(b.tur), 'tr')
          : a.baslik.localeCompare(b.baslik, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [sablonlar, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      'sms-sablonlar',
      ['Tür', 'Başlık', 'Metin', 'Aktif'],
      filtreli.map(s => [sablonTurEtiket(s.tur), s.baslik, s.metin, s.aktif ? 'Evet' : 'Hayır']),
    )
  }

  return (
    <div className="space-y-4 bg-white rounded-xl border border-slate-200 p-6">
      <SayfaBasligi
        baslik="Mesaj Şablonları"
        aciklama={`Standart mesaj metinleri. Yer tutucu: ${SMS_SABLON_DEGISKENLERI.join(', ')}`}
      >
        <GeriDugmesi hedef="SMS İşlemleri" href="/iletisim-yonetimi/sms-islemleri" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi
          etiket="Şablon Ekle"
          onClick={() => {
            setHata(null)
            setDuzenle({ ...BOS })
          }}
        />
      </SayfaBasligi>

      {hata && !duzenle ? (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{hata}</p>
      ) : null}

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Başlık, tür veya metin ara…"
      />

      <ListeKarti>
        <table className="w-full text-sm">
          <ListeBaslikSatiri>
            <SiraNoTh />
            <SiralanabilirTh aktif={siralama === 'tur'} yon={yon} onClick={() => siralamaDegistir('tur')}>
              Tür
            </SiralanabilirTh>
            <SiralanabilirTh aktif={siralama === 'baslik'} yon={yon} onClick={() => siralamaDegistir('baslik')}>
              Başlık
            </SiralanabilirTh>
            <Th>Metin</Th>
            <Th className="text-center w-20">Aktif</Th>
            <IslemlerTh />
          </ListeBaslikSatiri>
          <tbody className="divide-y divide-slate-100">
            {sayfaSatirlari.length === 0 ? (
              <BosListeCta
                colSpan={6}
                metin="Henüz şablon eklenmemiş."
                dugme={
                  <YeniKayitDugmesi
                    etiket="Şablon Ekle"
                    onClick={() => {
                      setHata(null)
                      setDuzenle({ ...BOS })
                    }}
                  />
                }
              />
            ) : (
              sayfaSatirlari.map((s, i) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 text-center text-slate-600">{(guvenliSayfa - 1) * sayfaBoyutu + i + 1}</td>
                  <td className="px-4 py-3">
                    <span className="text-xs font-medium text-slate-600 bg-slate-100 rounded px-1.5 py-0.5">
                      {sablonTurEtiket(s.tur)}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-800">{s.baslik}</td>
                  <td className="px-4 py-3 text-slate-500 max-w-xs truncate" title={s.metin}>
                    {s.metin}
                  </td>
                  <td className="px-4 py-3 text-center text-slate-600">{s.aktif ? 'Evet' : 'Hayır'}</td>
                  <IslemlerHucresi
                    duzenle={{
                      onClick: () => {
                        setHata(null)
                        setDuzenle(s)
                      },
                      title: 'Düzenle',
                    }}
                    sil={{ onClick: () => setSilAday(s), disabled: isPending }}
                  />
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
        onBoyut={v => {
          setSayfaBoyutu(v)
          setSayfa(1)
        }}
      />

      <Modal
        open={duzenle != null}
        onClose={() => !isPending && setDuzenle(null)}
        title={duzenle?.id ? 'Şablon Düzenle' : 'Şablon Ekle'}
        size="md"
      >
        {duzenle ? (
          <form onSubmit={kaydet} className="space-y-3">
            <input type="hidden" name="id" value={duzenle.id || ''} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Şablon Türü</label>
                <select
                  name="tur"
                  defaultValue={duzenle.tur}
                  className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {SMS_SABLON_TURLERI.map(t => (
                    <option key={t.deger} value={t.deger}>
                      {t.etiket}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Başlık</label>
                <input
                  name="baslik"
                  defaultValue={duzenle.baslik}
                  placeholder="Şablon adı"
                  className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Mesaj Metni</label>
              <textarea
                name="metin"
                defaultValue={duzenle.metin}
                rows={4}
                maxLength={900}
                placeholder="Örn: Sayın {ad_soyad}, doğum gününüzü kutlarız."
                className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm resize-none"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" name="aktif" defaultChecked={duzenle.aktif} />
              Aktif
            </label>
            {hata ? <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{hata}</p> : null}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDuzenle(null)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg hover:bg-slate-700 disabled:opacity-50"
              >
                {isPending ? 'Kaydediliyor…' : 'Kaydet'}
              </button>
            </div>
          </form>
        ) : null}
      </Modal>

      <Modal open={silAday != null} onClose={() => !isPending && setSilAday(null)} title="Şablonu sil" size="sm">
        <SilOnayIcerik
          kayitAdi={silAday?.baslik ?? ''}
          onIptal={() => setSilAday(null)}
          onOnay={silTamam}
          yukleniyor={isPending}
        />
      </Modal>
    </div>
  )
}