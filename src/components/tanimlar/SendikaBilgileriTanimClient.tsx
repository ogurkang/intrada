'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'
import Modal from '@/components/ui/Modal'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import TanimAktifSecim from '@/components/tanimlar/TanimAktifSecim'
import { useTanimlarSaltOkunur } from '@/components/tanimlar/TanimlarSaltOkunurContext'
import {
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
import { tanimSendikaAuditDegerGoster, tanimSendikaAuditDiffSatirlari } from '@/lib/tanim-sendika-audit'
import type { Tables } from '@/types/database'
import { sendikaBilgileriGuncelle } from '@/app/(dashboard)/tanimlar/sendika-bilgileri/actions'

type SendikaRow = Tables<'tanim_sendika'>

const STATU_SECENEKLER = ['Memur', 'İşçi'] as const

type Props = {
  data: SendikaRow[]
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
}

export default function SendikaBilgileriTanimClient({ data, auditLoglarByRefId = {} }: Props) {
  const router = useRouter()
  const saltOkunur = useTanimlarSaltOkunur()
  const [duzenleSatir, setDuzenleSatir] = useState<SendikaRow | null>(null)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [sunuciHata, setSunuciHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const formRef = useRef<HTMLFormElement>(null)

  useListeOtomatikYenile(router, { duraklat: !!duzenleSatir })

  function duzenleKaydet(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!duzenleSatir) return
    setSunuciHata(null)
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const res = await sendikaBilgileriGuncelle(duzenleSatir.id, fd)
      if (res.hata) setSunuciHata(res.hata)
      else {
        setDuzenleSatir(null)
        router.refresh()
      }
    })
  }

  const gecmisLoglar = gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []

  return (
    <div>
      <SayfaBasligi baslik="Sendika Bilgileri">
        {!saltOkunur ? (
          <YeniKayitDugmesi etiket="Sendika Bilgileri Ekle" href="/tanimlar/sendika-bilgileri/ekle" yeniSekme />
        ) : null}
      </SayfaBasligi>

      {saltOkunur ? <SaltOkunurBandi /> : null}
      {sunuciHata && !duzenleSatir ? (
        <DurumBandi tur="hata" onKapat={() => setSunuciHata(null)}>
          {sunuciHata}
        </DurumBandi>
      ) : null}

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <Th className="w-28">Statü</Th>
          <Th>Kısa Ad</Th>
          <Th>Uzun Ad</Th>
          <Th hiza="center" className="w-28">
            Durum
          </Th>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {data.length === 0 ? (
            <BosListeCta
              colSpan={6}
              dugme={
                !saltOkunur ? (
                  <YeniKayitDugmesi etiket="Sendika Bilgileri Ekle" href="/tanimlar/sendika-bilgileri/ekle" yeniSekme />
                ) : undefined
              }
            />
          ) : null}
            {data.map((row, i) => (
              <tr key={row.id} className={!row.aktif ? 'bg-slate-50/80' : ''}>
                <td className="px-5 py-3 text-slate-500 tabular-nums">{i + 1}</td>
                <td className="px-5 py-3 text-slate-700">{row.statu}</td>
                <td className="px-5 py-3 font-medium text-slate-800">{row.kisa_ad}</td>
                <td className="px-5 py-3 text-slate-700">{row.uzun_ad}</td>
                <td className="px-5 py-3 text-center">
                  <span
                    className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                      row.aktif ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {row.aktif ? 'Aktif' : 'Pasif'}
                  </span>
                </td>
                <IslemlerHucresi
                  gecmis={{
                    sayi: (auditLoglarByRefId[String(row.id)] ?? []).length,
                    onClick: () => setGecmisRefId(String(row.id)),
                  }}
                  duzenle={
                    saltOkunur
                      ? undefined
                      : {
                          onClick: () => {
                            setSunuciHata(null)
                            setDuzenleSatir(row)
                          },
                          title: 'Düzenle',
                        }
                  }
                />
              </tr>
            ))}
          </tbody>
      </ListeKarti>

      <Modal
        open={!!duzenleSatir}
        title="Sendika Bilgileri — Düzenle"
        onClose={() => {
          setDuzenleSatir(null)
          setSunuciHata(null)
        }}
      >
        {duzenleSatir && (
          <form ref={formRef} onSubmit={duzenleKaydet} className="space-y-4">
            {sunuciHata && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">{sunuciHata}</div>
            )}
            <label className="flex flex-col gap-1 text-sm text-slate-600">
              <span className="font-medium">Statü</span>
              <select
                name="statu"
                defaultValue={duzenleSatir.statu}
                required
                className="border border-slate-300 rounded-lg px-3 py-2"
              >
                {STATU_SECENEKLER.map(s => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm text-slate-600">
              <span className="font-medium">Kısa Ad</span>
              <input
                name="kisa_ad"
                type="text"
                required
                defaultValue={duzenleSatir.kisa_ad}
                className="border border-slate-300 rounded-lg px-3 py-2"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm text-slate-600">
              <span className="font-medium">Uzun Ad</span>
              <input
                name="uzun_ad"
                type="text"
                required
                defaultValue={duzenleSatir.uzun_ad}
                className="border border-slate-300 rounded-lg px-3 py-2"
              />
            </label>
            <TanimAktifSecim defaultAktif={duzenleSatir.aktif} />
            <FormAltCubugu
              vazgec={{
                onClick: () => {
                  setDuzenleSatir(null)
                  setSunuciHata(null)
                },
              }}
              kaydet={() => formRef.current?.requestSubmit()}
              kaydediliyor={isPending || saltOkunur}
            />
          </form>
        )}
      </Modal>

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisLoglar}
        baslik="Sendika tanımı — işlem geçmişi"
        diffSatirlari={tanimSendikaAuditDiffSatirlari}
        degerGoster={tanimSendikaAuditDegerGoster}
      />
    </div>
  )
}
