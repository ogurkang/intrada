'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import Modal from '@/components/ui/Modal'
import {
  AramaKutusu,
  ExcelDugmesi,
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
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface SpAmac {
  id: number
  sira_no: number | null
  kodu: string
  amac_adi: string
  aktif: boolean
  hedef_sayisi: number
}

interface Props {
  donemId: number
  donemAdi: string
  amaclar: SpAmac[]
  onEkle: (donemId: number, fd: FormData) => Promise<{ hata?: string }>
  onGuncelle: (id: number, donemId: number, fd: FormData) => Promise<{ hata?: string }>
  onSil: (id: number, donemId: number) => Promise<{ hata?: string }>
}

export default function StratejikPlanAmacClient({ donemId, donemAdi, amaclar, onEkle, onGuncelle, onSil }: Props) {
  const router = useRouter()
  const [formAcik, setFormAcik] = useState(false)
  const [secili, setSecili] = useState<SpAmac | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<'kodu' | 'amac_adi'>('amac_adi')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [isPending, startTransition] = useTransition()

  useListeOtomatikYenile(router, { duraklat: formAcik })

  function yeniAc() {
    setSecili(null)
    setHata(null)
    setFormAcik(true)
  }

  function duzenleAc(a: SpAmac) {
    setSecili(a)
    setHata(null)
    setFormAcik(true)
  }

  function sil(id: number) {
    if (!confirm('Bu kaydı silmek istiyor musunuz?')) return
    startTransition(async () => {
      const res = await onSil(id, donemId)
      if (res.hata) alert(res.hata)
      else router.refresh()
    })
  }

  function kaydet(fd: FormData) {
    setHata(null)
    startTransition(async () => {
      const res = secili ? await onGuncelle(secili.id, donemId, fd) : await onEkle(donemId, fd)
      if (res.hata) setHata(res.hata)
      else {
        setFormAcik(false)
        setSecili(null)
        router.refresh()
      }
    })
  }

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    let list = [...amaclar]
    if (q) {
      list = list.filter(
        a =>
          a.kodu.toLocaleLowerCase('tr-TR').includes(q) ||
          a.amac_adi.toLocaleLowerCase('tr-TR').includes(q),
      )
    }
    return list.sort((a, b) => {
      const cmp =
        siralama === 'kodu'
          ? a.kodu.localeCompare(b.kodu, 'tr')
          : a.amac_adi.localeCompare(b.amac_adi, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [amaclar, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      `sp-amac-${donemId}`,
      ['Kodu', 'Amaç', 'Hedef sayısı'],
      filtreli.map(a => [a.kodu, a.amac_adi, String(a.hedef_sayisi)]),
    )
  }

  function siralamaDegistir(k: 'kodu' | 'amac_adi') {
    if (siralama === k) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(k)
      setYon('asc')
    }
    setSayfa(1)
  }

  return (
    <div className="space-y-4">
      <SayfaBasligi baslik={donemAdi} aciklama="Amaçları seçerek detay ekranında hedefleri yönetebilirsiniz.">
        <GeriDugmesi hedef="Dönemler" href="/stratejik-yonetim/stratejik-plan/islemler" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi onClick={yeniAc} etiket="Amaç Ekle" />
      </SayfaBasligi>

      <AramaKutusu value={arama} onChange={v => { setArama(v); setSayfa(1) }} placeholder="Kod veya amaç adı ara…" />

      <ListeKarti>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[980px]">
            <ListeBaslikSatiri>
              <SiraNoTh />
              <SiralanabilirTh aktif={siralama === 'kodu'} yon={yon} onClick={() => siralamaDegistir('kodu')}>Kodu</SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'amac_adi'} yon={yon} onClick={() => siralamaDegistir('amac_adi')}>Amaç Adı</SiralanabilirTh>
              <Th className="text-left w-[340px]">Bilgi</Th>
              <IslemlerTh />
            </ListeBaslikSatiri>
            <tbody className="divide-y divide-slate-100">
              {sayfaSatirlari.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-500">Bu dönem için amaç kaydı bulunamadı.</td>
                </tr>
              ) : (
                sayfaSatirlari.map((a, i) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-center text-slate-600">{(guvenliSayfa - 1) * sayfaBoyutu + i + 1}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{a.kodu}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      <Link href={`/stratejik-yonetim/stratejik-plan/islemler/${donemId}/${a.id}`} className="hover:underline">
                        {a.amac_adi}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600">Bu amaca bağlı {a.hedef_sayisi} hedef bulunmaktadır.</td>
                    <IslemlerHucresi
                      detay={{ href: `/stratejik-yonetim/stratejik-plan/islemler/${donemId}/${a.id}`, title: 'Hedefler', yeniSekme: false }}
                      duzenle={{ onClick: () => duzenleAc(a), title: 'Düzenle' }}
                      sil={{ onClick: () => sil(a.id), disabled: isPending }}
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
        onBoyut={v => { setSayfaBoyutu(v); setSayfa(1) }}
      />

      <Modal open={formAcik} onClose={() => setFormAcik(false)} title={secili ? 'Amaç Düzenle' : 'Amaç Ekle'} size="sm">
        <form onSubmit={async e => { e.preventDefault(); await kaydet(new FormData(e.currentTarget)) }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Sıra No</label>
              <input name="sira_no" type="number" min={1} defaultValue={secili?.sira_no ?? ''} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Kodu *</label>
              <input name="kodu" required defaultValue={secili?.kodu ?? ''} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Amaç Adı *</label>
            <input name="amac_adi" required defaultValue={secili?.amac_adi ?? ''} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
          </div>
          {hata && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{hata}</p>}
          <div className="flex justify-end gap-3 pt-1">
            <button type="button" onClick={() => setFormAcik(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">İptal</button>
            <button type="submit" disabled={isPending} className="px-4 py-2 text-sm text-white bg-slate-800 rounded-lg disabled:opacity-50">
              {isPending ? 'Kaydediliyor…' : secili ? 'Güncelle' : 'Kaydet'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

