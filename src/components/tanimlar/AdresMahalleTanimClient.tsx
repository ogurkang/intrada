'use client'

import { Suspense, useMemo, useRef, useState, useTransition } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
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
  SiralanabilirTh,
  SiralamaYon,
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

type SiralamaAnahtar = 'mahalle_adi' | 'durum'

function MahalleEkleForm({
  hata,
  isPending,
  onKapat,
  onEkle,
}: {
  hata: string | null
  isPending: boolean
  onKapat: () => void
  onEkle: (fd: FormData) => void
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const [ekleIl, setEkleIl] = useState('Sakarya')
  const [ekleIlce, setEkleIlce] = useState('')

  function handleEkle(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    onEkle(fd)
  }

  return (
    <form ref={formRef} onSubmit={handleEkle} className="space-y-4">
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
      {hata ? <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{hata}</p> : null}
      <FormAltCubugu
        vazgec={{ onClick: onKapat }}
        kaydet={() => formRef.current?.requestSubmit()}
        kaydediliyor={isPending}
      />
    </form>
  )
}

function MahalleDuzenleForm({
  row,
  hata,
  isPending,
  onKapat,
  onGuncelle,
}: {
  row: Row
  hata: string | null
  isPending: boolean
  onKapat: () => void
  onGuncelle: (id: number, fd: FormData) => void
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const [duzenleIl, setDuzenleIl] = useState(row.il)
  const [duzenleIlce, setDuzenleIlce] = useState(row.ilce)

  function handleDuzenle(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    onGuncelle(row.id, fd)
  }

  return (
    <form ref={formRef} onSubmit={handleDuzenle} className="space-y-4">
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
          defaultValue={row.mahalle_adi}
          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
        />
      </div>
      <AktifSecim defaultAktif={row.aktif} />
      {hata ? <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{hata}</p> : null}
      <FormAltCubugu
        vazgec={{ onClick: onKapat }}
        kaydet={() => formRef.current?.requestSubmit()}
        kaydediliyor={isPending}
      />
    </form>
  )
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

export default function AdresMahalleTanimClient(props: Props) {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500 py-8">Yükleniyor…</div>}>
      <AdresMahalleTanimClientIc {...props} />
    </Suspense>
  )
}

function AdresMahalleTanimClientIc({
  data,
  auditLoglarByRefId = {},
  onEkle,
  onGuncelle,
  onExcelYukle,
  loadHata,
}: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const saltOkunur = useTanimlarSaltOkunur()
  const [arama, setArama] = useState('')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('mahalle_adi')
  const [yon, setYon] = useState<SiralamaYon>('asc')

  const yeniMod = !saltOkunur && searchParams.get('yeni') === '1'
  const duzenleId = searchParams.get('duzenle')
  const duzenleSatir = useMemo(() => {
    if (!duzenleId || saltOkunur) return null
    return data.find(r => String(r.id) === duzenleId) ?? null
  }, [data, duzenleId, saltOkunur])

  useListeOtomatikYenile(router, { duraklat: yeniMod || duzenleSatir != null })

  const yeniHref = `${pathname}?yeni=1`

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

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) {
      setYon(v => (v === 'asc' ? 'desc' : 'asc'))
      return
    }
    setSiralama(anahtar)
    setYon('asc')
  }

  const satirlar = useMemo(() => {
    const list = [...filtreli]
    list.sort((a, b) => {
      let cmp = 0
      if (siralama === 'mahalle_adi') {
        cmp = String(a.mahalle_adi ?? '').localeCompare(String(b.mahalle_adi ?? ''), 'tr')
      } else {
        cmp = Number(b.aktif) - Number(a.aktif)
      }
      return yon === 'asc' ? cmp : -cmp
    })
    return list
  }, [filtreli, siralama, yon])

  function ekleKapat() {
    setHata(null)
    router.replace(pathname)
  }

  function duzenleKapat() {
    setHata(null)
    router.replace(pathname)
  }

  function handleEkle(fd: FormData) {
    setHata(null)
    startTransition(async () => {
      const res = await onEkle(fd)
      if (res.hata) setHata(res.hata)
      else ekleKapat()
    })
  }

  function handleDuzenle(id: number, fd: FormData) {
    setHata(null)
    startTransition(async () => {
      const res = await onGuncelle(id, fd)
      if (res.hata) setHata(res.hata)
      else duzenleKapat()
    })
  }

  const gecmisLoglar = gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []

  return (
    <div>
      <SayfaBasligi
        baslik="Adres Tanımları"
        aciklama="İl, ilçe ve mahalle kayıtları personel adres seçiminde kullanılır."
      >
        {!saltOkunur ? <YeniKayitDugmesi etiket="Ekle" href={yeniHref} yeniSekme /> : null}
      </SayfaBasligi>

      {saltOkunur ? <SaltOkunurBandi /> : null}
      {(loadHata || hata) && !yeniMod && !duzenleSatir ? (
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
              <SiralanabilirTh aktif={siralama === 'mahalle_adi'} yon={yon} onClick={() => siralamaDegistir('mahalle_adi')}>
                Mahalle
              </SiralanabilirTh>
              <SiralanabilirTh
                hiza="center"
                className="w-24"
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
                <BosListeCta colSpan={6} metin="Kayıt bulunamadı." />
              ) : (
                satirlar.map((row, i) => (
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
                      duzenle={
                        saltOkunur
                          ? undefined
                          : { href: `${pathname}?duzenle=${row.id}`, title: 'Düzenle', yeniSekme: true }
                      }
                    />
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </ListeKarti>

      <Modal open={yeniMod} onClose={ekleKapat} title="Mahalle Tanımı Ekle">
        {yeniMod ? (
          <MahalleEkleForm key="yeni" hata={hata} isPending={isPending} onKapat={ekleKapat} onEkle={handleEkle} />
        ) : null}
      </Modal>

      <Modal open={duzenleSatir != null} onClose={duzenleKapat} title="Mahalle Tanımı Düzenle">
        {duzenleSatir ? (
          <MahalleDuzenleForm
            key={duzenleSatir.id}
            row={duzenleSatir}
            hata={hata}
            isPending={isPending}
            onKapat={duzenleKapat}
            onGuncelle={handleDuzenle}
          />
        ) : null}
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
