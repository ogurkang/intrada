'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import { ppAltProgramHedefiEkle, ppAltProgramHedefiGuncelle, ppAltProgramHedefiSil } from '@/app/(dashboard)/stratejik-yonetim/performans-programi/islemler/[donem_id]/[program_id]/iliski-actions'
import PpSatirSaat from '@/components/stratejik/PpSatirSaat'
import { PP_TUM_MUDURLUKLER } from '@/lib/pp-erisim'
import PpZenginMetin from '@/components/stratejik/PpZenginMetin'
import type { PpPhSecenek } from '@/lib/pp-iliski'
import {
  AramaKutusu,
  BosListeCta,
  ExcelDugmesi,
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
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

type SiralamaAnahtar = 'kod' | 'ad' | 'mudurluk'

export type PpFaaliyetHedefSatir = {
  id: number
  kod: string
  ad: string
  altHedefId: number
  mudurluk: string
  gerekce: string
  hedefAciklama: string
  faaliyetSayisi: number
}

export default function PpFaaliyetHedefListeClient({
  yil,
  programId,
  altProgramId,
  faaliyetId,
  faaliyetAdi,
  hedefler,
  secenekler,
  mudurlukler,
}: {
  yil: number
  programId: number
  altProgramId: number
  faaliyetId: number
  faaliyetAdi: string
  hedefler: PpFaaliyetHedefSatir[]
  secenekler: PpPhSecenek[]
  mudurlukler: string[]
}) {
  const router = useRouter()
  const [acik, setAcik] = useState(false)
  const [duzenlenen, setDuzenlenen] = useState<PpFaaliyetHedefSatir | null>(null)
  const [gorunen, setGorunen] = useState<PpFaaliyetHedefSatir | null>(null)
  const [altHedefId, setAltHedefId] = useState('')
  const [mudurluk, setMudurluk] = useState('')
  const [gerekce, setGerekce] = useState('')
  const [hedefAciklama, setHedefAciklama] = useState('')
  const [hata, setHata] = useState<string | null>(null)
  const [silAday, setSilAday] = useState<PpFaaliyetHedefSatir | null>(null)
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [bekliyor, start] = useTransition()

  const modalAcik = acik || silAday != null
  useListeOtomatikYenile(router, { duraklat: modalAcik })

  const geriHref = `/stratejik-yonetim/performans-programi/islemler/${yil}/${programId}/${altProgramId}/faaliyetler`

  function silOnay(h: PpFaaliyetHedefSatir) {
    if (h.faaliyetSayisi > 0) {
      window.alert('Silmek istediğiniz başlığa bağlı veriler bulunmaktadır.')
      return
    }
    setSilAday(h)
  }

  function silTamam() {
    if (!silAday) return
    start(async () => {
      const s = await ppAltProgramHedefiSil(silAday.id, faaliyetId, yil, programId, altProgramId)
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
      const s = duzenlenen
        ? await ppAltProgramHedefiGuncelle(
          duzenlenen.id,
          faaliyetId,
          altProgramId,
          yil,
          programId,
          Number(altHedefId),
          mudurluk,
          gerekce,
          hedefAciklama,
        )
        : await ppAltProgramHedefiEkle(
          faaliyetId,
          altProgramId,
          yil,
          programId,
          Number(altHedefId),
          mudurluk,
          gerekce,
          hedefAciklama,
        )
      if (s.hata) setHata(s.hata)
      else {
        setAltHedefId('')
        setMudurluk('')
        setGerekce('')
        setHedefAciklama('')
        setDuzenlenen(null)
        setAcik(false)
        router.refresh()
      }
    })
  }

  function formuAc(h: PpFaaliyetHedefSatir | null) {
    setHata(null)
    setDuzenlenen(h)
    setAltHedefId(h ? String(h.altHedefId) : '')
    setMudurluk(h?.mudurluk ?? '')
    setGerekce(h?.gerekce ?? '')
    setHedefAciklama(h?.hedefAciklama ?? '')
    setAcik(true)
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
    let list = [...hedefler]
    if (q) {
      list = list.filter(
        h =>
          h.kod.toLocaleLowerCase('tr-TR').includes(q) ||
          h.ad.toLocaleLowerCase('tr-TR').includes(q) ||
          h.mudurluk.toLocaleLowerCase('tr-TR').includes(q),
      )
    }
    return list.sort((a, b) => {
      const cmp =
        siralama === 'kod'
          ? a.kod.localeCompare(b.kod, 'tr')
          : siralama === 'mudurluk'
            ? a.mudurluk.localeCompare(b.mudurluk, 'tr')
            : a.ad.localeCompare(b.ad, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [hedefler, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      `pp-alt-program-hedef-${faaliyetId}`,
      ['Kodu', 'Performans hedefi', 'Müdürlük'],
      filtreli.map(h => [h.kod, h.ad, h.mudurluk]),
    )
  }

  return (
    <div className="space-y-4">
      <SayfaBasligi baslik={faaliyetAdi} aciklama="Bu faaliyetin alt program hedefleri.">
        <GeriDugmesi hedef="Faaliyetler" href={geriHref} />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi onClick={() => formuAc(null)} etiket="Alt Program Hedefi Ekle" />
      </SayfaBasligi>

      <AramaKutusu value={arama} onChange={v => { setArama(v); setSayfa(1) }} placeholder="Kod, hedef veya müdürlük ara…" />

      <ListeKarti>
        <table className="w-full text-sm">
          <ListeBaslikSatiri>
            <SiraNoTh />
            <SiralanabilirTh aktif={siralama === 'kod'} yon={yon} onClick={() => siralamaDegistir('kod')}>Kodu</SiralanabilirTh>
            <SiralanabilirTh aktif={siralama === 'ad'} yon={yon} onClick={() => siralamaDegistir('ad')}>Performans Hedefi</SiralanabilirTh>
            <SiralanabilirTh aktif={siralama === 'mudurluk'} yon={yon} onClick={() => siralamaDegistir('mudurluk')}>Müdürlük</SiralanabilirTh>
            <IslemlerTh />
          </ListeBaslikSatiri>
          <tbody className="divide-y divide-slate-100">
            {sayfaSatirlari.length === 0 ? (
              <BosListeCta
                colSpan={5}
                metin="Henüz alt program hedefi yok."
                dugme={<YeniKayitDugmesi etiket="Alt Program Hedefi Ekle" onClick={() => formuAc(null)} />}
              />
            ) : sayfaSatirlari.map((h, i) => (
              <tr key={h.id}>
                <td className="px-4 py-3 text-center text-slate-600">{(guvenliSayfa - 1) * sayfaBoyutu + i + 1}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-700">{h.kod}</td>
                <td className="px-4 py-3 text-slate-800">{h.ad}</td>
                <td className="px-4 py-3 text-slate-700">{h.mudurluk}</td>
                <IslemlerHucresi
                  detay={{
                    href: `/stratejik-yonetim/performans-programi/islemler/${yil}/${programId}/${altProgramId}/faaliyetler/${faaliyetId}/hedef/${h.id}`,
                    title: 'Performans faaliyetleri',
                    yeniSekme: false,
                  }}
                  duzenle={{ onClick: () => formuAc(h), title: 'Düzenle' }}
                  ek={<PpSatirSaat tablo="hedef" kayitId={h.id} />}
                  sil={{ onClick: () => silOnay(h), disabled: bekliyor }}
                />
              </tr>
            ))}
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
      <Modal open={gorunen != null} onClose={() => setGorunen(null)} title="Alt Program Hedefi" size="sm">
        {gorunen ? (
          <div className="space-y-2 text-sm text-slate-700">
            <p><span className="text-slate-500">Kod</span> {gorunen.kod}</p>
            <p><span className="text-slate-500">Hedef</span> {gorunen.ad}</p>
            <p><span className="text-slate-500">Müdürlük</span> {gorunen.mudurluk}</p>
          </div>
        ) : null}
      </Modal>
      <Modal open={acik} onClose={() => setAcik(false)} title={duzenlenen ? 'Alt Program Hedefi Düzenle' : 'Alt Program Hedefi Ekle'} size="lg">
        <div className="space-y-3">
          <label className="block text-sm text-slate-700">Performans hedefi
            <select value={altHedefId} onChange={e => setAltHedefId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Seçin</option>
              {secenekler.map(s => <option key={s.id} value={s.id}>{s.etiket}</option>)}
            </select>
          </label>
          <label className="block text-sm text-slate-700">Müdürlük
            <select value={mudurluk} onChange={e => setMudurluk(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Seçin</option>
              <option value={PP_TUM_MUDURLUKLER}>{PP_TUM_MUDURLUKLER}</option>
              {mudurlukler.filter(m => m !== PP_TUM_MUDURLUKLER).map(m => <option key={m}>{m}</option>)}
            </select>
          </label>
          <div className="text-sm font-semibold text-slate-800">Gerekçe ve Açıklamalar
            <PpZenginMetin key={`gerekce-${duzenlenen?.id ?? 'yeni'}`} value={gerekce} onChange={setGerekce} />
          </div>
          <div className="text-sm font-semibold text-slate-800">Alt Program Hedefi Açıklaması
            <PpZenginMetin key={`aciklama-${duzenlenen?.id ?? 'yeni'}`} value={hedefAciklama} onChange={setHedefAciklama} />
          </div>
          {hata ? <p className="text-sm text-red-700">{hata}</p> : null}
          <button type="button" onClick={kaydet} disabled={bekliyor} className="rounded-lg bg-slate-800 px-4 py-2 text-sm text-white disabled:opacity-50">Kaydet</button>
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
