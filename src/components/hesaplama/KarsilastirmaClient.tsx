'use client'

import { useMemo, useState, useTransition } from 'react'
import Modal from '@/components/ui/Modal'
import {
  AramaKutusu,
  BirincilDugme,
  BosListeCta,
  DurumBandi,
  GeriDugmesi,
  IkincilDugme,
  SayfaBasligi,
} from '@/components/ui/ListeSayfasi'
import { karsilastirmaHesapla } from '@/app/(dashboard)/hesaplama/karsilastirma/actions'
import type { PersonelSecenek } from '@/lib/bildirim-personel'
import {
  farkGoster,
  tlGoster,
  type KarsilastirmaSatir,
  type KarsilastirmaSonuc,
} from '@/lib/hesaplama-karsilastirma'
import { trNormalize } from '@/lib/turkce-search'

export default function KarsilastirmaClient({ personeller }: { personeller: PersonelSecenek[] }) {
  const [modalAcik, setModalAcik] = useState(false)
  const [ara, setAra] = useState('')
  const [secili, setSecili] = useState<Set<string>>(new Set())
  const [dahilSiciller, setDahilSiciller] = useState<string[]>([])
  const [sonuc, setSonuc] = useState<KarsilastirmaSonuc | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [bilgi, setBilgi] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const filtreli = useMemo(() => {
    const q = trNormalize(ara.trim())
    if (!q) return personeller
    return personeller.filter(p =>
      trNormalize(`${p.sicil_no} ${p.ad_soyad} ${p.gorev_unvani}`).includes(q),
    )
  }, [personeller, ara])

  const dahilSatirlar: KarsilastirmaSatir[] = sonuc?.satirlar ?? []

  function toggle(sicil: string) {
    setSecili(prev => {
      const next = new Set(prev)
      if (next.has(sicil)) next.delete(sicil)
      else next.add(sicil)
      return next
    })
  }

  function hepsiniSec(dahil: boolean) {
    if (!dahil) {
      setSecili(new Set())
      return
    }
    setSecili(new Set(filtreli.map(p => p.sicil_no)))
  }

  function modalAc() {
    setSecili(new Set(dahilSiciller))
    setAra('')
    setHata(null)
    setModalAcik(true)
  }

  function dahilEt() {
    const liste = [...secili]
    if (!liste.length) {
      setHata('En az bir personel seçin.')
      return
    }
    setHata(null)
    setBilgi(null)
    startTransition(async () => {
      const res = await karsilastirmaHesapla(liste)
      if (res.hata) {
        setHata(res.hata)
        return
      }
      setDahilSiciller(liste)
      setSonuc(res.sonuc ?? null)
      setModalAcik(false)
      if (res.bulunamayan?.length) {
        setBilgi(
          `${res.bulunamayan.length} personel için terfi/kazanç satırı bulunamadı: ${res.bulunamayan.join(', ')}`,
        )
      }
    })
  }

  function listedenCikar(sicil: string) {
    const kalan = dahilSiciller.filter(s => s !== sicil)
    if (!kalan.length) {
      setDahilSiciller([])
      setSonuc(null)
      return
    }
    startTransition(async () => {
      const res = await karsilastirmaHesapla(kalan)
      if (res.hata) {
        setHata(res.hata)
        return
      }
      setDahilSiciller(kalan)
      setSonuc(res.sonuc ?? null)
    })
  }

  return (
    <div>
      <SayfaBasligi
        baslik="Karşılaştırma"
        aciklama="Terfi kazanç puanları ile tanımlı kazanç bilgilerini güncel memur katsayılarıyla kıyaslar. Fark = mevcut − tanım."
      >
        <GeriDugmesi hedef="Hesaplama Yönetimi" href="/hesaplama" />
        <BirincilDugme onClick={modalAc}>Dahil Et</BirincilDugme>
      </SayfaBasligi>

      {hata ? (
        <DurumBandi tur="hata" onKapat={() => setHata(null)}>
          {hata}
        </DurumBandi>
      ) : null}
      {bilgi ? (
        <DurumBandi tur="bilgi" onKapat={() => setBilgi(null)}>
          {bilgi}
        </DurumBandi>
      ) : null}

      {sonuc ? (
        <p className="mb-4 text-xs text-slate-500">
          Katsayı dönemi: {sonuc.donemEtiket} · Aylık {sonuc.katsayi.aylik} · Yan ödeme{' '}
          {sonuc.katsayi.yanOdeme} · {sonuc.kaynak}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[1100px] text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-3 py-3">Sicil</th>
              <th className="px-3 py-3">Ad Soyad</th>
              <th className="px-3 py-3">Unvan</th>
              <th className="px-3 py-3">Alan</th>
              <th className="px-3 py-3 text-right">Mevcut</th>
              <th className="px-3 py-3 text-right">Tanım</th>
              <th className="px-3 py-3 text-right">Kıyasla (puan)</th>
              <th className="px-3 py-3 text-right">Kıyasla (TL)</th>
              <th className="px-3 py-3 w-24" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!dahilSatirlar.length ? (
              <BosListeCta
                colSpan={9}
                metin="Henüz personel dahil edilmedi. Dahil Et ile arayıp seçin."
                dugme={<BirincilDugme onClick={modalAc}>Dahil Et</BirincilDugme>}
              />
            ) : (
              dahilSatirlar.map(s =>
                s.alanlar.map((a, i) => (
                  <tr key={`${s.sicil_no}-${a.key}`} className="hover:bg-slate-50/80">
                    {i === 0 ? (
                      <>
                        <td className="px-3 py-2 font-mono text-slate-500 align-top" rowSpan={s.alanlar.length}>
                          {s.sicil_no}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-800 align-top" rowSpan={s.alanlar.length}>
                          {s.ad_soyad ?? '—'}
                        </td>
                        <td className="px-3 py-2 text-slate-600 align-top" rowSpan={s.alanlar.length}>
                          {s.unvan_adi ?? '—'}
                          {s.tlToplamFark != null ? (
                            <span className="mt-1 block text-xs text-slate-500">
                              TL toplam fark: {tlGoster(s.tlToplamFark)}
                            </span>
                          ) : null}
                        </td>
                      </>
                    ) : null}
                    <td className="px-3 py-2 text-slate-700">{a.etiket}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-700">{a.mevcut ?? '—'}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-700">{a.tanim ?? '—'}</td>
                    <td
                      className={`px-3 py-2 text-right tabular-nums font-medium ${
                        (a.puanFark ?? 0) < 0 ? 'text-red-700' : (a.puanFark ?? 0) > 0 ? 'text-emerald-700' : 'text-slate-700'
                      }`}
                    >
                      {farkGoster(a.puanFark)}
                    </td>
                    <td
                      className={`px-3 py-2 text-right tabular-nums font-medium ${
                        (a.tlFark ?? 0) < 0 ? 'text-red-700' : (a.tlFark ?? 0) > 0 ? 'text-emerald-700' : 'text-slate-700'
                      }`}
                    >
                      {tlGoster(a.tlFark)}
                    </td>
                    {i === 0 ? (
                      <td className="px-3 py-2 align-top" rowSpan={s.alanlar.length}>
                        <button
                          type="button"
                          onClick={() => listedenCikar(s.sicil_no)}
                          disabled={pending}
                          className="text-xs text-red-700 hover:underline disabled:opacity-50"
                        >
                          Çıkar
                        </button>
                      </td>
                    ) : null}
                  </tr>
                )),
              )
            )}
          </tbody>
        </table>
      </div>

      <Modal open={modalAcik} onClose={() => setModalAcik(false)} title="Personel Dahil Et" size="lg">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Sicil veya ad soyad ile arayın, checkbox ile seçin, Dahil Et ile listeye ekleyin.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-[220px] flex-1">
              <AramaKutusu value={ara} onChange={setAra} placeholder="Sicil, ad soyad veya unvan ara…" />
            </div>
            <IkincilDugme onClick={() => hepsiniSec(true)}>Tümünü seç</IkincilDugme>
            <IkincilDugme onClick={() => hepsiniSec(false)}>Seçimi temizle</IkincilDugme>
          </div>
          <div className="max-h-80 overflow-y-auto rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50">
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="w-10 px-3 py-2">{secili.size}</th>
                  <th className="px-3 py-2">Sicil</th>
                  <th className="px-3 py-2">Ad Soyad</th>
                  <th className="px-3 py-2">Unvan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtreli.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-slate-400">
                      Eşleşen personel yok.
                    </td>
                  </tr>
                ) : (
                  filtreli.map(p => (
                    <tr key={p.sicil_no} className="hover:bg-slate-50">
                      <td className="px-3 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={secili.has(p.sicil_no)}
                          onChange={() => toggle(p.sicil_no)}
                          className="h-4 w-4 rounded border-slate-300 text-slate-800"
                        />
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-500">{p.sicil_no}</td>
                      <td className="px-3 py-2 font-medium text-slate-800">{p.ad_soyad}</td>
                      <td className="px-3 py-2 text-slate-600">{p.gorev_unvani || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {hata ? <p className="text-sm text-red-600">{hata}</p> : null}
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <IkincilDugme onClick={() => setModalAcik(false)}>İptal</IkincilDugme>
            <BirincilDugme onClick={dahilEt} disabled={pending}>
              {pending ? 'Hesaplanıyor…' : `Dahil Et (${secili.size})`}
            </BirincilDugme>
          </div>
        </div>
      </Modal>
    </div>
  )
}
