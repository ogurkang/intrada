'use client'

import type { ReactNode } from 'react'
import { Suspense, useMemo, useState, useTransition, useRef } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import { useTanimlarSaltOkunur } from '@/components/tanimlar/TanimlarSaltOkunurContext'
import {
  AlanEtiketi,
  BosListeCta,
  DurumBandi,
  FormAltCubugu,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  SaltOkunurBandi,
  SayfaBasligi,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import {
  tanimGenericAuditDegerGoster,
  tanimGenericAuditDiffSatirlari,
} from '@/lib/tanim-generic-audit'
import type { Tables } from '@/types/database'

export interface BasitTanimItem {
  id: number
  aktif: boolean
  [key: string]: unknown
}

interface ExtraSelectField {
  key: string
  label: string
  options: { value: string; label: string }[]
  required?: boolean
  listKey?: string
}

interface Props<T extends BasitTanimItem> {
  baslik: string
  data: T[]
  nameField: string
  nameLabel: string
  middleSelectFields?: ExtraSelectField[]
  extraSelectFields?: ExtraSelectField[]
  onAdd: (formData: FormData) => Promise<{ hata?: string }>
  onUpdate: (id: number, formData: FormData) => Promise<{ hata?: string }>
  onToggle: (id: number, aktif: boolean) => Promise<{ hata?: string }>
  ustBaglantilar?: ReactNode
  /** Düzenlenebilir satırlarda Saat (asgari şablon). */
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
  /** Alan etiketi haritası; verilmezse nameField + aktif kullanılır. */
  auditAlanEtiketleri?: Record<string, string>
}

type SiralamaAnahtar = 'ad' | 'durum' | string

export default function BasitTanimClient<T extends BasitTanimItem>(props: Props<T>) {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500 py-8">Yükleniyor…</div>}>
      <BasitTanimClientIc {...props} />
    </Suspense>
  )
}

