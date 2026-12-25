'use client'

import BildirimIslemTamamlanamadiModal from '@/components/bildirim/BildirimIslemTamamlanamadiModal'
import { bildirimIslemTamamlanamadiMi } from '@/lib/bildirim-islem-mesaj'
import { useState, useTransition, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import {
  AramaKutusu,
  BosListeCta,
  ExcelDugmesi,
  FiltrelenebilirTh,
  GeriDugmesi,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  PdfDugmesi,
  SayfaBasligi,
  Sayfalama,
  SilOnayIcerik,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { useIntradaTabRefresh } from '@/lib/intrada-tab-sync'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import { sendikaAuditDegerGoster, sendikaAuditDiffSatirlari } from '@/lib/sendika-audit'
import { sortBildirimSendikaList } from '@/lib/sendika-sira'
import type { SendikaStatuGrubu } from '@/lib/sendika-statu'
import type { Tables } from '@/types/database'

type SendikaKayit = {
  id: number
  sicil_no: string
  sendika_id: number
  baslangic_tarihi: string
  aktif: boolean
  ad_soyad?: string | null
  kisa_ad?: string | null
  sendikaGrubu?: SendikaStatuGrubu | null
}

interface Props {
  kayitlar: SendikaKayit[]
  sendikalar: { id: number; statu: string; kisa_ad: string; uzun_ad: string; aktif: boolean }[]
  onGuncelle: (id: number, fd: FormData) => Promise<{ hata?: string }>
  onIstifa: (id: number, tarih: string) => Promise<{ hata?: string }>
  onSil: (id: number) => Promise<{ hata?: string }>
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
  kullaniciModu?: boolean
}

function IstifaOkDugmesi({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-red-600 hover:bg-red-50 transition-colors disabled:opacity-40"
      title="İstifa"
      aria-label="İstifa"
    >
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
      </svg>
    </button>
  )
}

function formatGGAAYYYY(val: string | null | undefined): string {
  if (!val) return '—'
  const d = val.includes('-') ? val : val.split('.').reverse().join('-')
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(d)
  if (!m) return val
  const [, y, a, g] = m
  return `${g!.padStart(2, '0')}.${a!.padStart(2, '0')}.${y}`
}

export default function SendikaBildirimClient({
  kayitlar,
  sendikalar,
  onGuncelle,
  onIstifa,
  onSil,
  auditLoglarByRefId = {},
  kullaniciModu = false,
}: Props) {
  const router = useRouter()
  useIntradaTabRefresh('sendika', router)

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      const ok =
        e.data === 'refresh' ||
        (typeof e.data === 'object' &&
          e.data != null &&
          (e.data as { source?: string; type?: string }).source === 'intrada-sendika-yeni' &&
          (e.data as { type?: string }).type === 'refresh')
      if (ok) router.refresh()
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [router])

  const [arama, setArama] = useState('')
  const [formAcik, setFormAcik] = useState(false)
  const [secili, setSecili] = useState<SendikaKayit | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [islemTamamlanamadiAcik, setIslemTamamlanamadiAcik] = useState(false)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [istifaKayit, setIstifaKayit] = useState<SendikaKayit | null>(null)
  const [istifaTarih, setIstifaTarih] = useState('')
  const [istifaHata, setIstifaHata] = useState<string | null>(null)
  const [silinecek, setSilinecek] = useState<SendikaKayit | null>(null)
  const [siralama, setSiralama] = useState<'sicil_no' | 'ad_soyad' | 'kisa_ad'>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [kisaAdFiltre, setKisaAdFiltre] = useState<string[]>([])
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [isPending, startTransition] = useTransition()

  const kisaAdSecenekleri = useMemo(
    () =>
      Array.from(new Set(kayitlar.map(k => k.kisa_ad?.trim() || '—'))).sort((a, b) => a.localeCompare(b, 'tr')),
    [kayitlar],
  )

  useListeOtomatikYenile(router, {
    duraklat: formAcik || istifaKayit != null || gecmisRefId != null || silinecek != null,
  })

  const siralamaDegistir = (anahtar: 'sicil_no' | 'ad_soyad' | 'kisa_ad') => {
    if (siralama === anahtar) {
      setYon(v => (v === 'asc' ? 'desc' : 'asc'))
      setSayfa(1)
      return
    }
    setSiralama(anahtar)
    setYon('asc')
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    const q = arama.toLocaleLowerCase('tr-TR')
    const filtered = kayitlar.filter(k => {
      const kisa = k.kisa_ad?.trim() || '—'
      if (kisaAdFiltre.length && !kisaAdFiltre.includes(kisa)) return false
      if (!q) return true
      return (
        (k.ad_soyad ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        k.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        (k.kisa_ad ?? '').toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    const sorted = sortBildirimSendikaList(filtered)
    return [...sorted].sort((a, b) => {
      let cmp = 0
      if (siralama === 'sicil_no') cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      else if (siralama === 'kisa_ad') {
        cmp = String(a.kisa_ad ?? '—').localeCompare(String(b.kisa_ad ?? '—'), 'tr')
      } else cmp = String(a.ad_soyad ?? '').localeCompare(String(b.ad_soyad ?? ''), 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [kayitlar, arama, siralama, yon, kisaAdFiltre])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function duzenleAc(k: SendikaKayit) {
    setSecili(k)
    setHata(null)
    setFormAcik(true)
  }

  function kapat() {
    setFormAcik(false)
    setSecili(null)
    setHata(null)
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setHata(null)
    if (!secili) return
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const res = await onGuncelle(secili.id, fd)
      if (bildirimIslemTamamlanamadiMi(res)) setIslemTamamlanamadiAcik(true)
      else if (res.hata) setHata(res.hata)
      else kapat()
    })
  }

  function istifaKapat() {
    if (isPending) return
    setIstifaKayit(null)
    setIstifaTarih('')
    setIstifaHata(null)
  }

  function istifaKaydet() {
    if (!istifaKayit) return
    setIstifaHata(null)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(istifaTarih)) {
      setIstifaHata('İstifa tarihi seçilmelidir.')
      return
    }
    const id = istifaKayit.id
    const tarih = istifaTarih
    startTransition(async () => {
      const res = await onIstifa(id, tarih)
      if (bildirimIslemTamamlanamadiMi(res)) {
        setIstifaKayit(null)
        setIslemTamamlanamadiAcik(true)
        return
      }
      if (res.hata) {
        setIstifaHata(res.hata)
        return
      }
      setIstifaKayit(null)
      setIstifaTarih('')
    })
  }

  function silOnay() {
    if (!silinecek) return
    const id = silinecek.id
    startTransition(async () => {
      const res = await onSil(id)
      if (bildirimIslemTamamlanamadiMi(res) || res.hata) setIslemTamamlanamadiAcik(true)
      else setSilinecek(null)
    })
  }

  function excelIndir() {
    listeCsvIndir(
      'sendika-bildirimi',
      ['Sicil No', 'Ad Soyad', 'Sendika'],
      filtreli.map(k => [k.sicil_no, k.ad_soyad ?? '', k.kisa_ad ?? '']),
    )
  }

  const k = secili

  return (
    <>
    <div>
      <SayfaBasligi
        baslik="Sendika Bildirimi"
        aciklama="Aktif üyelikler. Kırmızı ok üyeliği seçilen tarihte kapatır; dilekçe kaydı açmaz."
      >
        <GeriDugmesi hedef="Bildirim Modülü" href="/bildirim" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi etiket="Yeni Kayıt" href="/bildirim/sendika/yeni" yeniSekme />
      </SayfaBasligi>

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Ad, sicil veya sendika ara…"
      />

      <ListeKarti>
          <ListeBaslikSatiri>
            <SiraNoTh />
            <SiralanabilirTh
              className="w-32"
              aktif={siralama === 'sicil_no'}
              yon={yon}
              onClick={() => siralamaDegistir('sicil_no')}
            >
              Sicil No
            </SiralanabilirTh>
            <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
              Ad Soyad
            </SiralanabilirTh>
            <FiltrelenebilirTh
              className="w-48"
              secenekler={kisaAdSecenekleri}
              secili={kisaAdFiltre}
              onChange={v => {
                setKisaAdFiltre(v)
                setSayfa(1)
              }}
            >
              <button
                type="button"
                onClick={() => siralamaDegistir('kisa_ad')}
                className={`inline-flex items-center gap-1 hover:text-slate-800 ${siralama === 'kisa_ad' ? 'text-slate-800' : ''}`}
                title="Sırala"
              >
                <span>Sendika Kısa Adı</span>
                <span className="text-[10px] leading-none" aria-hidden>
                  {siralama === 'kisa_ad' ? (yon === 'asc' ? '▲' : '▼') : '↕'}
                </span>
              </button>
            </FiltrelenebilirTh>
            <IslemlerTh />
          </ListeBaslikSatiri>
          <tbody className="divide-y divide-slate-100">
            {filtreli.length === 0 ? (
              <BosListeCta
                colSpan={5}
                metin="Kayıt bulunamadı."
                dugme={<YeniKayitDugmesi etiket="Yeni Kayıt" href="/bildirim/sendika/yeni" yeniSekme />}
              />
            ) : null}
            {sayfaSatirlari.map((row, idx) => {
              const refId = String(row.id)
              const auditLoglar = auditLoglarByRefId[refId] ?? []
              return (
                <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 text-slate-500 tabular-nums">{(guvenliSayfa - 1) * sayfaBoyutu + idx + 1}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{row.sicil_no}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{row.ad_soyad ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex px-2 py-0.5 bg-fuchsia-50 text-fuchsia-800 rounded text-xs font-medium">
                      {row.kisa_ad ?? '—'}
                    </span>
                  </td>
                  <IslemlerHucresi
                    gecmis={
                      kullaniciModu
                        ? undefined
                        : {
                            sayi: auditLoglar.length,
                            onClick: () => setGecmisRefId(refId),
                            title: 'Sendika kaydı değişiklik geçmişi',
                          }
                    }
                    duzenle={kullaniciModu ? undefined : { onClick: () => duzenleAc(row), title: 'Düzenle' }}
                    ek={
                      kullaniciModu ? undefined : (
                        <IstifaOkDugmesi
                          disabled={isPending}
                          onClick={() => {
                            setIstifaKayit(row)
                            setIstifaTarih('')
                            setIstifaHata(null)
                          }}
                        />
                      )
                    }
                    sil={
                      kullaniciModu
                        ? undefined
                        : { onClick: () => setSilinecek(row), disabled: isPending, title: 'Sil' }
                    }
                  />
                </tr>
              )
            })}
          </tbody>
      </ListeKarti>

      {filtreli.length > 0 ? (
        <Sayfalama
          sayfa={guvenliSayfa}
          toplamSayfa={toplamSayfa}
          sayfaBoyutu={sayfaBoyutu}
          toplamKayit={filtreli.length}
          onSayfa={setSayfa}
          onBoyut={n => {
            setSayfaBoyutu(n)
            setSayfa(1)
          }}
        />
      ) : null}

      <Modal open={silinecek != null} onClose={() => setSilinecek(null)} title="Kaydı Sil" size="sm">
        {silinecek ? (
          <SilOnayIcerik
            kayitAdi={silinecek.ad_soyad ?? silinecek.sicil_no}
            onIptal={() => setSilinecek(null)}
            onOnay={silOnay}
            yukleniyor={isPending}
          />
        ) : null}
      </Modal>

      <Modal open={formAcik && !!k} onClose={kapat} title="Kayıt Düzenle" size="lg">
        {k && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {hata && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">{hata}</div>
            )}
            <p className="text-sm text-slate-600">
              {k.ad_soyad} <span className="font-mono text-xs">({k.sicil_no})</span>
            </p>
            <label className="flex flex-col gap-1 text-sm text-slate-600">
              <span className="font-medium">Sendika</span>
              <select
                name="sendika_id"
                defaultValue={
                  k.sendikaGrubu && sendikalar.some(s => s.id === k.sendika_id && s.statu === k.sendikaGrubu)
                    ? k.sendika_id
                    : ''
                }
                required
                className="border border-slate-300 rounded-lg px-3 py-2"
              >
                <option value="" disabled>
                  Sendika seçin
                </option>
                {sendikalar
                  .filter(s => k.sendikaGrubu && s.statu === k.sendikaGrubu && (s.aktif || s.id === k.sendika_id))
                  .map(s => (
                    <option key={s.id} value={s.id}>
                      [{s.statu}] {s.kisa_ad}
                    </option>
                  ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm text-slate-600">
              <span className="font-medium">Başlangıç Tarihi</span>
              <input
                name="baslangic_tarihi"
                type="date"
                min="1950-01-01"
                defaultValue={
                  k.baslangic_tarihi
                    ? k.baslangic_tarihi.includes('-')
                      ? k.baslangic_tarihi.slice(0, 10)
                      : (() => {
                          const p = k.baslangic_tarihi.split('.')
                          return p.length === 3 ? `${p[2]}-${p[1]!.padStart(2, '0')}-${p[0]!.padStart(2, '0')}` : ''
                        })()
                    : ''
                }
                className="border border-slate-300 rounded-lg px-3 py-2"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={kapat} className="px-4 py-2 text-sm text-slate-600">
                İptal
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="px-4 py-2 text-sm bg-slate-800 text-white rounded-lg disabled:opacity-50"
              >
                {isPending ? 'Kaydediliyor…' : 'Kaydet'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={istifaKayit != null} onClose={istifaKapat} title="İstifa" size="sm">
        {istifaKayit && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              {istifaKayit.ad_soyad ?? '—'}{' '}
              <span className="font-mono text-xs">({istifaKayit.sicil_no})</span>
              {istifaKayit.kisa_ad ? ` · ${istifaKayit.kisa_ad}` : ''}
            </p>
            <p className="text-sm text-slate-600 leading-relaxed">
              Seçilen tarihte üyelik kapanır. Dilekçe kaydı açılmaz.
            </p>
            {istifaHata && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">{istifaHata}</div>
            )}
            <label className="flex flex-col gap-1 text-sm text-slate-600">
              <span className="font-medium">İstifa tarihi</span>
              <input
                type="date"
                min="1950-01-01"
                value={istifaTarih}
                onChange={e => setIstifaTarih(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2"
              />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={istifaKapat} disabled={isPending} className="px-4 py-2 text-sm text-slate-600">
                Vazgeç
              </button>
              <button
                type="button"
                onClick={istifaKaydet}
                disabled={isPending}
                className="px-4 py-2 text-sm bg-slate-800 text-white rounded-lg disabled:opacity-50"
              >
                {isPending ? 'Kapatılıyor…' : 'Üyeliği kapat'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisRefId ? (auditLoglarByRefId[gecmisRefId] ?? []) : []}
        baslik="Sendika Kaydı Geçmişi"
        diffSatirlari={sendikaAuditDiffSatirlari}
        degerGoster={sendikaAuditDegerGoster}
      />
    </div>
      <BildirimIslemTamamlanamadiModal open={islemTamamlanamadiAcik} onClose={() => setIslemTamamlanamadiAcik(false)} />
    </>
  )
}
