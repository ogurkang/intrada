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
import {
  karsilastirmaPersonelDahilEt,
  karsilastirmaUnvanSec,
} from '@/app/(dashboard)/hesaplama/karsilastirma/actions'
import type { PersonelSecenek } from '@/lib/bildirim-personel'
import {
  farkGoster,
  tlGoster,
  type KarsilastirmaSatir,
  type KarsilastirmaSonucMeta,
  type KarsilastirmaUnvanSecenek,
} from '@/lib/hesaplama-karsilastirma'
import { trNormalize } from '@/lib/turkce-search'

export default function KarsilastirmaClient({
  personeller,
  unvanlar,
}: {
  personeller: PersonelSecenek[]
  unvanlar: KarsilastirmaUnvanSecenek[]
}) {
  const [modalAcik, setModalAcik] = useState(false)
  const [ara, setAra] = useState('')
  const [secili, setSecili] = useState<Set<string>>(new Set())
  const [satirlar, setSatirlar] = useState<KarsilastirmaSatir[]>([])
  const [meta, setMeta] = useState<KarsilastirmaSonucMeta | null>(null)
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

  const unvanSirali = useMemo(
    () => [...unvanlar].sort((a, b) => a.unvan_adi.localeCompare(b.unvan_adi, 'tr')),
    [unvanlar],
  )

  const genelToplam = useMemo(() => {
    let tl = 0
    let tlVar = false
    let puan = 0
    let puanVar = false
    for (const s of satirlar) {
      if (!s.kiyas_unvan_id) continue
      if (s.tlToplamFark != null) {
        tl += s.tlToplamFark
        tlVar = true
      }
      for (const a of s.alanlar) {
        if (a.puanFark != null) {
          puan += a.puanFark
          puanVar = true
        }
      }
    }
    return {
      puanFark: puanVar ? Math.round((puan + Number.EPSILON) * 100) / 100 : null,
      tlFark: tlVar ? Math.round((tl + Number.EPSILON) * 100) / 100 : null,
    }
  }, [satirlar])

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
    setSecili(new Set(satirlar.map(s => s.sicil_no)))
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
    const oncekiKiyas = new Map(
      satirlar
        .filter(s => s.kiyas_unvan_id != null)
        .map(s => [s.sicil_no, s.kiyas_unvan_id as number]),
    )
    startTransition(async () => {
      const res = await karsilastirmaPersonelDahilEt(liste)
      if (res.hata) {
        setHata(res.hata)
        return
      }
      if (res.meta) setMeta(res.meta)
      const guncel: KarsilastirmaSatir[] = []
      for (const s of res.satirlar ?? []) {
        const uid = oncekiKiyas.get(s.sicil_no)
        if (uid) {
          const r = await karsilastirmaUnvanSec(s.sicil_no, uid)
          if (r.meta) setMeta(r.meta)
          guncel.push(r.satir ?? s)
        } else {
          guncel.push(s)
        }
      }
      setSatirlar(guncel)
      setModalAcik(false)
      if (res.bulunamayan?.length) {
        setBilgi(
          `${res.bulunamayan.length} personel için terfi kaydı yok: ${res.bulunamayan.join(', ')}`,
        )
      }
    })
  }

  function listedenCikar(sicil: string) {
    setSatirlar(prev => prev.filter(s => s.sicil_no !== sicil))
  }

  function unvanDegistir(sicil: string, unvanIdHam: string) {
    const unvanId = Number(unvanIdHam)
    if (!unvanIdHam || !Number.isFinite(unvanId)) {
      setSatirlar(prev =>
        prev.map(s =>
          s.sicil_no === sicil
            ? {
                ...s,
                kiyas_unvan_id: null,
                kiyas_unvan_adi: null,
                hata: null,
                alanlar: s.alanlar.map(a => ({
                  ...a,
                  kiyaslanan: null,
                  puanFark: null,
                  kiyaslananTl: null,
                  tlFark: null,
                })),
                tlToplamFark: null,
              }
            : s,
        ),
      )
      return
    }
    setHata(null)
    startTransition(async () => {
      const res = await karsilastirmaUnvanSec(sicil, unvanId)
      if (res.hata) {
        setHata(res.hata)
        return
      }
      if (res.satir) {
        setSatirlar(prev => prev.map(s => (s.sicil_no === sicil ? res.satir! : s)))
      }
      if (res.meta) setMeta(res.meta)
    })
  }

  return (
    <div>
      <SayfaBasligi
        baslik="Karşılaştırma"
        aciklama="Personeli dahil edin; kazanç bilgilerinden unvan seçerek aynı KHA/derece ile o unvan olsaydı ne alırdı görün. Fark = kıyaslanan − mevcut."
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

      {meta ? (
        <p className="mb-4 text-xs text-slate-500">
          Katsayı dönemi: {meta.donemEtiket} · Aylık {meta.katsayi.aylik} · Yan ödeme{' '}
          {meta.katsayi.yanOdeme} · {meta.kaynak}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[1280px] text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-3 py-3">Sicil / Personel</th>
              <th className="px-3 py-3">Mevcut unvan</th>
              <th className="px-3 py-3 min-w-[200px]">Kıyas unvanı</th>
              <th className="px-3 py-3">Alan</th>
              <th className="px-3 py-3 text-right">Mevcut</th>
              <th className="px-3 py-3 text-right">Kıyaslanan</th>
              <th className="px-3 py-3 text-right">Fark (puan)</th>
              <th className="px-3 py-3 text-right">Fark (TL)</th>
              <th className="px-3 py-3 w-20" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!satirlar.length ? (
              <BosListeCta
                colSpan={9}
                metin="Henüz personel yok. Dahil Et ile seçin; ardından kıyas unvanını seçin."
                dugme={<BirincilDugme onClick={modalAc}>Dahil Et</BirincilDugme>}
              />
            ) : (
              satirlar.map(s =>
                s.alanlar.map((a, i) => (
                  <tr key={`${s.sicil_no}-${a.key}`} className="hover:bg-slate-50/80">
                    {i === 0 ? (
                      <>
                        <td className="px-3 py-2 align-top" rowSpan={s.alanlar.length}>
                          <div className="font-mono text-xs text-slate-500">{s.sicil_no}</div>
                          <div className="font-medium text-slate-800">{s.ad_soyad ?? '—'}</div>
                          <div className="mt-1 text-xs text-slate-500">
                            KHA {s.kha_derece ?? '—'}
                            {s.kadro_derecesi ? ` · Kadro ${s.kadro_derecesi}` : ''}
                            {s.ogrenim_turu ? ` · ${s.ogrenim_turu}` : ''}
                          </div>
                          {s.tlToplamFark != null && s.kiyas_unvan_id ? (
                            <div className="mt-1 text-xs text-slate-500">
                              TL toplam fark: {tlGoster(s.tlToplamFark)}
                            </div>
                          ) : null}
                          {s.hata ? <div className="mt-1 text-xs text-amber-700">{s.hata}</div> : null}
                        </td>
                        <td className="px-3 py-2 align-top text-slate-700" rowSpan={s.alanlar.length}>
                          {s.mevcut_unvan_adi ?? '—'}
                        </td>
                        <td className="px-3 py-2 align-top" rowSpan={s.alanlar.length}>
                          <select
                            value={s.kiyas_unvan_id ?? ''}
                            onChange={e => unvanDegistir(s.sicil_no, e.target.value)}
                            disabled={pending}
                            className="w-full max-w-[240px] rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500 disabled:opacity-60"
                          >
                            <option value="">Unvan seçin…</option>
                            {unvanSirali.map(u => (
                              <option key={u.id} value={u.id}>
                                {u.unvan_adi}
                              </option>
                            ))}
                          </select>
                        </td>
                      </>
                    ) : null}
                    <td className="px-3 py-2 text-slate-700">{a.etiket}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-700">{a.mevcut ?? '—'}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                      {a.kiyaslanan ?? '—'}
                    </td>
                    <td
                      className={`px-3 py-2 text-right tabular-nums font-medium ${
                        (a.puanFark ?? 0) < 0
                          ? 'text-red-700'
                          : (a.puanFark ?? 0) > 0
                            ? 'text-emerald-700'
                            : 'text-slate-700'
                      }`}
                    >
                      {farkGoster(a.puanFark)}
                    </td>
                    <td
                      className={`px-3 py-2 text-right tabular-nums font-medium ${
                        (a.tlFark ?? 0) < 0
                          ? 'text-red-700'
                          : (a.tlFark ?? 0) > 0
                            ? 'text-emerald-700'
                            : 'text-slate-700'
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
          {satirlar.length > 0 ? (
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold text-slate-800">
                <td className="px-3 py-3" colSpan={6}>
                  Toplam
                  <span className="ml-2 text-xs font-normal text-slate-500">
                    (kıyas unvanı seçilmiş satırlar · Fark = kıyaslanan − mevcut)
                  </span>
                </td>
                <td
                  className={`px-3 py-3 text-right tabular-nums ${
                    (genelToplam.puanFark ?? 0) < 0
                      ? 'text-red-700'
                      : (genelToplam.puanFark ?? 0) > 0
                        ? 'text-emerald-700'
                        : 'text-slate-800'
                  }`}
                >
                  {farkGoster(genelToplam.puanFark)}
                </td>
                <td
                  className={`px-3 py-3 text-right tabular-nums ${
                    (genelToplam.tlFark ?? 0) < 0
                      ? 'text-red-700'
                      : (genelToplam.tlFark ?? 0) > 0
                        ? 'text-emerald-700'
                        : 'text-slate-800'
                  }`}
                >
                  {tlGoster(genelToplam.tlFark)}
                </td>
                <td className="px-3 py-3" />
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>

      <Modal open={modalAcik} onClose={() => setModalAcik(false)} title="Personel Dahil Et" size="lg">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Personeli seçip dahil edin. Listede her satırda kıyas unvanını (ör. Şef) seçerek farkı görün.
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
              {pending ? 'Yükleniyor…' : `Dahil Et (${secili.size})`}
            </BirincilDugme>
          </div>
        </div>
      </Modal>
    </div>
  )
}
