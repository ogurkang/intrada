'use client'

import { useEffect, useState } from 'react'
import AnketCevapClient, { type AnketCevapSoru } from '@/components/anket/AnketCevapClient'
import { ANKET_ONIZLEME_ANAHTAR, type AnketOnizlemeTaslak, type AnketSoruTipi } from '@/lib/anket'

export default function AnketOnizlemeTaslakClient() {
  const [taslak, setTaslak] = useState<AnketOnizlemeTaslak | null>(null)
  const [hazir, setHazir] = useState(false)

  useEffect(() => {
    try {
      const ham = sessionStorage.getItem(ANKET_ONIZLEME_ANAHTAR)
      if (!ham) {
        setTaslak(null)
        return
      }
      const parsed = JSON.parse(ham) as AnketOnizlemeTaslak
      setTaslak({
        baslik: String(parsed.baslik ?? ''),
        aciklama: String(parsed.aciklama ?? ''),
        sorular: Array.isArray(parsed.sorular) ? parsed.sorular : [],
      })
    } catch {
      setTaslak(null)
    } finally {
      setHazir(true)
    }
  }, [])

  if (!hazir) {
    return <p className="text-sm text-slate-600">Ön izleme açılıyor…</p>
  }
  if (!taslak) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-xl font-bold text-slate-800">Ön izleme yok</h1>
        <p className="mt-3 text-sm text-slate-600">Anket oluşturma ekranından Ön izleme düğmesine basın.</p>
      </div>
    )
  }

  const sorular: AnketCevapSoru[] = taslak.sorular.map((s, i) => ({
    id: `taslak-${i + 1}`,
    sira: i + 1,
    metin: String(s.metin ?? '').trim() || (s.tip === 'baslik' ? 'Başlık' : `Soru ${i + 1}`),
    tip: s.tip as AnketSoruTipi,
    secenekler: s.tip === 'evet_hayir'
      ? ['Evet', 'Hayır']
      : (Array.isArray(s.secenekler) ? s.secenekler.map(String).map(x => x.trim()).filter(Boolean) : []),
  }))

  return (
    <AnketCevapClient
      kod="onizleme"
      baslik={taslak.baslik}
      aciklama={taslak.aciklama}
      sorular={sorular}
      onizleme
    />
  )
}
