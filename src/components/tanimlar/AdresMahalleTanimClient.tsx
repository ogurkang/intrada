'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useRef, useState, useTransition } from 'react'
import Modal from '@/components/ui/Modal'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import { useTanimlarSaltOkunur } from '@/components/tanimlar/TanimlarSaltOkunurContext'
import {
  AramaKutusu,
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
import AdresIlIlceSecim from '@/components/tanimlar/AdresIlIlceSecim'
import { tanimAdresAuditDegerGoster, tanimAdresAuditDiffSatirlari } from '@/lib/tanim-adres-audit'
import { trNormalize } from '@/lib/turkce-search'
import AdresMahalleExcelYukle from '@/components/tanimlar/AdresMahalleExcelYukle'
import type { AdresExcelIceAktarSonuc } from '@/app/(dashboard)/tanimlar/adres/actions'
import type { Tables } from '@/types/database'

type Row = Tables<'tanim_adres_mahalle'>

type Props = {
  data: Row[]
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
  onEkle: (fd: FormData) => Promise<{ hata?: string }>
  onGuncelle: (id: number, fd: FormData) => Promise<{ hata?: string }>
  onExcelYukle: (fd: FormData) => Promise<AdresExcelIceAktarSonuc>
  loadHata?: string
}

function AktifSecim({ defaultAktif }: { defaultAktif: boolean }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">Durum</label>
      <select
        name="aktif"
        defaultValue={defaultAktif ? 'aktif' : 'pasif'}
        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500"
      >
        <option value="aktif">Aktif</option>
        <option value="pasif">Pasif</option>
      </select>
    </div>
  )
}

