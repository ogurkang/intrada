import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import { hayaletProfilYetkisiVar } from '@/lib/hayalet-profil'
import { hayaletCookieSil } from '@/lib/hayalet-profil-server'

export const dynamic = 'force-dynamic'

/** Hayalet oturumu kapat */
export async function GET(_req: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(new URL('/login', _req.url))

  const access = await getAppAccess(supabase, user.id)
  if (!hayaletProfilYetkisiVar(access)) return new NextResponse('Yetki yok', { status: 403 })

  await hayaletCookieSil()
  return NextResponse.redirect(new URL('/performans', _req.url))
}
