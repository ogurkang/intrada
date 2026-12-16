'use client'

import Modal from '@/components/ui/Modal'
import PerformansEk5FormIcerik from '@/components/performans/PerformansEk5FormIcerik'
import { performansEk5Yazdir } from '@/lib/performans-ek5-print'
import type { PerformansEk5OnizleVeri } from '@/app/(dashboard)/performans/actions'

export default function PerformansEk5OnizleModal({
  acik,
  onKapat,
  veri,
  yukleniyor,
  hata,
}: {
  acik: boolean
  onKapat: () => void
  veri: PerformansEk5OnizleVeri | null
  yukleniyor: boolean
  hata: string | null
}) {
  function yazdir() {
    const root = document.getElementById('performans-ek5-onizle')
    if (root) performansEk5Yazdir(root)
  }

  return (
    <Modal open={acik} onClose={onKapat} title="Ek-5 Performans Değerlendirme Formu" size="xl">
      {yukleniyor && <p className="text-sm text-slate-500 py-8 text-center">Form yükleniyor…</p>}
      {hata && !yukleniyor && (
        <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{hata}</p>
      )}
      {veri && !yukleniyor && (
        <>
          <PerformansEk5FormIcerik veri={veri} />
          <div className="print-hide flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={yazdir}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50"
            >
              Yazdır
            </button>
            <button
              type="button"
              onClick={onKapat}
              className="rounded-lg bg-slate-800 text-white px-4 py-2 text-sm hover:bg-slate-700"
            >
              Kapat
            </button>
          </div>
        </>
      )}
    </Modal>
  )
}
