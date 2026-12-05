'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'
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
import type { Tables } from '@/types/database'

type IzinTuru = Tables<'tanim_izin_tur'>

const HAKKULLANIM_SECENEKLER = ['Evet', 'Yıllık İzin', 'Hastalık İzni', 'Mazeret İzni', 'Ücretsiz İzin', 'Kullanmaz']

interface Props {
  data: IzinTuru[]
  onAdd: (fd: FormData) => Promise<{ hata?: string }>
  onUpdate: (id: number, fd: FormData) => Promise<{ hata?: string }>
  onToggle: (id: number, durum: boolean) => Promise<{ hata?: string }>
}

export default function IzinTuruClient({ data, onAdd, onUpdate, onToggle }: Props) {
  const router = useRouter()
  const saltOkunur = useTanimlarSaltOkunur()
  const [modalAcik, setModalAcik] = useState(false)
  const [secili, setSecili] = useState<IzinTuru | null>(null)
  const [sunuciHata, setSunuciHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const formRef = useRef<HTMLFormElement>(null)

  useListeOtomatikYenile(router, { duraklat: modalAcik })

  const colSpan = 6

  function yeniEkle() {
    setSecili(null)
    setSunuciHata(null)
    setModalAcik(true)
  }
  function duzenle(t: IzinTuru) {
    setSecili(t)
    setSunuciHata(null)
    setModalAcik(true)
  }
  function kapat() {
    setModalAcik(false)
    setSecili(null)
    setSunuciHata(null)
  }

  function handleToggle(t: IzinTuru) {
    startTransition(async () => {
      const res = await onToggle(t.id, t.durum)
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

  return (
    <div>
      <SayfaBasligi baslik="İzin Türleri">
        {!saltOkunur ? <YeniKayitDugmesi onClick={yeniEkle} /> : null}
      </SayfaBasligi>

      {saltOkunur ? <SaltOkunurBandi /> : null}
      {sunuciHata ? (
        <DurumBandi tur="hata" onKapat={() => setSunuciHata(null)}>
          {sunuciHata}
        </DurumBandi>
      ) : null}

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <Th className="w-20">Kod</Th>
          <Th>Tür Adı</Th>
          <Th>İzin Hakkı Kullanımı</Th>
          <Th hiza="center" className="w-24">
            Durum
          </Th>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {data.length === 0 ? (
            <BosListeCta
              colSpan={colSpan}
              dugme={!saltOkunur ? <YeniKayitDugmesi onClick={yeniEkle} /> : undefined}
            />
          ) : null}
          {data.map((t, i) => (
            <tr key={t.id} className="hover:bg-slate-50 transition-colors">
              <td className="px-4 py-3 text-slate-500 tabular-nums">{i + 1}</td>
              <td className="px-4 py-3 font-mono text-slate-500 text-xs">{t.kod ?? '—'}</td>
              <td className="px-4 py-3 font-medium text-slate-800">{t.tur_adi}</td>
              <td className="px-4 py-3 text-slate-600 text-xs">{t.izin_hakki_kullanimi ?? '—'}</td>
              <td className="px-4 py-3 text-center">
                <button
                  type="button"
                  onClick={() => handleToggle(t)}
                  disabled={isPending || saltOkunur}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors disabled:opacity-50 ${
                    t.durum ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${t.durum ? 'bg-green-500' : 'bg-slate-400'}`} />
                  {t.durum ? 'Aktif' : 'Pasif'}
                </button>
              </td>
              <IslemlerHucresi
                duzenle={saltOkunur ? undefined : { onClick: () => duzenle(t), title: 'Düzenle' }}
              />
            </tr>
          ))}
        </tbody>
      </ListeKarti>

      {data.length > 0 ? <p className="mt-3 text-xs text-slate-400">Toplam {data.length} kayıt</p> : null}

      <Modal open={modalAcik} onClose={kapat} title={secili ? 'İzin Türü Düzenle' : 'Yeni İzin Türü Ekle'} size="md">
        <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <AlanEtiketi zorunlu>Tür Adı</AlanEtiketi>
              <input
                name="tur_adi"
                type="text"
                required
                defaultValue={secili?.tur_adi ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                placeholder="Yıllık İzin"
              />
            </div>
            <div>
              <AlanEtiketi>Kısa Kod</AlanEtiketi>
              <input
                name="kod"
                type="text"
                defaultValue={secili?.kod ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                placeholder="YI"
              />
            </div>
          </div>
          <div>
            <AlanEtiketi>İzin Hakkı Kullanımı</AlanEtiketi>
            <select
              name="izin_hakki_kullanimi"
              defaultValue={secili?.izin_hakki_kullanimi ?? ''}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white"
            >
              <option value="">— Seçin —</option>
              {HAKKULLANIM_SECENEKLER.map(s => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          {sunuciHata ? <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{sunuciHata}</p> : null}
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