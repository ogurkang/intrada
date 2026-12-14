'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import { IntradaLoader } from '@/components/ui/IntradaLoader'
import { CopKutusuSilDugmesi } from '@/components/ui/TabloIslemIkonlari'
import {
  AramaKutusu,
  BirincilDugme,
  BosListeCta,
  DurumBandi,
  ExcelDugmesi,
  GeriDugmesi,
  IkincilDugme,
  SayfaBasligi,
} from '@/components/ui/ListeSayfasi'
import {
  karsilastirmaPersonelDahilEt,
  karsilastirmaSatirSil,
  karsilastirmaUnvanSec,
  karsilastirmaUnvanTemizle,
} from '@/app/(dashboard)/hesaplama/karsilastirma/actions'
import type { PersonelSecenek } from '@/lib/bildirim-personel'
import { KAZANC_ALANLARI } from '@/lib/kazanc-sapma'
import {
  farkGoster,
  tlGoster,
  type KarsilastirmaAlan,
  type KarsilastirmaSatir,
  type KarsilastirmaSonucMeta,
  type KarsilastirmaUnvanSecenek,
} from '@/lib/hesaplama-karsilastirma'
import { trNormalize } from '@/lib/turkce-search'

function alanBul(satir: KarsilastirmaSatir, key: string): KarsilastirmaAlan | undefined {
  return satir.alanlar.find(a => a.key === key)
}

function farkRenk(n: number | null | undefined): string {
  if ((n ?? 0) < 0) return 'text-red-700'
  if ((n ?? 0) > 0) return 'text-emerald-700'
  return 'text-slate-700'
}

