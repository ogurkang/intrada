'use client'

import { useCallback, useState, useTransition, useSyncExternalStore } from 'react'
import { personelMaliyetKaydet } from '@/app/(dashboard)/hesaplama/personel-maliyeti/actions'
import {
  personelMaliyetBelgeCoz,
  varsayilanPersonelMaliyetBelge,
  type PersonelMaliyetBelge,
} from '@/lib/personel-maliyet-hesap'

const DEPO = 'intrada.personel-maliyet.v2'

function depoBelgeOku(sunucuBelge: PersonelMaliyetBelge | null): PersonelMaliyetBelge {
  if (typeof window === 'undefined') return sunucuBelge ?? varsayilanPersonelMaliyetBelge()
  try {
    const ham = localStorage.getItem(DEPO)
    if (ham) {
      const coz = personelMaliyetBelgeCoz(JSON.parse(ham))
      if (coz) return coz
    }
  } catch {
    /* varsayılan */
  }
  return sunucuBelge ?? varsayilanPersonelMaliyetBelge()
}

export function useMaliyetBelge(sunucuBelge: PersonelMaliyetBelge | null, tabloYok: boolean) {
  const [localBelge, setLocalBelge] = useState<PersonelMaliyetBelge | null>(null)
  const [mesaj, setMesaj] = useState<string | null>(
    tabloYok ? 'Sunucu tablosu henüz yok. Değişiklik bu tarayıcıda durur.' : null,
  )
  const [pending, startTransition] = useTransition()

  const getSnapshot = useCallback(
    () => localBelge ?? depoBelgeOku(sunucuBelge),
    [localBelge, sunucuBelge],
  )

  const getServerSnapshot = useCallback(
    () => sunucuBelge ?? varsayilanPersonelMaliyetBelge(),
    [sunucuBelge],
  )

  const belge = useSyncExternalStore(() => () => {}, getSnapshot, getServerSnapshot)
  const hazir = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )

  function guncelle(sonraki: PersonelMaliyetBelge) {
    setLocalBelge(sonraki)
    try {
      localStorage.setItem(DEPO, JSON.stringify(sonraki))
    } catch {
      /* kota */
    }
  }

  function kaydet() {
    setMesaj(null)
    try {
      localStorage.setItem(DEPO, JSON.stringify(belge))
    } catch {
      /* kota */
    }
    startTransition(async () => {
      const res = await personelMaliyetKaydet(belge)
      if (res.hata === 'tablo-yok') {
        setMesaj('Bu tarayıcıya yazıldı. Sunucu tablosu açılınca kayıt oraya da gider.')
        return
      }
      setMesaj(res.hata ?? 'Kaydedildi.')
    })
  }

  return { belge, hazir, mesaj, setMesaj, guncelle, kaydet, pending }
}