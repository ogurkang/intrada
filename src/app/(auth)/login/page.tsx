import LoginFormClient from './LoginFormClient'
import { tryCreateServiceRoleClient } from '@/lib/supabase/service-role'

export const dynamic = 'force-dynamic'

async function yayindakiAnketler(): Promise<{ baslik: string; kod: string }[]> {
  const sb = tryCreateServiceRoleClient()
  if (!sb) return []
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data } = await (sb as any)
    .from('anketler')
    .select('baslik, kod')
    .eq('durum', 'yayinda')
    .order('created_at', { ascending: true })
  return ((data ?? []) as { baslik: string; kod: string }[]).map(a => ({
    baslik: String(a.baslik),
    kod: String(a.kod),
  }))
}

export default async function LoginPage() {
  const anketler = await yayindakiAnketler()
  return (
    <>
      {/* Tam ekran arka plan — kart konumuna dokunmaz (auth layout ortalaması aynı kalır) */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
        <div
          className="absolute inset-0 bg-slate-900 bg-no-repeat bg-center"
          style={{
            backgroundImage: "url('/branding/login-arka-plan.jpg')",
            backgroundSize: 'cover',
            transform: 'scale(1.08)',
            filter: 'blur(5px)',
          }}
        />
        <div className="absolute inset-0 bg-slate-900/30" />
      </div>
      {/* Kart: önceki gibi auth layout flex ile ortalanır */}
      <div className="relative z-10 w-full max-w-sm">
        <LoginFormClient anketler={anketler} />
      </div>
    </>
  )
}
