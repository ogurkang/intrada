'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import Modal from '@/components/ui/Modal'
import {
  AramaKutusu,
  BirincilDugme,
  BosListeCta,
  DurumBandi,
  GeriDugmesi,
  IkincilDugme,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  SayfaBasligi,
  Sayfalama,
  SilOnayIcerik,
  SiraNoTh,
  Th,
} from '@/components/ui/ListeSayfasi'
import {
  karsilastirmaKayitAdGuncelle,
  karsilastirmaKayitOlustur,
  karsilastirmaKayitSil,
} from '@/app/(dashboard)/hesaplama/karsilastirma/actions'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

export type KarsilastirmaListeSatir = {
  id: number
  ad: string
  created_at: string
  updated_at: string
  satir_sayisi: number
}

function tarihSaat(iso: string) {
  try {
    return new Date(iso).toLocaleString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return '—'
  }
}

function auditJson(v: unknown): Record<string, unknown> {
  if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<string, unknown>
  return {}
}

function karsilastirmaAuditDiff(onceki: unknown, sonraki: unknown) {
  const a = auditJson(onceki)
  const b = auditJson(sonraki)
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])]
  return keys.map(alan => ({
    alan,
    etiket: alan === 'ad' ? 'Kayıt adı' : alan === 'siciller' ? 'Siciller' : alan === 'kiyas_unvan_adi' ? 'Kıyas unvanı' : alan,
    onceki: a[alan],
    sonraki: b[alan],
  }))
}

function karsilastirmaAuditDeger(_alan: string, deger: unknown): string {
  if (deger == null) return '—'
  if (Array.isArray(deger)) return deger.join(', ')
  if (typeof deger === 'object') return JSON.stringify(deger)
  return String(deger)
}

