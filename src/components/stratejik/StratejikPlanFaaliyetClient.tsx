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
  SiraNoTh,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface SpFaaliyet {
  id: number
  alt_hedef_id: number
  sira_no: number | null
  faaliyet_adi: string
  aktif: boolean
  gosterge_sayisi: number
}

interface Props {
  donemId: number
  amacId: number
  hedefId: number
  performansHedefiId: number
  performansHedefiAdi: string
  faaliyetler: SpFaaliyet[]
  onEkle: (performansHedefiId: number, donemId: number, fd: FormData) => Promise<{ hata?: string }>
  onGuncelle: (id: number, donemId: number, fd: FormData) => Promise<{ hata?: string }>
  onSil: (id: number, donemId: number) => Promise<{ hata?: string }>
}

export default function StratejikPlanFaaliyetClient({
  donemId,
  amacId,
  hedefId,
  performansHedefiId,
  performansHedefiAdi,
  faaliyetler,
  onEkle,
  onGuncelle,
  onSil,
}: Props) {
  const router = useRouter()
  const [formAcik, setFormAcik] = useState(false)
  const [secili, setSecili] = useState<SpFaaliyet | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [arama, setArama] = useState('')
  const [isPending, startTransition] = useTransition()

  useListeOtomatikYenile(router, { duraklat: formAcik })

  function yeniAc() {
    setSecili(null)
    setHata(null)
    setFormAcik(true)
  }

  function duzenleAc(f: SpFaaliyet) {
    setSecili(f)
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
      const res = secili ? await onGuncelle(secili.id, donemId, fd) : await onEkle(performansHedefiId, donemId, fd)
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
    if (!q) return faaliyetler
    return faaliyetler.filter(f => f.faaliyet_adi.toLocaleLowerCase('tr-TR').includes(q))
  }, [faaliyetler, arama])

  const detayKok = `/stratejik-yonetim/stratejik-plan/islemler/${donemId}/${amacId}/${hedefId}/${performansHedefiId}`

  function excelIndir() {
    listeCsvIndir(
      `sp-faaliyet-${performansHedefiId}`,
      ['Faaliyet', 'Gösterge sayısı'],
      filtreli.map(f => [f.faaliyet_adi, String(f.gosterge_sayisi)]),
    )
  }

  return (
    <div className="space-y-4">
      <SayfaBasligi baslik={performansHedefiAdi} aciklama="Bu performans hedefine bağlı faaliyetleri yönetebilirsiniz.">
        <GeriDugmesi hedef="Performans hedefleri" href={`/stratejik-yonetim/stratejik-plan/islemler/${donemId}/${amacId}/${hedefId}`} />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi onClick={yeniAc} etiket="Faaliyet Ekle" />
      </SayfaBasligi>

      <AramaKutusu value={arama} onChange={setArama} placeholder="Faaliyet adı ara…" />

      <ListeKarti>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[860px]">
            <ListeBaslikSatiri>
              <SiraNoTh />
              <Th>Faaliyet Adı</Th>
              <Th className="w-72">Bilgi</Th>
              <IslemlerTh />
            </ListeBaslikSatiri>
            <tbody className="divide-y divide-slate-100">
              {filtreli.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-12 text-center text-slate-500">Bu performans hedefine bağlı faaliyet bulunamadı.</td></tr>
              ) : filtreli.map((f, i) => (
                <tr key={f.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-center text-slate-600">{f.sira_no ?? i + 1}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">
                    <Link href={`${detayKok}/${f.id}`} className="hover:underline">
                      {f.faaliyet_adi}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">Bu faaliyete bağlı {f.gosterge_sayisi} gösterge bulunmaktadır.</td>
                  <IslemlerHucresi
                    detay={{ href: `${detayKok}/${f.id}`, title: 'Göstergeler', yeniSekme: false }}
                    duzenle={{ onClick: () => duzenleAc(f), title: 'Düzenle' }}
                    sil={{ onClick: () => sil(f.id), disabled: isPending }}
                  />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ListeKarti>

      <Modal open={formAcik} onClose={() => setFormAcik(false)} title={secili ? 'Faaliyet Düzenle' : 'Faaliyet Ekle'} size="sm">
        <form onSubmit={async e => { e.preventDefault(); await kaydet(new FormData(e.currentTarget)) }} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Sıra No</label>
            <input name="sira_no" type="number" min={1} defaultValue={secili?.sira_no ?? ''} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Faaliyet Adı *</label>
            <textarea name="faaliyet_adi" required defaultValue={secili?.faaliyet_adi ?? ''} rows={3} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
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
