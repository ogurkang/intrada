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

export interface PpAltProgram {
  id: number
  sira_no: number | null
  kodu: string
  alt_program_adi: string
  gerekce: string | null
  aktif: boolean
  hedef_sayisi: number
}

interface Props {
  yil: number
  programId: number
  programAdi: string
  altProgramlar: PpAltProgram[]
  onEkle: (programId: number, yil: number, fd: FormData) => Promise<{ hata?: string }>
  onGuncelle: (id: number, programId: number, yil: number, fd: FormData) => Promise<{ hata?: string }>
  onSil: (id: number, programId: number, yil: number) => Promise<{ hata?: string }>
}

type SiralamaAnahtar = 'kodu' | 'alt_program_adi'

export default function PerformansProgramiAltProgramClient({
  yil,
  programId,
  programAdi,
  altProgramlar,
  onEkle,
  onGuncelle,
  onSil,
}: Props) {
  const router = useRouter()
  const [formAcik, setFormAcik] = useState(false)
  const [silAday, setSilAday] = useState<PpAltProgram | null>(null)
  const [secili, setSecili] = useState<PpAltProgram | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('alt_program_adi')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [isPending, startTransition] = useTransition()

  const modalAcik = formAcik || silAday != null
  useListeOtomatikYenile(router, { duraklat: modalAcik })

  const geriHref = `/stratejik-yonetim/performans-programi/islemler/${yil}`
  const yeniHref = `/stratejik-yonetim/performans-programi/islemler/${yil}/${programId}/yeni`

  function silOnay(a: PpAltProgram) {
    if (a.hedef_sayisi > 0) {
      window.alert('Silmek istediğiniz başlığa bağlı veriler bulunmaktadır.')
      return
    }
    setSilAday(a)
  }

  function silTamam() {
    if (!silAday) return
    startTransition(async () => {
      const res = await onSil(silAday.id, programId, yil)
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
      const res = secili
        ? await onGuncelle(secili.id, programId, yil, fd)
        : await onEkle(programId, yil, fd)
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
    let list = [...altProgramlar]
    if (q) {
      list = list.filter(
        a =>
          a.kodu.toLocaleLowerCase('tr-TR').includes(q) ||
          a.alt_program_adi.toLocaleLowerCase('tr-TR').includes(q),
      )
    }
    return list.sort((a, b) => {
      const cmp =
        siralama === 'kodu'
          ? a.kodu.localeCompare(b.kodu, 'tr')
          : a.alt_program_adi.localeCompare(b.alt_program_adi, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [altProgramlar, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      `pp-alt-program-${yil}`,
      ['Kodu', 'Alt program', 'Hedef sayısı'],
      filtreli.map(a => [a.kodu, a.alt_program_adi, String(a.hedef_sayisi)]),
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-800">{programAdi}</h1>
            <PpEkranBilgi
              maddeler={[
                { baslik: 'Alt Program Ekle', metin: 'Bu programa alt program yazar. Gerekçe metni Excel’deki gerekçe alanına gider.' },
                { baslik: 'Göz', metin: 'Faaliyetler ekranını açar. Faaliyet Ekle ile faaliyet yazılır. Faaliyet satırındaki göz, alt program hedeflerine gider.' },
                { baslik: 'Kalem', metin: 'Alt programın kodunu, adını ve gerekçesini günceller. Bağlı hedefler durur.' },
                { baslik: 'Bilgi', metin: 'Alt programa bağlı performans hedefi sayısını gösterir.' },
              ]}
            />
          </div>
          <p className="text-sm text-slate-500 mt-0.5">Alt programları yönetebilirsiniz.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <GeriDugmesi hedef="Programlar" href={geriHref} />
          <ExcelDugmesi onClick={excelIndir} />
          <PdfDugmesi onClick={listeYazdir} />
          <YeniKayitDugmesi href={yeniHref} yeniSekme etiket="Alt Program Ekle" />
        </div>
      </div>

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Kod veya alt program adı ara…"
      />

      <ListeKarti>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[920px]">
            <ListeBaslikSatiri>
              <SiraNoTh />
              <SiralanabilirTh aktif={siralama === 'kodu'} yon={yon} onClick={() => siralamaDegistir('kodu')}>
                Kodu
              </SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'alt_program_adi'} yon={yon} onClick={() => siralamaDegistir('alt_program_adi')}>
                Alt Program Adı
              </SiralanabilirTh>
              <Th className="text-left w-[260px]">Bilgi</Th>
              <IslemlerTh />
            </ListeBaslikSatiri>
            <tbody className="divide-y divide-slate-100">
              {sayfaSatirlari.length === 0 ? (
                <BosListeCta
                  colSpan={5}
                  metin="Alt program kaydı yok."
                  dugme={<YeniKayitDugmesi href={yeniHref} yeniSekme etiket="Alt Program Ekle" />}
                />
              ) : (
                sayfaSatirlari.map((a, i) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-center text-slate-600">{(guvenliSayfa - 1) * sayfaBoyutu + i + 1}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{a.kodu}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{a.alt_program_adi}</td>
                    <td className="px-4 py-3 text-slate-600">{a.hedef_sayisi} faaliyet bağlı.</td>
                    <IslemlerHucresi
                      detay={{
                        href: `/stratejik-yonetim/performans-programi/islemler/${yil}/${programId}/${a.id}/faaliyetler`,
                        title: 'Faaliyetler',
                        yeniSekme: false,
                      }}
                      duzenle={{
                        onClick: () => {
                          setSecili(a)
                          setHata(null)
                          setFormAcik(true)
                        },
                        title: 'Düzenle',
                      }}
                      ek={<PpSatirSaat tablo="alt_program" kayitId={a.id} />}
                      sil={{ onClick: () => silOnay(a), disabled: isPending }}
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

      <Modal open={formAcik} onClose={() => setFormAcik(false)} title={secili ? 'Alt Program Düzenle' : 'Alt Program Ekle'} size="lg">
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
            <AlanEtiketi zorunlu>Alt Program Adı</AlanEtiketi>
            <input name="alt_program_adi" required defaultValue={secili?.alt_program_adi ?? ''} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Gerekçe ve Açıklamalar</label>
            <textarea name="gerekce" rows={5} defaultValue={secili?.gerekce ?? ''} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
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
          kayitAdi={silAday?.alt_program_adi ?? ''}
          onIptal={() => setSilAday(null)}
          onOnay={silTamam}
          yukleniyor={isPending}
        />
      </Modal>
    </div>
  )
}