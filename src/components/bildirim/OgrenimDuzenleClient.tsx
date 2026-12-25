'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ogrenimSatirGuncelle } from '@/app/(dashboard)/bildirim/ogrenim/actions'
import BildirimIslemTamamlanamadiModal from '@/components/bildirim/BildirimIslemTamamlanamadiModal'
import { bildirimIslemTamamlanamadiMi } from '@/lib/bildirim-islem-mesaj'
import { yokOgrenimEslemeOneriTek } from '@/app/(dashboard)/rapor/yok-ogrenim-esleme/actions'
import OgrenimIsaretAciklama from '@/components/bildirim/OgrenimIsaretAciklama'
import YokOgrenimKademeliSecim, {
  atlasDuzeyFiltre,
  bosYokSecim,
  lisansustuMu,
  type YokOgrenimSecim,
} from '@/components/bildirim/YokOgrenimKademeliSecim'
import { broadcastIntradaRefresh } from '@/lib/intrada-tab-sync'
import { baslikYazimControlledChange } from '@/lib/tr-baslik-yazim-dom'
import type { YokFuzzyOneri } from '@/lib/yok-fuzzy-esleme'

export type OgrenimDuzenleKayit = {
  id: number
  sicil_no: string
  ad_soyad: string | null
  ogrenim_turu: string | null
  okul_adi: string | null
  bolum: string | null
  meslegi: string | null
  mezuniyet_tarihi: string | null
  mezuniyet_yili: number | null
  varsayilan: boolean
  kadrosu_ile_ilgili: boolean
  teknik_ogrenim: boolean
  yok_universite_id: number | null
  yok_akademik_birim_id: number | null
  yok_program_id: number | null
  ogrenim_suresi_yil: number | null
  yok_universite_adi: string | null
  yok_akademik_birim_adi: string | null
  yok_program_adi: string | null
}

type Props = {
  kayit: OgrenimDuzenleKayit
  ogrenimTurleri: { id: number; isim: string }[]
}

function mezuniyetInput(k: OgrenimDuzenleKayit): string {
  const raw = String(k.mezuniyet_tarihi ?? '').trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10)
  if (k.mezuniyet_yili) return `${k.mezuniyet_yili}-01-01`
  return ''
}

function enstituFromOkul(okul: string | null, uniAdi: string | null): string | null {
  const o = String(okul ?? '').trim()
  if (!o.includes(' / ')) return null
  const [left, ...rest] = o.split(' / ')
  if (uniAdi && left.trim() === uniAdi.trim()) return rest.join(' / ').trim() || null
  return rest.join(' / ').trim() || null
}

function yokBaslangic(k: OgrenimDuzenleKayit): YokOgrenimSecim {
  const modu = atlasDuzeyFiltre(k.ogrenim_turu)
  const ls = lisansustuMu(modu)
  return {
    ...bosYokSecim(),
    yok_universite_id: k.yok_universite_id,
    yok_akademik_birim_id: k.yok_akademik_birim_id,
    yok_program_id: k.yok_program_id,
    ogrenim_suresi_yil: k.ogrenim_suresi_yil,
    okul_adi: k.okul_adi ?? k.yok_universite_adi,
    bolum: k.bolum ?? k.yok_program_adi,
    akademik_birim_adi: k.yok_akademik_birim_adi,
    enstitu_adi: ls
      ? enstituFromOkul(k.okul_adi, k.yok_universite_adi) ?? k.yok_akademik_birim_adi
      : null,
    ogrenim_turu_onerisi: null,
  }
}

