import { GeriDugmesi } from '@/components/ui/ListeSayfasi'

/** Tanımlar ekle sayfalarında listeye dönüş: «< Liste adı» */
export default function TanimEkleListeGeriLink({ href, label }: { href: string; label: string }) {
  return <GeriDugmesi hedef={label} href={href} />
}
