import { notFound } from 'next/navigation'
import AnketCevapClient, { type AnketCevapSoru } from '@/components/anket/AnketCevapClient'
import { anketYoneticiSayfasi } from '@/lib/anket-yetki'
import type { AnketSoruTipi } from '@/lib/anket'

export default async function AnketOnizlemePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const { supabase } = await anketYoneticiSayfasi()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any
  const { data: anket } = await sb
    .from('anketler')
    .select('id, baslik, aciklama, kod, durum')
    .eq('id', id)
    .maybeSingle()
  if (!anket) notFound()
  const { data: soruData } = await sb
    .from('anket_sorulari')
    .select('id, sira, metin, tip, secenekler')
    .eq('anket_id', id)
    .order('sira')
  const sorular: AnketCevapSoru[] = ((soruData ?? []) as AnketCevapSoru[])
    .map(s => ({
      id: String(s.id),
      sira: Number(s.sira),
      metin: String(s.metin),
      tip: s.tip as AnketSoruTipi,
      secenekler: s.tip === 'evet_hayir'
        ? ['Evet', 'Hayır']
        : (Array.isArray(s.secenekler) ? s.secenekler.map(String) : []),
    }))
    .sort((a, b) => a.sira - b.sira)

  return (
    <main className="-m-6 min-h-[calc(100vh-4rem)] bg-slate-100 px-4 py-10">
      <AnketCevapClient
        kod={String(anket.kod)}
        baslik={String(anket.baslik)}
        aciklama={String(anket.aciklama ?? '')}
        sorular={sorular}
        onizleme
      />
    </main>
  )
}
