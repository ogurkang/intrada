'use client'

import Modal from '@/components/ui/Modal'
import {
  BILDIRIM_ISLEM_TAMAMLANAMADI_BASLIK,
  BILDIRIM_ISLEM_TAMAMLANAMADI_METIN,
} from '@/lib/bildirim-islem-mesaj'

export default function BildirimIslemTamamlanamadiModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  return (
    <Modal open={open} onClose={onClose} title={BILDIRIM_ISLEM_TAMAMLANAMADI_BASLIK} size="md">
      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
        {BILDIRIM_ISLEM_TAMAMLANAMADI_METIN}
      </p>
      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-sm bg-slate-800 text-white rounded-lg"
        >
          Tamam
        </button>
      </div>
    </Modal>
  )
}
