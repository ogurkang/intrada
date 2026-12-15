'use client'

import { useEffect } from 'react'

/** Aynı kökteki diğer sekmelerde `router.refresh()` tetiklemek için */
export const INTRADA_TAB_CHANNEL = 'intrada'

export type IntradaTabScope =
  | 'izin'
  | 'aile'
  | 'mal'
  | 'kesintiler'
  | 'ogrenim'
  | 'sendika'
  | 'kazanc'
  | 'terfi'
  | 'firma-calisanlar'
  | 'performans'
  | 'derece-yukseltme'
  | 'tasinir-gorev'
  | 'sablon'
  | 'kunye'
  | 'mudurluk-birimleri'

export type IntradaTabMsg = { type: 'router-refresh'; scope: IntradaTabScope }

const LS_PREFIX = 'intrada-refresh-'

/** Yeni kayıt / güncelleme sonrası liste sekmesini güncellemek için (BroadcastChannel + localStorage). */
export function broadcastIntradaRefresh(scope: IntradaTabScope) {
  if (typeof window === 'undefined') return
  try {
    const bc = new BroadcastChannel(INTRADA_TAB_CHANNEL)
    bc.postMessage({ type: 'router-refresh', scope } satisfies IntradaTabMsg)
    bc.close()
  } catch {
    /* ignore */
  }
  try {
    localStorage.setItem(LS_PREFIX + scope, String(Date.now()))
  } catch {
    /* ignore */
  }
}

type RouterRefresh = { refresh: () => void }

/**
 * Yeni / düzenle sekmesinde Kaydet sonrası: listeyi yenile ve bu sekmeyi kapat.
 * Opener yoksa (doğrudan açıldıysa) geriHref’e dönülür.
 */
export function kaydetSonrasiKapatVeYenile(scope: IntradaTabScope, geriHref?: string) {
  if (typeof window === 'undefined') return
  broadcastIntradaRefresh(scope)
  if (window.opener && !window.opener.closed) {
    try {
      window.opener.postMessage({ source: `intrada-${scope}`, type: 'refresh' }, window.location.origin)
    } catch {
      try {
        window.opener.postMessage({ source: `intrada-${scope}`, type: 'refresh' }, '*')
      } catch {
        /* ignore */
      }
    }
    window.close()
    return
  }
  if (geriHref) window.location.href = geriHref
}

/** Liste sayfası bileşeninde: başka sekmede kayıt olunca veya storage ile yenileme */
export function useIntradaTabRefresh(scope: IntradaTabScope, router: RouterRefresh) {
  useEffect(() => {
    const refresh = () => router.refresh()
    let bc: BroadcastChannel | null = null
    try {
      bc = new BroadcastChannel(INTRADA_TAB_CHANNEL)
      bc.onmessage = (e: MessageEvent<IntradaTabMsg>) => {
        if (e.data?.type === 'router-refresh' && e.data.scope === scope) refresh()
      }
    } catch {
      /* ignore */
    }
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === LS_PREFIX + scope && ev.newValue) refresh()
    }
    window.addEventListener('storage', onStorage)
    return () => {
      try {
        bc?.close()
      } catch {
        /* ignore */
      }
      window.removeEventListener('storage', onStorage)
    }
  }, [scope, router])
}
