'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import PpEkranBilgi from '@/components/stratejik/PpEkranBilgi'
import PpSatirSaat from '@/components/stratejik/PpSatirSaat'
import {
  AlanEtiketi,
  AramaKutusu,
  BosListeCta,
  ExcelDugmesi,
  GeriDugmesi,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  PdfDugmesi,
  Sayfalama,
  SilOnayIcerik,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface PpProgram {
  id: number
  sira_no: number | null
  kodu: string
  program_adi: string
  aktif: boolean
  alt_program_sayisi: number
}

interface Props {
  yil: number
  programlar: PpProgram[]
  onEkle: (yil: number, fd: FormData) => Promise<{ hata?: string }>
  onGuncelle: (id: number, yil: number, fd: FormData) => Promise<{ hata?: string }>
  onSil: (id: number, yil: number) => Promise<{ hata?: string }>
}

type SiralamaAnahtar = 'kodu' | 'program_adi'

export default function PerformansProgramiProgramClient({
  yil,
  programlar,
  onEkle,
  onGuncelle,
  onSil,
}: Props) {
  const router = useRouter()
  const [formAcik, setFormAcik] = useState(false)
  const [silAday, setSilAday] = useState<PpProgram | null>(null)
  const [secili, setSecili] = useState<PpProgram | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('program_adi')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [isPending, startTransition] = useTransition()

  const modalAcik = formAcik || silAday != null
  useListeOtomatikYenile(router, { duraklat: modalAcik })

  function yeniAc() {
    setSecili(null)
    setHata(null)
    setFormAcik(true)
  }

  function duzenleAc(a: PpProgram) {
    setSecili(a)
    setHata(null)
    setFormAcik(true)
  }

  function silOnay(p: PpProgram) {
    if (p.alt_program_sayisi > 0) {
      window.alert('Silmek istediğiniz başlığa bağlı veriler bulunmaktadır.')
      return
    }
    setSilAday(p)
  }

  function silTamam() {
    if (!silAday) return
    startTransition(async () => {
      const res = await onSil(silAday.id, yil)
      if (res.hata) window.alert(res.hata)
      else {
        setSilAday(null)
        router.refresh()
      }
    })
  }

  function kaydet(fd: FormData) {
    setHata(null)
    startTransition(async () => {
      const res = secili ? await onGuncelle(secili.id, yil, fd) : await onEkle(yil, fd)
      if (res.hata) setHata(res.hata)
      else {
        setFormAcik(false)
        setSecili(null)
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
    let list = [...programlar]
    if (q) {
      list = list.filter(
        p =>
          p.kodu.toLocaleLowerCase('tr-TR').includes(q) ||
          p.program_adi.toLocaleLowerCase('tr-TR').includes(q),
      )
    }
    return list.sort((a, b) => {
      const cmp =
        siralama === 'kodu'
          ? a.kodu.localeCompare(b.kodu, 'tr')
          : a.program_adi.localeCompare(b.program_adi, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [programlar, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      `pp-programlar-${yil}`,
      ['Kodu', 'Program', 'Alt program'],
      filtreli.map(p => [p.kodu, p.program_adi, String(p.alt_program_sayisi)]),
    )
  }

  const baslik = `${yil} Yılı Performans Programı`

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-800">{baslik}</h1>
            <PpEkranBilgi
              maddeler={[
                { baslik: 'Program Ekle', metin: 'Bu yıla yeni program yazar. Stratejik plan amaçlarını değiştirmez.' },
                { baslik: 'Göz', metin: 'Programın alt program listesini açar.' },
                { baslik: 'Kalem', metin: 'Programın kodunu ve adını günceller. Bağlı alt programlar durur.' },
                { baslik: 'Bilgi', metin: 'Programa bağlı alt program sayısını gösterir.' },
              ]}
            />
          </div>
          <p className="text-sm text-slate-500 mt-0.5">Programları ekleyip düzenleyebilirsiniz.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <GeriDugmesi hedef="Performans Programı İşlemler" href="/stratejik-yonetim/performans-programi/islemler" />
          <ExcelDugmesi onClick={excelIndir} />
          <PdfDugmesi onClick={listeYazdir} />
          <YeniKayitDugmesi onClick={yeniAc} etiket="Program Ekle" />
        </div>
      </div>

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Kod veya program adı ara…"
      />

      <ListeKarti>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[920px]">
            <ListeBaslikSatiri>
              <SiraNoTh />
              <SiralanabilirTh aktif={siralama === 'kodu'} yon={yon} onClick={() => siralamaDegistir('kodu')}>
                Kodu
              </SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'program_adi'} yon={yon} onClick={() => siralamaDegistir('program_adi')}>
                Program Adı
              </SiralanabilirTh>
              <Th className="text-left w-48">Bilgi</Th>
              <IslemlerTh />
            </ListeBaslikSatiri>
            <tbody className="divide-y divide-slate-100">
              {sayfaSatirlari.length === 0 ? (
                <BosListeCta
                  colSpan={5}
                  metin="Bu yıl için program kaydı bulunamadı."
                  dugme={<YeniKayitDugmesi etiket="Program Ekle" onClick={yeniAc} />}
                />
              ) : (
                sayfaSatirlari.map((p, i) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-center text-slate-600">{(guvenliSayfa - 1) * sayfaBoyutu + i + 1}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{p.kodu}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{p.program_adi}</td>
                    <td className="px-4 py-3 text-slate-600">{p.alt_program_sayisi} alt program bağlı.</td>
                    <IslemlerHucresi
                      detay={{
                        href: `/stratejik-yonetim/performans-programi/islemler/${yil}/${p.id}`,
                        title: 'Alt programlar',
                        yeniSekme: false,
                      }}
                      duzenle={{ onClick: () => duzenleAc(p), title: 'Düzenle' }}
                      ek={<PpSatirSaat tablo="program" kayitId={p.id} />}
                      sil={{ onClick: () => silOnay(p), disabled: isPending }}
                    />
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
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

      <Modal open={formAcik} onClose={() => setFormAcik(false)} title={secili ? 'Program Düzenle' : 'Program Ekle'} size="sm">
        <form
          onSubmit={async e => {
            e.preventDefault()
            await kaydet(new FormData(e.currentTarget))
          }}
          className="space-y-4"
        >
          <div>
            <AlanEtiketi zorunlu>Kodu</AlanEtiketi>
            <input name="kodu" required defaultValue={secili?.kodu ?? ''} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
          </div>
          <div>
            <AlanEtiketi zorunlu>Program Adı</AlanEtiketi>
            <input name="program_adi" required defaultValue={secili?.program_adi ?? ''} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
          </div>
          {hata ? <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{hata}</p> : null}
          <div className="flex justify-end gap-3 pt-1">
            <button type="button" onClick={() => setFormAcik(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              İptal
            </button>
            <button type="submit" disabled={isPending} className="px-4 py-2 text-sm text-white bg-slate-800 rounded-lg disabled:opacity-50">
              {isPending ? 'Kaydediliyor…' : secili ? 'Güncelle' : 'Kaydet'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={silAday != null} onClose={() => !isPending && setSilAday(null)} title="Kaydı sil" size="sm">
        <SilOnayIcerik
          kayitAdi={silAday?.program_adi ?? ''}
          onIptal={() => setSilAday(null)}
          onOnay={silTamam}
          yukleniyor={isPending}
        />
      </Modal>
    </div>
  )
}