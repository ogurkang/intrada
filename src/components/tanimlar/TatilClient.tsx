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
import { tatilYapisiHesapla } from '@/lib/tatil-yapisi'

type Tatil = Tables<'tanim_izin_tatil'>

function gunHesapla(bas: string, bit: string) {
  if (!bas || !bit) return '—'
  const fark = Math.round((new Date(bit).getTime() - new Date(bas).getTime()) / 86400000) + 1
  return fark > 0 ? `${fark} gün` : '—'
}

function tarihFormatla(t: string) {
  if (!t) return '—'
  return new Date(t).toLocaleDateString('tr-TR')
}

function yilDegeri(t: string) {
  const y = Number.parseInt(String(t ?? '').slice(0, 4), 10)
  return Number.isFinite(y) ? y : null
}

function tatilYapisi(t: Tatil): 'Yıllık Tatil' | 'Sabit Tatil' {
  return (t.tatil_yapisi as 'Yıllık Tatil' | 'Sabit Tatil' | null) ?? tatilYapisiHesapla(t.tatil_adi, t.tatil_turu)
}

interface Props {
  data: Tatil[]
  /** Tanımlar > Tatil Tür Tanımları kaynaklı seçenekler; tabloda kullanımda olup tanımda olmayan türler sona eklenir. */
  tatilTurSecenekleri: string[]
  onAdd:    (fd: FormData) => Promise<{ hata?: string }>
  onUpdate: (id: number, fd: FormData) => Promise<{ hata?: string }>
  onToggle: (id: number, durum: boolean) => Promise<{ hata?: string }>
}

