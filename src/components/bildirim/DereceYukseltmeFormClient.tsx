'use client'

import { useMemo, useState, useTransition } from 'react'
import {
  bugunIsoTr,
  degerlendirmeOraniMetni,
  gunToYag,
  hesapla68B,
  hizmetTuruAciklama,
  ilkYuksekOgrenim,
  mevcutOgrenimMerdiveni,
  tarihFarki360Gun,
  yagToGun,
  type HedefKadro,
  type HizmetTuru,
  type OgrenimKayit,
} from '@/lib/derece-yukseltme-68b'
import { askerlikDurumuGoster, askerlikSuresiMetni } from '@/lib/askerlik-suresi'
import { broadcastIntradaRefresh } from '@/lib/intrada-tab-sync'
import { ggAayyyyToIso } from '@/lib/tarih'
import {
  hedefSartSatirlari,
  yagMetin,
} from '@/lib/derece-yukseltme-gorunum'
import {
  dereceYukseltmeGuncelle,
  dereceYukseltmeKaydet,
  type HizmetSatirGirdi,
} from '@/app/(dashboard)/bildirim/derece-yukseltme/actions'

type PersonelSecenek = { sicil_no: string; ad_soyad: string; mudurluk?: string | null }

type PersonelOnizleme = {
  ogrenimler: OgrenimKayit[]
  askerlik_durumu: string | null
  askerlik_baslama: string | null
  askerlik_terhis: string | null
  mudurluk: string | null
  kidem_yil: number
  kidem_ay: number
  kidem_gun: number
}

type FormSatir = {
  key: string
  hizmet_turu: HizmetTuru
  ise_giris_tarihi: string
  isten_cikis_tarihi: string
  elle_giris: boolean
  pgs_yil: number
  pgs_ay: number
  pgs_gun: number
}

interface Props {
  mode: 'yeni' | 'duzenle'
  hesapId?: number
  personeller: PersonelSecenek[]
  personelOnizlemeBySicil?: Record<string, PersonelOnizleme>
  baslangic?: {
    sicil_no: string
    ad_soyad: string
    hedef_kadro: HedefKadro
    aciklama: string
    satirlar: HizmetSatirGirdi[]
  }
}

function bosSatir(): FormSatir {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    hizmet_turu: 'kamu',
    ise_giris_tarihi: '',
    isten_cikis_tarihi: '',
    elle_giris: false,
    pgs_yil: 0,
    pgs_ay: 0,
    pgs_gun: 0,
  }
}

function tarihSureGun(giris: string, cikis: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(giris)) return null
  const bitis = /^\d{4}-\d{2}-\d{2}$/.test(cikis) ? cikis : bugunIsoTr()
  if (bitis < giris) return 0
  return tarihFarki360Gun(giris, bitis)
}

function pgsFromGun(toplam: number): Pick<FormSatir, 'pgs_yil' | 'pgs_ay' | 'pgs_gun'> {
  const y = gunToYag(toplam)
  return { pgs_yil: y.yil, pgs_ay: y.ay, pgs_gun: y.gun }
}

function girdiToForm(s: HizmetSatirGirdi): FormSatir {
  const hesap = tarihSureGun(s.ise_giris_tarihi, s.isten_cikis_tarihi ?? '')
  const elle = Boolean(s.elle_giris)
  const pgsToplam =
    s.pgs_gun != null && Number.isFinite(Number(s.pgs_gun))
      ? Math.max(0, Math.floor(Number(s.pgs_gun)))
      : (hesap ?? 0)
  const pgs = pgsFromGun(pgsToplam)
  return {
    key: `${s.sira_no}-${s.ise_giris_tarihi}`,
    hizmet_turu: s.hizmet_turu,
    ise_giris_tarihi: s.ise_giris_tarihi,
    isten_cikis_tarihi: s.isten_cikis_tarihi ?? '',
    elle_giris: elle,
    ...pgs,
  }
}

