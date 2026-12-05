'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useRef, useState, useTransition } from 'react'
import Modal from '@/components/ui/Modal'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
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
import { tanimGostergeAuditDegerGoster, tanimGostergeAuditDiffSatirlari } from '@/lib/tanim-gosterge-audit'
import type { Tables } from '@/types/database'
import { gostergeGuncelle, gostergeToggleAktif } from '@/app/(dashboard)/tanimlar/gosterge/actions'

type GostergeRow = Tables<'tanim_gosterge'>

const DERECE_SEC = Array.from({ length: 15 }, (_, i) => i + 1)
const KADEME_SEC = Array.from({ length: 9 }, (_, i) => i + 1)

type SiralamaAnahtar = 'gosterge' | 'durum'

export default function GostergeTanimClient({
  data,
  auditLoglarByRefId = {},
}: {
  data: GostergeRow[]
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
}) {
  const router = useRouter()
  const saltOkunur = useTanimlarSaltOkunur()
  const formRef = useRef<HTMLFormElement>(null)
  const [duzenleSatir, setDuzenleSatir] = useState<GostergeRow | null>(null)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [sunuciHata, setSunuciHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('gosterge')
  const [yon, setYon] = useState<SiralamaYon>('asc')

  useListeOtomatikYenile(router, { duraklat: !!duzenleSatir })

  const gecmisLoglar = gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []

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
      if (siralama === 'gosterge') {
        cmp = Number(a.gosterge ?? 0) - Number(b.gosterge ?? 0)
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
      const res = await gostergeGuncelle(duzenleSatir.id, fd)
      if (res.hata) setSunuciHata(res.hata)
      else setDuzenleSatir(null)
    })
  }

  return (
    <div>
      <SayfaBasligi baslik="Gösterge Tanımları">
        {!saltOkunur ? <YeniKayitDugmesi etiket="Gösterge Ekle" href="/tanimlar/gosterge/ekle" yeniSekme /> : null}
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
          <Th>Derece</Th>
          <Th>Kademe</Th>
          <SiralanabilirTh aktif={siralama === 'gosterge'} yon={yon} onClick={() => siralamaDegistir('gosterge')}>
            Gösterge
          </SiralanabilirTh>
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
              colSpan={6}
              metin='Henüz kayıt yok. "Gösterge Ekle" yeni sekmede açılır.'
              dugme={
                !saltOkunur ? <YeniKayitDugmesi etiket="Gösterge Ekle" href="/tanimlar/gosterge/ekle" yeniSekme /> : undefined
              }
            />
          ) : null}
            {satirlar.map((row, i) => (
              <tr key={row.id} className={!row.aktif ? 'bg-slate-50/80' : ''}>
                <td className="px-5 py-3 text-slate-500">{i + 1}</td>
                <td className="px-5 py-3 font-medium text-slate-800">{row.derece}</td>
                <td className="px-5 py-3 text-slate-700">{row.kademe}</td>
                <td className="px-5 py-3 text-slate-700 tabular-nums">{row.gosterge}</td>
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
                          title: 'Değiştir',
                        }
                  }
                  ek={
                    saltOkunur ? undefined : (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          setSunuciHata(null)
                          startTransition(async () => {
                            const res = await gostergeToggleAktif(row.id, row.aktif)
                            if (res.hata) setSunuciHata(res.hata)
                          })
                        }}
                        className="text-xs font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded-lg hover:bg-slate-100"
                      >
                        {row.aktif ? 'Pasifleştir' : 'Aktifleştir'}
                      </button>
                    )
                  }
                />
              </tr>
            ))}
          </tbody>
      </ListeKarti>

      <Modal
        open={!!duzenleSatir}
        title="Gösterge — Değiştir"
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
              <span className="font-medium">Derece</span>
              <select
                name="derece"
                defaultValue={duzenleSatir.derece}
                className="border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                {DERECE_SEC.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm text-slate-600">
              <span className="font-medium">Kademe</span>
              <select
                name="kademe"
                defaultValue={duzenleSatir.kademe}
                className="border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                {KADEME_SEC.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm text-slate-600">
              <span className="font-medium">Gösterge</span>
              <input
                name="gosterge"
                type="number"
                step="any"
                min={0}
                defaultValue={duzenleSatir.gosterge}
                className="border border-slate-300 rounded-lg px-3 py-2"
              />
            </label>
            <fieldset className="border border-slate-200 rounded-lg p-3">
              <legend className="text-xs font-medium text-slate-600 px-1">Durum</legend>
              <label className="flex items-center gap-2 text-sm">
                <input type="radio" name="aktif" value="true" defaultChecked={duzenleSatir.aktif} />
                Aktif
              </label>
              <label className="flex items-center gap-2 text-sm mt-1">
                <input type="radio" name="aktif" value="false" defaultChecked={!duzenleSatir.aktif} />
                Pasif
              </label>
            </fieldset>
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
        baslik="Gösterge tanımı — işlem geçmişi"
        diffSatirlari={tanimGostergeAuditDiffSatirlari}
        degerGoster={tanimGostergeAuditDegerGoster}
      />
    </div>
  )
}
