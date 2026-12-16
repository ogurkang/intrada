import Link from 'next/link'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import SmsBelgeClient from '@/components/iletisim/SmsBelgeClient'
import type { SmsBelgeSatir } from '@/lib/sms-belge'

export const dynamic = 'force-dynamic'

export default async function SmsBelgePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = user ? await getAppAccess(supabase, user.id) : { mode: 'full' as const }
  if (!isAdminLike(access)) notFound()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any
  const { data, error } = await sb
    .from('sms_belgeler')
    .select('id, baslik, kod, dosya_adi, mime_type, durum, created_at')
    .order('created_at', { ascending: false })

  const satirlar: SmsBelgeSatir[] = error
    ? []
    : ((data ?? []) as SmsBelgeSatir[]).map(s => ({
        id: String(s.id),
        baslik: String(s.baslik),
        kod: String(s.kod),
        dosya_adi: String(s.dosya_adi),
        mime_type: String(s.mime_type),
        durum: s.durum === 'durduruldu' ? 'durduruldu' : 'yayinda',
        created_at: String(s.created_at),
      }))
  const sqlUyari = error
    ? 'sms_belgeler tablosu henüz yok. Supabase’te 20261216120000_sms_belgeler.sql migration’ını çalıştırın.'
    : null

  const h = await headers()
  const proto = h.get('x-forwarded-proto') ?? 'http'
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000'

  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-slate-500 mb-6">
        <Link href="/iletisim-yonetimi/sms-islemleri" className="hover:text-slate-700">
          SMS İşlemleri
        </Link>
        <span className="text-slate-300">/</span>
        <span className="text-slate-800 font-medium">Belge Linkleri</span>
      </nav>

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Belge Linkleri</h1>
        <p className="text-sm text-slate-500 mt-1">
          Belge yükleyip anket gibi kısa ad verin. SMS metnine <span className="font-mono">/b/kisa-ad</span> linkini
          ekleyerek paylaşın.
        </p>
      </div>

      {sqlUyari && (
        <div className="mb-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg px-4 py-3 text-sm">
          {sqlUyari}
        </div>
      )}

      <SmsBelgeClient satirlar={satirlar} linkOnEk={`${proto}://${host}`} />
    </div>
  )
}