export default function DereceYukseltmeFormClient({
  mode,
  hesapId,
  personeller,
  personelOnizlemeBySicil = {},
  baslangic,
}: Props) {
  const [sicilArama, setSicilArama] = useState('')
  const [secilenSicil, setSecilenSicil] = useState(baslangic?.sicil_no ?? '')
  const [aramaAcik, setAramaAcik] = useState(false)
  /** Sol seçim kalktı; kayıtta geçici varsayılan (netleşene kadar). */
  const kayitHedef: HedefKadro = baslangic?.hedef_kadro ?? 'derece_3_4'
  const [not, setNot] = useState(baslangic?.aciklama ?? '')
  const [satirlar, setSatirlar] = useState<FormSatir[]>(
    baslangic?.satirlar?.length ? baslangic.satirlar.map(girdiToForm) : [bosSatir()],
  )
  const [hata, setHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const secilen =
    personeller.find(p => p.sicil_no === secilenSicil) ??
    (baslangic && baslangic.sicil_no === secilenSicil
      ? { sicil_no: baslangic.sicil_no, ad_soyad: baslangic.ad_soyad, mudurluk: null }
      : undefined)

  const filtreliPersonel = useMemo(
    () =>
      personeller
        .filter(
          p =>
            !sicilArama.trim() ||
            p.sicil_no.includes(sicilArama) ||
            p.ad_soyad.toLocaleLowerCase('tr-TR').includes(sicilArama.toLocaleLowerCase('tr-TR')),
        )
        .slice(0, 8),
    [personeller, sicilArama],
  )

  const onizlemeCtx = secilenSicil ? personelOnizlemeBySicil[secilenSicil] : undefined
  const mudurluk = onizlemeCtx?.mudurluk ?? secilen?.mudurluk ?? null
  const ogrenimler = onizlemeCtx?.ogrenimler ?? []

  const onizleme = useMemo(() => {
    const donemler = satirlar
      .filter(s => /^\d{4}-\d{2}-\d{2}$/.test(s.ise_giris_tarihi))
      .map((s, i) => ({
        sira_no: i + 1,
        hizmet_turu: s.hizmet_turu,
        ise_giris_tarihi: s.ise_giris_tarihi,
        isten_cikis_tarihi: s.isten_cikis_tarihi.trim() || null,
        aciklama: hizmetTuruAciklama(s.hizmet_turu),
        elle_giris: s.elle_giris,
        pgs_gun: yagToGun(s.pgs_yil, s.pgs_ay, s.pgs_gun),
      }))
    if (!donemler.length) return null
    return hesapla68B({
      donemler,
      ogrenimler,
      hedefKadro: kayitHedef,
      askerlikBaslama: onizlemeCtx?.askerlik_baslama,
      askerlikTerhis: onizlemeCtx?.askerlik_terhis,
    })
  }, [satirlar, kayitHedef, onizlemeCtx, ogrenimler])

  const hedefTablo = useMemo(() => {
    if (!onizleme) return []
    const askerlikEtiket =
      onizleme.askerlikGun > 0
        ? yagMetin(onizleme.askerlikGun)
        : askerlikSuresiMetni(onizlemeCtx?.askerlik_baslama, onizlemeCtx?.askerlik_terhis) || '—'
    return hedefSartSatirlari(onizleme, askerlikEtiket, ogrenimler)
  }, [onizleme, onizlemeCtx, ogrenimler])

  const askerlikKisisel =
    askerlikDurumuGoster(
      onizlemeCtx?.askerlik_durumu,
      onizlemeCtx?.askerlik_baslama,
      onizlemeCtx?.askerlik_terhis,
      { sureParantez: false },
    ) ||
    onizlemeCtx?.askerlik_durumu ||
    '—'

  const yuksekOgrenimOniz = onizleme?.yuksekOgrenim ?? ilkYuksekOgrenim(ogrenimler)
  const ogrenimMerdiven = useMemo(() => mevcutOgrenimMerdiveni(ogrenimler), [ogrenimler])

  function satirDegistir(idx: number, patch: Partial<FormSatir>) {
    setSatirlar(rows =>
      rows.map((r, i) => {
        if (i !== idx) return r
        const next = { ...r, ...patch }
        if (!next.elle_giris) {
          const sure = tarihSureGun(next.ise_giris_tarihi, next.isten_cikis_tarihi)
          if (sure != null) Object.assign(next, pgsFromGun(sure))
        }
        return next
      }),
    )
  }

  function geriGit() {
    if (typeof window !== 'undefined') {
      window.location.href = '/bildirim/derece-yukseltme'
    }
  }

  function kapatVeYenile() {
    broadcastIntradaRefresh('derece-yukseltme')
    if (typeof window !== 'undefined' && window.opener) {
      try {
        window.opener.postMessage(
          { source: 'intrada-derece-yukseltme-form', type: 'refresh' },
          window.location.origin,
        )
      } catch {
        window.opener.postMessage({ source: 'intrada-derece-yukseltme-form', type: 'refresh' }, '*')
      }
    }
    if (typeof window !== 'undefined') {
      if (hesapId) window.location.href = `/bildirim/derece-yukseltme/${hesapId}`
      else window.close()
    }
  }

  function kaydet() {
    setHata(null)
    if (!secilenSicil.trim()) {
      setHata('Personel seçin.')
      return
    }
    const payload: HizmetSatirGirdi[] = satirlar.map((s, i) => ({
      sira_no: i + 1,
      hizmet_turu: s.hizmet_turu,
      ise_giris_tarihi: s.ise_giris_tarihi,
      isten_cikis_tarihi: s.isten_cikis_tarihi.trim() || null,
      aciklama: hizmetTuruAciklama(s.hizmet_turu),
      elle_giris: s.elle_giris,
      pgs_gun: yagToGun(s.pgs_yil, s.pgs_ay, s.pgs_gun),
    }))
    startTransition(async () => {
      if (mode === 'yeni') {
        const res = await dereceYukseltmeKaydet({
          sicil_no: secilenSicil,
          hedef_kadro: kayitHedef,
          aciklama: not,
          satirlar: payload,
        })
        if (res.hata) setHata(res.hata)
        else if (res.id) {
          broadcastIntradaRefresh('derece-yukseltme')
          if (typeof window !== 'undefined' && window.opener) {
            try {
              window.opener.postMessage(
                { source: 'intrada-derece-yukseltme-yeni', type: 'refresh' },
                window.location.origin,
              )
            } catch {
              window.opener.postMessage({ source: 'intrada-derece-yukseltme-yeni', type: 'refresh' }, '*')
            }
          }
          window.location.href = `/bildirim/derece-yukseltme/${res.id}`
        }
      } else if (hesapId) {
        const res = await dereceYukseltmeGuncelle(hesapId, {
          hedef_kadro: kayitHedef,
          aciklama: not,
          satirlar: payload,
        })
        if (res.hata) setHata(res.hata)
        else kapatVeYenile()
      }
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {mode === 'yeni'
              ? 'Yeni Kadro Derecesine Sayılan Süre (68/B)'
              : 'Kadro Derecesine Sayılan Süre (68/B) — Düzenle'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">657 sayılı Kanun m.68/B — hizmet dönemlerini girin</p>
        </div>
        <button
          type="button"
          onClick={geriGit}
          className="inline-flex items-center shrink-0 px-4 py-2 text-sm font-medium text-white rounded-lg bg-slate-800 hover:bg-slate-700"
        >
          {'< Geri'}
        </button>
      </div>

      {hata && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">{hata}</div>}

      <div className="space-y-5 min-w-0">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Personel</label>
          {mode === 'duzenle' || secilen ? (
            <div className="flex items-center justify-between p-3 border border-green-300 bg-green-50 rounded-lg">
              <div>
                <span className="font-medium text-slate-800">{secilen?.ad_soyad}</span>
                <span className="text-xs text-slate-500 ml-2 font-mono">{secilen?.sicil_no}</span>
              </div>
              {mode === 'yeni' && (
                <button type="button" onClick={() => setSecilenSicil('')} className="text-xs text-slate-600">
                  Değiştir
                </button>
              )}
            </div>
          ) : (
            <div className="relative">
              <input
                placeholder="İsim veya sicil ara…"
                value={sicilArama}
                onChange={e => {
                  setSicilArama(e.target.value)
                  setAramaAcik(true)
                }}
                onFocus={() => setAramaAcik(true)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              {aramaAcik && filtreliPersonel.length > 0 && (
                <ul className="absolute z-10 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-auto">
                  {filtreliPersonel.map(p => (
                    <li key={p.sicil_no}>
                      <button
                        type="button"
                        className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50"
                        onClick={() => {
                          setSecilenSicil(p.sicil_no)
                          setAramaAcik(false)
                          setSicilArama('')
                        }}
                      >
                        {p.ad_soyad} <span className="text-slate-400 font-mono text-xs">{p.sicil_no}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2">Sıra</th>
                <th className="px-3 py-2">Hizmet Türü</th>
                <th className="px-3 py-2">İşe Giriş</th>
                <th className="px-3 py-2">İşten Çıkış</th>
                <th className="px-3 py-2">Süre (360)</th>
                <th className="px-3 py-2">PGS</th>
                <th className="px-3 py-2">Oran</th>
                <th className="px-3 py-2">Açıklama</th>
                <th className="px-3 py-2 text-center">Elle Giriş</th>
                <th className="px-3 py-2 w-14" />
              </tr>
            </thead>
            <tbody>
              {satirlar.map((s, idx) => {
                const sureHesap = tarihSureGun(s.ise_giris_tarihi, s.isten_cikis_tarihi)
                return (
                  <tr key={s.key} className="border-t border-slate-100 align-top">
                    <td className="px-3 py-2 text-slate-500">{idx + 1}</td>
                    <td className="px-3 py-2">
                      <select
                        lang="tr"
                        value={s.hizmet_turu}
                        onChange={e => satirDegistir(idx, { hizmet_turu: e.target.value as HizmetTuru })}
                        className="px-2 py-1.5 border border-slate-300 rounded-lg text-sm"
                      >
                        <option value="kamu">Kamu</option>
                        <option value="ozel">{'\u00D6zel'}</option>
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        key={`${s.key}-giris`}
                        type="date"
                        min="1950-01-01"
                        defaultValue={s.ise_giris_tarihi || ''}
                        onChange={e => {
                          const v = e.target.value
                          const iso = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ggAayyyyToIso(v) || ''
                          satirDegistir(idx, { ise_giris_tarihi: iso })
                        }}
                        className="px-2 py-1.5 border border-slate-300 rounded-lg text-sm"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        key={`${s.key}-cikis`}
                        type="date"
                        min="1950-01-01"
                        defaultValue={s.isten_cikis_tarihi || ''}
                        onChange={e => {
                          const v = e.target.value
                          if (!v) {
                            satirDegistir(idx, { isten_cikis_tarihi: '' })
                            return
                          }
                          const iso = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ggAayyyyToIso(v) || ''
                          satirDegistir(idx, { isten_cikis_tarihi: iso })
                        }}
                        className="px-2 py-1.5 border border-slate-300 rounded-lg text-sm"
                        title="Boş bırakılırsa bugüne kadar devam eder"
                      />
                    </td>
                    <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                      {sureHesap == null ? '—' : yagMetin(sureHesap)}
                    </td>
                    <td className="px-3 py-2">
                      {s.elle_giris ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            value={s.pgs_yil}
                            onChange={e =>
                              satirDegistir(idx, { pgs_yil: Math.max(0, Number(e.target.value) || 0) })
                            }
                            className="w-12 px-1 py-1 border border-slate-300 rounded text-sm"
                            title="Yıl"
                          />
                          <span className="text-xs text-slate-400">y</span>
                          <input
                            type="number"
                            min={0}
                            max={11}
                            value={s.pgs_ay}
                            onChange={e =>
                              satirDegistir(idx, { pgs_ay: Math.max(0, Number(e.target.value) || 0) })
                            }
                            className="w-12 px-1 py-1 border border-slate-300 rounded text-sm"
                            title="Ay"
                          />
                          <span className="text-xs text-slate-400">a</span>
                          <input
                            type="number"
                            min={0}
                            max={29}
                            value={s.pgs_gun}
                            onChange={e =>
                              satirDegistir(idx, { pgs_gun: Math.max(0, Number(e.target.value) || 0) })
                            }
                            className="w-12 px-1 py-1 border border-slate-300 rounded text-sm"
                            title="Gün"
                          />
                          <span className="text-xs text-slate-400">g</span>
                        </div>
                      ) : (
                        <div className="min-w-[9rem] px-2 py-1.5 rounded-lg text-sm bg-slate-50 border border-slate-200 text-slate-700 whitespace-nowrap">
                          {yagMetin(yagToGun(s.pgs_yil, s.pgs_ay, s.pgs_gun))}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                      {degerlendirmeOraniMetni(s.hizmet_turu)}
                    </td>
                    <td className="px-3 py-2">
                      <div className="min-w-[11rem] px-2 py-1.5 rounded-lg text-sm bg-slate-50 border border-slate-200 text-slate-700">
                        {hizmetTuruAciklama(s.hizmet_turu)}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={s.elle_giris}
                        onChange={e => {
                          const checked = e.target.checked
                          if (checked) {
                            const sure = tarihSureGun(s.ise_giris_tarihi, s.isten_cikis_tarihi) ?? 0
                            satirDegistir(idx, { elle_giris: true, ...pgsFromGun(sure) })
                          } else {
                            satirDegistir(idx, { elle_giris: false })
                          }
                        }}
                        className="h-4 w-4 rounded border-slate-300"
                        title="İşaretlenirse PGS düzenlenebilir"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSatirlar(rows => (rows.length <= 1 ? rows : rows.filter((_, i) => i !== idx)))
                        }
                        className="text-xs text-red-600"
                      >
                        Sil
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <button
          type="button"
          onClick={() => setSatirlar(rows => [...rows, bosSatir()])}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg hover:bg-slate-50"
        >
          Dönem Ekle
        </button>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Not (isteğe bağlı)</label>
          <textarea
            value={not}
            onChange={e => setNot(e.target.value)}
            rows={2}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>

        <button
          type="button"
          disabled={isPending}
          onClick={kaydet}
          className="px-4 py-2 text-sm font-medium bg-slate-800 text-white rounded-lg hover:bg-slate-700 disabled:opacity-60"
        >
          {isPending ? 'Kaydediliyor…' : 'Kaydet'}
        </button>
      </div>

      <div className="min-w-0 xl:ml-auto xl:w-[min(100%,52rem)]">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Önizleme</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm mb-4 pb-4 border-b border-slate-100">
            <div>
              <p className="text-xs text-slate-500">Sicil No</p>
              <p className="font-mono text-slate-800">{secilenSicil || '—'}</p>
              <p className="text-xs text-slate-500 mt-2">Askerlik</p>
              <p className="text-slate-800">{askerlikKisisel}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Adı Soyadı</p>
              <p className="font-medium text-slate-800">{secilen?.ad_soyad || '—'}</p>
              <p className="text-xs text-slate-500 mt-2">Müdürlüğü</p>
              <p className="text-slate-800">{mudurluk || '—'}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm mb-4 pb-4 border-b border-slate-100">
            <div className="space-y-3">
              <div>
                <p className="text-xs text-slate-500">İlk yükseköğrenim</p>
                {yuksekOgrenimOniz ? (
                  <div className="mt-1 text-slate-800 space-y-0.5">
                    <p className="font-medium">{yuksekOgrenimOniz.tur}</p>
                    <p>{yuksekOgrenimOniz.okulBolum}</p>
                    <p>Mezuniyet: {yuksekOgrenimOniz.mezuniyetGoster}</p>
                  </div>
                ) : (
                  <p className="mt-1 text-amber-700">Yükseköğrenim kaydı bulunamadı.</p>
                )}
              </div>
              {ogrenimMerdiven.length > 0 && (
                <div>
                  <p className="text-xs text-slate-500">Mevcut öğrenim sırası</p>
                  <ol className="mt-1 space-y-2">
                    {ogrenimMerdiven.map(b => (
                      <li key={b.oncelik} className="text-slate-800">
                        <span className="font-medium">{b.etiket}</span>
                        {b.kayit ? (
                          <span className="block text-xs text-slate-600">
                            {b.kayit.okulBolum} — Mezuniyet: {b.kayit.mezuniyetGoster}
                          </span>
                        ) : (
                          <span className="block text-xs text-slate-400">Kayıt yok</span>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
            <div>
              <p className="text-xs text-slate-500">Kıdem yılı</p>
              <p className="mt-1 text-slate-800">
                {(onizlemeCtx?.kidem_yil ?? 0)} yıl {(onizlemeCtx?.kidem_ay ?? 0)} ay{' '}
                {(onizlemeCtx?.kidem_gun ?? 0)} gün
              </p>
            </div>
          </div>

          {!onizleme ? (
            <p className="text-sm text-slate-500">İşe giriş tarihi girildikçe hesaplama burada görünür.</p>
          ) : (
            <div className="space-y-4 text-sm">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
                  Hesaplama Bilgileri
                </p>
                <div className="overflow-x-auto border border-slate-100 rounded-lg">
                  <table className="min-w-full text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-2 py-1.5 text-left">Sıra</th>
                        <th className="px-2 py-1.5 text-left">Hizmet Türü</th>
                        <th className="px-2 py-1.5 text-left">İşe Giriş</th>
                        <th className="px-2 py-1.5 text-left">İşten Çıkış</th>
                        <th className="px-2 py-1.5 text-left">Süre</th>
                        <th className="px-2 py-1.5 text-left">Oran</th>
                        <th className="px-2 py-1.5 text-left">Değerlendirilecek</th>
                        <th className="px-2 py-1.5 text-left">Açıklama</th>
                      </tr>
                    </thead>
                    <tbody>
                      {onizleme.satirlar.map(s => (
                        <tr key={s.sira_no} className="border-t border-slate-100">
                          <td className="px-2 py-1.5">{s.sira_no}</td>
                          <td className="px-2 py-1.5">{s.hizmet_turu === 'ozel' ? '\u00D6zel' : 'Kamu'}</td>
                          <td className="px-2 py-1.5">{s.iseGirisGoster}</td>
                          <td className="px-2 py-1.5">{s.istenCikisGoster}</td>
                          <td className="px-2 py-1.5">
                            {yagMetin(s.sureGun)}
                            {s.mezuniyetOncesiKirpildi ? (
                              <div className="text-amber-800">Mezuniyet sonrası sayılan süre</div>
                            ) : null}
                          </td>
                          <td className="px-2 py-1.5">{s.degerlendirmeOrani}</td>
                          <td className="px-2 py-1.5">{yagMetin(s.degerlendirilecekGun)}</td>
                          <td className="px-2 py-1.5 text-slate-600">{s.aciklama}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
                  Değerlendirme Bilgileri
                </p>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="min-w-full text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-2 py-1.5 text-left">Sıra No</th>
                        <th className="px-2 py-1.5 text-left">Kalem</th>
                        <th className="px-2 py-1.5 text-left">Süre</th>
                        <th className="px-2 py-1.5 text-left">Açıklama</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-t border-slate-100">
                        <td className="px-2 py-1.5">1</td>
                        <td className="px-2 py-1.5">Kamu (çakışmasız)</td>
                        <td className="px-2 py-1.5">{yagMetin(onizleme.kamuGun)}</td>
                        <td className="px-2 py-1.5 text-slate-600">4/4 oranında değerlendirilir</td>
                      </tr>
                      <tr className="border-t border-slate-100">
                        <td className="px-2 py-1.5">2</td>
                        <td className="px-2 py-1.5">{'\u00D6zel'} (ham)</td>
                        <td className="px-2 py-1.5">{yagMetin(onizleme.ozelHamGun)}</td>
                        <td className="px-2 py-1.5 text-slate-600">Oran öncesi süre</td>
                      </tr>
                      <tr className="border-t border-slate-100">
                        <td className="px-2 py-1.5">3</td>
                        <td className="px-2 py-1.5">{'\u00D6zel'} (3/4 sonrası)</td>
                        <td className="px-2 py-1.5">{yagMetin(onizleme.ozelOranliGun)}</td>
                        <td className="px-2 py-1.5 text-slate-600">
                          {onizleme.ozelTavanKesildi
                            ? '6 yıl sınırına tabi (2.160 gün tavanı uygulandı)'
                            : '6 yıl sınırına tabi'}
                        </td>
                      </tr>
                      <tr className="border-t border-slate-100">
                        <td className="px-2 py-1.5">4</td>
                        <td className="px-2 py-1.5">Askerlik (hesaba dahil)</td>
                        <td className="px-2 py-1.5">
                          {onizleme.askerlikGun > 0 ? yagMetin(onizleme.askerlikGun) : '—'}
                        </td>
                        <td className="px-2 py-1.5 text-slate-600">Kamu ile birlikte 4/4</td>
                      </tr>
                      <tr className="border-t border-slate-100 font-medium">
                        <td className="px-2 py-1.5">5</td>
                        <td className="px-2 py-1.5">Toplam hesaplanan süre</td>
                        <td className="px-2 py-1.5">{yagMetin(onizleme.toplamGun)}</td>
                        <td className="px-2 py-1.5 text-slate-600">Kamu + özel (oranlı, tavanlı)</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
                  Hedef kadro (68/B şartı)
                </p>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="min-w-full text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-2 py-1.5 text-left">Sıra No</th>
                        <th className="px-2 py-1.5 text-left">Değerlendirilen</th>
                        <th className="px-2 py-1.5 text-left">Askerlik</th>
                        <th className="px-2 py-1.5 text-left">Gereken</th>
                        <th className="px-2 py-1.5 text-left">Eksik Hizmet Süresi</th>
                        <th className="px-2 py-1.5 text-left">Açıklama</th>
                      </tr>
                    </thead>
                    <tbody>
                      {hedefTablo.map(r => (
                        <tr key={r.sira} className="border-t border-slate-100">
                          <td className="px-2 py-1.5">{r.sira}</td>
                          <td className="px-2 py-1.5">{r.degerlendirilen}</td>
                          <td className="px-2 py-1.5">{r.askerlik}</td>
                          <td className="px-2 py-1.5">{r.gereken}</td>
                          <td className="px-2 py-1.5">{r.eksik}</td>
                          <td className="px-2 py-1.5 text-slate-700">{r.aciklama}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
