'use client'

import { useEffect, useRef, useState } from 'react'
import {
  yokBirimListele,
  yokProgramListele,
  yokUniversiteAra,
  type YokSecenek,
} from '@/app/(dashboard)/tanimlar/yok-katalog/actions'
import {
  atlasDuzeyFiltre,
  lisansustuMu,
  type AtlasKatalogModu,
} from '@/lib/yok-duzey'

export type { AtlasKatalogModu }
export { atlasDuzeyFiltre, lisansustuMu }

export type YokOgrenimSecim = {
  yok_universite_id: number | null
  yok_akademik_birim_id: number | null
  yok_program_id: number | null
  ogrenim_suresi_yil: number | null
  okul_adi: string | null
  bolum: string | null
  /** Atlas düzeyinden türetilen öneri: LISANS → Lisans, ÖNLİSANS → Önlisans */
  ogrenim_turu_onerisi: string | null
  /** Lisansüstü serbest enstitü adı (Atlas’ta enstitü/program yok) */
  enstitu_adi: string | null
  /** Seçilen akademik birim görünen adı (düzenleme formu) */
  akademik_birim_adi: string | null
}

type Props = {
  value: YokOgrenimSecim
  onChange: (v: YokOgrenimSecim) => void
  /** Seçili öğrenim türü — program/üniversite filtresi */
  ogrenimTuru?: string | null
  disabled?: boolean
  /** Listede yok açık mı (üst form serbest metin göstersin) */
  onListeDisiChange?: (listeDisi: boolean) => void
}

const inputCls =
  'w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500 disabled:bg-slate-50'

function duzeydenTur(duzey: string | null | undefined): string | null {
  const d = String(duzey ?? '').toLocaleUpperCase('tr-TR')
  if (d.includes('ÖNL') || d.includes('ONL')) return 'Önlisans'
  if (d.includes('LISANS') || d.includes('LİSANS')) return 'Lisans'
  return null
}

function varsayilanSure(modu: AtlasKatalogModu | null): number | null {
  if (modu === 'YUKSEK_LISANS') return 2
  if (modu === 'DOKTORA') return 4
  return null
}

function okulAdiBirlesik(uniAdi: string | null | undefined, enstitu: string | null | undefined): string | null {
  const u = String(uniAdi ?? '').trim()
  const e = String(enstitu ?? '').trim()
  if (u && e) return `${u} / ${e}`
  return u || e || null
}

export const bosYokSecim = (): YokOgrenimSecim => ({
  yok_universite_id: null,
  yok_akademik_birim_id: null,
  yok_program_id: null,
  ogrenim_suresi_yil: null,
  okul_adi: null,
  bolum: null,
  ogrenim_turu_onerisi: null,
  enstitu_adi: null,
  akademik_birim_adi: null,
})

