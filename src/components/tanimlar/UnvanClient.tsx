'use client'

import { Suspense, useMemo, useRef, useState, useTransition } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import SutunAciklama from '@/components/ui/SutunAciklama'
import { useTanimlarSaltOkunur } from '@/components/tanimlar/TanimlarSaltOkunurContext'
import {
  AramaKutusu,
  BosSatir,
  DurumBandi,
  FormAltCubugu,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  SaltOkunurBandi,
  SayfaBasligi,
  SekmeCubugu,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import { tanimUnvanAuditDegerGoster, tanimUnvanAuditDiffSatirlari } from '@/lib/tanim-unvan-audit'
import { trNormalize } from '@/lib/turkce-search'
import type { UnvanTopluSatir } from '@/app/(dashboard)/tanimlar/unvan/actions'
import type { Tables } from '@/types/database'

type Unvan = Tables<'tanim_unvan'>

type TopluDraft = {
  sira_no: string
  unvan_kodu: string
  unvan_adi: string
  sinif_adi: string
  arazi: boolean
  destek_yardimci_birim: boolean
  mudur_mu: boolean
  kadro_turu: string
  kat_sayi: string
}

const KADRO_TURU_SEC = [
  { value: '', label: '—' },
  { value: 'diger', label: 'Diğer' },
  { value: 'idari', label: 'İdari' },
  { value: 'zorunlu', label: 'Zorunlu' },
] as const

const KADRO_TURU_ETIKET: Record<string, string> = {
  diger: 'Diğer',
  idari: 'İdari',
  zorunlu: 'Zorunlu',
}

interface Props {
  data: Unvan[]
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
  onAdd:    (fd: FormData) => Promise<{ hata?: string }>
  onUpdate: (id: number, fd: FormData) => Promise<{ hata?: string }>
  onToggle: (id: number, aktif: boolean) => Promise<{ hata?: string }>
  onTopluKaydet: (satirlar: UnvanTopluSatir[]) => Promise<{ hata?: string; adet?: number }>
}

type SiralamaAnahtar = 'unvan_adi' | 'durum'

const SINIFLAR = ['GİH', 'TH', 'SHS', 'AH', 'EH', 'DH', 'YH', 'ZB']

function draftFrom(u: Unvan): TopluDraft {
  return {
    sira_no: u.sira_no != null ? String(u.sira_no) : '',
    unvan_kodu: u.unvan_kodu ?? '',
    unvan_adi: u.unvan_adi,
    sinif_adi: u.sinif_adi ?? '',
    arazi: u.arazi === true,
    destek_yardimci_birim: u.destek_yardimci_birim === true,
    mudur_mu: u.mudur_mu === true,
    kadro_turu: u.kadro_turu ?? '',
    kat_sayi: u.kat_sayi != null ? String(u.kat_sayi) : '',
  }
}

function draftDegisti(u: Unvan, d: TopluDraft): boolean {
  const o = draftFrom(u)
  return (
    o.sira_no !== d.sira_no ||
    o.unvan_kodu !== d.unvan_kodu ||
    o.unvan_adi !== d.unvan_adi ||
    o.sinif_adi !== d.sinif_adi ||
    o.arazi !== d.arazi ||
    o.destek_yardimci_birim !== d.destek_yardimci_birim ||
    o.mudur_mu !== d.mudur_mu ||
    o.kadro_turu !== d.kadro_turu ||
    o.kat_sayi !== d.kat_sayi
  )
}

export default function UnvanClient(props: Props) {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500 py-8">Yükleniyor…</div>}>
      <UnvanClientIc {...props} />
    </Suspense>
  )
}

