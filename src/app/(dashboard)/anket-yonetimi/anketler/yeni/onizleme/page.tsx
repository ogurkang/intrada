import AnketOnizlemeTaslakClient from '@/components/anket/AnketOnizlemeTaslakClient'
import { anketYoneticiSayfasi } from '@/lib/anket-yetki'

export default async function AnketYeniOnizlemePage() {
  await anketYoneticiSayfasi()
  return (
    <main className="-m-6 min-h-[calc(100vh-4rem)] bg-slate-100 px-4 py-10">
      <AnketOnizlemeTaslakClient />
    </main>
  )
}
