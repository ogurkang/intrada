'use client'

import { Suspense, useMemo, useRef, useState, useTransition } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import SutunAciklama from '@/components/ui/SutunAciklama'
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
import { tanimMudurlukAuditDegerGoster, tanimMudurlukAuditDiffSatirlari } from '@/lib/tanim-mudurluk-audit'
import type { Tables } from '@/types/database'
import type { MudurlukKayit } from '@/app/(dashboard)/tanimlar/mudurluk/page'

export type MudurlukYerleskeEsleme = {
  yerleske_adresi_id: number
  yerleske_adi: string
  konum: 'İç' | 'Dış'
}

interface YerleskeSecenek {
  id: number
  label: string
}

type YerleskeFormSatir = {
  id: number
  label: string
  secili: boolean
  konum: 'İç' | 'Dış'
}

interface Props {
  data: MudurlukKayit[]
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
  yerleskeSecenekleri: YerleskeSecenek[]
  onAdd: (formData: FormData) => Promise<{ hata?: string }>
  onUpdate: (id: number, formData: FormData) => Promise<{ hata?: string }>
  onToggle: (id: number, aktif: boolean) => Promise<{ hata?: string }>
}

type SiralamaAnahtar = 'mudurluk_adi' | 'durum'

const KONUM_SEC = [
  { value: 'İç', label: 'İç' },
  { value: 'Dış', label: 'Dış' },
] as const

const TEHLIKE_SEC = [
  { value: 'Az Tehlikeli', label: 'Az Tehlikeli' },
  { value: 'Tehlikeli', label: 'Tehlikeli' },
  { value: 'Çok Tehlikeli', label: 'Çok Tehlikeli' },
]

function yerleskeSatirlariniHazirla(
  secenekler: YerleskeSecenek[],
  secili: MudurlukKayit | null,
): YerleskeFormSatir[] {
  const eslemeMap = new Map(
    (secili?.yerleske_eslemeleri ?? []).map(e => [e.yerleske_adresi_id, e.konum]),
  )
  return secenekler.map(y => ({
    id: y.id,
    label: y.label,
    secili: eslemeMap.has(y.id),
    konum: eslemeMap.get(y.id) ?? 'İç',
  }))
}

type MudurlukModalFormProps = {
  secili: MudurlukKayit | null
  yerleskeSecenekleri: YerleskeSecenek[]
  saltOkunur: boolean
  sunuciHata: string | null
  onHata: (hata: string | null) => void
  onKapat: () => void
  onAdd: Props['onAdd']
  onUpdate: Props['onUpdate']
}

