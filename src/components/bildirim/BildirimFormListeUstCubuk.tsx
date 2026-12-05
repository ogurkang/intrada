'use client'

import {
  ExcelDugmesi,
  GeriDugmesi,
  PdfDugmesi,
  SayfaBasligi,
  YazdirDugmesi,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { listeYazdir } from '@/lib/liste-ekran-aktar'

/** Form kayıt listelerinde ortak üst çubuk: Geri → Excel → PDF → Yazdır → Yeni. */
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
  /** PDF indir — verilmezse yazdırma kullanılır. */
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
        <PdfDugmesi onClick={listeYazdir} etiket="PDF / Yazdır" />
      )}
      <YazdirDugmesi onClick={listeYazdir} />
      {yeniGoster ? <YeniKayitDugmesi etiket={yeniEtiket} href={yeniHref} yeniSekme /> : null}
    </SayfaBasligi>
  )
}