function UnvanClientIc({ data, auditLoglarByRefId = {}, onAdd, onUpdate, onToggle, onTopluKaydet }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const saltOkunur = useTanimlarSaltOkunur()
  const formRef = useRef<HTMLFormElement>(null)
  const [sunuciHata, setSunuciHata]  = useState<string | null>(null)
  const [topluMesaj, setTopluMesaj]  = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [arama, setArama]            = useState('')
  const [sekme, setSekme]            = useState<'liste' | 'toplu'>('liste')
  const [toplu, setToplu]            = useState<Record<number, TopluDraft>>({})
  const [siralama, setSiralama]      = useState<SiralamaAnahtar>('unvan_adi')
  const [yon, setYon]                = useState<SiralamaYon>('asc')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)

  const yeniMod = !saltOkunur && searchParams.get('yeni') === '1'
  const duzenleId = searchParams.get('duzenle')
  const secili = useMemo(() => {
    if (!duzenleId || saltOkunur) return null
    return data.find(d => String(d.id) === duzenleId) ?? null
  }, [data, duzenleId, saltOkunur])
  const modalAcik = yeniMod || secili != null
  const gecmisLoglar = gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []

  useListeOtomatikYenile(router, { duraklat: modalAcik })

  const yeniHref = `${pathname}?yeni=1`

  const filtreli = useMemo(() => {
    const q = trNormalize(arama)
    if (!q) return data
    return data.filter(u =>
      trNormalize(`${u.unvan_adi} ${u.unvan_kodu ?? ''} ${u.sinif_adi ?? ''}`).includes(q),
    )
  }, [data, arama])

  function kapat() {
    setSunuciHata(null)
    router.replace(pathname)
  }

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) {
      setYon(v => (v === 'asc' ? 'desc' : 'asc'))
      return
    }
    setSiralama(anahtar)
    setYon('asc')
  }

  const tabloSatirlari = useMemo(() => {
    const list = [...filtreli]
    if (sekme !== 'liste') return list
    list.sort((a, b) => {
      let cmp = 0
      if (siralama === 'unvan_adi') {
        cmp = String(a.unvan_adi ?? '').localeCompare(String(b.unvan_adi ?? ''), 'tr')
      } else {
        cmp = Number(b.aktif) - Number(a.aktif)
      }
      return yon === 'asc' ? cmp : -cmp
    })
    return list
  }, [filtreli, sekme, siralama, yon])

  function handleToggle(u: Unvan) {
    startTransition(async () => {
      const res = await onToggle(u.id, u.aktif)
      if (res?.hata) setSunuciHata(res.hata)
    })
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSunuciHata(null)
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const res = secili ? await onUpdate(secili.id, fd) : await onAdd(fd)
      if (res?.hata) setSunuciHata(res.hata)
      else kapat()
    })
  }

  function topluDeger(u: Unvan): TopluDraft {
    return toplu[u.id] ?? draftFrom(u)
  }

  function topluAlan(id: number, patch: Partial<TopluDraft>) {
    setToplu(prev => {
      const mevcut = prev[id] ?? draftFrom(data.find(x => x.id === id)!)
      return { ...prev, [id]: { ...mevcut, ...patch } }
    })
  }

  function topluKaydet() {
    setSunuciHata(null)
    setTopluMesaj(null)
    const satirlar: UnvanTopluSatir[] = []
    for (const u of data) {
      const d = toplu[u.id]
      if (!d || !draftDegisti(u, d)) continue
      const sira = d.sira_no.trim()
      const kat = d.kat_sayi.trim()
      satirlar.push({
        id: u.id,
        sira_no: sira ? Number(sira) : null,
        unvan_kodu: d.unvan_kodu.trim() || null,
        unvan_adi: d.unvan_adi.trim(),
        sinif_adi: d.sinif_adi.trim() || null,
        arazi: d.arazi,
        destek_yardimci_birim: d.destek_yardimci_birim,
        mudur_mu: d.mudur_mu,
        kadro_turu: d.kadro_turu.trim() || null,
        kat_sayi: kat ? Number(kat) : null,
      })
    }
    if (!satirlar.length) {
      setSunuciHata('Değişen satır yok.')
      return
    }
    startTransition(async () => {
      const res = await onTopluKaydet(satirlar)
      if (res?.hata) setSunuciHata(res.hata)
      else {
        setToplu({})
        setTopluMesaj(`${res.adet ?? satirlar.length} unvan güncellendi.`)
      }
    })
  }

  const inputSinif = 'w-full px-2 py-1.5 border border-slate-300 rounded text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500'
  const inputText = 'w-full px-2 py-1.5 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-slate-500'

  return (
    <div>
      <SayfaBasligi baslik="Unvan Tanımları">
        {!saltOkunur && sekme === 'toplu' ? (
          <button
            type="button"
            onClick={topluKaydet}
            disabled={isPending}
            className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg bg-emerald-700 text-white hover:bg-emerald-600 disabled:opacity-50"
          >
            {isPending ? 'Kaydediliyor…' : 'Toplu Kaydet'}
          </button>
        ) : null}
        {!saltOkunur ? <YeniKayitDugmesi href={yeniHref} yeniSekme /> : null}
      </SayfaBasligi>

      {saltOkunur ? <SaltOkunurBandi /> : null}

      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
        <SekmeCubugu
          sekmeler={
            saltOkunur
              ? [{ id: 'liste', etiket: 'Liste' }]
              : [
                  { id: 'liste', etiket: 'Liste' },
                  { id: 'toplu', etiket: 'Toplu Güncelle' },
                ]
          }
          aktif={sekme}
          onChange={id => {
            setSekme(id as 'liste' | 'toplu')
            setSunuciHata(null)
            setTopluMesaj(null)
          }}
        />
        <div className="flex-1 min-w-[12rem]">
          <AramaKutusu value={arama} onChange={setArama} placeholder="Unvan, kod veya sınıf ara…" />
        </div>
      </div>

      {sekme === 'toplu' && (
        <p className="mb-3 text-sm text-slate-500">
          Tabloda değiştirdiğiniz satırlar Toplu Kaydet ile yazılır. Sütun başlıklarına gelince açıklama görünür.
        </p>
      )}

      {sunuciHata ? (
        <DurumBandi tur="hata" onKapat={() => setSunuciHata(null)}>
          {sunuciHata}
        </DurumBandi>
      ) : null}
      {topluMesaj ? <DurumBandi tur="basari">{topluMesaj}</DurumBandi> : null}

      <ListeKarti>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <ListeBaslikSatiri>
              <SiraNoTh />
              <Th className="w-20">Kod</Th>
              {sekme === 'liste' ? (
                <SiralanabilirTh aktif={siralama === 'unvan_adi'} yon={yon} onClick={() => siralamaDegistir('unvan_adi')}>
                  Unvan Adı
                </SiralanabilirTh>
              ) : (
                <Th>Unvan Adı</Th>
              )}
              <Th className="w-20">
                <SutunAciklama
                  baslik="Sınıf"
                  aciklama="Memuriyet sınıfı (GİH, TH, SHS…). Kazanç ve terfi kurallarında kullanılır."
                />
              </Th>
              <Th className="w-28">
                <SutunAciklama
                  baslik="Kadro Durumu"
                  aciklama="Diğer, İdari veya Zorunlu. İdari: yönetmelik eki (IV) sayılı liste — idari personel kadro unvanları (GİH idari kadrolar). Sınıf (GİH/TH/…) ayrı sütundadır."
                />
              </Th>
              <Th hiza="center" className="w-20">
                <SutunAciklama
                  baslik="Arazi"
                  aciklama="Arazi tazminatı var mı? Unvana bağlı arazi hakkı işareti."
                />
              </Th>
              <Th hiza="center" className="w-24">
                <SutunAciklama
                  baslik="Müdür mü?"
                  aciklama="Birim amiri / harcama yetkilisi adayı müdür unvanı. Artık «adında müdürü geçen» demek yerine bu işaret kullanılır."
                />
              </Th>
              <Th hiza="center" className="w-28">
                <SutunAciklama
                  baslik="Destek/Yrd."
                  aciklama="Destek veya yardımcı birim unvanı. Evet ise TH kariyerli müdüre +1300 yan ödeme eklenmez (kazanç kuralı)."
                />
              </Th>
              <Th hiza="right" className="w-24">
                <SutunAciklama
                  baslik="Katsayı"
                  aciklama="Unvana bağlı katsayı alanı (varsa hesaplamalarda kullanılır)."
                />
              </Th>
              {sekme === 'liste' ? (
                <SiralanabilirTh
                  hiza="center"
                  className="w-24"
                  aktif={siralama === 'durum'}
                  yon={yon}
                  onClick={() => siralamaDegistir('durum')}
                >
                  Durum
                </SiralanabilirTh>
              ) : (
                <Th hiza="center" className="w-24">
                  <SutunAciklama
                    baslik="Durum"
                    aciklama="Aktif unvanlar seçim listelerinde görünür; pasif olanlar kullanılmaz."
                  />
                </Th>
              )}
              <IslemlerTh />
            </ListeBaslikSatiri>
            <tbody className="divide-y divide-slate-100">
              {tabloSatirlari.length === 0 ? (
                <BosSatir
                  colSpan={11}
                  metin={data.length === 0 ? 'Henüz unvan kaydı yok.' : 'Aramaya uyan unvan yok.'}
                />
              ) : null}
              {tabloSatirlari.map((u, i) => {
                const d = topluDeger(u)
                const degisti = sekme === 'toplu' && draftDegisti(u, d)
                return (
                <tr key={u.id} className={`hover:bg-slate-50 transition-colors ${degisti ? 'bg-amber-50/70' : ''}`}>
                  <td className="px-4 py-3 text-slate-400 tabular-nums">
                    {sekme === 'toplu' ? (
                      <input
                        type="number"
                        min={0}
                        value={d.sira_no}
                        onChange={e => topluAlan(u.id, { sira_no: e.target.value })}
                        className={`${inputText} w-16`}
                      />
                    ) : i + 1}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500 text-xs">
                    {sekme === 'toplu' ? (
                      <input
                        type="text"
                        value={d.unvan_kodu}
                        onChange={e => topluAlan(u.id, { unvan_kodu: e.target.value })}
                        className={inputText}
                      />
                    ) : (u.unvan_kodu ?? '—')}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-800">
                    {sekme === 'toplu' ? (
                      <input
                        type="text"
                        value={d.unvan_adi}
                        onChange={e => topluAlan(u.id, { unvan_adi: e.target.value })}
                        className={inputText}
                      />
                    ) : u.unvan_adi}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {sekme === 'toplu' ? (
                      <select
                        value={d.sinif_adi}
                        onChange={e => topluAlan(u.id, { sinif_adi: e.target.value })}
                        className={inputSinif}
                      >
                        <option value="">—</option>
                        {SINIFLAR.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    ) : (u.sinif_adi ?? '—')}
                  </td>
                  <td className="px-4 py-3 text-slate-600 text-xs">
                    {sekme === 'toplu' ? (
                      <select
                        value={d.kadro_turu}
                        onChange={e => topluAlan(u.id, { kadro_turu: e.target.value })}
                        className={inputSinif}
                      >
                        {KADRO_TURU_SEC.map(o => (
                          <option key={o.value || 'bos'} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    ) : (u.kadro_turu ? (KADRO_TURU_ETIKET[u.kadro_turu] ?? u.kadro_turu) : '—')}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {sekme === 'toplu' ? (
                      <select
                        value={d.arazi ? 'true' : 'false'}
                        onChange={e => topluAlan(u.id, { arazi: e.target.value === 'true' })}
                        className={inputSinif}
                      >
                        <option value="false">Yok</option>
                        <option value="true">Var</option>
                      </select>
                    ) : u.arazi ? (
                      <span className="text-green-600 text-xs font-medium">✓ Var</span>
                    ) : (
                      <span className="text-slate-400 text-xs">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {sekme === 'toplu' ? (
                      <select
                        value={d.mudur_mu ? 'true' : 'false'}
                        onChange={e => topluAlan(u.id, { mudur_mu: e.target.value === 'true' })}
                        className={inputSinif}
                      >
                        <option value="false">Hayır</option>
                        <option value="true">Evet</option>
                      </select>
                    ) : u.mudur_mu ? (
                      <span className="text-teal-700 text-xs font-medium">✓ Evet</span>
                    ) : (
                      <span className="text-slate-400 text-xs">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {sekme === 'toplu' ? (
                      <select
                        value={d.destek_yardimci_birim ? 'true' : 'false'}
                        onChange={e => topluAlan(u.id, { destek_yardimci_birim: e.target.value === 'true' })}
                        className={inputSinif}
                      >
                        <option value="false">Hayır</option>
                        <option value="true">Evet</option>
                      </select>
                    ) : u.destek_yardimci_birim ? (
                      <span className="text-amber-700 text-xs font-medium">✓ Evet</span>
                    ) : (
                      <span className="text-slate-400 text-xs">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-600">
                    {sekme === 'toplu' ? (
                      <input
                        type="number"
                        step="0.0001"
                        min={0}
                        value={d.kat_sayi}
                        onChange={e => topluAlan(u.id, { kat_sayi: e.target.value })}
                        className={`${inputText} text-right`}
                      />
                    ) : (u.kat_sayi != null ? Number(u.kat_sayi).toFixed(4) : '—')}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => handleToggle(u)}
                      disabled={isPending || saltOkunur}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium
                                  transition-colors disabled:opacity-50 ${
                        u.aktif
                          ? 'bg-green-100 text-green-700 hover:bg-green-200'
                          : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${u.aktif ? 'bg-green-500' : 'bg-slate-400'}`} />
                      {u.aktif ? 'Aktif' : 'Pasif'}
                    </button>
                  </td>
                  {sekme === 'liste' ? (
                    <IslemlerHucresi
                      gecmis={{
                        sayi: (auditLoglarByRefId[String(u.id)] ?? []).length,
                        onClick: () => setGecmisRefId(String(u.id)),
                      }}
                      duzenle={
                        saltOkunur
                          ? undefined
                          : { href: `${pathname}?duzenle=${u.id}`, title: 'Düzenle', yeniSekme: true }
                      }
                    />
                  ) : (
                    <td className="px-4 py-3 text-center text-xs text-slate-400">—</td>
                  )}
                </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {data.length > 0 && (
          <div className="px-4 py-3 border-t border-slate-100 text-xs text-slate-400">
            {arama.trim() ? `${filtreli.length} / ${data.length} kayıt` : `Toplam ${data.length} kayıt`}
          </div>
        )}
      </ListeKarti>

      <Modal
        open={modalAcik}
        onClose={kapat}
        title={secili ? 'Unvan Düzenle' : 'Yeni Unvan Ekle'}
        size="md"
      >
        <form key={secili?.id ?? 'yeni'} ref={formRef} onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Sıra No</label>
              <input
                name="sira_no" type="number" min={0}
                defaultValue={secili?.sira_no ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm
                           focus:outline-none focus:ring-2 focus:ring-slate-500"
                placeholder="1"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Unvan Kodu</label>
              <input
                name="unvan_kodu" type="text"
                defaultValue={secili?.unvan_kodu ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm
                           focus:outline-none focus:ring-2 focus:ring-slate-500"
                placeholder="MÜH"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Unvan Adı <span className="text-red-500">*</span>
            </label>
            <input
              name="unvan_adi" type="text" required
              defaultValue={secili?.unvan_adi ?? ''}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm
                         focus:outline-none focus:ring-2 focus:ring-slate-500"
              placeholder="Mühendis"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Sınıf</label>
              <select
                name="sinif_adi"
                defaultValue={secili?.sinif_adi ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm
                           focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white"
              >
                <option value="">— Seçin —</option>
                {SINIFLAR.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Kadro Durumu</label>
              <select
                name="kadro_turu"
                defaultValue={secili?.kadro_turu ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm
                           focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white"
              >
                {KADRO_TURU_SEC.map(o => (
                  <option key={o.value || 'bos'} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Katsayı</label>
              <input
                name="kat_sayi" type="number" step="0.0001" min={0}
                defaultValue={secili?.kat_sayi ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm
                           focus:outline-none focus:ring-2 focus:ring-slate-500"
                placeholder="1.0000"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Arazi Tazminatı</label>
              <select
                name="arazi"
                defaultValue={secili?.arazi ? 'true' : 'false'}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm
                           focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white"
              >
                <option value="false">Yok</option>
                <option value="true">Var</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Müdür mü?</label>
              <select
                name="mudur_mu"
                defaultValue={secili?.mudur_mu ? 'true' : 'false'}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm
                           focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white"
              >
                <option value="false">Hayır</option>
                <option value="true">Evet</option>
              </select>
              <p className="mt-1 text-xs text-slate-500">
                Birim amiri / harcama yetkilisi adayı. Org şeması ve raporlar bu işareti kullanır.
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Destek/Yardımcı Birim</label>
              <select
                name="destek_yardimci_birim"
                defaultValue={secili?.destek_yardimci_birim ? 'true' : 'false'}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm
                           focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white"
              >
                <option value="false">Hayır</option>
                <option value="true">Evet</option>
              </select>
              <p className="mt-1 text-xs text-slate-500">
                Evet ise TH kariyerli müdüre +1300 yan ödeme uygulanmaz.
              </p>
            </div>
          </div>

          {sunuciHata && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{sunuciHata}</p>
          )}

          <FormAltCubugu
            vazgec={{ onClick: kapat }}
            kaydet={() => formRef.current?.requestSubmit()}
            kaydetEtiket={isPending ? 'Kaydediliyor…' : secili ? 'Güncelle' : 'Kaydet'}
            kaydediliyor={isPending}
          />
        </form>
      </Modal>

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisLoglar}
        baslik="Unvan tanımı — işlem geçmişi"
        diffSatirlari={tanimUnvanAuditDiffSatirlari}
        degerGoster={tanimUnvanAuditDegerGoster}
      />
    </div>
  )
}
