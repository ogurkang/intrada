'use client'

import type { ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useState, useTransition, useRef } from 'react'
import Modal from '@/components/ui/Modal'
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
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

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
}

export default function BasitTanimClient<T extends BasitTanimItem>({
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
}: Props<T>) {
  const router = useRouter()
  const saltOkunur = useTanimlarSaltOkunur()
  const [modalAcik, setModalAcik] = useState(false)
  const [secili, setSecili] = useState<T | null>(null)
  const [sunucuHata, setSunucuHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const formRef = useRef<HTMLFormElement>(null)

  useListeOtomatikYenile(router, { duraklat: modalAcik })

  const colSpan = 3 + (middleSelectFields?.length ?? 0) + (extraSelectFields?.length ?? 0)

  function yeniEkle() {
    setSecili(null)
    setSunucuHata(null)
    setModalAcik(true)
  }

  function duzenle(item: T) {
    setSecili(item)
    setSunucuHata(null)
    setModalAcik(true)
  }

  function kapat() {
    setModalAcik(false)
    setSecili(null)
    setSunucuHata(null)
  }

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
      else kapat()
    })
  }

  return (
    <div>
      <SayfaBasligi baslik={baslik}>
        {ustBaglantilar}
        {!saltOkunur ? <YeniKayitDugmesi etiket="Yeni Kayıt" onClick={yeniEkle} /> : null}
      </SayfaBasligi>

      {saltOkunur ? <SaltOkunurBandi /> : null}
      {sunucuHata ? (
        <DurumBandi tur="hata" onKapat={() => setSunucuHata(null)}>
          {sunucuHata}
        </DurumBandi>
      ) : null}

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <Th>{nameLabel}</Th>
          {(middleSelectFields ?? []).map(f => (
            <Th key={f.key}>{f.label}</Th>
          ))}
          {(extraSelectFields ?? []).map(f => (
            <Th key={f.key} className="w-28">
              {f.label}
            </Th>
          ))}
          <Th hiza="center" className="w-28">
            Durum
          </Th>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {data.length === 0 ? (
            <BosListeCta
              colSpan={colSpan}
              metin="Henüz kayıt yok."
              dugme={!saltOkunur ? <YeniKayitDugmesi etiket="Yeni Kayıt" onClick={yeniEkle} /> : null}
            />
          ) : null}
          {data.map((item, i) => (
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
                duzenle={saltOkunur ? undefined : { onClick: () => duzenle(item), title: 'Düzenle' }}
              />
            </tr>
          ))}
        </tbody>
      </ListeKarti>

      {data.length > 0 ? (
        <p className="mt-3 text-xs text-slate-400">Toplam {data.length} kayıt</p>
      ) : null}

      <Modal
        open={modalAcik}
        onClose={kapat}
        title={secili ? `${baslik} Düzenle` : `Yeni ${baslik} Ekle`}
        size="sm"
      >
        <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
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