export default function KarsilastirmaClient({
  kayitId,
  kayitAd,
  personeller,
  unvanlar,
  initialSatirlar,
  initialMeta,
}: {
  kayitId: number
  kayitAd: string
  personeller: PersonelSecenek[]
  unvanlar: KarsilastirmaUnvanSecenek[]
  initialSatirlar: KarsilastirmaSatir[]
  initialMeta: KarsilastirmaSonucMeta | null
}) {
  const router = useRouter()
  const [modalAcik, setModalAcik] = useState(false)
  const [ara, setAra] = useState('')
  const [secili, setSecili] = useState<Set<string>>(new Set())
  const [satirlar, setSatirlar] = useState<KarsilastirmaSatir[]>(initialSatirlar)
  const [meta, setMeta] = useState<KarsilastirmaSonucMeta | null>(initialMeta)
  const [hata, setHata] = useState<string | null>(null)
  const [bilgi, setBilgi] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [animasyonSicil, setAnimasyonSicil] = useState<string | null>(null)

  useEffect(() => {
    setSatirlar(initialSatirlar)
    setMeta(initialMeta)
  }, [initialSatirlar, initialMeta])

  const kayittakiSiciller = useMemo(
    () => new Set(satirlar.map(s => s.sicil_no)),
    [satirlar],
  )

  const filtreli = useMemo(() => {
    const q = trNormalize(ara.trim())
    const list = personeller.filter(p => !kayittakiSiciller.has(p.sicil_no))
    if (!q) return list
    return list.filter(p =>
      trNormalize(`${p.sicil_no} ${p.ad_soyad} ${p.gorev_unvani}`).includes(q),
    )
  }, [personeller, ara, kayittakiSiciller])

  const unvanSirali = useMemo(
    () => [...unvanlar].sort((a, b) => a.unvan_adi.localeCompare(b.unvan_adi, 'tr')),
    [unvanlar],
  )

  const siraliSatirlar = useMemo(() => {
    return [...satirlar].sort((a, b) => {
      const ad = (a.ad_soyad ?? '').localeCompare(b.ad_soyad ?? '', 'tr')
      if (ad !== 0) return ad
      return a.sicil_no.localeCompare(b.sicil_no, 'tr')
    })
  }, [satirlar])

  const genelToplam = useMemo(() => {
    let tl = 0
    let tlVar = false
    let puan = 0
    let puanVar = false
    for (const s of siraliSatirlar) {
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
  }, [siraliSatirlar])

  const colSpan = 4 + KAZANC_ALANLARI.length + 1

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
    setSecili(new Set())
    setAra('')
    setHata(null)
    setModalAcik(true)
  }

  function kaydet() {
    setBilgi('Kayıt güncel.')
    router.push('/hesaplama/karsilastirma')
    router.refresh()
  }

  function dahilEt() {
    // Tüm seçilenler (arama filtresinden bağımsız); sıra personeller listesine göre
    const liste = personeller.map(p => p.sicil_no).filter(s => secili.has(s))
    if (!liste.length) {
      setHata('En az bir personel seçin.')
      return
    }
    setHata(null)
    setBilgi(null)
    startTransition(async () => {
      const res = await karsilastirmaPersonelDahilEt(kayitId, liste)
      if (res.hata) {
        setHata(res.hata)
        return
      }
      setModalAcik(false)
      setSecili(new Set())
      if (res.atlanan?.length) {
        setBilgi(
          `${res.eklenen ?? 0} eklendi. Atlanan/bulunamayan: ${res.atlanan.join(', ')}`,
        )
      }
      router.refresh()
    })
  }

  function listedenCikar(sicil: string) {
    setHata(null)
    startTransition(async () => {
      const res = await karsilastirmaSatirSil(kayitId, sicil)
      if (res.hata) {
        setHata(res.hata)
        return
      }
      setSatirlar(prev => prev.filter(s => s.sicil_no !== sicil))
      router.refresh()
    })
  }

  function unvanDegistir(sicil: string, unvanIdHam: string) {
    const unvanId = Number(unvanIdHam)
    if (!unvanIdHam || !Number.isFinite(unvanId)) {
      setAnimasyonSicil(sicil)
      startTransition(async () => {
        try {
          const res = await karsilastirmaUnvanTemizle(kayitId, sicil)
          if (res.hata) {
            setHata(res.hata)
            return
          }
          if (res.satir) {
            setSatirlar(prev => prev.map(s => (s.sicil_no === sicil ? res.satir! : s)))
          } else {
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
                      maktu_mesai: null,
                      uyari: null,
                    }
                  : s,
              ),
            )
          }
        } finally {
          setAnimasyonSicil(null)
        }
      })
      return
    }
    setHata(null)
    setAnimasyonSicil(sicil)
    startTransition(async () => {
      try {
        const res = await karsilastirmaUnvanSec(kayitId, sicil, unvanId)
        if (res.hata) {
          setHata(res.hata)
          return
        }
        if (res.satir) {
          setSatirlar(prev => prev.map(s => (s.sicil_no === sicil ? res.satir! : s)))
        }
        if (res.meta) setMeta(res.meta)
      } finally {
        setAnimasyonSicil(null)
      }
    })
  }

  return (
    <div className="relative">
      {animasyonSicil ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/70 backdrop-blur-[1px]">
          <IntradaLoader label="Kıyas hesaplanıyor…" />
        </div>
      ) : null}

      <SayfaBasligi
        baslik={kayitAd}
        aciklama="Üst satır mevcut kazanç (kayıt anı), alt satır seçilen unvan. Fark = kıyaslanan − mevcut. Terfi sonradan değişse bu satırlar değişmez."
      >
        <GeriDugmesi hedef="Karşılaştırma" href="/hesaplama/karsilastirma" />
        <ExcelDugmesi href={`/api/hesaplama/karsilastirma/${kayitId}/excel`} />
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
        <table className="w-full min-w-[1100px] text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-3 py-2.5 w-14 text-center">Sıra No</th>
              <th className="px-3 py-2.5">Sicil / Personel</th>
              <th className="px-3 py-2.5 min-w-[180px]">Unvan</th>
              {KAZANC_ALANLARI.map(a => (
                <th key={a.key} className="px-3 py-2.5 text-right whitespace-nowrap">
                  {a.etiket}
                </th>
              ))}
              <th className="px-3 py-2.5 text-right whitespace-nowrap">Fark (TL)</th>
              <th className="px-3 py-2.5 w-12 text-center" title="Satırı çıkar" />
            </tr>
          </thead>
          <tbody>
            {!siraliSatirlar.length ? (
              <BosListeCta
                colSpan={colSpan}
                metin="Henüz personel yok. Dahil Et ile seçin; ardından kıyas unvanını seçin."
                dugme={<BirincilDugme onClick={modalAc}>Dahil Et</BirincilDugme>}
              />
            ) : (
              siraliSatirlar.map((s, idx) => {
                const kiyasVar = s.kiyas_unvan_id != null
                return (
                  <FragmentPersonel
                    key={s.sicil_no}
                    siraNo={idx + 1}
                    satir={s}
                    unvanSirali={unvanSirali}
                    pending={pending}
                    kiyasVar={kiyasVar}
                    onUnvan={unvanDegistir}
                    onCikar={listedenCikar}
                  />
                )
              })
            )}
          </tbody>
          {siraliSatirlar.length > 0 ? (
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold text-slate-800">
                <td className="px-3 py-2.5" colSpan={3}>
                  Toplam
                  <span className="ml-2 text-xs font-normal text-slate-500">
                    (Fark = kıyaslanan − mevcut)
                  </span>
                </td>
                {KAZANC_ALANLARI.map(a => {
                  let sum: number | null = null
                  for (const s of siraliSatirlar) {
                    if (!s.kiyas_unvan_id) continue
                    const f = alanBul(s, a.key)?.puanFark
                    if (f == null) continue
                    sum = (sum ?? 0) + f
                  }
                  if (sum != null) sum = Math.round((sum + Number.EPSILON) * 100) / 100
                  return (
                    <td
                      key={a.key}
                      className={`px-3 py-2.5 text-right tabular-nums ${farkRenk(sum)}`}
                    >
                      {farkGoster(sum)}
                    </td>
                  )
                })}
                <td className={`px-3 py-2.5 text-right tabular-nums ${farkRenk(genelToplam.tlFark)}`}>
                  {tlGoster(genelToplam.tlFark)}
                </td>
                <td className="px-3 py-2.5" />
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>

      <div className="mt-6 flex justify-end">
        <BirincilDugme onClick={kaydet}>Kaydet</BirincilDugme>
      </div>

      <Modal open={modalAcik} onClose={() => setModalAcik(false)} title="Personel Dahil Et" size="lg">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Seçilen personelin o anki terfi kazancı kayda sabitlenir. Sonraki terfi değişiklikleri bu satırı güncellemez.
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
                      Eşleşen personel yok (veya hepsi zaten kayıtta).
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

function FragmentPersonel({
  siraNo,
  satir: s,
  unvanSirali,
  pending,
  kiyasVar,
  onUnvan,
  onCikar,
}: {
  siraNo: number
  satir: KarsilastirmaSatir
  unvanSirali: KarsilastirmaUnvanSecenek[]
  pending: boolean
  kiyasVar: boolean
  onUnvan: (sicil: string, v: string) => void
  onCikar: (sicil: string) => void
}) {
  return (
    <>
      <tr className="border-t border-slate-200 bg-white">
        <td
          className="px-3 py-1.5 align-middle text-center text-xs text-slate-400 tabular-nums"
          rowSpan={kiyasVar ? 3 : 2}
        >
          {siraNo}
        </td>
        <td className="px-3 py-1.5 align-middle" rowSpan={kiyasVar ? 3 : 2}>
          <div className="font-mono text-xs text-slate-500">{s.sicil_no}</div>
          <div className="font-medium text-slate-800 leading-tight">{s.ad_soyad ?? '—'}</div>
          <div className="text-[11px] text-slate-500 leading-tight">
            KHA {s.kha_derece ?? '—'}
            {s.kadro_derecesi ? ` · Kadro ${s.kadro_derecesi}` : ''}
            {s.ogrenim_turu ? ` · ${s.ogrenim_turu}` : ''}
          </div>
          {s.hata ? <div className="text-[11px] text-amber-700">{s.hata}</div> : null}
          {s.uyari ? <div className="mt-0.5 text-[11px] leading-snug text-amber-800">{s.uyari}</div> : null}
        </td>
        <td className="px-3 py-1.5 text-slate-700">
          <span className="mr-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Mevcut
          </span>
          {s.mevcut_unvan_adi ?? '—'}
        </td>
        {KAZANC_ALANLARI.map(a => (
          <td key={a.key} className="px-3 py-1.5 text-right tabular-nums text-slate-700">
            {alanBul(s, a.key)?.mevcut ?? '—'}
          </td>
        ))}
        <td className="px-3 py-1.5 text-right tabular-nums text-slate-400" rowSpan={kiyasVar ? 3 : 2}>
          {kiyasVar ? (
            <div className="space-y-0.5">
              <span className={`block font-semibold ${farkRenk(s.tlToplamFark)}`}>
                {tlGoster(s.tlToplamFark)}
              </span>
              {s.maktu_mesai && s.maktu_mesai.tlFark != null && s.maktu_mesai.tlFark !== 0 ? (
                <span className="block text-[10px] font-normal leading-tight text-slate-500">
                  maktu mesai {tlGoster(s.maktu_mesai.tlFark)} dahil
                  <span className="block text-slate-400">
                    (üst sınır {s.maktu_mesai.tutar.toLocaleString('tr-TR')} TL)
                  </span>
                </span>
              ) : s.maktu_mesai?.kiyaslanan && s.maktu_mesai.tlFark === 0 ? (
                <span className="block text-[10px] font-normal leading-tight text-slate-400">
                  maktu mesai fark yok (her iki unvan)
                </span>
              ) : null}
            </div>
          ) : (
            '—'
          )}
        </td>
        <td className="px-3 py-1.5 align-middle text-center" rowSpan={kiyasVar ? 3 : 2}>
          <CopKutusuSilDugmesi
            onClick={() => onCikar(s.sicil_no)}
            disabled={pending}
            title="Kayıttan çıkar"
          />
        </td>
      </tr>

      <tr className="bg-slate-50/60">
        <td className="px-3 py-1.5">
          <div className="flex items-center gap-1.5">
            <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Kıyas
            </span>
            <select
              value={s.kiyas_unvan_id ?? ''}
              onChange={e => onUnvan(s.sicil_no, e.target.value)}
              disabled={pending}
              className="w-full min-w-[140px] rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500 disabled:opacity-60"
            >
              <option value="">Unvan seçin…</option>
              {unvanSirali.map(u => (
                <option key={u.id} value={u.id}>
                  {u.unvan_adi}
                </option>
              ))}
            </select>
          </div>
        </td>
        {KAZANC_ALANLARI.map(a => (
          <td key={a.key} className="px-3 py-1.5 text-right tabular-nums text-slate-700">
            {alanBul(s, a.key)?.kiyaslanan ?? '—'}
          </td>
        ))}
      </tr>

      {kiyasVar ? (
        <tr className="border-b border-slate-200 bg-white">
          <td className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Fark (puan)
          </td>
          {KAZANC_ALANLARI.map(a => {
            const f = alanBul(s, a.key)?.puanFark
            return (
              <td
                key={a.key}
                className={`px-3 py-1.5 text-right tabular-nums text-sm font-medium ${farkRenk(f)}`}
              >
                {farkGoster(f ?? null)}
              </td>
            )
          })}
        </tr>
      ) : null}
    </>
  )
}
