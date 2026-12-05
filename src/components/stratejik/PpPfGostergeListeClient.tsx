'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ppPfGostergeSil } from '@/app/(dashboard)/stratejik-yonetim/performans-programi/pf/gosterge-actions'
import PpSatirSaat from '@/components/stratejik/PpSatirSaat'
import Modal from '@/components/ui/Modal'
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

export type PpGostergeOdenekOzet = {
  ekonomik_kod: string
  hesap_adi: string
  t1Butce: number | null
  t1Haziran: number | null
  t1YilSonu: number | null
  tButce: number | null
  t1Tahmin: number | null
  t2Tahmin: number | null
}

export type PpPfGostergeListeSatir = {
  id: number
  sira: number
  kod: string
  ad: string
  maliyet: PpMaliyetToplam
  odenekler: PpGostergeOdenekOzet[]
}

const MALIYET = [
  ['t1Butce', 'bg-slate-500 text-white', -1, 'Bütçe'],
  ['t1Haziran', 'bg-slate-400 text-slate-900', -1, 'Haziran Sonu Harcama'],
  ['t1YilSonu', 'bg-slate-200 text-slate-800', -1, 'Yıl Sonu Tahmini Harcama'],
  ['tButce', 'bg-emerald-100 text-slate-800', 0, 'Bütçe'],
  ['t1Tahmin', 'bg-orange-100 text-slate-800', 1, 'Tahmin'],
  ['t2Tahmin', 'bg-sky-100 text-slate-800', 2, 'Tahmin'],
] as const

const ODENEK_SUTUN = [
  ['t1Butce', 'bg-slate-500 text-white', -1, 'Bütçe'],
  ['t1Haziran', 'bg-slate-400 text-slate-900', -1, 'Haziran Sonu Harcama'],
  ['t1YilSonu', 'bg-slate-200 text-slate-800', -1, 'Yıl Sonu Tahmini Harcama'],
  ['tButce', 'bg-emerald-100 text-slate-800', 0, 'Bütçe'],
  ['t1Tahmin', 'bg-orange-100 text-slate-800', 1, 'Tahmin'],
  ['t2Tahmin', 'bg-sky-100 text-slate-800', 2, 'Tahmin'],
] as const

