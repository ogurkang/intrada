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
import { tanimIzinHakAuditDegerGoster, tanimIzinHakAuditDiffSatirlari } from '@/lib/tanim-izin-hak-audit'
import type { Tables } from '@/types/database'

type IzinHak = Tables<'tanim_izin_hak'>

type SiralamaAnahtar = 'statu' | 'durum'

interface Props {
  data: IzinHak[]
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
  statuler: string[]
  onAdd: (fd: FormData) => Promise<{ hata?: string }>
  onUpdate: (id: number, fd: FormData) => Promise<{ hata?: string }>
  onToggle: (id: number, durum: boolean) => Promise<{ hata?: string }>
}

export default function IzinHakClient(props: Props) {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500 py-8">Yükleniyor…</div>}>
      <IzinHakClientIc {...props} />
    </Suspense>
  )
}

function IzinHakClientIc({ data, auditLoglarByRefId = {}, statuler, onAdd, onUpdate, onToggle }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const saltOkunur = useTanimlarSaltOkunur()
  const [sunuciHata, setSunuciHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('statu')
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
  const colSpan = 8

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

  function handleToggle(h: IzinHak) {
    startTransition(async () => {
      const res = await onToggle(h.id, h.durum)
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
      <SayfaBasligi baslik="İzin Tanımları" aciklama="Statüye göre yıllık izin gün hakları">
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
          <SiralanabilirTh aktif={siralama === 'statu'} yon={yon} onClick={() => siralamaDegistir('statu')}>
            Statü
          </SiralanabilirTh>
          <Th hiza="center" className="w-24">
            En Az (yıl)
          </Th>
          <Th hiza="center" className="w-24">
            En Çok (yıl)
          </Th>
          <Th hiza="center" className="w-28">
            Hak (gün)
          </Th>
          <Th hiza="center" className="w-28">
            Geçerlilik (yıl)
          </Th>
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
          {satirlar.map((h, i) => (
            <tr key={h.id} className="hover:bg-slate-50 transition-colors">
              <td className="px-4 py-3 text-slate-500 tabular-nums">{i + 1}</td>
              <td className="px-4 py-3 font-medium text-slate-800">{h.statu}</td>
              <td className="px-4 py-3 text-center text-slate-600">{h.en_az ?? '—'}</td>
              <td className="px-4 py-3 text-center text-slate-600">{h.en_cok ?? '—'}</td>
              <td className="px-4 py-3 text-center">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-100 font-bold text-slate-800 text-sm">
                  {h.hak_edilen_gun}
                </span>
              </td>
              <td className="px-4 py-3 text-center text-slate-600">{h.gecerlilik_suresi_yil ?? '—'}</td>
              <td className="px-4 py-3 text-center">
                <button
                  type="button"
                  onClick={() => handleToggle(h)}
                  disabled={isPending || saltOkunur}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors disabled:opacity-50 ${
                    h.durum ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${h.durum ? 'bg-green-500' : 'bg-slate-400'}`} />
                  {h.durum ? 'Aktif' : 'Pasif'}
                </button>
              </td>
              <IslemlerHucresi
                gecmis={{
                  sayi: (auditLoglarByRefId[String(h.id)] ?? []).length,
                  onClick: () => setGecmisRefId(String(h.id)),
                }}
                duzenle={
                  saltOkunur
                    ? undefined
                    : { href: `${pathname}?duzenle=${h.id}`, title: 'Düzenle', yeniSekme: true }
                }
              />
            </tr>
          ))}
        </tbody>
      </ListeKarti>

      {satirlar.length > 0 ? <p className="mt-3 text-xs text-slate-400">Toplam {satirlar.length} kural</p> : null}

      <Modal open={modalAcik} onClose={kapat} title={secili ? 'İzin Hakkı Düzenle' : 'Yeni İzin Hakkı Ekle'} size="md">
        <form key={secili?.id ?? 'yeni'} ref={formRef} onSubmit={handleSubmit} className="space-y-4">
          <div>
            <AlanEtiketi zorunlu>Statü</AlanEtiketi>
            <select
              name="statu"
              required
              defaultValue={secili?.statu ?? ''}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white"
            >
              <option value="">— Seçin —</option>
              {statuler.map(s => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <AlanEtiketi>En Az (yıl)</AlanEtiketi>
              <input
                name="en_az"
                type="number"
                min={0}
                defaultValue={secili?.en_az ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                placeholder="0"
              />
            </div>
            <div>
              <AlanEtiketi>En Çok (yıl)</AlanEtiketi>
              <input
                name="en_cok"
                type="number"
                min={0}
                defaultValue={secili?.en_cok ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                placeholder="5"
              />
            </div>
            <div>
              <AlanEtiketi zorunlu>Hak (gün)</AlanEtiketi>
              <input
                name="hak_edilen_gun"
                type="number"
                min={1}
                required
                defaultValue={secili?.hak_edilen_gun ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                placeholder="20"
              />
            </div>
          </div>

          <div>
            <AlanEtiketi>Geçerlilik Süresi (yıl)</AlanEtiketi>
            <input
              name="gecerlilik_suresi_yil"
              type="number"
              min={0}
              defaultValue={secili?.gecerlilik_suresi_yil ?? ''}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
              placeholder="1"
            />
            <p className="text-xs text-slate-400 mt-1">Hak edilen iznin ne kadar süre geçerli olduğu</p>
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
        baslik="İzin hakkı — işlem geçmişi"
        diffSatirlari={tanimIzinHakAuditDiffSatirlari}
        degerGoster={tanimIzinHakAuditDegerGoster}
      />
    </div>
  )
}