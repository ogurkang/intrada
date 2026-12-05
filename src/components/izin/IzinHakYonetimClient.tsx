'use client'

import { useRef, useState, useTransition, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import { YenidenHesaplaDugmesi } from '@/components/ui/TabloIslemIkonlari'
import {
  AlanEtiketi,
  AramaKutusu,
  BosListeCta,
  DurumBandi,
  ExcelDugmesi,
  FormAltCubugu,
  FiltrelenebilirTh,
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
  Th,
  YazdirDugmesi,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { izinHakkiAuditDegerGoster, izinHakkiAuditDiffSatirlari, izinHakkiAuditRefId } from '@/lib/izin-hakki-audit'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useIntradaTabRefresh } from '@/lib/intrada-tab-sync'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

type IzinHak   = Tables<'izin_haklari'>

interface SatirVeri {
  sicil_no:       string
  ad_soyad:       string | null
  statu:          string | null
  hak:            IzinHak | null
}

interface Props {
  yil:         number
  satirlar:    SatirVeri[]
  tumYillar:   number[]
  onKaydet:    (fd: FormData) => Promise<{ hata?: string }>
  onYenidenHesapla?: () => Promise<{ hata?: string; guncellenen?: number; toplam?: number }>
  onTekYenidenHesapla?: (sicil_no: string, yil: number) => Promise<{ hata?: string }>
  odakSicilNo?: string | null
  returnTo?: string | null
  canEdit?: boolean
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
}

type SiralamaAnahtar = 'sicil_no' | 'ad_soyad' | 'statu' | 'kalan'
type OnayTur = 'toplu_hesap' | 'satir_hesap'

function renkBg(kalan: number) {
  if (kalan > 10) return 'text-green-700 font-semibold'
  if (kalan > 0)  return 'text-amber-700 font-semibold'
  if (kalan < 0)  return 'text-red-600 font-semibold'
  return 'text-slate-400'
}

export default function IzinHakYonetimClient({
  yil, satirlar, tumYillar, onKaydet, onYenidenHesapla, onTekYenidenHesapla,
  odakSicilNo, returnTo, canEdit = true,
  auditLoglarByRefId = {},
}: Props) {
  const router                              = useRouter()
  useIntradaTabRefresh('izin', router)

  const [arama, setArama]                = useState('')
  const [sadeceTanimsiz, setSadeceTanimsiz] = useState(false)
  const [statuFiltre, setStatuFiltre]    = useState<string[]>([])
  const [modalAcik, setModalAcik]          = useState(false)
  const [seciliSatir, setSeciliSatir]      = useState<SatirVeri | null>(null)
  const [sunuciHata, setSunuciHata]        = useState<string | null>(null)
  const [gecmisRefId, setGecmisRefId]      = useState<string | null>(null)
  const [hesapMesaj, setHesapMesaj]        = useState<string | null>(null)
  const [satirHesapSicil, setSatirHesapSicil] = useState<string | null>(null)
  const [onay, setOnay]                    = useState<{ tur: OnayTur; satir?: SatirVeri } | null>(null)
  const [isPending, startTransition]       = useTransition()
  const [siralama, setSiralama]            = useState<SiralamaAnahtar>('ad_soyad')
  const [yon, setYon]                      = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa]                  = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu]      = useState(25)
  const formRef                            = useRef<HTMLFormElement>(null)

  const duraklatModal = modalAcik || onay != null || gecmisRefId != null
  useListeOtomatikYenile(router, { duraklat: duraklatModal })

  const statuSecenekleri = useMemo(() => {
    const s = new Set<string>()
    satirlar.forEach(r => { if (r.statu) s.add(r.statu) })
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'tr'))
  }, [satirlar])

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon('asc')
    }
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    let list = satirlar
    if (sadeceTanimsiz) list = list.filter(s => !s.hak)
    if (statuFiltre.length) list = list.filter(s => statuFiltre.includes(s.statu ?? ''))
    if (q) {
      list = list.filter(s =>
        s.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        (s.ad_soyad ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        (s.statu ?? '').toLocaleLowerCase('tr-TR').includes(q)
      )
    }
    return [...list].sort((a, b) => {
      const kalanA = a.hak?.kalan_gun ?? -999
      const kalanB = b.hak?.kalan_gun ?? -999
      let cmp = 0
      if (siralama === 'sicil_no') cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      else if (siralama === 'ad_soyad') cmp = (a.ad_soyad ?? '').localeCompare(b.ad_soyad ?? '', 'tr')
      else if (siralama === 'statu') cmp = (a.statu ?? '').localeCompare(b.statu ?? '', 'tr')
      else cmp = kalanA - kalanB
      return yon === 'asc' ? cmp : -cmp
    })
  }, [satirlar, arama, sadeceTanimsiz, statuFiltre, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  const istatistik = useMemo(() => ({
    tanimlanan: satirlar.filter(s => s.hak).length,
    tanimsiz:   satirlar.filter(s => !s.hak).length,
    toplam:     satirlar.length,
  }), [satirlar])

  function excelIndir() {
    listeCsvIndir(
      `izin-haklari-${yil}`,
      ['Sicil', 'Ad Soyad', 'Statü', 'Devreden', 'Hak Edilen', 'Kullanılan', 'Kalan'],
      filtreli.map(s => {
        const h = s.hak
        const kalan = h ? (h.kalan_gun ?? ((h.devreden_gun ?? 0) + (h.hak_edilen_gun ?? 0) - (h.kullanilan_gun ?? 0))) : ''
        return [
          s.sicil_no,
          s.ad_soyad ?? '',
          s.statu ?? '',
          h ? String(h.devreden_gun ?? 0) : '',
          h ? String(h.hak_edilen_gun ?? 0) : '',
          h ? String(h.kullanilan_gun ?? 0) : '',
          h ? String(kalan) : 'Tanımsız',
        ]
      }),
    )
  }

  function duzenleAc(s: SatirVeri) {
    setSeciliSatir(s)
    setSunuciHata(null)
    setModalAcik(true)
  }

  function yeniEkleAc() {
    setSeciliSatir(null)
    setSunuciHata(null)
    setModalAcik(true)
  }

  function kapat() {
    setModalAcik(false)
    setSeciliSatir(null)
    setSunuciHata(null)
  }

  function handleYilDegistir(yeniYil: string) {
    router.push(`/izin/haklar?yil=${yeniYil}`)
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSunuciHata(null)
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const res = await onKaydet(fd)
      if (res.hata) setSunuciHata(res.hata)
      else if (returnTo) router.push(returnTo)
      else kapat()
    })
  }

  function onaylaHesap() {
    if (!onay) return
    if (onay.tur === 'toplu_hesap') {
      if (!onYenidenHesapla) return
      setSunuciHata(null)
      setHesapMesaj(null)
      startTransition(async () => {
        const res = await onYenidenHesapla()
        setOnay(null)
        if (res.hata) setSunuciHata(res.hata)
        else {
          setHesapMesaj(`Kullanılan günler yeniden hesaplandı (${res.guncellenen ?? 0}/${res.toplam ?? 0} kayıt).`)
          router.refresh()
        }
      })
      return
    }
    const s = onay.satir
    if (!s || !onTekYenidenHesapla || !s.hak) return
    const ad = s.ad_soyad ?? s.sicil_no
    setSunuciHata(null)
    setHesapMesaj(null)
    setSatirHesapSicil(s.sicil_no)
    startTransition(async () => {
      const res = await onTekYenidenHesapla(s.sicil_no, yil)
      setSatirHesapSicil(null)
      setOnay(null)
      if (res.hata) setSunuciHata(res.hata)
      else {
        setHesapMesaj(`${ad} için kullanılan gün yeniden hesaplandı.`)
        router.refresh()
      }
    })
  }

  const h = seciliSatir?.hak

  return (
    <div>
      <SayfaBasligi
        baslik="İzin Hakları Yönetimi"
        aciklama="Yıllık devreden ve hak edilen gün tanımları"
      >
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YazdirDugmesi onClick={listeYazdir} />
        {canEdit && onYenidenHesapla ? (
          <button
            type="button"
            onClick={() => setOnay({ tur: 'toplu_hesap' })}
            disabled={isPending}
            title="Kullanılan izin günlerini izin hareketlerinden yeniden hesaplar."
            className="inline-flex items-center gap-2 rounded-lg border border-orange-300 bg-orange-500 px-4 py-2 text-sm font-medium text-white hover:bg-orange-600 disabled:opacity-50 whitespace-nowrap"
          >
            {isPending ? 'Hesaplanıyor…' : 'Kullanılanı Yeniden Hesapla'}
          </button>
        ) : null}
        {canEdit ? <YeniKayitDugmesi etiket="Tekil Ekle" onClick={yeniEkleAc} /> : null}
      </SayfaBasligi>

      {hesapMesaj ? (
        <DurumBandi tur="basari" onKapat={() => setHesapMesaj(null)}>{hesapMesaj}</DurumBandi>
      ) : null}
      {sunuciHata && !modalAcik ? (
        <DurumBandi tur="hata" onKapat={() => setSunuciHata(null)}>{sunuciHata}</DurumBandi>
      ) : null}
      {!canEdit ? (
        <DurumBandi tur="bilgi">Bu sayfada düzenleme yapmak için admin yetkisi gerekir.</DurumBandi>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <label className="inline-flex items-center gap-2 text-sm text-slate-600">
          Yıl
          <select
            value={yil}
            onChange={e => handleYilDegistir(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
          >
            {tumYillar.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            checked={sadeceTanimsiz}
            onChange={e => { setSadeceTanimsiz(e.target.checked); setSayfa(1) }}
            className="w-4 h-4 rounded border-slate-300 text-slate-800"
          />
          Sadece tanımlanmamışları göster
        </label>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-5">
        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-slate-800">{istatistik.tanimlanan}</p>
          <p className="text-xs text-slate-500 mt-0.5">Tanımlanan</p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-slate-800">{istatistik.tanimsiz}</p>
          <p className="text-xs text-slate-500 mt-0.5">Tanımlanmamış</p>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
          <p className="text-2xl font-bold text-slate-800">{istatistik.toplam}</p>
          <p className="text-xs text-slate-500 mt-0.5">Toplam Personel</p>
        </div>
      </div>

      <AramaKutusu
        value={arama}
        onChange={v => { setArama(v); setSayfa(1) }}
        placeholder="Sicil / ad / statü…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh className="w-28" aktif={siralama === 'sicil_no'} yon={yon} onClick={() => siralamaDegistir('sicil_no')}>
            Sicil No
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Ad Soyad
          </SiralanabilirTh>
          <FiltrelenebilirTh
            className="w-28"
            secenekler={statuSecenekleri}
            secili={statuFiltre}
            onChange={v => { setStatuFiltre(v); setSayfa(1) }}
            sirala={{ aktif: siralama === 'statu', yon, onClick: () => siralamaDegistir('statu') }}
          >
            Statü
          </FiltrelenebilirTh>
          <Th hiza="right" className="w-24">Devreden</Th>
          <Th hiza="right" className="w-24">Hak Edilen</Th>
          <Th hiza="right" className="w-24">Kullanılan</Th>
          <SiralanabilirTh hiza="right" className="w-24" aktif={siralama === 'kalan'} yon={yon} onClick={() => siralamaDegistir('kalan')}>
            Kalan
          </SiralanabilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta
              colSpan={9}
              metin={arama || sadeceTanimsiz || statuFiltre.length ? 'Filtreyle eşleşen kayıt yok.' : 'Kayıt bulunamadı.'}
              dugme={canEdit ? <YeniKayitDugmesi etiket="Tekil Ekle" onClick={yeniEkleAc} /> : undefined}
            />
          ) : (
            sayfaSatirlari.map((s, i) => {
              const devreden     = s.hak?.devreden_gun ?? null
              const hakEdilen    = s.hak?.hak_edilen_gun ?? null
              const kullanilan   = s.hak?.kullanilan_gun ?? null
              const kalan        = s.hak ? (s.hak.kalan_gun ?? ((devreden ?? 0) + (hakEdilen ?? 0) - (kullanilan ?? 0))) : null
              const refId        = izinHakkiAuditRefId(s.sicil_no, yil)
              const auditSayi    = (auditLoglarByRefId[refId] ?? []).length

              return (
                <tr
                  key={`${s.sicil_no}-${i}`}
                  className={`hover:bg-slate-50 transition-colors ${!s.hak ? 'bg-amber-50/30' : ''} ${odakSicilNo && s.sicil_no === odakSicilNo ? 'bg-blue-50/60 ring-1 ring-inset ring-blue-200' : ''}`}
                >
                  <td className="px-4 py-3 text-center text-xs text-slate-400 tabular-nums">
                    {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{s.sicil_no}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{s.ad_soyad ?? '—'}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{s.statu ?? '—'}</td>
                  {s.hak ? (
                    <>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600">{devreden}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600">{hakEdilen}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-500">{kullanilan ?? 0}</td>
                      <td className="px-4 py-3 text-right tabular-nums pr-6">
                        <span className={renkBg(kalan ?? 0)}>{kalan}</span>
                      </td>
                    </>
                  ) : (
                    <td colSpan={4} className="px-4 py-3 text-center">
                      <span className="text-xs text-amber-600 bg-amber-100 px-2.5 py-1 rounded-full font-medium">
                        Tanımlanmamış
                      </span>
                    </td>
                  )}
                  <IslemlerHucresi
                    gecmis={{
                      sayi: auditSayi,
                      onClick: () => setGecmisRefId(refId),
                      title: 'İzin hakkı değişiklik geçmişi',
                    }}
                    duzenle={{
                      onClick: () => duzenleAc(s),
                      title: s.hak ? 'Düzenle' : 'Tanımla',
                    }}
                    ek={
                      canEdit && onTekYenidenHesapla && s.hak ? (
                        <YenidenHesaplaDugmesi
                          onClick={() => setOnay({ tur: 'satir_hesap', satir: s })}
                          disabled={isPending || satirHesapSicil === s.sicil_no}
                          title={satirHesapSicil === s.sicil_no ? 'Hesaplanıyor…' : 'Kullanılanı yeniden hesapla'}
                        />
                      ) : null
                    }
                  />
                </tr>
              )
            })
          )}
        </tbody>
      </ListeKarti>

      {filtreli.length > 0 ? (
        <Sayfalama
          sayfa={guvenliSayfa}
          toplamSayfa={toplamSayfa}
          sayfaBoyutu={sayfaBoyutu}
          toplamKayit={filtreli.length}
          onSayfa={setSayfa}
          onBoyut={n => { setSayfaBoyutu(n); setSayfa(1) }}
        />
      ) : null}

      <Modal
        open={modalAcik} onClose={kapat}
        title={seciliSatir?.hak ? `${seciliSatir.ad_soyad} — ${yil} Yılı Düzenle` : `${yil} Yılı İzin Hakkı Tanımla`}
        size="sm"
      >
        <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
          <input type="hidden" name="yil" value={yil} />
          {!seciliSatir ? (
            <div>
              <AlanEtiketi zorunlu>Sicil No</AlanEtiketi>
              <input name="sicil_no" type="text" required placeholder="0001"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500" />
            </div>
          ) : (
            <>
              <input type="hidden" name="sicil_no" value={seciliSatir.sicil_no} />
              <div className="bg-slate-50 rounded-lg px-4 py-3 text-sm">
                <p className="font-semibold text-slate-800">{seciliSatir.ad_soyad}</p>
                <p className="text-slate-500 font-mono text-xs mt-0.5">{seciliSatir.sicil_no} · {seciliSatir.statu ?? '—'}</p>
              </div>
            </>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <AlanEtiketi>Devreden Gün</AlanEtiketi>
              <input name="devreden_gun" type="number" min="0" defaultValue={h?.devreden_gun ?? 0}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 tabular-nums" />
            </div>
            <div>
              <AlanEtiketi>Hak Edilen Gün</AlanEtiketi>
              <input name="hak_edilen_gun" type="number" min="0" defaultValue={h?.hak_edilen_gun ?? 0}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 tabular-nums" />
            </div>
          </div>
          {h ? (
            <div className="bg-slate-50 rounded-lg px-4 py-3 text-sm grid grid-cols-2 gap-2">
              <div>
                <p className="text-xs text-slate-400">Kullanılan</p>
                <p className="font-semibold text-slate-700">{h.kullanilan_gun ?? 0} gün</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Kalan (güncel)</p>
                <p className={`font-semibold ${renkBg(h.kalan_gun ?? 0)}`}>{h.kalan_gun ?? 0} gün</p>
              </div>
            </div>
          ) : null}
          {sunuciHata && modalAcik ? <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{sunuciHata}</p> : null}
          <FormAltCubugu
            vazgec={{ onClick: kapat }}
            kaydet={() => formRef.current?.requestSubmit()}
            kaydetEtiket={isPending ? 'Kaydediliyor…' : h ? 'Güncelle' : 'Kaydet'}
            kaydediliyor={isPending || !canEdit}
          />
        </form>
      </Modal>

      <Modal open={onay != null} onClose={() => !isPending && setOnay(null)} title="Onay" size="sm">
        {onay?.tur === 'toplu_hesap' ? (
          <SilOnayIcerik
            kayitAdi="Tüm personel"
            aciklama={'Tüm personelin "Kullanılan" izin günü, izin hareketlerinden (Onaylandı/Değiştirildi) yeniden hesaplanacak. Devam edilsin mi?'}
            onIptal={() => setOnay(null)}
            onOnay={onaylaHesap}
            yukleniyor={isPending}
            onayEtiket="Hesapla"
          />
        ) : onay?.satir ? (
          <SilOnayIcerik
            kayitAdi={onay.satir.ad_soyad ?? onay.satir.sicil_no}
            aciklama={`${onay.satir.ad_soyad ?? onay.satir.sicil_no} için ${yil} yılı "Kullanılan" izin günü izin hareketlerinden yeniden hesaplanacak. Devam edilsin mi?`}
            onIptal={() => setOnay(null)}
            onOnay={onaylaHesap}
            yukleniyor={isPending}
            onayEtiket="Hesapla"
          />
        ) : null}
      </Modal>

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisRefId ? (auditLoglarByRefId[gecmisRefId] ?? []) : []}
        baslik="İzin Hakkı Geçmişi"
        aciklama={`${yil} yılı izin hakkı kaydındaki tüm işlemler.`}
        diffSatirlari={izinHakkiAuditDiffSatirlari}
        degerGoster={izinHakkiAuditDegerGoster}
      />
    </div>
  )
}