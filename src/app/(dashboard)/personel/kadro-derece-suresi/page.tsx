import { redirect } from 'next/navigation'

/** Eski geçici Çalışanlar alt menüsü → Bildirim Yönetimi hesaplama ekranı */
export default function KadroDereceSuresiRedirectPage() {
  redirect('/bildirim/derece-yukseltme')
}
