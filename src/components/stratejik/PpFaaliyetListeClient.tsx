'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import {
  AlanEtiketi,
  AramaKutusu,
  BosListeCta,
  ExcelDugmesi,
  FormAltCubugu,
  GeriDugmesi,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  PdfDugmesi,
  SayfaBasligi,
  Sayfalama,
  SilOnayIcerik,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { ppFaaliyetEkle, ppFaaliyetGuncelle, ppFaaliyetSil } from '@/app/(dashboard)/stratejik-yonetim/performans-programi/islemler/[donem_id]/[program_id]/iliski-actions'
import PpSatirSaat from '@/components/stratejik/PpSatirSaat'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export type PpFaaliyetSatirListe = { id: number; sira: number; kodu: string; ad: string; hedefSayisi: number }

type SiralamaAnahtar = 'kodu' | 'ad'

export default function PpFaaliyetListeClient({
  yil,
  programId,
  altProgramId,
  baslik,
  faaliyetler,
  geriHref,
  geriHedef,
}: {
  yil: number
  programId: number
  altProgramId: number
  baslik: string
  faaliyetler: PpFaaliyetSatirListe[]
  geriHref?: string
  geriHedef?: string
}) {
  const router = useRouter()
  const [acik, setAcik] = useState(false)
  const [silAday, setSilAday] = useState<PpFaaliyetSatirListe | null>(null)
  const [secili, setSecili] = useState<PpFaaliyetSatirListe | null>(null)
  const [kodu, setKodu] = useState('')
  const [ad, setAd] = useState('')
  const [hata, setHata] = useState<string | null>(null)
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [bekliyor, start] = useTransition()

  const modalAcik = acik || silAday != null
  useListeOtomatikYenile(router, { duraklat: modalAcik })

  const geriLink =
    geriHref ?? `/stratejik-yonetim/performans-programi/islemler/${yil}/${programId}`
  const geriEtiket = geriHedef ?? 'Alt Programlar'

  function siralamaDegistir(anahtar: SiralamaAnahtar) {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon('asc')
    }
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    let list = [...faaliyetler]
    if (q) {
      list = list.filter(
        f =>
          f.kodu.toLocaleLowerCase('tr-TR').includes(q) ||
          f.ad.toLocaleLowerCase('tr-TR').includes(q),
      )
    }
    return list.sort((a, b) => {
      const cmp =
        siralama === 'kodu'
          ? a.kodu.localeCompare(b.kodu, 'tr')
          : a.ad.localeCompare(b.ad, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [faaliyetler, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      `pp-faaliyet-${yil}`,
      ['Kodu', 'Faaliyet', 'Hedef sayısı'],
      filtreli.map(f => [f.kodu, f.ad, String(f.hedefSayisi)]),
    )
  }

  function yeniAc() {
    setSecili(null)
    setKodu('')
    setAd('')
    setHata(null)
    setAcik(true)
  }

  function duzenleAc(f: PpFaaliyetSatirListe) {
    setSecili(f)
    setKodu(f.kodu)
    setAd(f.ad)
    setHata(null)
    setAcik(true)
  }

  function silOnay(f: PpFaaliyetSatirListe) {
    if (f.hedefSayisi > 0) {
      window.alert('Silmek istediğiniz başlığa bağlı veriler bulunmaktadır.')
      return
    }
    setSilAday(f)
  }

  function silTamam() {
    if (!silAday) return
    start(async () => {
      const s = await ppFaaliyetSil(silAday.id, altProgramId, yil, programId)
      if (s.hata) window.alert(s.hata)
      else {
        setSilAday(null)
        router.refresh()
      }
    })
  }

  function kaydet() {
    setHata(null)
    start(async () => {
      const s = secili
        ? await ppFaaliyetGuncelle(secili.id, altProgramId, yil, programId, kodu, ad)
        : await ppFaaliyetEkle(altProgramId, yil, programId, kodu, ad)
      if (s.hata) setHata(s.hata)
      else {
        setKodu('')
        setAd('')
        setSecili(null)
        setAcik(false)
        router.refresh()
      }
    })
  }

  return (
    <div className="space-y-4">
      <SayfaBasligi baslik={baslik} aciklama="Bu alt programın faaliyetleri.">
        <GeriDugmesi hedef={geriEtiket} href={geriLink} />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi onClick={yeniAc} etiket="Faaliyet Ekle" />
      </SayfaBasligi>

      <AramaKutusu value={arama} onChange={v => { setArama(v); setSayfa(1) }} placeholder="Kod veya faaliyet adı ara…" />

      <ListeKarti>
        <table className="w-full text-sm">
          <ListeBaslikSatiri>
            <SiraNoTh />
            <SiralanabilirTh aktif={siralama === 'kodu'} yon={yon} onClick={() => siralamaDegistir('kodu')}>
              Kodu
            </SiralanabilirTh>
            <SiralanabilirTh aktif={siralama === 'ad'} yon={yon} onClick={() => siralamaDegistir('ad')}>
              Faaliyet
            </SiralanabilirTh>
            <Th className="text-center w-28">Hedef</Th>
            <IslemlerTh />
          </ListeBaslikSatiri>
          <tbody className="divide-y divide-slate-100">
            {sayfaSatirlari.length === 0 ? (
              <BosListeCta
                colSpan={5}
                metin="Henüz faaliyet yok."
                dugme={<YeniKayitDugmesi etiket="Faaliyet Ekle" onClick={yeniAc} />}
              />
            ) : (
              sayfaSatirlari.map((f, i) => (
                <tr key={f.id}>
                  <td className="px-4 py-3 text-center text-slate-600">
                    {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">{f.kodu || '—'}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{f.ad}</td>
                  <td className="px-4 py-3 text-center text-slate-600">{f.hedefSayisi}</td>
                  <IslemlerHucresi
                    duzenle={{ onClick: () => duzenleAc(f), title: 'Düzenle' }}
                    detay={{
                      href: `/stratejik-yonetim/performans-programi/islemler/${yil}/${programId}/${altProgramId}/faaliyetler/${f.id}`,
                      title: 'Alt program hedefleri',
                    }}
                    ek={<PpSatirSaat tablo="faaliyet" kayitId={f.id} />}
                    sil={{ onClick: () => silOnay(f), disabled: bekliyor }}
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
        onBoyut={v => { setSayfaBoyutu(v); setSayfa(1) }}
      />

      <Modal open={acik} onClose={() => setAcik(false)} title={secili ? 'Faaliyet Düzenle' : 'Faaliyet Ekle'} size="sm">
        <div className="space-y-3">
          <AlanEtiketi zorunlu>Kodu</AlanEtiketi>
          <input
            value={kodu}
            onChange={e => setKodu(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <AlanEtiketi zorunlu>Faaliyet adı</AlanEtiketi>
          <input
            value={ad}
            onChange={e => setAd(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {hata ? <p className="text-sm text-red-700">{hata}</p> : null}
          <FormAltCubugu vazgec={{ onClick: () => setAcik(false) }} kaydet={kaydet} kaydediliyor={bekliyor} kaydetEtiket={secili ? 'Güncelle' : 'Kaydet'} />
        </div>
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