function BasitTanimClientIc<T extends BasitTanimItem>({
  baslik,
  data,
  nameField,
  nameLabel,
  middleSelectFields,
  extraSelectFields,
  onAdd,
  onUpdate,
  onToggle,
  ustBaglantilar,
  auditLoglarByRefId = {},
  auditAlanEtiketleri,
}: Props<T>) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const saltOkunur = useTanimlarSaltOkunur()
  const [sunucuHata, setSunucuHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const etiketler = useMemo(() => {
    if (auditAlanEtiketleri) return auditAlanEtiketleri
    const e: Record<string, string> = { [nameField]: nameLabel, aktif: 'Durum' }
    for (const f of middleSelectFields ?? []) e[f.key] = f.label
    for (const f of extraSelectFields ?? []) e[f.key] = f.label
    return e
  }, [auditAlanEtiketleri, nameField, nameLabel, middleSelectFields, extraSelectFields])
  const diffSatirlari = useMemo(() => tanimGenericAuditDiffSatirlari(etiketler), [etiketler])
  const gecmisLoglar = gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []

  const yeniMod = !saltOkunur && searchParams.get('yeni') === '1'
  const duzenleId = searchParams.get('duzenle')
  const secili = useMemo(() => {
    if (!duzenleId || saltOkunur) return null
    return data.find(d => String(d.id) === duzenleId) ?? null
  }, [data, duzenleId, saltOkunur])
  const modalAcik = yeniMod || secili != null

  useListeOtomatikYenile(router, { duraklat: modalAcik })

  const yeniHref = `${pathname}?yeni=1`
  const colSpan = 3 + (middleSelectFields?.length ?? 0) + (extraSelectFields?.length ?? 0)

  function kapat() {
    setSunucuHata(null)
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

  const satirlar = useMemo(() => {
    const list = [...data]
    list.sort((a, b) => {
      let cmp = 0
      if (siralama === 'ad') {
        cmp = String(a[nameField] ?? '').localeCompare(String(b[nameField] ?? ''), 'tr')
      } else if (siralama === 'durum') {
        cmp = Number(b.aktif) - Number(a.aktif)
      } else {
        const ak = middleSelectFields?.find(f => f.key === siralama || f.listKey === siralama)
        const key = ak?.listKey ?? siralama
        cmp = String(a[key] ?? '').localeCompare(String(b[key] ?? ''), 'tr')
      }
      return yon === 'asc' ? cmp : -cmp
    })
    return list
  }, [data, siralama, yon, nameField, middleSelectFields])

  function handleToggle(item: T) {
    startTransition(async () => {
      const res = await onToggle(item.id, item.aktif)
      if (res?.hata) setSunucuHata(res.hata)
    })
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSunucuHata(null)
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const res = secili ? await onUpdate(secili.id, fd) : await onAdd(fd)
      if (res?.hata) setSunucuHata(res.hata)
      else {
        kapat()
        router.refresh()
      }
    })
  }

  return (
    <div>
      <SayfaBasligi baslik={baslik}>
        {ustBaglantilar}
        {!saltOkunur ? <YeniKayitDugmesi etiket="Yeni Kayıt" href={yeniHref} yeniSekme /> : null}
      </SayfaBasligi>

      {saltOkunur ? <SaltOkunurBandi /> : null}
      {sunucuHata && !modalAcik ? (
        <DurumBandi tur="hata" onKapat={() => setSunucuHata(null)}>
          {sunucuHata}
        </DurumBandi>
      ) : null}

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh aktif={siralama === 'ad'} yon={yon} onClick={() => siralamaDegistir('ad')}>
            {nameLabel}
          </SiralanabilirTh>
          {(middleSelectFields ?? []).map(f => (
            <SiralanabilirTh
              key={f.key}
              aktif={siralama === f.key}
              yon={yon}
              onClick={() => siralamaDegistir(f.key)}
            >
              {f.label}
            </SiralanabilirTh>
          ))}
          {(extraSelectFields ?? []).map(f => (
            <SiralanabilirTh
              key={f.key}
              className="w-28"
              aktif={siralama === f.key}
              yon={yon}
              onClick={() => siralamaDegistir(f.key)}
            >
              {f.label}
            </SiralanabilirTh>
          ))}
          <SiralanabilirTh
            hiza="center"
            className="w-28"
            aktif={siralama === 'durum'}
            yon={yon}
            onClick={() => siralamaDegistir('durum')}
          >
            Durum
          </SiralanabilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {satirlar.length === 0 ? (
            <BosListeCta
              colSpan={colSpan}
              metin="Henüz kayıt yok."
              dugme={!saltOkunur ? <YeniKayitDugmesi etiket="Yeni Kayıt" href={yeniHref} yeniSekme /> : null}
            />
          ) : null}
          {satirlar.map((item, i) => (
            <tr key={item.id} className="hover:bg-slate-50 transition-colors">
              <td className="px-4 py-3 text-slate-500 tabular-nums">{i + 1}</td>
              <td className="px-4 py-3 font-medium text-slate-800">{String(item[nameField] ?? '')}</td>
              {(middleSelectFields ?? []).map(f => (
                <td key={f.key} className="px-4 py-3 text-slate-600">
                  {String(item[f.listKey ?? f.key] ?? '—')}
                </td>
              ))}
              {(extraSelectFields ?? []).map(f => (
                <td key={f.key} className="px-4 py-3 text-slate-600">
                  {String(item[f.key] ?? '—')}
                </td>
              ))}
              <td className="px-4 py-3 text-center">
                <button
                  type="button"
                  onClick={() => handleToggle(item)}
                  disabled={isPending || saltOkunur}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 ${
                    item.aktif
                      ? 'bg-green-100 text-green-700 hover:bg-green-200'
                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${item.aktif ? 'bg-green-500' : 'bg-slate-400'}`} />
                  {item.aktif ? 'Aktif' : 'Pasif'}
                </button>
              </td>
              <IslemlerHucresi
                gecmis={{
                  sayi: (auditLoglarByRefId[String(item.id)] ?? []).length,
                  onClick: () => setGecmisRefId(String(item.id)),
                }}
                duzenle={
                  saltOkunur
                    ? undefined
                    : { href: `${pathname}?duzenle=${item.id}`, title: 'Düzenle', yeniSekme: true }
                }
              />
            </tr>
          ))}
        </tbody>
      </ListeKarti>

      {satirlar.length > 0 ? (
        <p className="mt-3 text-xs text-slate-400">Toplam {satirlar.length} kayıt</p>
      ) : null}

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisLoglar}
        baslik={`${baslik} — işlem geçmişi`}
        diffSatirlari={diffSatirlari}
        degerGoster={tanimGenericAuditDegerGoster}
      />

      <Modal
        open={modalAcik}
        onClose={kapat}
        title={secili ? `${baslik} Düzenle` : `Yeni ${baslik} Ekle`}
        size="sm"
      >
        <form key={secili?.id ?? 'yeni'} ref={formRef} onSubmit={handleSubmit} className="space-y-4">
          <div>
            <AlanEtiketi zorunlu>{nameLabel}</AlanEtiketi>
            <input
              name={nameField}
              type="text"
              required
              defaultValue={secili ? String(secili[nameField] ?? '') : ''}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
              placeholder={`${nameLabel} girin`}
            />
          </div>

          {(middleSelectFields ?? []).map(f => (
            <div key={f.key}>
              <AlanEtiketi zorunlu={f.required}>{f.label}</AlanEtiketi>
              <select
                name={f.key}
                required={f.required}
                defaultValue={
                  secili
                    ? String(secili[f.key] ?? f.options[0]?.value ?? '')
                    : (f.options[0]?.value ?? '')
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 bg-white"
              >
                {f.options.map(o => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          ))}

          {(extraSelectFields ?? []).map(f => (
            <div key={f.key}>
              <AlanEtiketi zorunlu={f.required}>{f.label}</AlanEtiketi>
              <select
                name={f.key}
                required={f.required}
                defaultValue={secili ? String(secili[f.key] ?? f.options[0]?.value ?? '') : (f.options[0]?.value ?? '')}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 bg-white"
              >
                {f.options.map(o => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          ))}

          {sunucuHata ? (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{sunucuHata}</p>
          ) : null}

          <FormAltCubugu
            vazgec={{ onClick: kapat }}
            kaydet={() => formRef.current?.requestSubmit()}
            kaydetEtiket={isPending ? 'Kaydediliyor…' : secili ? 'Güncelle' : 'Kaydet'}
            kaydediliyor={isPending}
          />
        </form>
      </Modal>
    </div>
  )
}
