'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  smsBelgeKaydet,
  smsBelgeSil,
  smsBelgeYayinDegistir,
  smsBelgeYukleHazirla,
} from '@/app/(dashboard)/iletisim-yonetimi/sms-islemleri/belge/actions'
import { SMS_BELGE_KISA_AD_ACIKLAMA, smsBelgeDurumEtiket, type SmsBelgeSatir } from '@/lib/sms-belge'

export default function SmsBelgeClient({
  satirlar,
  linkOnEk,
}: {
  satirlar: SmsBelgeSatir[]
  linkOnEk: string
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [baslik, setBaslik] = useState('')
  const [kisaAd, setKisaAd] = useState('')
  const [dosya, setDosya] = useState<File | null>(null)
  const [mesaj, setMesaj] = useState<string | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [kopyaId, setKopyaId] = useState<string | null>(null)

  const linkByKod = useMemo(() => {
    const base = linkOnEk.replace(/\/$/, '')
    return (kod: string) => `${base}/b/${kod}`
  }, [linkOnEk])

  function yukle() {
    setMesaj(null)
    setHata(null)
    if (!dosya) {
      setHata('Dosya seçin.')
      return
    }
    startTransition(async () => {
      const hazir = await smsBelgeYukleHazirla({
        baslik,
        kisaAd,
        dosyaAdi: dosya.name,
        mimeType: dosya.type || 'application/octet-stream',
        boyut: dosya.size,
      })
      if (hazir.hata || !hazir.yol || !hazir.token) {
        setHata(hazir.hata || 'Yükleme hazırlanamadı.')
        return
      }
      const sb = createClient()
      const { error: upErr } = await sb.storage.from('sms-belgeler').uploadToSignedUrl(hazir.yol, hazir.token, dosya, {
        contentType: dosya.type || 'application/octet-stream',
        upsert: false,
      })
      if (upErr) {
        setHata(upErr.message)
        return
      }
      const kayit = await smsBelgeKaydet({
        baslik,
        kisaAd,
        yol: hazir.yol,
        dosyaAdi: dosya.name,
        mimeType: dosya.type || 'application/octet-stream',
      })
      if (kayit.hata) {
        setHata(kayit.hata)
        return
      }
      setBaslik('')
      setKisaAd('')
      setDosya(null)
      setMesaj('Belge eklendi. SMS metnine kısa linki ekleyebilirsiniz.')
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      {mesaj && <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-lg">{mesaj}</p>}
      {hata && <p className="text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">{hata}</p>}

      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <h2 className="text-sm font-semibold text-slate-800">Yeni belge</h2>
        <p className="text-xs text-slate-500">
          Anketteki gibi kısa ad verirsiniz; SMS’te <span className="font-mono">…/b/kisa-ad</span> şeklinde paylaşılır.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Başlık</label>
            <input
              value={baslik}
              onChange={e => setBaslik(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              placeholder="Örn. İzin kılavuzu"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Kısa ad</label>
            <input
              value={kisaAd}
              onChange={e => setKisaAd(e.target.value.toLowerCase())}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
              placeholder="izin-kilavuzu"
            />
            <p className="mt-1 text-[11px] text-slate-400">{SMS_BELGE_KISA_AD_ACIKLAMA}</p>
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Dosya (en fazla 20 MB)</label>
          <input
            type="file"
            onChange={e => setDosya(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-slate-600"
          />
        </div>
        <button
          type="button"
          onClick={yukle}
          disabled={isPending}
          className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg hover:bg-slate-700 disabled:opacity-50"
        >
          {isPending ? 'Yükleniyor…' : 'Belgeyi kaydet'}
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b bg-slate-50 text-sm font-medium text-slate-700">Kayıtlı belgeler</div>
        <div className="divide-y divide-slate-100">
          {satirlar.map(s => {
            const link = linkByKod(s.kod)
            return (
              <div key={s.id} className="px-4 py-3 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800">{s.baslik}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {s.dosya_adi} · {smsBelgeDurumEtiket(s.durum)} · <span className="font-mono">{s.kod}</span>
                  </p>
                  <p className="text-xs text-slate-600 break-all mt-1">{link}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(link)
                        setKopyaId(s.id)
                      } catch {
                        setHata('Link kopyalanamadı.')
                      }
                    }}
                    className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg hover:bg-slate-50"
                  >
                    {kopyaId === s.id ? 'Kopyalandı' : 'Linki kopyala'}
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        const res = await smsBelgeYayinDegistir(s.id)
                        if (res.hata) setHata(res.hata)
                        else router.refresh()
                      })
                    }
                    className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg hover:bg-slate-50"
                  >
                    {s.durum === 'yayinda' ? 'Yayını kaldır' : 'Yayınla'}
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      if (!window.confirm(`«${s.baslik}» silinsin mi?`)) return
                      startTransition(async () => {
                        const res = await smsBelgeSil(s.id)
                        if (res.hata) setHata(res.hata)
                        else router.refresh()
                      })
                    }}
                    className="px-2.5 py-1 text-xs border border-red-200 text-red-600 rounded-lg hover:bg-red-50"
                  >
                    Sil
                  </button>
                </div>
              </div>
            )
          })}
          {!satirlar.length && <p className="px-4 py-8 text-center text-sm text-slate-400">Henüz belge yok.</p>}
        </div>
      </div>
    </div>
  )
}