export default function KarsilastirmaListeClient({
  kayitlar,
  auditLoglarByRefId,
  tabloYokMesaj,
}: {
  kayitlar: KarsilastirmaListeSatir[]
  auditLoglarByRefId: Record<string, Tables<'personel_audit_log'>[]>
  tabloYokMesaj?: string | null
}) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [silId, setSilId] = useState<number | null>(null)
  const [silHata, setSilHata] = useState<string | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [yeniAcik, setYeniAcik] = useState(false)
  const [yeniAd, setYeniAd] = useState('')
  const [duzenleId, setDuzenleId] = useState<number | null>(null)
  const [duzenleAd, setDuzenleAd] = useState('')
  const [pending, startTransition] = useTransition()

  useListeOtomatikYenile(router, {
    duraklat: gecmisRefId != null || silId != null || yeniAcik || duzenleId != null,
  })

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    if (!q) return kayitlar
    return kayitlar.filter(k => k.ad.toLocaleLowerCase('tr-TR').includes(q))
  }, [kayitlar, arama])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)
  const silSatir = silId != null ? kayitlar.find(k => k.id === silId) : null

  function kayitEkle() {
    const ad = yeniAd.trim()
    if (!ad) {
      setHata('Kayıt adı gerekli.')
      return
    }
    setHata(null)
    startTransition(async () => {
      const res = await karsilastirmaKayitOlustur(ad)
      if (res.hata) {
        setHata(res.hata)
        return
      }
      setYeniAcik(false)
      setYeniAd('')
      if (res.id) router.push(`/hesaplama/karsilastirma/${res.id}`)
      else router.refresh()
    })
  }

  function adKaydet() {
    if (duzenleId == null) return
    const ad = duzenleAd.trim()
    if (!ad) {
      setHata('Kayıt adı gerekli.')
      return
    }
    setHata(null)
    startTransition(async () => {
      const res = await karsilastirmaKayitAdGuncelle(duzenleId, ad)
      if (res.hata) {
        setHata(res.hata)
        return
      }
      setDuzenleId(null)
      router.refresh()
    })
  }

  function onaylaSil() {
    if (silId == null) return
    startTransition(async () => {
      const r = await karsilastirmaKayitSil(silId)
      if (r.hata) setSilHata(r.hata)
      else {
        setSilId(null)
        setSilHata(null)
        router.refresh()
      }
    })
  }

  return (
    <div className="space-y-6">
      <SayfaBasligi
        baslik="Karşılaştırma"
        aciklama="Adlandırılmış karşılaştırma kayıtları. Personel satırları dahil edildiği andaki terfi anlık görüntüsüyle saklanır."
      >
        <GeriDugmesi hedef="Hesaplama Yönetimi" href="/hesaplama" />
        <BirincilDugme
          onClick={() => {
            setHata(null)
            setYeniAd('')
            setYeniAcik(true)
          }}
        >
          Kayıt Ekle
        </BirincilDugme>
      </SayfaBasligi>

      {tabloYokMesaj ? <DurumBandi tur="bilgi">{tabloYokMesaj}</DurumBandi> : null}
      {hata ? (
        <DurumBandi tur="hata" onKapat={() => setHata(null)}>
          {hata}
        </DurumBandi>
      ) : null}
      {silHata ? (
        <DurumBandi tur="hata" onKapat={() => setSilHata(null)}>
          {silHata}
        </DurumBandi>
      ) : null}

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Kayıt adı ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <Th>Kayıt Adı</Th>
          <Th>Personel</Th>
          <Th>Oluşturma</Th>
          <Th>Güncelleme</Th>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta
              colSpan={6}
              metin="Henüz karşılaştırma kaydı yok. Kayıt Ekle ile başlayın."
              dugme={
                <BirincilDugme
                  onClick={() => {
                    setYeniAd('')
                    setYeniAcik(true)
                  }}
                >
                  Kayıt Ekle
                </BirincilDugme>
              }
            />
          ) : (
            sayfaSatirlari.map((k, idx) => {
              const refId = String(k.id)
              const auditLoglar = auditLoglarByRefId[refId] ?? []
              const bos = k.satir_sayisi <= 0
              return (
                <tr key={k.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 text-center text-xs text-slate-400 tabular-nums">
                    {(guvenliSayfa - 1) * sayfaBoyutu + idx + 1}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-800">{k.ad}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-600">{k.satir_sayisi}</td>
                  <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                    {tarihSaat(k.created_at)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                    {tarihSaat(k.updated_at)}
                  </td>
                  <IslemlerHucresi
                    gecmis={{
                      sayi: auditLoglar.length,
                      onClick: () => setGecmisRefId(refId),
                      title: 'İşlem geçmişi',
                    }}
                    duzenle={{
                      onClick: () => {
                        setHata(null)
                        setDuzenleId(k.id)
                        setDuzenleAd(k.ad)
                      },
                      title: 'Kayıt adını düzenle',
                    }}
                    detay={{
                      href: `/hesaplama/karsilastirma/${k.id}`,
                      title: 'Detay',
                    }}
                    sil={{
                      onClick: () => {
                        if (!bos) {
                          setSilHata('Kayıt içinde personel varken silinemez. Önce satırları çıkarın.')
                          return
                        }
                        setSilHata(null)
                        setSilId(k.id)
                      },
                      disabled: pending || !bos,
                      title: bos
                        ? 'Sil'
                        : 'İçi dolu kayıt silinemez — önce personelleri çıkarın',
                    }}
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
          onBoyut={n => {
            setSayfaBoyutu(n)
            setSayfa(1)
          }}
        />
      ) : null}

      <Modal
        open={yeniAcik}
        onClose={() => !pending && setYeniAcik(false)}
        title="Kayıt Ekle"
        size="sm"
      >
        <div className="space-y-4">
          <label className="block text-sm text-slate-700">
            Kayıt Adı
            <input
              autoFocus
              value={yeniAd}
              onChange={e => setYeniAd(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') kayitEkle()
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
              placeholder="Örn. Şef kıyası — Mart 2026"
            />
          </label>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <IkincilDugme onClick={() => setYeniAcik(false)} disabled={pending}>
              İptal
            </IkincilDugme>
            <BirincilDugme onClick={kayitEkle} disabled={pending}>
              {pending ? 'Kaydediliyor…' : 'Oluştur'}
            </BirincilDugme>
          </div>
        </div>
      </Modal>

      <Modal
        open={duzenleId != null}
        onClose={() => !pending && setDuzenleId(null)}
        title="Kayıt Adını Düzenle"
        size="sm"
      >
        <div className="space-y-4">
          <label className="block text-sm text-slate-700">
            Kayıt Adı
            <input
              autoFocus
              value={duzenleAd}
              onChange={e => setDuzenleAd(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') adKaydet()
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
            />
          </label>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <IkincilDugme onClick={() => setDuzenleId(null)} disabled={pending}>
              İptal
            </IkincilDugme>
            <BirincilDugme onClick={adKaydet} disabled={pending}>
              {pending ? 'Kaydediliyor…' : 'Kaydet'}
            </BirincilDugme>
          </div>
        </div>
      </Modal>

      <Modal open={silId != null} onClose={() => !pending && setSilId(null)} title="Silme Onayı" size="sm">
        {silSatir ? (
          <SilOnayIcerik
            kayitAdi={silSatir.ad}
            aciklama="Boş karşılaştırma kaydı silinecek. Onaylıyor musunuz?"
            onIptal={() => setSilId(null)}
            onOnay={onaylaSil}
            yukleniyor={pending}
          />
        ) : null}
      </Modal>

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []}
        baslik="Karşılaştırma işlem geçmişi"
        diffSatirlari={karsilastirmaAuditDiff}
        degerGoster={karsilastirmaAuditDeger}
      />
    </div>
  )
}