export default function OgrenimDuzenleClient({ kayit, ogrenimTurleri }: Props) {
  const router = useRouter()
  const [ogrenimTuru, setOgrenimTuru] = useState(
    () => kayit.ogrenim_turu || ogrenimTurleri[0]?.isim || '',
  )
  const [yok, setYok] = useState<YokOgrenimSecim>(() => yokBaslangic(kayit))
  const [okulAdi, setOkulAdi] = useState(() => kayit.okul_adi ?? '')
  const [akademikBirimAdi, setAkademikBirimAdi] = useState(
    () => kayit.yok_akademik_birim_adi ?? '',
  )
  const [bolum, setBolum] = useState(() => kayit.bolum ?? '')
  const [meslegi, setMeslegi] = useState(() => kayit.meslegi ?? '')
  const [mezuniyetTarihi, setMezuniyetTarihi] = useState(() => mezuniyetInput(kayit))
  const [varsayilan, setVarsayilan] = useState(() => !!kayit.varsayilan)
  const [kadrosuIleIlgili, setKadrosuIleIlgili] = useState(() => !!kayit.kadrosu_ile_ilgili)
  const [teknikOgrenim, setTeknikOgrenim] = useState(() => !!kayit.teknik_ogrenim)
  const [hata, setHata] = useState<string | null>(null)
  const [islemTamamlanamadiAcik, setIslemTamamlanamadiAcik] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [fuzzyOneriler, setFuzzyOneriler] = useState<YokFuzzyOneri[] | null>(null)
  const [fuzzyMsg, setFuzzyMsg] = useState<string | null>(null)

  const modu = useMemo(() => atlasDuzeyFiltre(ogrenimTuru), [ogrenimTuru])
  const ls = lisansustuMu(modu)

  const birimGosterilen = ls
    ? yok.enstitu_adi || akademikBirimAdi
    : yok.akademik_birim_adi || akademikBirimAdi

  const okulKatalogdan = Boolean(yok.yok_universite_id) && (ls || Boolean(yok.yok_program_id))
  const birimKatalogdan = ls
    ? Boolean(yok.yok_universite_id)
    : Boolean(yok.yok_akademik_birim_id)
  const bolumKatalogdan = !ls && Boolean(yok.yok_program_id)

  function yokUygula(next: YokOgrenimSecim) {
    setYok(next)
    if (next.okul_adi != null) setOkulAdi(next.okul_adi)
    if (next.bolum != null) setBolum(next.bolum)
    if (ls) setAkademikBirimAdi(next.enstitu_adi ?? '')
    else setAkademikBirimAdi(next.akademik_birim_adi ?? '')
    if (next.ogrenim_turu_onerisi) setOgrenimTuru(next.ogrenim_turu_onerisi)
  }

  function kaydet() {
    setHata(null)
    if (!ogrenimTuru.trim() && !okulAdi.trim()) {
      setHata('Öğrenim türü veya okul bilgisi girin.')
      return
    }
    startTransition(async () => {
      const res = await ogrenimSatirGuncelle(kayit.id, {
        ogrenim_turu: ogrenimTuru,
        okul_adi: (yok.okul_adi ?? okulAdi) || null,
        bolum: (yok.bolum ?? bolum) || null,
        mezuniyet_tarihi: mezuniyetTarihi || null,
        meslegi: meslegi || null,
        varsayilan,
        kadrosu_ile_ilgili: kadrosuIleIlgili,
        teknik_ogrenim: teknikOgrenim,
        yok_universite_id: yok.yok_universite_id,
        yok_akademik_birim_id: yok.yok_akademik_birim_id,
        yok_program_id: yok.yok_program_id,
        ogrenim_suresi_yil: yok.ogrenim_suresi_yil,
      })
      if (bildirimIslemTamamlanamadiMi(res)) {
        setIslemTamamlanamadiAcik(true)
        return
      }
      if (res.hata) {
        setHata(res.hata)
        return
      }
      broadcastIntradaRefresh('ogrenim')
      if (typeof window !== 'undefined' && window.opener) {
        try {
          window.opener.postMessage(
            { source: 'intrada-ogrenim-duzenle', type: 'refresh' },
            window.location.origin,
          )
        } catch {
          window.opener.postMessage({ source: 'intrada-ogrenim-duzenle', type: 'refresh' }, '*')
        }
      }
      if (typeof window !== 'undefined') window.close()
      else router.push('/bildirim/ogrenim')
    })
  }

  return (
    <>
    <div className="space-y-6">
      {hata && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">{hata}</div>
      )}

      <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Personel</p>
        <p className="text-sm font-medium text-slate-800">
          {kayit.ad_soyad ?? '—'}{' '}
          <span className="font-mono text-xs text-slate-500 ml-1">{kayit.sicil_no}</span>
        </p>
        <p className="text-xs text-slate-500 mt-1">Kayıt no: {kayit.id} · mevcut satır güncellenir</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl border border-slate-200 bg-white">
        <label className="text-xs text-slate-600 md:col-span-2">
          Öğrenim türü
          <select
            className="mt-1 w-full border rounded-lg px-2 py-1.5 text-sm bg-white"
            value={ogrenimTuru}
            disabled={isPending}
            onChange={e => {
              const tur = e.target.value
              setOgrenimTuru(tur)
              setYok(bosYokSecim())
              setOkulAdi('')
              setAkademikBirimAdi('')
              setBolum('')
            }}
          >
            {ogrenimTurleri.map(t => (
              <option key={t.id} value={t.isim}>
                {t.isim}
              </option>
            ))}
          </select>
        </label>

        <div className="md:col-span-2">
          <YokOgrenimKademeliSecim
            key={`yok-edit-${ogrenimTuru}`}
            value={yok}
            ogrenimTuru={ogrenimTuru}
            disabled={isPending}
            onChange={yokUygula}
          />
          {(!yok.yok_program_id || (ls && !yok.yok_universite_id)) && (okulAdi || bolum) ? (
            <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  className="text-xs font-medium text-slate-800 underline disabled:opacity-50"
                  onClick={() => {
                    setFuzzyMsg(null)
                    startTransition(async () => {
                      const res = await yokOgrenimEslemeOneriTek({
                        okul_adi: okulAdi || null,
                        bolum: bolum || null,
                        ogrenim_turu: ogrenimTuru,
                      })
                      if (res.hata) {
                        setFuzzyMsg(res.hata)
                        setFuzzyOneriler([])
                      } else {
                        setFuzzyOneriler(res.oneriler)
                        setFuzzyMsg(res.oneriler.length ? null : 'Uygun öneri bulunamadı.')
                      }
                    })
                  }}
                >
                  Metinden YÖK önerisi getir
                </button>
                {fuzzyMsg ? <span className="text-xs text-slate-500">{fuzzyMsg}</span> : null}
              </div>
              {fuzzyOneriler && fuzzyOneriler.length > 0 ? (
                <ul className="space-y-1">
                  {fuzzyOneriler.map((o, i) => (
                    <li key={`${o.universite_id}-${o.program_id}-${i}`}>
                      <button
                        type="button"
                        disabled={isPending}
                        className="w-full text-left text-xs px-2 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50"
                        onClick={() => {
                          yokUygula({
                            ...yok,
                            yok_universite_id: o.universite_id,
                            yok_akademik_birim_id: o.akademik_birim_id,
                            yok_program_id: o.program_id,
                            ogrenim_suresi_yil: o.ogrenim_suresi_yil,
                            okul_adi: o.akademik_birim_adi
                              ? `${o.universite_adi} / ${o.akademik_birim_adi}`
                              : o.universite_adi,
                            bolum: o.program_adi
                              ? o.program_adi.replace(/\s*\([^)]*\)\s*$/, '').trim()
                              : yok.bolum,
                            akademik_birim_adi: o.akademik_birim_adi,
                            enstitu_adi: ls ? o.akademik_birim_adi : yok.enstitu_adi,
                          })
                          setAkademikBirimAdi(o.akademik_birim_adi ?? '')
                          setFuzzyMsg(`Uygulandı: ${o.guven} güven · skor ${o.toplam_skor}`)
                        }}
                      >
                        <span className="font-medium text-slate-800">{o.universite_adi}</span>
                        {o.program_adi ? (
                          <span className="text-slate-600"> / {o.program_adi}</span>
                        ) : null}
                        <span className="text-slate-400 ml-1">
                          ({o.guven} · {o.toplam_skor})
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>

        <label className="text-xs text-slate-600 md:col-span-2">
          Okul adı
          <input
            className="mt-1 w-full border rounded-lg px-2 py-1.5 text-sm disabled:bg-slate-50"
            value={okulAdi}
            disabled={isPending || okulKatalogdan}
            onChange={e =>
              baslikYazimControlledChange(e, v => {
                setOkulAdi(v)
                setYok(prev => ({ ...prev, okul_adi: v || null }))
              })
            }
          />
        </label>

        <label className="text-xs text-slate-600 md:col-span-2">
          Akademik birim
          <input
            className="mt-1 w-full border rounded-lg px-2 py-1.5 text-sm disabled:bg-slate-50"
            value={birimGosterilen}
            disabled={isPending || (!ls && birimKatalogdan)}
            placeholder={ls ? 'Enstitü adı' : 'Fakülte / MYO / yüksekokul'}
            onChange={e =>
              baslikYazimControlledChange(e, v => {
                setAkademikBirimAdi(v)
                if (ls) {
                  const uni =
                    okulAdi.split(' / ')[0] || kayit.yok_universite_adi || ''
                  const okul = uni && v ? `${uni} / ${v}` : uni || v || ''
                  setOkulAdi(okul)
                  setYok(prev => ({
                    ...prev,
                    enstitu_adi: v || null,
                    okul_adi: okul || null,
                    akademik_birim_adi: v || null,
                  }))
                } else {
                  setYok(prev => ({ ...prev, akademik_birim_adi: v || null }))
                }
              })
            }
          />
          <span className="mt-1 block text-[11px] text-slate-400">
            YÖK kataloğundan birim seçilince dolar; lisansüstünde enstitü yazılır.
          </span>
        </label>

        <label className="text-xs text-slate-600 md:col-span-2">
          Bölüm / program
          <input
            className="mt-1 w-full border rounded-lg px-2 py-1.5 text-sm disabled:bg-slate-50"
            value={bolum}
            disabled={isPending || bolumKatalogdan}
            onChange={e =>
              baslikYazimControlledChange(e, v => {
                setBolum(v)
                setYok(prev => ({ ...prev, bolum: v || null }))
              })
            }
          />
        </label>

        <label className="text-xs text-slate-600">
          Mesleği
          <input
            className="mt-1 w-full border rounded-lg px-2 py-1.5 text-sm"
            value={meslegi}
            disabled={isPending}
            onChange={e => baslikYazimControlledChange(e, v => setMeslegi(v))}
          />
        </label>
        <label className="text-xs text-slate-600">
          Mezuniyet tarihi
          <input
            type="date" min="1950-01-01"
            className="mt-1 w-full border rounded-lg px-2 py-1.5 text-sm"
            value={mezuniyetTarihi}
            disabled={isPending}
            onChange={e => setMezuniyetTarihi(e.target.value)}
          />
        </label>

        <label className="flex items-center gap-2 text-sm text-slate-700 mt-2">
          <input
            type="checkbox"
            checked={varsayilan}
            disabled={isPending}
            onChange={e => setVarsayilan(e.target.checked)}
          />
          Varsayılan öğrenim
          <OgrenimIsaretAciklama tur="varsayilan" />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700 mt-2">
          <input
            type="checkbox"
            checked={kadrosuIleIlgili}
            disabled={isPending}
            onChange={e => setKadrosuIleIlgili(e.target.checked)}
          />
          Kadrosu ile ilgili
          <OgrenimIsaretAciklama tur="kadrosu_ile_ilgili" />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700 mt-2 md:col-span-2">
          <input
            type="checkbox"
            checked={teknikOgrenim}
            disabled={isPending}
            onChange={e => setTeknikOgrenim(e.target.checked)}
          />
          Teknik Öğrenim
          <OgrenimIsaretAciklama tur="teknik_ogrenim" />
        </label>
      </div>

      <div className="flex justify-end gap-2">
        <button
          type="button"
          disabled={isPending}
          onClick={() => {
            if (typeof window !== 'undefined' && window.opener) window.close()
            else router.push('/bildirim/ogrenim')
          }}
          className="px-4 py-2.5 border border-slate-300 text-slate-700 rounded-lg text-sm hover:bg-slate-50"
        >
          İptal
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={kaydet}
          className="px-5 py-2.5 bg-slate-800 text-white rounded-lg text-sm font-medium hover:bg-slate-700 disabled:opacity-50"
        >
          {isPending ? 'Kaydediliyor…' : 'Güncelle'}
        </button>
      </div>
    </div>
      <BildirimIslemTamamlanamadiModal open={islemTamamlanamadiAcik} onClose={() => setIslemTamamlanamadiAcik(false)} />
    </>
  )
}
