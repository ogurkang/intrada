'use client'

import {
  ExcelDugmesi,
  GeriDugmesi,
  PdfDugmesi,
  SayfaBasligi,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { listeYazdir } from '@/lib/liste-ekran-aktar'

/** Form kayıt listelerinde ortak üst çubuk: Geri → Excel → PDF → Yeni. */
export function BildirimFormListeUstCubuk({
  baslik,
  aciklama,
  yeniHref,
  yeniEtiket = 'Form Oluştur',
  yeniGoster = true,
  onExcel,
  onPdf,
}: {
  baslik: string
  aciklama?: string
  yeniHref: string
  yeniEtiket?: string
  yeniGoster?: boolean
  /** CSV / Excel indir — verilmezse düğme disabled. */
  onExcel?: () => void
  /** PDF indir — verilmezse liste yazdırma diyaloğu (PDF) kullanılır. */
  onPdf?: () => void
}) {
  return (
    <SayfaBasligi baslik={baslik} aciklama={aciklama}>
      <GeriDugmesi hedef="Bildirim Modülü" href="/bildirim" />
      {onExcel ? (
        <ExcelDugmesi onClick={onExcel} />
      ) : (
        <ExcelDugmesi disabled onClick={() => {}} />
      )}
      {onPdf ? (
        <PdfDugmesi onClick={onPdf} />
      ) : (
        <PdfDugmesi onClick={listeYazdir} />
      )}
      {yeniGoster ? <YeniKayitDugmesi etiket={yeniEtiket} href={yeniHref} yeniSekme /> : null}
    </SayfaBasligi>
  )
}