export default function TatilClient({ data, tatilTurSecenekleri, onAdd, onUpdate, onToggle }: Props) {
  const router = useRouter()
  const saltOkunur = useTanimlarSaltOkunur()
  const formRef = useRef<HTMLFormElement>(null)
  const thisYear = new Date().getFullYear()
  const yilSecenekleri = Array.from(
    new Set(
      [
        ...data.map(d => yilDegeri(d.tatil_baslangici)).filter((y): y is number => y != null),
        thisYear - 1,
        thisYear,
        thisYear + 1,
      ].sort((a, b) => a - b),
    ),
  )
  const [aktifYil, setAktifYil] = useState<number>(thisYear)
  const [modalAcik, setModalAcik]    = useState(false)
  const [secili, setSecili]          = useState<Tatil | null>(null)
  const [sunuciHata, setSunuciHata]  = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  useListeOtomatikYenile(router, { duraklat: modalAcik })

  function yeniEkle()       { setSecili(null); setSunuciHata(null); setModalAcik(true) }
  function duzenle(t: Tatil){ setSecili(t);    setSunuciHata(null); setModalAcik(true) }
  function kapat()           { setModalAcik(false); setSecili(null); setSunuciHata(null) }

  function handleToggle(t: Tatil) {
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

  const gorunenData = data.filter(t => yilDegeri(t.tatil_baslangici) === aktifYil)

  return (
    <div>
      <SayfaBasligi
        baslik="Tatil Tanımları"
        aciklama="Bu ekrandaki tatil tür tanımları 2429 sayılı Ulusal Bayram ve Genel Tatiller Hakkında Kanun hükümlerine göre belirlenmiştir."
      >
        {!saltOkunur ? <YeniKayitDugmesi onClick={yeniEkle} /> : null}
      </SayfaBasligi>

      {saltOkunur ? <SaltOkunurBandi /> : null}
      {sunuciHata ? (
        <DurumBandi tur="hata" onKapat={() => setSunuciHata(null)}>
          {sunuciHata}
        </DurumBandi>
      ) : null}

      <div className="mb-4 border-b border-slate-200 overflow-x-auto">
        <nav className="flex min-w-max">
          {yilSecenekleri.map(y => (
            <button
              key={y}
              type="button"
              onClick={() => setAktifYil(y)}
              className={`px-3 py-2 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${
                aktifYil === y ? 'border-teal-600 text-teal-800 bg-teal-50/50' : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              {y}
            </button>
          ))}
        </nav>
      </div>

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <Th>Tatil Adı</Th>
          <Th className="w-32">Tatil Yapısı</Th>
          <Th className="w-32">Tür</Th>
          <Th hiza="center" className="w-28">
            Başlangıç
          </Th>
          <Th hiza="center" className="w-28">
            Bitiş
          </Th>
          <Th hiza="center" className="w-20">
            Süre
          </Th>
          <Th className="w-32">Tatil Yapısı</Th>
          <Th hiza="center" className="w-24">
            Durum
          </Th>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {gorunenData.length === 0 ? (
            <BosListeCta colSpan={9} metin="Seçili yıl için tatil kaydı yok." dugme={!saltOkunur ? <YeniKayitDugmesi onClick={yeniEkle} /> : undefined} />
          ) : null}
            {gorunenData.map((t, i) => (
              <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3 text-slate-400 tabular-nums">{i + 1}</td>
                <td className="px-4 py-3 font-medium text-slate-800">{t.tatil_adi}</td>
                <td className="px-4 py-3 text-slate-700 text-xs font-medium">{tatilYapisi(t)}</td>
                <td className="px-4 py-3 text-slate-600 text-xs">{t.tatil_turu ?? '—'}</td>
                <td className="px-4 py-3 text-center text-slate-600 text-xs tabular-nums">{tarihFormatla(t.tatil_baslangici)}</td>
                <td className="px-4 py-3 text-center text-slate-600 text-xs tabular-nums">{tarihFormatla(t.tatil_bitisi)}</td>
                <td className="px-4 py-3 text-center text-slate-500 text-xs font-medium">{gunHesapla(t.tatil_baslangici, t.tatil_bitisi)}</td>
                <td className="px-4 py-3 text-center">
                  <button onClick={() => handleToggle(t)} disabled={isPending || saltOkunur}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors disabled:opacity-50 ${
                      t.durum ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${t.durum ? 'bg-green-500' : 'bg-slate-400'}`} />
                    {t.durum ? 'Aktif' : 'Pasif'}
                  </button>
                </td>
                <IslemlerHucresi duzenle={saltOkunur ? undefined : { onClick: () => duzenle(t), title: 'Düzenle' }} />
              </tr>
            ))}
          </tbody>
      </ListeKarti>

      {gorunenData.length > 0 ? (
        <p className="mt-3 text-xs text-slate-400">
          {aktifYil} yılı için toplam {gorunenData.length} kayıt
        </p>
      ) : null}

      <Modal open={modalAcik} onClose={kapat} title={secili ? 'Tatil Düzenle' : 'Yeni Tatil Ekle'} size="md">
        <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
          <div>
            <AlanEtiketi zorunlu>Tatil Adı</AlanEtiketi>
            <input name="tatil_adi" type="text" required defaultValue={secili?.tatil_adi ?? ''}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
              placeholder="Cumhuriyet Bayramı" />
          </div>
          <div>
            <AlanEtiketi>Tatil Türü</AlanEtiketi>
            <select name="tatil_turu" defaultValue={secili?.tatil_turu ?? ''}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white">
              <option value="">— Seçin —</option>
              {tatilTurSecenekleri.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <AlanEtiketi zorunlu>Başlangıç</AlanEtiketi>
              <input name="tatil_baslangici" type="date" required defaultValue={secili?.tatil_baslangici ?? `${aktifYil}-01-01`}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
            </div>
            <div>
              <AlanEtiketi zorunlu>Bitiş</AlanEtiketi>
              <input name="tatil_bitisi" type="date" required defaultValue={secili?.tatil_bitisi ?? `${aktifYil}-01-01`}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
            </div>
          </div>
          {sunuciHata && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{sunuciHata}</p>}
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
