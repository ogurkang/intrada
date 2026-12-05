'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ppPerformansFaaliyetSatirSil } from '@/app/(dashboard)/stratejik-yonetim/performans-programi/islemler/[donem_id]/[program_id]/iliski-actions'
import PpSatirSaat from '@/components/stratejik/PpSatirSaat'
import { ppParaYaz } from '@/lib/pp-iliski'
import {
  AramaKutusu,
  BosListeCta,
  ExcelDugmesi,
  GeriDugmesi,
  IslemlerHucresi,
  ListeKarti,
  PdfDugmesi,
  SayfaBasligi,
  Sayfalama,
  SilOnayIcerik,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import Modal from '@/components/ui/Modal'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export type PpMaliyetToplam = {
  t1Butce: number
  t1Haziran: number
  t1YilSonu: number
  tButce: number
  t1Tahmin: number
  t2Tahmin: number
}

export type PpPerformansFaaliyetSatir = {
  id: number
  sira: number
  kod: string
  ad: string
  gostergeSayisi: number
  maliyet: PpMaliyetToplam
}

const MALIYET = [
  ['t1Butce', -1, 'Bütçe'],
  ['t1Haziran', -1, 'Haziran Sonu Harcama'],
  ['t1YilSonu', -1, 'Yıl Sonu Tahmini Harcama'],
  ['tButce', 0, 'Bütçe'],
  ['t1Tahmin', 1, 'Tahmin'],
  ['t2Tahmin', 2, 'Tahmin'],
] as const

export default function PpPerformansFaaliyetListeClient({
  yil,
  bagId,
  baslik,
  satirlar,
  geriHref,
}: {
  yil: number
  bagId: number
  baslik: string
  satirlar: PpPerformansFaaliyetSatir[]
  geriHref?: string
}) {
  const router = useRouter()
  const [silAday, setSilAday] = useState<PpPerformansFaaliyetSatir | null>(null)
  const [arama, setArama] = useState('')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [bekliyor, start] = useTransition()

  useListeOtomatikYenile(router, { duraklat: silAday != null })

  const geriLink = geriHref ?? '/stratejik-yonetim/performans-programi/islemler'
  const yeniHref = `/stratejik-yonetim/performans-programi/pf/yeni?bag=${bagId}`

  function silOnay(s: PpPerformansFaaliyetSatir) {
    if (s.gostergeSayisi > 0) {
      window.alert('Silmek istediğiniz başlığa bağlı veriler bulunmaktadır.')
      return
    }
    setSilAday(s)
  }

  function silTamam() {
    if (!silAday) return
    start(async () => {
      const sonuc = await ppPerformansFaaliyetSatirSil(silAday.id, bagId)
      if (sonuc.hata) window.alert(sonuc.hata)
      else {
        setSilAday(null)
        router.refresh()
      }
    })
  }

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    if (!q) return [...satirlar]
    return satirlar.filter(
      s =>
        s.kod.toLocaleLowerCase('tr-TR').includes(q) ||
        s.ad.toLocaleLowerCase('tr-TR').includes(q),
    )
  }, [satirlar, arama])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    const maliyetBaslik = MALIYET.map(([, kayma, ad]) => `${yil + kayma} ${ad}`)
    listeCsvIndir(
      `pp-performans-faaliyet-${bagId}`,
      ['Kodu', 'Performans faaliyeti', ...maliyetBaslik],
      filtreli.map(s => [
        s.kod,
        s.ad,
        ...MALIYET.map(([k]) => ppParaYaz(s.maliyet[k]) || ''),
      ]),
    )
  }

  return (
    <div className="space-y-4">
      <SayfaBasligi baslik={baslik} aciklama="Performans faaliyetleri ve maliyet özetleri.">
        <GeriDugmesi hedef="İşlemler" href={geriLink} />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi href={yeniHref} yeniSekme etiket="Performans Faaliyeti Ekle" />
      </SayfaBasligi>

      <AramaKutusu value={arama} onChange={v => { setArama(v); setSayfa(1) }} placeholder="Kod veya faaliyet adı ara…" />

      <ListeKarti>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th rowSpan={2} className="w-16 px-3 py-2 text-center">
                  Sıra No
                </th>
                <th rowSpan={2} className="w-28 px-3 py-2 text-left">
                  Kodu
                </th>
                <th rowSpan={2} className="px-3 py-2 text-left">
                  Performans Faaliyeti
                </th>
                <th colSpan={6} className="px-3 py-2 text-center font-semibold text-slate-700">
                  Performans Faaliyet Maliyeti
                </th>
                <th rowSpan={2} className="w-40 px-4 py-3 text-center text-sm font-medium text-slate-700">
                  İşlemler
                </th>
              </tr>
              <tr className="border-b border-slate-200 bg-slate-50">
                {MALIYET.map(([anahtar, kayma, ad]) => (
                  <th key={anahtar} className="px-2 py-2 text-right text-xs font-medium text-slate-600">
                    {yil + kayma} {ad}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sayfaSatirlari.length === 0 ? (
                <BosListeCta
                  colSpan={10}
                  metin="Henüz performans faaliyeti yok."
                  dugme={<YeniKayitDugmesi href={yeniHref} yeniSekme etiket="Performans Faaliyeti Ekle" />}
                />
              ) : (
                sayfaSatirlari.map(s => (
                  <tr key={s.id}>
                    <td className="px-3 py-3 text-center text-slate-600">{s.sira}</td>
                    <td className="px-3 py-3 font-mono text-xs text-slate-700">{s.kod}</td>
                    <td className="px-3 py-3 font-medium text-slate-800">{s.ad}</td>
                    {MALIYET.map(([anahtar]) => (
                      <td key={anahtar} className="px-2 py-3 text-right text-xs tabular-nums text-slate-700">
                        {ppParaYaz(s.maliyet[anahtar]) || '—'}
                      </td>
                    ))}
                    <IslemlerHucresi
                      ek={<PpSatirSaat tablo="performans_faaliyet" kayitId={s.id} />}
                      duzenle={{
                        href: `/stratejik-yonetim/performans-programi/pf/${s.id}`,
                        title: 'Düzenle',
                        yeniSekme: true,
                      }}
                      detay={{
                        href: `/stratejik-yonetim/performans-programi/pf/${s.id}/gostergeler`,
                        title: 'Göstergeler / ödenek teklifi',
                        yeniSekme: true,
                      }}
                      sil={{ onClick: () => silOnay(s), disabled: bekliyor }}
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

      <Modal open={silAday != null} onClose={() => !bekliyor && setSilAday(null)} title="Kaydı sil" size="sm">
        <SilOnayIcerik
          kayitAdi={silAday?.ad ?? ''}
          onIptal={() => setSilAday(null)}
          onOnay={silTamam}
          yukleniyor={bekliyor}
        />
      </Modal>
    </div>
  )
}