export default function YokOgrenimKademeliSecim({
  value,
  onChange,
  ogrenimTuru,
  disabled,
  onListeDisiChange,
}: Props) {
  const [uniQ, setUniQ] = useState('')
  const [uniList, setUniList] = useState<YokSecenek[]>([])
  const [uniAraniyor, setUniAraniyor] = useState(false)
  const [birimList, setBirimList] = useState<YokSecenek[]>([])
  const [progList, setProgList] = useState<
    Array<YokSecenek & { ogrenim_suresi_yil: number | null; duzey: string | null }>
  >([])
  const [listeDisi, setListeDisi] = useState(() => atlasDuzeyFiltre(ogrenimTuru) == null)
  const uniReq = useRef(0)
  const oncekiDuzey = useRef<ReturnType<typeof atlasDuzeyFiltre> | undefined>(undefined)
  const duzey = atlasDuzeyFiltre(ogrenimTuru)
  const katalogUygun = duzey != null
  const lisansustu = lisansustuMu(duzey)

  // İlk mount: mevcut değeri koru (düzenleme). Sonraki tür değişiminde sıfırla.
  useEffect(() => {
    if (oncekiDuzey.current === undefined) {
      oncekiDuzey.current = duzey
      if (!katalogUygun) {
        setListeDisi(true)
        onListeDisiChange?.(true)
      } else {
        setListeDisi(false)
        onListeDisiChange?.(false)
      }
      if (value.okul_adi) setUniQ(value.okul_adi.split(' / ')[0] ?? '')
      else if (value.yok_universite_id == null && !katalogUygun) setListeDisi(true)
      return
    }
    if (oncekiDuzey.current === duzey) return
    oncekiDuzey.current = duzey
    setUniQ('')
    setUniList([])
    setBirimList([])
    setProgList([])
    if (!katalogUygun) {
      setListeDisi(true)
      onListeDisiChange?.(true)
    } else {
      setListeDisi(false)
      onListeDisiChange?.(false)
    }
    onChange(bosYokSecim())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duzey])

  useEffect(() => {
    if (listeDisi || !katalogUygun) {
      setUniList([])
      return
    }
    const q = uniQ
    const id = ++uniReq.current
    setUniAraniyor(true)
    const t = window.setTimeout(() => {
      void (async () => {
        try {
          // Lisansüstü: tüm YÖK üniversiteleri; önlisans/lisans: ilgili programı olanlar
          const list = await yokUniversiteAra(q, 40, lisansustu ? null : duzey)
          if (uniReq.current === id) setUniList(list)
        } catch {
          if (uniReq.current === id) setUniList([])
        } finally {
          if (uniReq.current === id) setUniAraniyor(false)
        }
      })()
    }, 280)
    return () => window.clearTimeout(t)
  }, [uniQ, duzey, listeDisi, katalogUygun, lisansustu])

  useEffect(() => {
    if (!value.yok_universite_id || listeDisi || lisansustu) {
      setBirimList([])
      return
    }
    let iptal = false
    void (async () => {
      try {
        // Lisans/Önlisans: yalnız o düzeyde programı olan birimler (MYO → önlisans)
        const list = await yokBirimListele(value.yok_universite_id!, '', 120, duzey)
        if (!iptal) setBirimList(list)
      } catch {
        if (!iptal) setBirimList([])
      }
    })()
    return () => {
      iptal = true
    }
  }, [value.yok_universite_id, listeDisi, lisansustu, duzey])

  useEffect(() => {
    if (!value.yok_universite_id || listeDisi || lisansustu) {
      setProgList([])
      return
    }
    let iptal = false
    void (async () => {
      try {
        const list = await yokProgramListele({
          universiteId: value.yok_universite_id!,
          birimId: value.yok_akademik_birim_id,
          duzey,
          limit: 150,
        })
        if (!iptal) setProgList(list)
      } catch {
        if (!iptal) setProgList([])
      }
    })()
    return () => {
      iptal = true
    }
  }, [value.yok_universite_id, value.yok_akademik_birim_id, duzey, listeDisi, lisansustu])

  function uniSec(u: YokSecenek) {
    setUniQ(u.adi)
    const sure = varsayilanSure(duzey)
    onChange({
      ...bosYokSecim(),
      yok_universite_id: u.id,
      okul_adi: lisansustu ? okulAdiBirlesik(u.adi, value.enstitu_adi) : u.adi,
      enstitu_adi: lisansustu ? value.enstitu_adi : null,
      bolum: lisansustu ? value.bolum : null,
      ogrenim_suresi_yil: lisansustu ? sure : null,
      ogrenim_turu_onerisi: null,
    })
  }

  function birimSec(idStr: string) {
    const id = idStr ? Number(idStr) : null
    const b = birimList.find(x => x.id === id)
    onChange({
      ...value,
      yok_akademik_birim_id: id,
      akademik_birim_adi: b?.adi ?? null,
      yok_program_id: null,
      ogrenim_suresi_yil: null,
      bolum: null,
      ogrenim_turu_onerisi: null,
    })
  }

  function programSec(idStr: string) {
    const id = idStr ? Number(idStr) : null
    const p = progList.find(x => x.id === id)
    onChange({
      ...value,
      yok_program_id: id,
      ogrenim_suresi_yil: p?.ogrenim_suresi_yil ?? null,
      bolum: p ? p.adi.replace(/\s*\([^)]*\)\s*$/, '').trim() : null,
      ogrenim_turu_onerisi: duzeydenTur(p?.duzey),
    })
  }

  function enstituDegistir(enstitu: string) {
    const uniAdi =
      value.okul_adi?.split(' / ')[0] ||
      uniList.find(u => u.id === value.yok_universite_id)?.adi ||
      uniQ ||
      null
    onChange({
      ...value,
      enstitu_adi: enstitu || null,
      okul_adi: okulAdiBirlesik(uniAdi, enstitu),
      ogrenim_suresi_yil: value.ogrenim_suresi_yil ?? varsayilanSure(duzey),
    })
  }

  function bolumDegistir(bolum: string) {
    onChange({
      ...value,
      bolum: bolum || null,
      ogrenim_suresi_yil: value.ogrenim_suresi_yil ?? varsayilanSure(duzey),
    })
  }

  const seciliUniAdi = (() => {
    if (value.yok_universite_id) {
      const fromList = uniList.find(u => u.id === value.yok_universite_id)?.adi
      if (fromList) return fromList
      if (value.okul_adi) return value.okul_adi.split(' / ')[0]
    }
    return null
  })()

  const duzeyEtiket =
    duzey === 'LISANS'
      ? 'Lisans'
      : duzey === 'ÖNLISANS'
        ? 'Önlisans'
        : duzey === 'YUKSEK_LISANS'
          ? 'Yüksek Lisans'
          : duzey === 'DOKTORA'
            ? 'Doktora'
            : null

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">YÖK Kataloğu</p>
        <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            checked={listeDisi || !katalogUygun}
            disabled={disabled || !katalogUygun}
            onChange={e => {
              const on = e.target.checked
              setListeDisi(on)
              onListeDisiChange?.(on)
              if (on) onChange(bosYokSecim())
            }}
          />
          Listede yok (serbest metin)
        </label>
      </div>

      {!katalogUygun && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-2.5 py-2">
          Bu öğrenim türü için YÖK üniversite kataloğu bağlanmıyor. Okul ve bölümü serbest yazın.
        </p>
      )}

      {katalogUygun && !listeDisi ? (
        <>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Üniversite ara
              {duzeyEtiket ? (
                <span className="ml-1 font-normal text-slate-400">
                  (
                  {lisansustu
                    ? 'YÖK üniversiteleri · lisansüstü enstitü bünyesinde'
                    : `${duzeyEtiket} programı olanlar`}
                  )
                </span>
              ) : null}
            </label>
            <input
              value={uniQ}
              disabled={disabled}
              onChange={e => setUniQ(e.target.value)}
              placeholder="Üniversite adı yazın…"
              className={inputCls}
              autoComplete="off"
            />
            {seciliUniAdi && value.yok_universite_id ? (
              <p className="mt-1 text-xs text-slate-600">
                Seçili: <span className="font-medium text-slate-800">{seciliUniAdi}</span>
                <button
                  type="button"
                  className="ml-2 text-slate-500 underline hover:text-slate-800"
                  onClick={() => {
                    setUniQ('')
                    onChange(bosYokSecim())
                  }}
                >
                  Temizle
                </button>
              </p>
            ) : null}
            <ul className="mt-1.5 max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
              {uniAraniyor && uniList.length === 0 ? (
                <li className="px-3 py-2 text-xs text-slate-400">Aranıyor…</li>
              ) : uniList.length === 0 ? (
                <li className="px-3 py-2 text-xs text-slate-400">
                  {uniQ.trim() ? 'Sonuç yok.' : 'Yazmaya başlayın veya boş bırakıp ilk üniversiteleri görün.'}
                </li>
              ) : (
                uniList.map(u => (
                  <li key={u.id}>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => uniSec(u)}
                      className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-50 ${
                        value.yok_universite_id === u.id ? 'bg-slate-100 font-medium' : 'text-slate-800'
                      }`}
                    >
                      {u.adi}
                      {u.ekstra ? <span className="text-slate-400 text-xs ml-1">· {u.ekstra}</span> : null}
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>

          {lisansustu ? (
            <>
              <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-2.5 py-2">
                YÖK’e göre yüksek lisans / doktora programları enstitü bünyesinde açılır. Atlas yalnızca
                önlisans–lisans (YKS) listeler; enstitü ve program adını buraya yazın.
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Enstitü</label>
                <input
                  value={value.enstitu_adi ?? ''}
                  disabled={disabled || !value.yok_universite_id}
                  onChange={e => enstituDegistir(e.target.value)}
                  placeholder="Örn. Sosyal Bilimler Enstitüsü"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Program / anabilim dalı
                </label>
                <input
                  value={value.bolum ?? ''}
                  disabled={disabled || !value.yok_universite_id}
                  onChange={e => bolumDegistir(e.target.value)}
                  placeholder="Örn. Kamu Yönetimi"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Öğrenim süresi (yıl)
                </label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={value.ogrenim_suresi_yil ?? ''}
                  disabled={disabled || !value.yok_universite_id}
                  onChange={e => {
                    const n = e.target.value === '' ? null : Number(e.target.value)
                    onChange({
                      ...value,
                      ogrenim_suresi_yil: n != null && Number.isFinite(n) ? n : null,
                    })
                  }}
                  className={inputCls}
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Varsayılan: {duzey === 'DOKTORA' ? 'doktora 4 yıl' : 'yüksek lisans 2 yıl'} (düzenlenebilir).
                </p>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Akademik birim</label>
                <select
                  className={inputCls}
                  disabled={disabled || !value.yok_universite_id}
                  value={value.yok_akademik_birim_id ?? ''}
                  onChange={e => birimSec(e.target.value)}
                >
                  <option value="">— Birim (opsiyonel) —</option>
                  {birimList.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.adi}
                      {b.ekstra ? ` · ${b.ekstra}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Program</label>
                <select
                  className={inputCls}
                  disabled={disabled || !value.yok_universite_id}
                  value={value.yok_program_id ?? ''}
                  onChange={e => programSec(e.target.value)}
                >
                  <option value="">— Program seç —</option>
                  {progList.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.adi}
                      {p.ogrenim_suresi_yil != null ? ` · ${p.ogrenim_suresi_yil} yıl` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {value.ogrenim_suresi_yil != null && (
                <p className="text-xs text-slate-600">
                  Öğrenim süresi:{' '}
                  <span className="font-medium tabular-nums">{value.ogrenim_suresi_yil} yıl</span>
                </p>
              )}
            </>
          )}
        </>
      ) : katalogUygun ? (
        <p className="text-xs text-slate-500">
          Serbest okul / bölüm alanlarını aşağıdan doldurun (lise, yurtdışı, kapanmış program vb.).
        </p>
      ) : null}
    </div>
  )
}
