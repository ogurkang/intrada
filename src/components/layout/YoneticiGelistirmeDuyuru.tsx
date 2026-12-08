'use client'

import { useCallback, useMemo, useSyncExternalStore } from 'react'
import Modal from '@/components/ui/Modal'
import { yoneticiDuyurulari, type YoneticiDuyuru } from '@/data/yonetici-duyurulari'

const DUYURU_EVENT = 'intrada-yonetici-duyuru-degisti'

function anahtar(kullaniciId: string) {
  return `intrada-yonetici-duyuru:${kullaniciId}`
}

function gorulenOku(kullaniciId: string): Set<string> {
  try {
    const raw = localStorage.getItem(anahtar(kullaniciId))
    const liste = raw ? (JSON.parse(raw) as unknown) : []
    return new Set(Array.isArray(liste) ? liste.filter(x => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

function gorulmemisDuyurular(adminMi: boolean, kullaniciId: string): YoneticiDuyuru[] {
  if (!adminMi || !kullaniciId) return []
  const gorulen = gorulenOku(kullaniciId)
  return yoneticiDuyurulari.filter(d => !gorulen.has(d.id))
}

function aboneOl(onStoreChange: () => void) {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener(DUYURU_EVENT, onStoreChange)
  window.addEventListener('storage', onStoreChange)
  return () => {
    window.removeEventListener(DUYURU_EVENT, onStoreChange)
    window.removeEventListener('storage', onStoreChange)
  }
}

export default function YoneticiGelistirmeDuyuru({
  adminMi,
  kullaniciId,
}: {
  adminMi: boolean
  kullaniciId: string
}) {
  // localStorage sunucuda yok; getServerSnapshot boş döner, istemci hidrasyondan sonra okur → popup çıkar.
  const getSnapshot = useCallback(() => {
    return gorulmemisDuyurular(adminMi, kullaniciId)
      .map(d => d.id)
      .join('\n')
  }, [adminMi, kullaniciId])

  const idsSnapshot = useSyncExternalStore(aboneOl, getSnapshot, () => '')

  const kayitlar = useMemo(() => {
    if (!idsSnapshot) return []
    const idSet = new Set(idsSnapshot.split('\n').filter(Boolean))
    return yoneticiDuyurulari.filter(d => idSet.has(d.id))
  }, [idsSnapshot])

  function kapat() {
    const gorulen = gorulenOku(kullaniciId)
    for (const d of kayitlar) gorulen.add(d.id)
    localStorage.setItem(anahtar(kullaniciId), JSON.stringify([...gorulen]))
    window.dispatchEvent(new Event(DUYURU_EVENT))
  }

  const acik = kayitlar.length > 0
  if (!acik) return null

  return (
    <Modal open={acik} onClose={kapat} title="Son geliştirmeler" size="md">
      <div className="space-y-4">
        {kayitlar.map(d => (
          <div key={d.id}>
            <p className="text-sm font-medium text-slate-800">{d.baslik}</p>
            <ul className="mt-2 list-disc pl-5 space-y-1 text-sm text-slate-700">
              {d.maddeler.map(m => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={kapat}
          className="px-4 py-2 text-sm bg-slate-800 text-white rounded-lg"
        >
          Tamam
        </button>
      </div>
    </Modal>
  )
}
