'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import {
  AramaKutusu,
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
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface SpDonem {
  id: number
  donem_adi: string
  baslangic_tarihi: string
  bitis_tarihi: string
  aktif: boolean
}

interface Props {
  donemler: SpDonem[]
  onEkle: (fd: FormData) => Promise<{ hata?: string }>
  onGuncelle: (id: number, fd: FormData) => Promise<{ hata?: string }>
  onAktifPasif: (id: number, aktif: boolean) => Promise<{ hata?: string }>
  onSil: (id: number) => Promise<{ hata?: string }>
}

function tarihAralik(baslangic: string, bitis: string) {
  const b = new Date(baslangic).toLocaleDateString('tr-TR')
  const s = new Date(bitis).toLocaleDateString('tr-TR')
  return `${b} - ${s}`
}

export default function StratejikPlanDonemClient({ donemler, onEkle, onGuncelle, onAktifPasif, onSil }: Props) {
  const router = useRouter()
  const [formAcik, setFormAcik] = useState(false)
  const [secili, setSecili] = useState<SpDonem | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<'donem_adi' | 'aralik'>('donem_adi')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [isPending, startTransition] = useTransition()

  useListeOtomatikYenile(router, { duraklat: formAcik })

  function sil(id: number) {
    if (!confirm('Bu kaydı silmek istiyor musunuz?')) return
    startTransition(async () => {
      const res = await onSil(id)
      if (res.hata) alert(res.hata)
      else router.refresh()
    })
  }

  function yeniDonem() {
    setSecili(null)
    setHata(null)
    setFormAcik(true)
  }

  function duzenle(d: SpDonem) {
    setSecili(d)
    setHata(null)
    setFormAcik(true)
  }

  function submit(fd: FormData) {
    setHata(null)
    startTransition(async () => {
      const res = secili ? await onGuncelle(secili.id, fd) : await onEkle(fd)
      if (res.hata) setHata(res.hata)
      else {
        setFormAcik(false)
        setSecili(null)
        router.refresh()
      }
    })
  }

  function aktifPasifDegistir(d: SpDonem) {
    const hedef = !d.aktif
    const onay = hedef ? 'Bu dönem aktif yapılsın mı?' : 'Bu dönem pasif yapılsın mı?'
    if (!confirm(onay)) return
    startTransition(async () => {
      const res = await onAktifPasif(d.id, hedef)
      if (res.hata) alert(res.hata)
      else router.refresh()
    })
  }

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    let list = [...donemler]
    if (q) list = list.filter(d => d.donem_adi.toLocaleLowerCase('tr-TR').includes(q))
    return list.sort((a, b) => {
      const cmp =
        siralama === 'aralik'
          ? String(a.baslangic_tarihi).localeCompare(String(b.baslangic_tarihi))
          : a.donem_adi.localeCompare(b.donem_adi, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [donemler, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      'sp-donemler',
      ['Dönem', 'Aralık', 'Aktif'],
      filtreli.map(d => [d.donem_adi, tarihAralik(d.baslangic_tarihi, d.bitis_tarihi), d.aktif ? 'Evet' : 'Hayır']),
    )
  }

  function siralamaDegistir(k: 'donem_adi' | 'aralik') {
    if (siralama === k) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(k)
      setYon('asc')
    }
    setSayfa(1)
  }

  return (
    <div className="space-y-4">
      <SayfaBasligi baslik="Stratejik Plan İşlemler" aciklama="Dönem ekleyip dönem içindeki amaçları yönetebilirsiniz.">
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi onClick={yeniDonem} etiket="Dönem Ekle" />
      </SayfaBasligi>

      <AramaKutusu value={arama} onChange={v => { setArama(v); setSayfa(1) }} placeholder="Dönem adı ara…" />

      <ListeKarti>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[760px]">
            <ListeBaslikSatiri>
              <SiraNoTh />
              <SiralanabilirTh aktif={siralama === 'donem_adi'} yon={yon} onClick={() => siralamaDegistir('donem_adi')}>
                Dönem Adı
              </SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'aralik'} yon={yon} onClick={() => siralamaDegistir('aralik')}>
                Dönem Aralığı
              </SiralanabilirTh>
              <Th className="text-center w-20">Aktif</Th>
              <IslemlerTh />
            </ListeBaslikSatiri>
            <tbody className="divide-y divide-slate-100">
              {sayfaSatirlari.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                    Kayıtlı dönem bulunamadı.
                  </td>
                </tr>
              ) : (
                sayfaSatirlari.map((d, i) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-center text-slate-600">{(guvenliSayfa - 1) * sayfaBoyutu + i + 1}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{d.donem_adi}</td>
                    <td className="px-4 py-3 text-slate-600">{tarihAralik(d.baslangic_tarihi, d.bitis_tarihi)}</td>
                    <td className="px-4 py-3 text-center text-slate-600">{d.aktif ? 'Evet' : 'Hayır'}</td>
                    <IslemlerHucresi
                      detay={{ href: `/stratejik-yonetim/stratejik-plan/islemler/${d.id}`, title: 'Amaçlar', yeniSekme: false }}
                      duzenle={{ onClick: () => duzenle(d), title: 'Düzenle' }}
                      sil={{ onClick: () => sil(d.id), disabled: isPending }}
                      ek={
                        <>
                          <Link
                            href={`/stratejik-yonetim/stratejik-plan/islemler/${d.id}/veri-giris`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
                            title="Veri Giriş"
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M9 17v-6m3 6V7m3 10v-3m5 6H4a2 2 0 01-2-2V6a2 2 0 012-2h16a2 2 0 012 2v12a2 2 0 01-2 2z" />
                            </svg>
                          </Link>
                          <button
                            type="button"
                            onClick={() => aktifPasifDegistir(d)}
                            disabled={isPending}
                            className={`inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors disabled:opacity-40 ${
                              d.aktif ? 'text-red-600 hover:bg-red-50' : 'text-green-600 hover:bg-green-50'
                            }`}
                            title={d.aktif ? 'Pasif Yap' : 'Aktif Yap'}
                          >
                            {d.aktif ? '✕' : '✓'}
                          </button>
                        </>
                      }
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

      <Modal open={formAcik} onClose={() => setFormAcik(false)} title={secili ? 'Dönem Düzenle' : 'Dönem Ekle'} size="sm">
        <form
          onSubmit={async e => {
            e.preventDefault()
            await submit(new FormData(e.currentTarget))
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Dönem Adı *</label>
            <input
              name="donem_adi"
              defaultValue={secili?.donem_adi ?? ''}
              required
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Başlangıç *</label>
              <input
                name="baslangic_tarihi"
                type="date"
                defaultValue={secili?.baslangic_tarihi ?? ''}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Bitiş *</label>
              <input
                name="bitis_tarihi"
                type="date"
                defaultValue={secili?.bitis_tarihi ?? ''}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          {hata && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{hata}</p>}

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
    </div>
  )
}

