import { redirect } from 'next/navigation'

/** Künye tek kayıttır; düzenleme ortak forma yönlendirilir. */
export default async function KunyeDuzenlePage() {
  redirect('/tanimlar/kunye/yeni')
}
