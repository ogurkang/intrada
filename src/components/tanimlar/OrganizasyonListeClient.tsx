'use client'

import { Suspense, useMemo, useRef, useState, useTransition } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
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
import { organizasyonAuditDegerGoster, organizasyonAuditDiffSatirlari } from '@/lib/organizasyon-audit'
import type { OrganizasyonKayit } from '@/app/(dashboard)/tanimlar/organizasyon/page'
import type { Tables } from '@/types/database'

interface Props {
  data: OrganizasyonKayit[]
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
  onAdd: (formData: FormData) => Promise<{ hata?: string }>
  onUpdate: (id: number, formData: FormData) => Promise<{ hata?: string }>
  onToggle: (id: number, aktif: boolean) => Promise<{ hata?: string }>
}

type SiralamaAnahtar = 'organizasyon_adi' | 'durum'

export default function OrganizasyonListeClient(props: Props) {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500 py-8">Yükleniyor…</div>}>
      <OrganizasyonListeClientIc {...props} />
    </Suspense>
  )
}

function OrganizasyonListeClientIc({
  data,
  auditLoglarByRefId = {},
  onAdd,
  onUpdate,
  onToggle,
}: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const saltOkunur = useTanimlarSaltOkunur()
  const formRef = useRef<HTMLFormElement>(null)
  const [sunuciHata, setSunuciHata] = useState<string | null>(null)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('organizasyon_adi')
  const [yon, setYon] = useState<SiralamaYon>('asc')

  const yeniMod = !saltOkunur && searchParams.get('yeni') === '1'
  const duzenleId = searchParams.get('duzenle')
  const secili = useMemo(() => {
    if (!duzenleId || saltOkunur) return null
    return data.find(d => String(d.id) === duzenleId) ?? null
  }, [data, duzenleId, saltOkunur])
  const modalAcik = yeniMod || secili != null

  useListeOtomatikYenile(router, { duraklat: modalAcik })

  const yeniHref = `${pathname}?yeni=1`
  const gecmisLoglar = gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []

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

  const satirlar = useMemo(() => {
    const list = [...data]
    list.sort((a, b) => {
      let cmp = 0
      if (siralama === 'organizasyon_adi') {
        cmp = String(a.organizasyon_adi ?? '').localeCompare(String(b.organizasyon_adi ?? ''), 'tr')
      } else {
        cmp = Number(b.aktif) - Number(a.aktif)
      }
      return yon === 'asc' ? cmp : -cmp
    })
    return list
  }, [data, siralama, yon])

  function handleToggle(item: OrganizasyonKayit) {
    startTransition(async () => {
      const res = await onToggle(item.id, item.aktif)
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
      <SayfaBasligi baslik="Organizasyon">
        {!saltOkunur ? <YeniKayitDugmesi etiket="Oluştur" href={yeniHref} yeniSekme /> : null}
      </SayfaBasligi>

      {saltOkunur ? <SaltOkunurBandi /> : null}
      {sunuciHata && !modalAcik ? (
        <DurumBandi tur="hata" onKapat={() => setSunuciHata(null)}>
          {sunuciHata}
        </DurumBandi>
      ) : null}

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh
            aktif={siralama === 'organizasyon_adi'}
            yon={yon}
            onClick={() => siralamaDegistir('organizasyon_adi')}
          >
            Organizasyon Adı
          </SiralanabilirTh>
          <Th hiza="center" className="w-28">
            Birim Sayısı
          </Th>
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
              metin='Henüz kayıt yok. "Oluştur" ile başlayın.'
              dugme={!saltOkunur ? <YeniKayitDugmesi etiket="Oluştur" href={yeniHref} yeniSekme /> : undefined}
            />
          ) : null}
            {satirlar.map((item, i) => (
              <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-5 py-3 text-slate-400 tabular-nums">{i + 1}</td>
                <td className="px-5 py-3 font-medium text-slate-800">{item.organizasyon_adi}</td>
                <td className="px-5 py-3 text-center text-slate-600 tabular-nums">{item.birim_sayisi}</td>
                <td className="px-5 py-3 text-center">
                  <button
                    onClick={() => handleToggle(item)}
                    disabled={isPending || saltOkunur}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors disabled:opacity-50 ${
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
                  detay={{
                    href: `/tanimlar/organizasyon/${item.id}`,
                    title: 'Detay',
                    yeniSekme: false,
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

      {satirlar.length > 0 ? <p className="mt-3 text-xs text-slate-400">Toplam {satirlar.length} kayıt</p> : null}

      <Modal
        open={modalAcik}
        onClose={kapat}
        title={secili ? 'Organizasyon Düzenle' : 'Yeni Organizasyon'}
        size="md"
      >
        <form key={secili?.id ?? 'yeni'} ref={formRef} onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Organizasyon Adı</label>
            <input
              name="organizasyon_adi"
              type="text"
              required
              defaultValue={secili?.organizasyon_adi ?? ''}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 focus:border-transparent"
              placeholder="Organizasyon adı girin"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Durum</label>
            <select
              name="aktif"
              defaultValue={secili ? String(secili.aktif) : 'true'}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500 focus:border-transparent"
            >
              <option value="true">Aktif</option>
              <option value="false">Pasif</option>
            </select>
          </div>

          {sunuciHata && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{sunuciHata}</p>
          )}

          <FormAltCubugu
            vazgec={{ onClick: kapat }}
            kaydet={() => formRef.current?.requestSubmit()}
            kaydetEtiket={isPending ? 'Kaydediliyor…' : secili ? 'Güncelle' : 'Kaydet'}
            kaydediliyor={isPending || saltOkunur}
          />
        </form>
      </Modal>

      <AuditGecmisPanel
        acik={gecmisRefId !== null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisLoglar}
        baslik="Organizasyon Değişiklik Geçmişi"
        diffSatirlari={organizasyonAuditDiffSatirlari}
        degerGoster={organizasyonAuditDegerGoster}
      />
    </div>
  )
}