function MudurlukTanimModalForm({
  secili,
  yerleskeSecenekleri,
  saltOkunur,
  sunuciHata,
  onHata,
  onKapat,
  onAdd,
  onUpdate,
}: MudurlukModalFormProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const [isPending, startTransition] = useTransition()
  const [yerleskeSatirlar, setYerleskeSatirlar] = useState(() =>
    yerleskeSatirlariniHazirla(yerleskeSecenekleri, secili),
  )

  function yerleskeSatirGuncelle(id: number, patch: Partial<Pick<YerleskeFormSatir, 'secili' | 'konum'>>) {
    setYerleskeSatirlar(prev => prev.map(s => (s.id === id ? { ...s, ...patch } : s)))
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    onHata(null)
    const fd = new FormData(e.currentTarget)
    for (const s of yerleskeSatirlar) {
      if (!s.secili) continue
      fd.append('yerleske_adresi_ids', String(s.id))
      fd.set(`konum_yerleske_${s.id}`, s.konum)
    }
    startTransition(async () => {
      const res = secili ? await onUpdate(secili.id, fd) : await onAdd(fd)
      if (res?.hata) onHata(res.hata)
      else onKapat()
    })
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">Müdürlük Adı</label>
        <input
          name="mudurluk_adi"
          type="text"
          required
          defaultValue={secili?.mudurluk_adi ?? ''}
          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 focus:border-transparent"
          placeholder="Müdürlük Adı girin"
        />
      </div>

      <div>
        <p className="block text-sm font-medium text-slate-700 mb-2">Yerleşke Adresi ve Konum</p>
        <p className="text-xs text-slate-500 mb-2">
          Her yerleşke için ayrı İç/Dış konumu seçin. Aynı müdürlük farklı yerleşkelerde farklı konumda olabilir.
        </p>
        {yerleskeSecenekleri.length === 0 ? (
          <p className="text-sm text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            Aktif yerleşke adresi tanımı yok. Önce{' '}
            <a href="/tanimlar/yerleske-adresi" className="text-sky-600 hover:underline">
              Yerleşke Adresleri
            </a>{' '}
            ekranından ekleyin.
          </p>
        ) : (
          <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
            {yerleskeSatirlar.map(s => (
              <div key={s.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 hover:bg-slate-50">
                <label className="flex items-center gap-2 min-w-[10rem] flex-1 cursor-pointer text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={s.secili}
                    onChange={e => yerleskeSatirGuncelle(s.id, { secili: e.target.checked })}
                    className="rounded border-slate-300 text-slate-800 focus:ring-slate-500"
                  />
                  {s.label}
                </label>
                <select
                  value={s.konum}
                  disabled={!s.secili}
                  onChange={e => yerleskeSatirGuncelle(s.id, { konum: e.target.value as 'İç' | 'Dış' })}
                  className="border border-slate-300 rounded-lg px-2 py-1.5 text-sm bg-white disabled:opacity-40 min-w-[5.5rem]"
                >
                  {KONUM_SEC.map(o => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Tehlike Sınıfı</label>
          <select
            name="tehlike_sinifi"
            required
            defaultValue={secili?.tehlike_sinifi ?? 'Az Tehlikeli'}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500 focus:border-transparent"
          >
            {TEHLIKE_SEC.map(o => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Zorunlu mu?</label>
          <select
            name="zorunlu_mu"
            defaultValue={secili?.zorunlu_mu ? 'true' : 'false'}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500 focus:border-transparent"
          >
            <option value="false">Hayır</option>
            <option value="true">Evet</option>
          </select>
          <p className="mt-1 text-xs text-slate-500">Norm kadro yönetmeliğindeki zorunlu müdürlük işareti.</p>
        </div>
      </div>

      {sunuciHata ? <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{sunuciHata}</p> : null}

      <FormAltCubugu
        vazgec={{ onClick: onKapat }}
        kaydet={() => formRef.current?.requestSubmit()}
        kaydetEtiket={isPending ? 'Kaydediliyor…' : secili ? 'Güncelle' : 'Kaydet'}
        kaydediliyor={isPending || saltOkunur}
      />
    </form>
  )
}

export default function MudurlukTanimClient(props: Props) {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500 py-8">Yükleniyor…</div>}>
      <MudurlukTanimClientIc {...props} />
    </Suspense>
  )
}

function MudurlukTanimClientIc({
  data,
  auditLoglarByRefId = {},
  yerleskeSecenekleri,
  onAdd,
  onUpdate,
  onToggle,
}: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const saltOkunur = useTanimlarSaltOkunur()
  const [sunuciHata, setSunuciHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('mudurluk_adi')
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
      if (siralama === 'mudurluk_adi') {
        cmp = String(a.mudurluk_adi ?? '').localeCompare(String(b.mudurluk_adi ?? ''), 'tr')
      } else {
        cmp = Number(b.aktif) - Number(a.aktif)
      }
      return yon === 'asc' ? cmp : -cmp
    })
    return list
  }, [data, siralama, yon])

  function handleToggle(item: MudurlukKayit) {
    startTransition(async () => {
      const res = await onToggle(item.id, item.aktif)
      if (res?.hata) setSunuciHata(res.hata)
    })
  }

  return (
    <div>
      <SayfaBasligi baslik="Müdürlükler">
        {!saltOkunur ? <YeniKayitDugmesi href={yeniHref} yeniSekme /> : null}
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
          <SiralanabilirTh aktif={siralama === 'mudurluk_adi'} yon={yon} onClick={() => siralamaDegistir('mudurluk_adi')}>
            Müdürlük Adı
          </SiralanabilirTh>
          <Th>Yerleşke Adresi (Konum)</Th>
          <Th className="w-36">Tehlike Sınıfı</Th>
          <Th hiza="center" className="w-32">
            <SutunAciklama
              baslik="Kadro Durumu"
              aciklama="Aynı adlı müdür unvanındaki Kadro Durumu (Diğer / İdari / Zorunlu). Unvan tanımlarından okunur; burada düzenlenmez."
            />
          </Th>
          <Th hiza="center" className="w-28">
            <SutunAciklama
              baslik="Zorunlu mu?"
              aciklama="Norm kadro yönetmeliğindeki zorunlu müdürlük / birim. Evet ise zorunlu birim olarak işaretlenir."
            />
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
              colSpan={8}
              metin='Henüz kayıt yok. "Yeni Kayıt" ile başlayın.'
              dugme={!saltOkunur ? <YeniKayitDugmesi href={yeniHref} yeniSekme /> : undefined}
            />
          ) : null}
            {satirlar.map((item, i) => (
              <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-5 py-3 text-slate-400 tabular-nums">{i + 1}</td>
                <td className="px-5 py-3 font-medium text-slate-800">{item.mudurluk_adi}</td>
                <td className="px-5 py-3 text-slate-600">{item.yerleske_adi_goster}</td>
                <td className="px-5 py-3 text-slate-600">{item.tehlike_sinifi}</td>
                <td className="px-5 py-3 text-center text-slate-700 text-xs font-medium">
                  {item.kadro_durumu_etiket}
                </td>
                <td className="px-5 py-3 text-center">
                  {item.zorunlu_mu ? (
                    <span className="text-teal-700 text-xs font-medium">✓ Evet</span>
                  ) : (
                    <span className="text-slate-400 text-xs">Hayır</span>
                  )}
                </td>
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
        title={secili ? 'Müdürlük Düzenle' : 'Yeni Müdürlük Ekle'}
        size="md"
      >
        {modalAcik ? (
          <MudurlukTanimModalForm
            key={secili?.id ?? 'yeni'}
            secili={secili}
            yerleskeSecenekleri={yerleskeSecenekleri}
            saltOkunur={saltOkunur}
            sunuciHata={sunuciHata}
            onHata={setSunuciHata}
            onKapat={kapat}
            onAdd={onAdd}
            onUpdate={onUpdate}
          />
        ) : null}
      </Modal>

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisLoglar}
        baslik="Müdürlük tanımı — işlem geçmişi"
        diffSatirlari={tanimMudurlukAuditDiffSatirlari}
        degerGoster={tanimMudurlukAuditDegerGoster}
      />
    </div>
  )
}
