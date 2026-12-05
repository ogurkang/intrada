'use client'

import { useEffect } from 'react'

/** Liste / görüntüleme ekranları için varsayılan yenileme aralığı (5 dakika). */
export const LISTE_OTOMATIK_YENILE_MS = 5 * 60 * 1000

type RouterRefresh = { refresh: () => void }

/**
 * Liste ve detay (salt görüntüleme) sayfalarında periyodik `router.refresh()`.
 *
 * - Yeni kayıt / düzenleme formlarında **kullanılmaz** (kullanıcı yazarken veri ezilmesin).
 * - Sekme gizliyken durur (Page Visibility); geri dönünce bir kez yeniler.
 * - `duraklat: true` (ör. açık modal) iken atlanır.
 */
export function useListeOtomatikYenile(
  router: RouterRefresh,
  opts?: {
    enabled?: boolean
    aralikMs?: number
    /** true iken yenileme yapılmaz (sil onay modalı, tur vb.) */
    duraklat?: boolean
  },
) {
  const enabled = opts?.enabled !== false
  const aralikMs = opts?.aralikMs ?? LISTE_OTOMATIK_YENILE_MS
  const duraklat = opts?.duraklat === true

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return

    const yenile = () => {
      if (document.visibilityState !== 'visible') return
      if (duraklat) return
      router.refresh()
    }

    const id = window.setInterval(yenile, aralikMs)
    const onVis = () => {
      if (document.visibilityState === 'visible' && !duraklat) {
        router.refresh()
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [enabled, aralikMs, duraklat, router])
}
