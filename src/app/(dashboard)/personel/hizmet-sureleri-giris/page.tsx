import { redirect } from 'next/navigation'

/** Eski URL → Kadro Derecesine Sayılan Süre */
export default function HizmetSureleriGirisRedirectPage() {
  redirect('/personel/kadro-derece-suresi')
}