export default function PpPfGostergeListeClient({
  yil,
  faaliyetId,
  baslik,
  satirlar,
}: {
  yil: number
  faaliyetId: number
  baslik: string
  satirlar: PpPfGostergeListeSatir[]
}) {
  const router = useRouter()
  const [bekliyor, start] = useTransition()
  const [gorunen, setGorunen] = useState<PpPfGostergeListeSatir | null>(null)
  const [silAday, setSilAday] = useState<PpPfGostergeListeSatir | null>(null)
  const [arama, setArama] = useState('')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  useListeOtomatikYenile(router, { duraklat: gorunen != null || silAday != null })

  const yeniHref = `/stratejik-yonetim/performans-programi/pf/${faaliyetId}/gosterge/yeni`
  const geriHref = `/stratejik-yonetim/performans-programi/pf/${faaliyetId}`

  function silOnay(s: PpPfGostergeListeSatir) {
    const tutarVar = Object.values(s.maliyet).some(n => n > 0)
    if (tutarVar) {
      window.alert('Silmek istediğiniz başlığa bağlı ödenek teklifi bulunmaktadır.')
      return
    }
    setSilAday(s)
  }

  function silTamam() {
    if (!silAday) return
    start(async () => {
      const sonuc = await ppPfGostergeSil(silAday.id, faaliyetId)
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
    const maliyetBaslik = MALIYET.map(([, , kayma, ad]) => `${yil + kayma} ${ad}`)
    listeCsvIndir(
      `pp-pf-gosterge-${faaliyetId}`,
      ['Kodu', 'Gösterge', ...maliyetBaslik],
      filtreli.map(s => [s.kod, s.ad, ...MALIYET.map(([k]) => ppParaYaz(s.maliyet[k]) || '')]),
    )
  }

  return (
    <div className="space-y-4">
      <SayfaBasligi baslik={baslik} aciklama="Performans göstergeleri ve ödenek teklifi özeti.">
        <GeriDugmesi hedef="Performans faaliyeti" href={geriHref} />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi href={yeniHref} yeniSekme etiket="Gösterge Ekle" />
      </SayfaBasligi>

      <AramaKutusu value={arama} onChange={v => { setArama(v); setSayfa(1) }} placeholder="Kod veya gösterge adı ara…" />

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
                Gösterge
              </th>
              <th colSpan={6} className="px-3 py-2 text-center font-semibold text-slate-700">
                Ödenek Teklifi
              </th>
              <th rowSpan={2} className="w-40 px-3 py-2 text-center">
                İşlemler
              </th>
            </tr>
            <tr className="border-b border-slate-200">
              {MALIYET.map(([anahtar, renk, kayma, ad]) => (
                <th key={anahtar} className={`px-2 py-2 text-right text-xs font-medium ${renk}`}>
                  {yil + kayma} {ad}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sayfaSatirlari.length === 0 ? (
              <BosListeCta
                colSpan={10}
                metin="Henüz gösterge yok."
                dugme={<YeniKayitDugmesi href={yeniHref} yeniSekme etiket="Gösterge Ekle" />}
              />
            ) : (
              sayfaSatirlari.map(s => (
                <tr key={s.id}>
                  <td className="px-3 py-3 text-center text-slate-600">{s.sira}</td>
                  <td className="px-3 py-3 font-mono text-xs text-slate-700">{s.kod}</td>
                  <td className="px-3 py-3 font-medium text-slate-800">{s.ad}</td>
                  {MALIYET.map(([anahtar, renk]) => (
                    <td key={anahtar} className={`px-2 py-3 text-right text-xs tabular-nums ${renk}`}>
                      {ppParaYaz(s.maliyet[anahtar]) || '—'}
                    </td>
                  ))}
                  <IslemlerHucresi
                    ek={<PpSatirSaat tablo="performans_gosterge" kayitId={s.id} />}
                    duzenle={{
                      href: `/stratejik-yonetim/performans-programi/pf/${faaliyetId}/gosterge/${s.id}`,
                      title: 'Düzenle / ödenek',
                      yeniSekme: true,
                    }}
                    detay={{ onClick: () => setGorunen(s), title: 'Ödenekleri görüntüle' }}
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

      <Modal
        open={gorunen != null}
        onClose={() => setGorunen(null)}
        title={gorunen ? `${gorunen.kod} · Ödenek Teklifi` : 'Ödenek Teklifi'}
        size="fit"
        scrollable={false}
      >
        {gorunen ? (
          gorunen.odenekler.length === 0 ? (
            <p className="text-sm text-slate-500">Bu gösterge için ödenek teklifi yok.</p>
          ) : (
            <table className="w-max text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="whitespace-nowrap px-2 py-2 text-left">Ekonomik kod</th>
                  <th className="whitespace-nowrap px-2 py-2 text-left">Hesap adı</th>
                  {ODENEK_SUTUN.map(([alan, renk, kayma, ad]) => (
                    <th key={alan} className={`whitespace-nowrap px-2 py-2 text-right text-xs font-medium ${renk}`}>
                      {yil + kayma} {ad}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {gorunen.odenekler.map(o => (
                  <tr key={o.ekonomik_kod}>
                    <td className="whitespace-nowrap px-2 py-2 font-mono text-xs">{o.ekonomik_kod}</td>
                    <td className="whitespace-nowrap px-2 py-2">{o.hesap_adi}</td>
                    {ODENEK_SUTUN.map(([alan, renk]) => (
                      <td key={alan} className={`whitespace-nowrap px-2 py-2 text-right tabular-nums text-xs ${renk}`}>
                        {ppParaYaz(o[alan]) || '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : null}
      </Modal>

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
