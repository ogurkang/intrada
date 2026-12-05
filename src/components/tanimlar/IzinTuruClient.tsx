'use client'

import { Suspense, useMemo, useRef, useState, useTransition } from 'react'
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
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import { tanimIzinTuruAuditDegerGoster, tanimIzinTuruAuditDiffSatirlari } from '@/lib/tanim-izin-turu-audit'
import type { Tables } from '@/types/database'

type IzinTuru = Tables<'tanim_izin_tur'>

const HAKKULLANIM_SECENEKLER = ['Evet', 'Yıllık İzin', 'Hastalık İzni', 'Mazeret İzni', 'Ücretsiz İzin', 'Kullanmaz']

type SiralamaAnahtar = 'tur_adi' | 'durum'

interface Props {
  data: IzinTuru[]
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
  onAdd: (fd: FormData) => Promise<{ hata?: string }>
  onUpdate: (id: number, fd: FormData) => Promise<{ hata?: string }>
  onToggle: (id: number, durum: boolean) => Promise<{ hata?: string }>
}

export default function IzinTuruClient(props: Props) {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500 py-8">Yükleniyor…</div>}>
      <IzinTuruClientIc {...props} />
    </Suspense>
  )
}

function IzinTuruClientIc({ data, auditLoglarByRefId = {}, onAdd, onUpdate, onToggle }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const saltOkunur = useTanimlarSaltOkunur()
  const [sunuciHata, setSunuciHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('tur_adi')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const yeniMod = !saltOkunur && searchParams.get('yeni') === '1'
  const duzenleId = searchParams.get('duzenle')
  const secili = useMemo(() => {
    if (!duzenleId || saltOkunur) return null
    return data.find(d => String(d.id) === duzenleId) ?? null
  }, [data, duzenleId, saltOkunur])
  const modalAcik = yeniMod || secili != null
  const gecmisLoglar = gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []

  useListeOtomatikYenile(router, { duraklat: modalAcik })

  const yeniHref = `${pathname}?yeni=1`
  const colSpan = 6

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
      if (siralama === 'tur_adi') {
        cmp = String(a.tur_adi ?? '').localeCompare(String(b.tur_adi ?? ''), 'tr')
      } else {
        cmp = Number(b.durum) - Number(a.durum)
      }
      return yon === 'asc' ? cmp : -cmp
    })
    return list
  }, [data, siralama, yon])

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
        {!saltOkunur ? <YeniKayitDugmesi href={yeniHref} yeniSekme /> : null}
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
          <SiralanabilirTh aktif={siralama === 'tur_adi'} yon={yon} onClick={() => siralamaDegistir('tur_adi')}>
            Tür Adı
          </SiralanabilirTh>
          <Th>İzin Hakkı Kullanımı</Th>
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
            <BosListeCta
              colSpan={colSpan}
              dugme={!saltOkunur ? <YeniKayitDugmesi href={yeniHref} yeniSekme /> : undefined}
            />
          ) : null}
          {satirlar.map((t, i) => (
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
                gecmis={{
                  sayi: (auditLoglarByRefId[String(t.id)] ?? []).length,
                  onClick: () => setGecmisRefId(String(t.id)),
                }}
                duzenle={
                  saltOkunur
                    ? undefined
                    : { href: `${pathname}?duzenle=${t.id}`, title: 'Düzenle', yeniSekme: true }
                }
              />
            </tr>
          ))}
        </tbody>
      </ListeKarti>

      {satirlar.length > 0 ? <p className="mt-3 text-xs text-slate-400">Toplam {satirlar.length} kayıt</p> : null}

      <Modal open={modalAcik} onClose={kapat} title={secili ? 'İzin Türü Düzenle' : 'Yeni İzin Türü Ekle'} size="md">
        <form key={secili?.id ?? 'yeni'} ref={formRef} onSubmit={handleSubmit} className="space-y-4">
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

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisLoglar}
        baslik="İzin türü — işlem geçmişi"
        diffSatirlari={tanimIzinTuruAuditDiffSatirlari}
        degerGoster={tanimIzinTuruAuditDegerGoster}
      />
    </div>
  )
}