export default function AdresMahalleTanimClient({
  data,
  auditLoglarByRefId = {},
  onEkle,
  onGuncelle,
  onExcelYukle,
  loadHata,
}: Props) {
  const router = useRouter()
  const saltOkunur = useTanimlarSaltOkunur()
  const ekleFormRef = useRef<HTMLFormElement>(null)
  const duzenleFormRef = useRef<HTMLFormElement>(null)
  const [arama, setArama] = useState('')
  const [ekleAcik, setEkleAcik] = useState(false)
  const [duzenleSatir, setDuzenleSatir] = useState<Row | null>(null)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  useListeOtomatikYenile(router, { duraklat: ekleAcik || !!duzenleSatir })

  const [ekleIl, setEkleIl] = useState('Sakarya')
  const [ekleIlce, setEkleIlce] = useState('')
  const [duzenleIl, setDuzenleIl] = useState('')
  const [duzenleIlce, setDuzenleIlce] = useState('')

  const filtreli = useMemo(() => {
    const q = trNormalize(arama)
    if (!q) return data
    return data.filter(
      r =>
        trNormalize(r.il).includes(q) ||
        trNormalize(r.ilce).includes(q) ||
        trNormalize(r.mahalle_adi).includes(q),
    )
  }, [data, arama])

  function ekleAc() {
    setHata(null)
    setEkleIl('Sakarya')
    setEkleIlce('')
    setEkleAcik(true)
  }

  function duzenleAc(row: Row) {
    setHata(null)
    setDuzenleIl(row.il)
    setDuzenleIlce(row.ilce)
    setDuzenleSatir(row)
  }

  function handleEkle(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setHata(null)
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const res = await onEkle(fd)
      if (res.hata) setHata(res.hata)
      else setEkleAcik(false)
    })
  }

  function handleDuzenle(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!duzenleSatir) return
    setHata(null)
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const res = await onGuncelle(duzenleSatir.id, fd)
      if (res.hata) setHata(res.hata)
      else setDuzenleSatir(null)
    })
  }

  const gecmisLoglar = gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []

  return (
    <div>
      <SayfaBasligi
        baslik="Adres Tanımları"
        aciklama="İl, ilçe ve mahalle kayıtları personel adres seçiminde kullanılır."
      >
        {!saltOkunur ? <YeniKayitDugmesi etiket="Ekle" onClick={ekleAc} /> : null}
      </SayfaBasligi>

      {saltOkunur ? <SaltOkunurBandi /> : null}
      {(loadHata || hata) && !ekleAcik && !duzenleSatir ? (
        <DurumBandi tur="hata" onKapat={() => setHata(null)}>
          {loadHata || hata}
        </DurumBandi>
      ) : null}

      {!saltOkunur && (
        <div className="mb-6">
          <AdresMahalleExcelYukle onYukle={onExcelYukle} />
        </div>
      )}

      <AramaKutusu value={arama} onChange={setArama} placeholder="İl, ilçe veya mahalle ara…" />

      <ListeKarti>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[720px]">
            <ListeBaslikSatiri>
              <SiraNoTh />
              <Th>İl</Th>
              <Th>İlçe</Th>
              <Th>Mahalle</Th>
              <Th hiza="center" className="w-24">
                Durum
              </Th>
              <IslemlerTh />
            </ListeBaslikSatiri>
            <tbody className="divide-y divide-slate-100">
              {filtreli.length === 0 ? (
                <BosListeCta colSpan={6} metin="Kayıt bulunamadı." />
              ) : (
                filtreli.map((row, i) => (
                  <tr key={row.id} className={!row.aktif ? 'bg-slate-50/80' : 'hover:bg-slate-50'}>
                    <td className="px-4 py-3 text-slate-500 tabular-nums">{i + 1}</td>
                    <td className="px-4 py-3 text-slate-800">{row.il}</td>
                    <td className="px-4 py-3 text-slate-700">{row.ilce}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{row.mahalle_adi}</td>
                    <td className="px-4 py-3 text-center">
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
                      duzenle={saltOkunur ? undefined : { onClick: () => duzenleAc(row), title: 'Düzenle' }}
                    />
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </ListeKarti>

      <Modal open={ekleAcik} onClose={() => setEkleAcik(false)} title="Mahalle Tanımı Ekle">
        <form ref={ekleFormRef} onSubmit={handleEkle} className="space-y-4">
          <AdresIlIlceSecim
            il={ekleIl}
            ilce={ekleIlce}
            onIlChange={v => {
              setEkleIl(v)
              setEkleIlce('')
            }}
            onIlceChange={setEkleIlce}
          />
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Mahalle adı</label>
            <input
              name="mahalle_adi"
              required
              autoFocus
              placeholder="Örn. Camili"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
            />
          </div>
          <AktifSecim defaultAktif />
          {hata && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{hata}</p>}
          <FormAltCubugu
            vazgec={{ onClick: () => setEkleAcik(false) }}
            kaydet={() => ekleFormRef.current?.requestSubmit()}
            kaydediliyor={isPending}
          />
        </form>
      </Modal>

      <Modal open={!!duzenleSatir} onClose={() => setDuzenleSatir(null)} title="Mahalle Tanımı Düzenle">
        {duzenleSatir && (
          <form ref={duzenleFormRef} onSubmit={handleDuzenle} className="space-y-4">
            <AdresIlIlceSecim
              il={duzenleIl}
              ilce={duzenleIlce}
              onIlChange={v => {
                setDuzenleIl(v)
                setDuzenleIlce('')
              }}
              onIlceChange={setDuzenleIlce}
            />
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Mahalle adı</label>
              <input
                name="mahalle_adi"
                required
                defaultValue={duzenleSatir.mahalle_adi}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
              />
            </div>
            <AktifSecim defaultAktif={duzenleSatir.aktif} />
            {hata && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{hata}</p>}
            <FormAltCubugu
              vazgec={{ onClick: () => setDuzenleSatir(null) }}
              kaydet={() => duzenleFormRef.current?.requestSubmit()}
              kaydediliyor={isPending}
            />
          </form>
        )}
      </Modal>

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisLoglar}
        baslik="Adres Tanımı Değişiklik Geçmişi"
        diffSatirlari={tanimAdresAuditDiffSatirlari}
        degerGoster={tanimAdresAuditDegerGoster}
      />
    </div>
  )
}
