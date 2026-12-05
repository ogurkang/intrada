'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import PpEkranBilgi from '@/components/stratejik/PpEkranBilgi'
import {
  AramaKutusu,
  ExcelDugmesi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  PdfDugmesi,
  Sayfalama,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  Th,
} from '@/components/ui/ListeSayfasi'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface PpDonem {
  id: number
  yil: number
  donem_adi: string
  baslangic_tarihi: string
  bitis_tarihi: string
}

export type PpHizliHedef = { id: number; ad: string }
export type PpHizliFaaliyet = { id: number; ad: string; hedefler: PpHizliHedef[] }
export type PpHizliAlt = { id: number; ad: string; faaliyetler: PpHizliFaaliyet[] }
export type PpHizliProgram = { id: number; ad: string; altlar: PpHizliAlt[] }
export type PpHizliYil = { yil: number; programlar: PpHizliProgram[] }

interface Props {
  donemler: PpDonem[]
  hizli: PpHizliYil[]
}

function tarihAralik(baslangic: string, bitis: string) {
  const b = new Date(baslangic).toLocaleDateString('tr-TR')
  const s = new Date(bitis).toLocaleDateString('tr-TR')
  return `${b} - ${s}`
}

export default function PerformansProgramiDonemClient({ donemler, hizli }: Props) {
  const router = useRouter()
  const [acikYil, setAcikYil] = useState<number | null>(null)
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<'donem_adi' | 'aralik'>('donem_adi')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  useListeOtomatikYenile(router, { duraklat: acikYil != null })

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    let list = [...donemler]
    if (q) {
      list = list.filter(
        d =>
          d.donem_adi.toLocaleLowerCase('tr-TR').includes(q) ||
          String(d.yil).includes(q),
      )
    }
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
      'pp-donemler',
      ['Dönem', 'Aralık', 'Yıl'],
      filtreli.map(d => [d.donem_adi, tarihAralik(d.baslangic_tarihi, d.bitis_tarihi), String(d.yil)]),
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
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-800">Performans Programı İşlemler</h1>
            <PpEkranBilgi maddeler={[
              { baslik: 'Göz', metin: 'O yılın program listesini açar.' },
              { baslik: 'Ok', metin: 'Pencerede başlık seçilir. Git, o başlığın listesine gider. Performans Faaliyetleri, ilk hedefin faaliyet listesini açar.' },
            ]} />
          </div>
          <p className="text-sm text-slate-500 mt-1">Stratejik plan dönemlerine göre performans programı kaydı oluşturabilirsiniz.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <ExcelDugmesi onClick={excelIndir} />
          <PdfDugmesi onClick={listeYazdir} />
        </div>
      </div>

      <AramaKutusu value={arama} onChange={v => { setArama(v); setSayfa(1) }} placeholder="Dönem adı veya yıl ara…" />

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
              <Th className="text-center w-24">Yıl</Th>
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
                    <td className="px-4 py-3 text-center text-slate-600">{d.yil}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-2">
                        <Link
                          href={`/stratejik-yonetim/performans-programi/islemler/${d.yil}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-indigo-600 hover:bg-indigo-50"
                          title="Programlar"
                        >
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        </Link>
                        <button
                          type="button"
                          onClick={() => setAcikYil(d.yil)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-indigo-600 hover:bg-indigo-50"
                          title="Hızlı erişim"
                        >
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                          </svg>
                        </button>
                      </div>
                    </td>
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

      <HizliErisim
        key={acikYil ?? 0}
        yil={acikYil}
        agac={hizli.find(h => h.yil === acikYil)}
        onClose={() => setAcikYil(null)}
      />
    </div>
  )
}

const BASLIKLAR = [
  ['program', 'Program'],
  ['alt', 'Alt Program'],
  ['faaliyet', 'Faaliyet'],
  ['hedef', 'Alt Program Hedefi'],
  ['pf', 'Performans Faaliyetleri'],
] as const

const selectSinif = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm'

function baslikAdresi(yil: number, asama: string, agac?: PpHizliYil): string | null {
  const kok = `/stratejik-yonetim/performans-programi/islemler/${yil}`
  if (asama === 'program') return kok
  const program = agac?.programlar?.[0]
  if (!program) return null
  if (asama === 'alt') return `${kok}/${program.id}`
  const alt = program.altlar[0]
  if (!alt) return null
  if (asama === 'faaliyet') return `${kok}/${program.id}/${alt.id}/faaliyetler`
  const faaliyet = alt.faaliyetler[0]
  if (!faaliyet) return null
  if (asama === 'hedef') return `${kok}/${program.id}/${alt.id}/faaliyetler/${faaliyet.id}`
  const hedef = faaliyet.hedefler[0]
  if (!hedef) return null
  if (asama === 'pf') return `/stratejik-yonetim/performans-programi/hedef/${hedef.id}`
  return null
}

function HizliErisim({ yil, agac, onClose }: { yil: number | null; agac?: PpHizliYil; onClose: () => void }) {
  const router = useRouter()
  const [asama, setAsama] = useState('')
  const [uyari, setUyari] = useState<string | null>(null)

  function kapat() {
    setAsama('')
    setUyari(null)
    onClose()
  }

  function git() {
    if (!yil || !asama) return
    const href = baslikAdresi(yil, asama, agac)
    if (!href) {
      setUyari('Bu başlık henüz eklenmemiş.')
      return
    }
    kapat()
    router.push(href)
  }

  return (
    <Modal open={yil != null} onClose={kapat} title={yil ? `${yil} hızlı erişim` : 'Hızlı erişim'} size="sm">
      <div className="space-y-3">
        <label className="block text-sm text-slate-700">Başlık
          <select value={asama} onChange={e => { setAsama(e.target.value); setUyari(null) }} className={selectSinif}>
            <option value="">Seçin</option>
            {BASLIKLAR.map(([id, ad]) => <option key={id} value={id}>{ad}</option>)}
          </select>
        </label>
        {uyari ? <p className="text-sm text-amber-700">{uyari}</p> : null}
        <div className="flex justify-end pt-1">
          <button type="button" onClick={git} disabled={!asama} className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-40">
            Git
          </button>
        </div>
      </div>
    </Modal>
  )
}
