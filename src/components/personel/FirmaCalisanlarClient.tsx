'use client'

import { useState, useTransition, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import GorevYeriListeGuncellendiModal from '@/components/rapor/GorevYeriListeGuncellendiModal'
import type { Tables } from '@/types/database'
import { firmaCalisanDetayHref } from '@/lib/firma-calisan-link'
import { isFirmaCalisanAktif } from '@/lib/firma-calisan-durum'
import { adabelGorevSecenekleri } from '@/lib/adabel-gorev-secenek'
import { useIntradaTabRefresh } from '@/lib/intrada-tab-sync'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import {
  AramaKutusu,
  BosListeCta,
  DurumBandi,
  ExcelDugmesi,
  FiltrelenebilirTh,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  PdfDugmesi,
  SayfaBasligi,
  Sayfalama,
  SekmeCubugu,
  SilOnayIcerik,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  YazdirDugmesi,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'

type FC = Tables<'firma_calisanlar'>

interface Props {
  kayitlar: FC[]
  mudurluler: string[]
  gorevTanimlari: string[]
  onEkle: (fd: FormData) => Promise<{ hata?: string; gorev_yeri_liste_guncellendi?: boolean }>
  onGuncelle: (id: number, fd: FormData) => Promise<{ hata?: string }>
  onSil: (id: number) => Promise<{ hata?: string }>
}

function tarihFmt(t: string | null) {
  if (!t) return '—'
  return new Date(t).toLocaleDateString('tr-TR')
}

function tarihSiralaDegeri(t: string | null): number {
  if (!t) return Number.NaN
  const ts = Date.parse(t)
  return Number.isFinite(ts) ? ts : Number.NaN
}

type SortSutun = 'sicil_no' | 'ad_soyad' | 'mudurluk' | 'tarih' | 'durum'

function naturalCompare(a: string, b: string): number {
  const re = /(\d+)|(\D+)/g
  const ap = a.match(re) ?? []
  const bp = b.match(re) ?? []
  for (let i = 0; i < Math.max(ap.length, bp.length); i++) {
    const x = ap[i] ?? ''
    const y = bp[i] ?? ''
    if (x === y) continue
    const nx = parseInt(x, 10)
    const ny = parseInt(y, 10)
    if (!isNaN(nx) && !isNaN(ny)) return nx - ny
    return x.localeCompare(y, 'tr')
  }
  return 0
}

function firmaCalisanSirala(
  liste: FC[],
  sutun: SortSutun,
  yon: SiralamaYon,
  sekme: 'calisanlar' | 'ayrilanlar',
): FC[] {
  return [...liste].sort((a, b) => {
    let fark = 0
    if (sutun === 'tarih') {
      const ta = tarihSiralaDegeri(sekme === 'ayrilanlar' ? a.ayrilis_tarihi : a.kuruma_giris_tarihi)
      const tb = tarihSiralaDegeri(sekme === 'ayrilanlar' ? b.ayrilis_tarihi : b.kuruma_giris_tarihi)
      const aGecerli = Number.isFinite(ta)
      const bGecerli = Number.isFinite(tb)
      if (aGecerli && bGecerli) fark = ta - tb
      else if (aGecerli !== bGecerli) fark = aGecerli ? -1 : 1
    } else if (sutun === 'durum') {
      if (sekme === 'ayrilanlar') {
        fark = naturalCompare(String(a.ayrilis_nedeni ?? ''), String(b.ayrilis_nedeni ?? ''))
      } else {
        const da = isFirmaCalisanAktif(a.ayrilis_tarihi) ? '0' : '1'
        const db = isFirmaCalisanAktif(b.ayrilis_tarihi) ? '0' : '1'
        fark = da.localeCompare(db, 'tr')
      }
    } else if (sutun === 'mudurluk') {
      const ma = `${a.gorev_mudurlugu ?? ''} ${a.gorevi ?? ''}`.trim()
      const mb = `${b.gorev_mudurlugu ?? ''} ${b.gorevi ?? ''}`.trim()
      fark = naturalCompare(ma, mb)
    } else {
      fark = naturalCompare(String(a[sutun] ?? ''), String(b[sutun] ?? ''))
    }
    return yon === 'asc' ? fark : -fark
  })
}

function calisanDurumEtiketi(k: FC, sekme: 'calisanlar' | 'ayrilanlar'): string {
  if (sekme === 'ayrilanlar') return k.ayrilis_nedeni?.trim() || '—'
  return isFirmaCalisanAktif(k.ayrilis_tarihi) ? 'Aktif' : 'Ayrıldı'
}

export default function FirmaCalisanlarClient({
  kayitlar,
  mudurluler,
  gorevTanimlari,
  onEkle,
  onGuncelle,
  onSil,
}: Props) {
  const router = useRouter()
  useIntradaTabRefresh('firma-calisanlar', router)

  const [arama, setArama] = useState('')
  const [sekme, setSekme] = useState<'calisanlar' | 'ayrilanlar'>('calisanlar')
  const [sortSutun, setSortSutun] = useState<SortSutun>('sicil_no')
  const [sortYon, setSortYon] = useState<SiralamaYon>('desc')
  const [mudFiltre, setMudFiltre] = useState<string[]>([])
  const [durumFiltre, setDurumFiltre] = useState<string[]>([])
  const [formAcik, setFormAcik] = useState(false)
  const [secili, setSecili] = useState<FC | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [gorevListeModal, setGorevListeModal] = useState(false)
  const [silinecek, setSilinecek] = useState<FC | null>(null)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  useListeOtomatikYenile(router, {
    duraklat: formAcik || silinecek != null || gorevListeModal || gecmisRefId != null,
  })

  const calisanlarList = useMemo(
    () => kayitlar.filter(k => isFirmaCalisanAktif(k.ayrilis_tarihi)),
    [kayitlar],
  )
  const ayrilanlarList = useMemo(
    () => kayitlar.filter(k => !isFirmaCalisanAktif(k.ayrilis_tarihi)),
    [kayitlar],
  )

  const liste = sekme === 'calisanlar' ? calisanlarList : ayrilanlarList

  const mudSecenekleri = useMemo(() => {
    const s = new Set(mudurluler)
    for (const k of liste) {
      if (k.gorev_mudurlugu) s.add(k.gorev_mudurlugu)
    }
    return [...s].filter(Boolean).sort((a, b) => a.localeCompare(b, 'tr'))
  }, [mudurluler, liste])

  const durumSecenekleri = useMemo(() => {
    const s = new Set<string>()
    for (const k of liste) s.add(calisanDurumEtiketi(k, sekme))
    return [...s].sort((a, b) => a.localeCompare(b, 'tr'))
  }, [liste, sekme])

  const filtreli = useMemo(() => {
    const q = arama.toLocaleLowerCase('tr-TR')
    return liste.filter(k => {
      const mud = k.gorev_mudurlugu?.trim() || '—'
      const durum = calisanDurumEtiketi(k, sekme)
      if (mudFiltre.length && !mudFiltre.includes(mud)) return false
      if (durumFiltre.length && !durumFiltre.includes(durum)) return false
      if (
        q &&
        !(
          (k.ad_soyad ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
          (k.sicil_no ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
          (k.tckn ?? '').includes(q)
        )
      ) {
        return false
      }
      return true
    })
  }, [liste, arama, mudFiltre, durumFiltre, sekme])

  const siraliFiltreli = useMemo(
    () => firmaCalisanSirala(filtreli, sortSutun, sortYon, sekme),
    [filtreli, sortSutun, sortYon, sekme],
  )

  const toplamSayfa = Math.max(1, Math.ceil(siraliFiltreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfadaki = siraliFiltreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function sekmeDegistir(id: string) {
    const s = id as 'calisanlar' | 'ayrilanlar'
    setSekme(s)
    setSortSutun(s === 'ayrilanlar' ? 'tarih' : 'sicil_no')
    setSortYon('desc')
    setDurumFiltre([])
    setSayfa(1)
  }

  function siralamaDegistir(sutun: SortSutun) {
    if (sortSutun === sutun) setSortYon(y => (y === 'asc' ? 'desc' : 'asc'))
    else {
      setSortSutun(sutun)
      setSortYon('asc')
    }
    setSayfa(1)
  }

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (e.data === 'refresh') router.refresh()
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [router])

  function duzenleAc(k: FC) {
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
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      if (secili) {
        const res = await onGuncelle(secili.id, fd)
        if (res.hata) setHata(res.hata)
        else kapat()
      } else {
        const res = await onEkle(fd)
        if (res.hata) setHata(res.hata)
        else if (res.gorev_yeri_liste_guncellendi) {
          kapat()
          setGorevListeModal(true)
        } else kapat()
      }
    })
  }

  function silOnay() {
    if (!silinecek) return
    const id = silinecek.id
    startTransition(async () => {
      const r = await onSil(id)
      if (r.hata) setHata(r.hata)
      else setSilinecek(null)
    })
  }

  function excelIndir() {
    const tarihBaslik = sekme === 'ayrilanlar' ? 'Ayrılış Tarihi' : 'Giriş Tarihi'
    const durumBaslik = sekme === 'ayrilanlar' ? 'Ayrılış Nedeni' : 'Durum'
    listeCsvIndir(
      `adabel-personeli-${sekme}`,
      ['Sicil No', 'Ad Soyad', 'TCKN', 'Müdürlük', 'Görevi', tarihBaslik, durumBaslik],
      siraliFiltreli.map(k => [
        k.sicil_no ?? '',
        k.ad_soyad ?? '',
        k.tckn ?? '',
        k.gorev_mudurlugu ?? '',
        k.gorevi ?? '',
        sekme === 'ayrilanlar' ? tarihFmt(k.ayrilis_tarihi) : tarihFmt(k.kuruma_giris_tarihi),
        calisanDurumEtiketi(k, sekme),
      ]),
    )
  }

  const k = secili

  return (
    <div>
      <GorevYeriListeGuncellendiModal open={gorevListeModal} onClose={() => setGorevListeModal(false)} />

      <SayfaBasligi
        baslik="ADABEL Personeli"
        aciklama={`${calisanlarList.length} çalışan · ${ayrilanlarList.length} ayrılan`}
      >
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YazdirDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi etiket="Yeni Personel" href="/firma-calisanlar/yeni" yeniSekme />
      </SayfaBasligi>

      <SekmeCubugu
        sekmeler={[
          { id: 'calisanlar', etiket: 'Çalışanlar' },
          { id: 'ayrilanlar', etiket: 'Ayrılanlar' },
        ]}
        aktif={sekme}
        onChange={sekmeDegistir}
      />

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Ad, sicil veya TCKN ara…"
      />

      {hata && !formAcik ? (
        <DurumBandi tur="hata" onKapat={() => setHata(null)}>
          {hata}
        </DurumBandi>
      ) : null}

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh aktif={sortSutun === 'sicil_no'} yon={sortYon} onClick={() => siralamaDegistir('sicil_no')}>
            Sicil No
          </SiralanabilirTh>
          <SiralanabilirTh aktif={sortSutun === 'ad_soyad'} yon={sortYon} onClick={() => siralamaDegistir('ad_soyad')}>
            Ad Soyad
          </SiralanabilirTh>
          <FiltrelenebilirTh
            secenekler={mudSecenekleri}
            secili={mudFiltre}
            onChange={v => {
              setMudFiltre(v)
              setSayfa(1)
            }}
            sirala={{ aktif: sortSutun === 'mudurluk', yon: sortYon, onClick: () => siralamaDegistir('mudurluk') }}
          >
            Müdürlük / Görevi
          </FiltrelenebilirTh>
          <SiralanabilirTh
            hiza="center"
            aktif={sortSutun === 'tarih'}
            yon={sortYon}
            onClick={() => siralamaDegistir('tarih')}
          >
            {sekme === 'ayrilanlar' ? 'Ayrılış Tarihi' : 'Giriş Tarihi'}
          </SiralanabilirTh>
          <FiltrelenebilirTh
            hiza="center"
            secenekler={durumSecenekleri}
            secili={durumFiltre}
            onChange={v => {
              setDurumFiltre(v)
              setSayfa(1)
            }}
            sirala={{ aktif: sortSutun === 'durum', yon: sortYon, onClick: () => siralamaDegistir('durum') }}
          >
            {sekme === 'ayrilanlar' ? 'Ayrılış Nedeni' : 'Durum'}
          </FiltrelenebilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {siraliFiltreli.length === 0 ? (
            <BosListeCta
              colSpan={7}
              metin="Kayıt bulunamadı."
              dugme={<YeniKayitDugmesi etiket="Yeni Personel" href="/firma-calisanlar/yeni" yeniSekme />}
            />
          ) : (
            sayfadaki.map((row, i) => (
              <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3 text-center text-xs text-slate-400 tabular-nums">
                  {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-500">{row.sicil_no ?? '—'}</td>
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-800">{row.ad_soyad}</p>
                  {row.tckn ? <p className="text-xs text-slate-400 font-mono">{row.tckn}</p> : null}
                </td>
                <td className="px-4 py-3 text-slate-600 text-xs">
                  <p>{row.gorev_mudurlugu ?? '—'}</p>
                  {row.gorevi ? <p className="text-slate-400">{row.gorevi}</p> : null}
                </td>
                <td className="px-4 py-3 text-center text-xs text-slate-500 tabular-nums">
                  {sekme === 'ayrilanlar' ? tarihFmt(row.ayrilis_tarihi) : tarihFmt(row.kuruma_giris_tarihi)}
                </td>
                <td className="px-4 py-3 text-center">
                  {sekme === 'ayrilanlar' ? (
                    <span className="text-xs text-slate-600">{row.ayrilis_nedeni?.trim() || '—'}</span>
                  ) : !isFirmaCalisanAktif(row.ayrilis_tarihi) ? (
                    <span className="inline-flex flex-col items-center gap-0.5">
                      <span className="px-2 py-0.5 bg-red-50 text-red-600 rounded-full text-xs font-medium">Ayrıldı</span>
                      <span className="text-[10px] text-slate-400">{tarihFmt(row.ayrilis_tarihi)}</span>
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 bg-green-50 text-green-600 rounded-full text-xs font-medium">Aktif</span>
                  )}
                </td>
                <IslemlerHucresi
                  gecmis={{
                    sayi: 0,
                    onClick: () => setGecmisRefId(String(row.id)),
                    title: 'Kayıt geçmişi',
                  }}
                  duzenle={{ onClick: () => duzenleAc(row), title: 'Düzenle' }}
                  detay={{
                    href: firmaCalisanDetayHref({ id: row.id, public_id: row.public_id }),
                    title: 'Detay',
                  }}
                  sil={{ onClick: () => setSilinecek(row), disabled: isPending, title: 'Sil' }}
                />
              </tr>
            ))
          )}
        </tbody>
      </ListeKarti>

      {siraliFiltreli.length > 0 ? (
        <Sayfalama
          sayfa={guvenliSayfa}
          toplamSayfa={toplamSayfa}
          sayfaBoyutu={sayfaBoyutu}
          toplamKayit={siraliFiltreli.length}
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
            kayitAdi={silinecek.ad_soyad ?? silinecek.sicil_no ?? String(silinecek.id)}
            onIptal={() => setSilinecek(null)}
            onOnay={silOnay}
            yukleniyor={isPending}
          />
        ) : null}
      </Modal>

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={[]}
        baslik="ADABEL Personeli Kayıt Geçmişi"
        diffSatirlari={() => []}
        degerGoster={(_alan, deger) => String(deger ?? '—')}
      />

      <Modal open={formAcik} onClose={kapat} title="Çalışan Düzenle" size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Ad Soyad *</label>
              <input
                name="ad_soyad"
                required
                defaultValue={k?.ad_soyad ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Sicil No</label>
              <input
                name="sicil_no"
                defaultValue={k?.sicil_no ?? ''}
                placeholder="Firma içi sicil"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">TCKN</label>
              <input
                name="tckn"
                defaultValue={k?.tckn ?? ''}
                maxLength={11}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 font-mono"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Cinsiyet</label>
              <select
                name="cinsiyet"
                defaultValue={k?.cinsiyet ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white"
              >
                <option value="">—</option>
                <option value="Erkek">Erkek</option>
                <option value="Kadın">Kadın</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Doğum Tarihi</label>
              <input
                name="dogum_tarihi"
                type="date"
                defaultValue={k?.dogum_tarihi ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Öğrenim</label>
              <input
                name="ogrenim"
                defaultValue={k?.ogrenim ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Telefon</label>
              <input
                name="telefon"
                defaultValue={k?.telefon ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">E-posta</label>
              <input
                name="e_posta"
                type="email"
                defaultValue={k?.e_posta ?? ''}
                placeholder="ornek@adapazari.bel.tr"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Kuruma Giriş Tarihi</label>
              <input
                name="kuruma_giris_tarihi"
                type="date"
                defaultValue={k?.kuruma_giris_tarihi ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Görev yeri</label>
              {mudurluler.length ? (
                <select
                  name="gorev_mudurlugu"
                  defaultValue={k?.gorev_mudurlugu ?? ''}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white"
                >
                  <option value="">— Seçin —</option>
                  {mudurluler.map(m => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  name="gorev_mudurlugu"
                  defaultValue={k?.gorev_mudurlugu ?? ''}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                />
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Hakediş Müdürlüğü</label>
              {(() => {
                const opts = adabelGorevSecenekleri(mudurluler, k?.hakedis_mudurlugu)
                return opts.length ? (
                  <select
                    name="hakedis_mudurlugu"
                    defaultValue={k?.hakedis_mudurlugu ?? ''}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white"
                  >
                    <option value="">— Seçin —</option>
                    {opts.map(m => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    name="hakedis_mudurlugu"
                    defaultValue={k?.hakedis_mudurlugu ?? ''}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                  />
                )
              })()}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Görevi</label>
              {(() => {
                const opts = adabelGorevSecenekleri(gorevTanimlari, k?.gorevi)
                return opts.length ? (
                  <select
                    name="gorevi"
                    defaultValue={k?.gorevi ?? ''}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white"
                  >
                    <option value="">— Seçin —</option>
                    {opts.map(g => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-sm text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                    Görev Tanımları’ndan ekleyin.
                    <input type="hidden" name="gorevi" value="" />
                  </p>
                )
              })()}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Mesleği</label>
              <input
                name="meslegi"
                defaultValue={k?.meslegi ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold text-slate-500 mb-3 uppercase tracking-wide">
              Ayrılış (doldurun = ayrıldı)
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Ayrılış Tarihi</label>
                <input
                  name="ayrilis_tarihi"
                  type="date"
                  defaultValue={k?.ayrilis_tarihi ?? ''}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Ayrılış Nedeni</label>
                <input
                  name="ayrilis_nedeni"
                  defaultValue={k?.ayrilis_nedeni ?? ''}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                />
              </div>
            </div>
          </div>

          {hata ? <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{hata}</p> : null}
          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={kapat}
              className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg hover:bg-slate-700 disabled:opacity-50"
            >
              {isPending ? 'Kaydediliyor…' : k ? 'Güncelle' : 'Kaydet'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}