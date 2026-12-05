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
  SiralanabilirTh,
  SiralamaYon,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import { tanimIzinKuralAuditDegerGoster, tanimIzinKuralAuditDiffSatirlari } from '@/lib/tanim-izin-kural-audit'
import type { Tables } from '@/types/database'

type IzinKural = Tables<'tanim_izin_kural'>

type SiralamaAnahtar = 'statu' | 'durum'

interface Props {
  data: IzinKural[]
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
  statuler: string[]
  onAdd: (fd: FormData) => Promise<{ hata?: string }>
  onUpdate: (id: number, fd: FormData) => Promise<{ hata?: string }>
  onToggle: (id: number, durum: boolean) => Promise<{ hata?: string }>
}

function EvetHayir({ deger }: { deger: boolean | null }) {
  if (deger === null || deger === undefined) return <span className="text-slate-300">—</span>
  return deger
    ? <span className="text-green-600 font-medium text-xs">✓ Sayılır</span>
    : <span className="text-slate-400 text-xs">Sayılmaz</span>
}

function CheckRow({ name, label, defaultChecked }: { name: string; label: string; defaultChecked?: boolean }) {
  return (
    <label className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50 transition-colors">
      <input type="checkbox" name={name} defaultChecked={defaultChecked}
        className="w-4 h-4 rounded border-slate-300 text-slate-800 focus:ring-slate-500" />
      <div>
        <span className="block text-sm font-medium text-slate-700">{label}</span>
      </div>
    </label>
  )
}

export default function IzinKuralClient(props: Props) {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500 py-8">Yükleniyor…</div>}>
      <IzinKuralClientIc {...props} />
    </Suspense>
  )
}

function IzinKuralClientIc({ data, auditLoglarByRefId = {}, statuler, onAdd, onUpdate, onToggle }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const saltOkunur = useTanimlarSaltOkunur()
  const formRef = useRef<HTMLFormElement>(null)
  const [sunuciHata, setSunuciHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('statu')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)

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
  const colSpan = 7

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
      if (siralama === 'statu') {
        cmp = String(a.statu ?? '').localeCompare(String(b.statu ?? ''), 'tr')
      } else {
        cmp = Number(b.durum) - Number(a.durum)
      }
      return yon === 'asc' ? cmp : -cmp
    })
    return list
  }, [data, siralama, yon])

  function handleToggle(k: IzinKural) {
    startTransition(async () => {
      const res = await onToggle(k.id, k.durum)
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
      <SayfaBasligi
        baslik="Yıllık İzin Kuralları"
        aciklama="Bu kurallar yıllık izin türüne ait kurallardır. Hangi günlerin izin süresinden sayılacağını belirler."
      >
        {!saltOkunur ? <YeniKayitDugmesi etiket="Tanım Ekle" href={yeniHref} yeniSekme /> : null}
      </SayfaBasligi>

      {saltOkunur ? <SaltOkunurBandi /> : null}
      {sunuciHata ? (
        <DurumBandi tur="hata" onKapat={() => setSunuciHata(null)}>
          {sunuciHata}
        </DurumBandi>
      ) : null}

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiralanabilirTh aktif={siralama === 'statu'} yon={yon} onClick={() => siralamaDegistir('statu')}>
            Statü
          </SiralanabilirTh>
          <Th hiza="center">Cumartesi</Th>
          <Th hiza="center">Pazar</Th>
          <Th hiza="center">Hft.içi Tatil</Th>
          <Th hiza="center">Tatil/Hft.sonu</Th>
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
              metin="Henüz kural tanımlanmamış."
              dugme={!saltOkunur ? <YeniKayitDugmesi etiket="Tanım Ekle" href={yeniHref} yeniSekme /> : undefined}
            />
          ) : null}
          {satirlar.map(k => (
            <tr key={k.id} className="hover:bg-slate-50 transition-colors">
              <td className="px-4 py-3 font-medium text-slate-800">{k.statu}</td>
              <td className="px-4 py-3 text-center">
                <EvetHayir deger={k.cumartesi} />
              </td>
              <td className="px-4 py-3 text-center">
                <EvetHayir deger={k.pazar} />
              </td>
              <td className="px-4 py-3 text-center">
                <EvetHayir deger={k.haftaici_tatil} />
              </td>
              <td className="px-4 py-3 text-center">
                <EvetHayir deger={k.tatil_haftasonu} />
              </td>
              <td className="px-4 py-3 text-center">
                <button
                  type="button"
                  onClick={() => handleToggle(k)}
                  disabled={isPending || saltOkunur}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors disabled:opacity-50 ${
                    k.durum ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${k.durum ? 'bg-green-500' : 'bg-slate-400'}`} />
                  {k.durum ? 'Aktif' : 'Pasif'}
                </button>
              </td>
              <IslemlerHucresi
                gecmis={{
                  sayi: (auditLoglarByRefId[String(k.id)] ?? []).length,
                  onClick: () => setGecmisRefId(String(k.id)),
                }}
                duzenle={
                  saltOkunur
                    ? undefined
                    : { href: `${pathname}?duzenle=${k.id}`, title: 'Düzenle', yeniSekme: true }
                }
              />
            </tr>
          ))}
        </tbody>
      </ListeKarti>

      {satirlar.length > 0 ? <p className="mt-3 text-xs text-slate-400">Toplam {satirlar.length} kural</p> : null}

      <Modal open={modalAcik} onClose={kapat} title={secili ? 'İzin Kuralı Düzenle' : 'Yeni İzin Kuralı Ekle'} size="sm">
        <form key={secili?.id ?? 'yeni'} ref={formRef} onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Statü <span className="text-red-500">*</span></label>
            <select name="statu" required defaultValue={secili?.statu ?? ''}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white">
              <option value="">— Seçin —</option>
              {statuler.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">İzin süresinden sayılacak günler</p>
            <CheckRow name="cumartesi" label="Cumartesi günleri" defaultChecked={secili?.cumartesi ?? false} />
            <CheckRow name="pazar" label="Pazar günleri" defaultChecked={secili?.pazar ?? false} />
            <CheckRow name="haftaici_tatil" label="Hafta içi resmi tatil günleri" defaultChecked={secili?.haftaici_tatil ?? false} />
            <CheckRow name="tatil_haftasonu" label="Tatile denk gelen hafta sonu" defaultChecked={secili?.tatil_haftasonu ?? false} />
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

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisLoglar}
        baslik="İzin kuralı — işlem geçmişi"
        diffSatirlari={tanimIzinKuralAuditDiffSatirlari}
        degerGoster={tanimIzinKuralAuditDegerGoster}
      />
    </div>
  )
}