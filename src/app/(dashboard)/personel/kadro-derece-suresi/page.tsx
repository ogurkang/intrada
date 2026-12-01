import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import KadroDereceSureClient from '@/components/personel/KadroDereceSureClient'
import { yukleKadroDereceSureBekleyenler } from '@/lib/kadro-derece-sure-data'
import { kadroDereceSureSatirKaydet, kadroDereceSureTopluKaydet } from './actions'

export default async function KadroDereceSuresiPage() {
  const supabase = await createClient()
  const { data, statuSirali } = await yukleKadroDereceSureBekleyenler(supabase)
  if (!data.length) redirect('/personel')

  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-slate-500 mb-6">
        <Link href="/personel" className="hover:text-slate-800 transition-colors">
          Çalışanlar
        </Link>
        <span className="text-slate-300">/</span>
        <span className="text-slate-800 font-medium">Kadro Derecesine Sayılan Süre</span>
      </nav>

      <KadroDereceSureClient
        data={data}
        statuSirali={statuSirali}
        onSatirKaydet={kadroDereceSureSatirKaydet}
        onTopluKaydet={kadroDereceSureTopluKaydet}
      />
    </div>
  )
}
