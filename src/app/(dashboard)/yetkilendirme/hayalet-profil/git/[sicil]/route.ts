import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import { hayaletProfilYetkisiVar } from '@/lib/hayalet-profil'
import { hayaletCookieYaz } from '@/lib/hayalet-profil-server'
import { performansDegerlendirmeLandingHref } from '@/lib/performans-donem-coz'

export const dynamic = 'force-dynamic'

/** Hızlı hayalet giriş: GET /yetkilendirme/hayalet-profil/git/{sicil} */
export async function GET(
  _req: Request,
  ctx: { params: Promise<{ sicil: string }> },
) {
  const { sicil: raw } = await ctx.params
  const sicil = decodeURIComponent(raw).trim()
  if (!sicil) return new NextResponse('Sicil gerekli', { status: 400 })

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(new URL('/login', _req.url))

  const access = await getAppAccess(supabase, user.id)
  if (!hayaletProfilYetkisiVar(access)) return new NextResponse('Yetki yok', { status: 403 })

  const { data: cal } = await supabase.from('calisan').select('sicil_no').eq('sicil_no', sicil).maybeSingle()
  if (!cal) return new NextResponse('Personel bulunamadı', { status: 404 })

  await hayaletCookieYaz(sicil)
  const hedef = await performansDegerlendirmeLandingHref(supabase)
  return NextResponse.redirect(new URL(hedef, _req.url))
}
