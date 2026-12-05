'use client'

import {
  ExcelDugmesi,
  GeriDugmesi,
  PdfDugmesi,
  SayfaBasligi,
  YazdirDugmesi,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'

/** Form kayıt listelerinde ortak üst çubuk: Geri → Excel → PDF → Yazdır → Yeni. */
export function BildirimFormListeUstCubuk({
  baslik,
  aciklama,
  yeniHref,
  yeniEtiket = 'Form Oluştur',
  yeniGoster = true,
}: {
  baslik: string
  aciklama?: string
  yeniHref: string
  yeniEtiket?: string
  yeniGoster?: boolean
}) {
  return (
    <SayfaBasligi baslik={baslik} aciklama={aciklama}>
      <GeriDugmesi hedef="Bildirim Modülü" href="/bildirim" />
      <ExcelDugmesi disabled onClick={() => {}} />
      <PdfDugmesi disabled onClick={() => {}} />
      <YazdirDugmesi onClick={() => typeof window !== 'undefined' && window.print()} />
      {yeniGoster ? <YeniKayitDugmesi etiket={yeniEtiket} href={yeniHref} yeniSekme /> : null}
    </SayfaBasligi>
  )
}