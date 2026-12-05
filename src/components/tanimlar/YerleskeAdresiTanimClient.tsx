'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useRef, useState, useTransition } from 'react'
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
  SiralanabilirTh,
  SiralamaYon,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import { tanimYerleskeAuditDegerGoster, tanimYerleskeAuditDiffSatirlari } from '@/lib/tanim-yerleske-audit'
import type { Tables } from '@/types/database'
import { yerleskeAdresiGuncelle } from '@/app/(dashboard)/tanimlar/yerleske-adresi/actions'

type YerleskeRow = Tables<'tanim_yerleske_adresi'>

type Props = {
  data: YerleskeRow[]
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
}

type SiralamaAnahtar = 'yerleske_adi' | 'durum'

export default function YerleskeAdresiTanimClient({ data, auditLoglarByRefId = {} }: Props) {
  const router = useRouter()
  const saltOkunur = useTanimlarSaltOkunur()
  const [duzenleSatir, setDuzenleSatir] = useState<YerleskeRow | null>(null)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [sunuciHata, setSunuciHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const formRef = useRef<HTMLFormElement>(null)
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('yerleske_adi')
  const [yon, setYon] = useState<SiralamaYon>('asc')

  useListeOtomatikYenile(router, { duraklat: !!duzenleSatir })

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
      if (siralama === 'yerleske_adi') {
        cmp = String(a.yerleske_adi ?? '').localeCompare(String(b.yerleske_adi ?? ''), 'tr')
      } else {
        cmp = Number(b.aktif) - Number(a.aktif)
      }
      return yon === 'asc' ? cmp : -cmp
    })
    return list
  }, [data, siralama, yon])

  function duzenleKaydet(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!duzenleSatir) return
    setSunuciHata(null)
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const res = await yerleskeAdresiGuncelle(duzenleSatir.id, fd)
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
      <SayfaBasligi baslik="Yerleşke Adresleri">
        {!saltOkunur ? (
          <YeniKayitDugmesi etiket="Yerleşke Adresi Ekle" href="/tanimlar/yerleske-adresi/ekle" yeniSekme />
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
          <SiralanabilirTh aktif={siralama === 'yerleske_adi'} yon={yon} onClick={() => siralamaDegistir('yerleske_adi')}>
            Yerleşke Adı
          </SiralanabilirTh>
          <Th>Adresi</Th>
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
              colSpan={5}
              dugme={
                !saltOkunur ? (
                  <YeniKayitDugmesi etiket="Yerleşke Adresi Ekle" href="/tanimlar/yerleske-adresi/ekle" yeniSekme />
                ) : undefined
              }
            />
          ) : null}
            {satirlar.map((row, i) => (
              <tr key={row.id} className={!row.aktif ? 'bg-slate-50/80' : ''}>
                <td className="px-5 py-3 text-slate-500 tabular-nums">{i + 1}</td>
                <td className="px-5 py-3 font-medium text-slate-800">{row.yerleske_adi}</td>
                <td className="px-5 py-3 text-slate-700">{row.adres}</td>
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
        title="Yerleşke Adresi — Düzenle"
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
              <span className="font-medium">Yerleşke Adı</span>
              <input
                name="yerleske_adi"
                type="text"
                required
                defaultValue={duzenleSatir.yerleske_adi}
                className="border border-slate-300 rounded-lg px-3 py-2"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm text-slate-600">
              <span className="font-medium">Adresi</span>
              <input
                name="adres"
                type="text"
                required
                defaultValue={duzenleSatir.adres}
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
        baslik="Yerleşke tanımı — işlem geçmişi"
        diffSatirlari={tanimYerleskeAuditDiffSatirlari}
        degerGoster={tanimYerleskeAuditDegerGoster}
      />
    </div>
  )
}
