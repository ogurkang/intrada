'use client'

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
  SiraNoTh,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import TanimAktifSecim from '@/components/tanimlar/TanimAktifSecim'

export interface SpAltHedef {
  id: number
  hedef_id: number
  sira_no: number | null
  kodu: string
  alt_hedef_adi: string
  mudurluk: string
  aktif: boolean
}

interface Props {
  donemId: number
  amacId: number
  hedefId: number
  hedefAdi: string
  donemYillari: number[]
  altHedefler: SpAltHedef[]
  mudurlukler: string[]
  onEkle: (hedefId: number, donemId: number, fd: FormData) => Promise<{ hata?: string }>
  onGuncelle: (id: number, donemId: number, fd: FormData) => Promise<{ hata?: string }>
  onSil: (id: number, donemId: number) => Promise<{ hata?: string }>
}

export default function StratejikPlanAltHedefClient({
  donemId,
  amacId,
  hedefId,
  hedefAdi,
  donemYillari,
  altHedefler,
  mudurlukler,
  onEkle,
  onGuncelle,
  onSil,
}: Props) {
  const router = useRouter()
  const [formAcik, setFormAcik] = useState(false)
  const [secili, setSecili] = useState<SpAltHedef | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [arama, setArama] = useState('')
  const [isPending, startTransition] = useTransition()

  useListeOtomatikYenile(router, { duraklat: formAcik })

  function yeniAc() {
    setSecili(null)
    setHata(null)
    setFormAcik(true)
  }

  function duzenleAc(a: SpAltHedef) {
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
      const res = secili ? await onGuncelle(secili.id, donemId, fd) : await onEkle(hedefId, donemId, fd)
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
    if (!q) return altHedefler
    return altHedefler.filter(
      a =>
        a.kodu.toLocaleLowerCase('tr-TR').includes(q) ||
        a.alt_hedef_adi.toLocaleLowerCase('tr-TR').includes(q) ||
        a.mudurluk.toLocaleLowerCase('tr-TR').includes(q),
    )
  }, [altHedefler, arama])

  function excelIndir() {
    listeCsvIndir(
      `sp-alt-hedef-${hedefId}`,
      ['Kodu', 'Performans hedefi', 'Müdürlük', 'Aktif'],
      filtreli.map(a => [a.kodu, a.alt_hedef_adi, a.mudurluk, a.aktif ? 'Evet' : 'Hayır']),
    )
  }

  return (
    <div className="space-y-4">
      <SayfaBasligi
        baslik={hedefAdi}
        aciklama="Stratejik plan burada biter. Performans hedefi, performans programında alt programa bağlanır."
      >
        <GeriDugmesi hedef="Hedefler" href={`/stratejik-yonetim/stratejik-plan/islemler/${donemId}/${amacId}`} />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi onClick={yeniAc} etiket="Performans Hedefi Ekle" />
      </SayfaBasligi>

      <AramaKutusu value={arama} onChange={setArama} placeholder="Kod, ad veya müdürlük ara…" />

      <ListeKarti>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[980px]">
            <ListeBaslikSatiri>
              <SiraNoTh />
              <Th className="w-32">Kodu</Th>
              <Th>Performans Hedefi Adı</Th>
              <Th className="w-72">Müdürlük</Th>
              <Th className="text-center w-24">Durum</Th>
              <IslemlerTh />
            </ListeBaslikSatiri>
            <tbody className="divide-y divide-slate-100">
              {filtreli.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-500">Bu hedefe bağlı performans hedefi bulunamadı.</td></tr>
              ) : (
                filtreli.map((a, i) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-center text-slate-600">{a.sira_no ?? i + 1}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{a.kodu}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{a.alt_hedef_adi}</td>
                    <td className="px-4 py-3 text-slate-700">{a.mudurluk}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${a.aktif ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                        {a.aktif ? 'Aktif' : 'Pasif'}
                      </span>
                    </td>
                    <IslemlerHucresi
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

      <Modal open={formAcik} onClose={() => setFormAcik(false)} title={secili ? 'Performans Hedefi Düzenle' : 'Performans Hedefi Ekle'} size="sm">
        <form onSubmit={async e => { e.preventDefault(); await kaydet(new FormData(e.currentTarget)) }} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Kodu *</label>
            <input name="kodu" required defaultValue={secili?.kodu ?? ''} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Performans Hedefi Adı *</label>
            <input name="alt_hedef_adi" required defaultValue={secili?.alt_hedef_adi ?? ''} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
          </div>
          <div className="grid grid-cols-5 gap-2">
            {donemYillari.map((y, idx) => (
              <div key={y}>
                <label className="block text-xs font-medium text-slate-700 mb-1">{y}</label>
                <input name={`yil_${idx + 1}`} type="number" step="0.01" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs bg-slate-50" disabled />
              </div>
            ))}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Müdürlük *</label>
            <select name="mudurluk" required defaultValue={secili?.mudurluk ?? ''} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white">
              <option value="">Seçiniz</option>
              {mudurlukler.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <TanimAktifSecim defaultAktif={secili?.aktif ?? true} />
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
