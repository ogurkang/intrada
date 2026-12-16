import { NextResponse } from 'next/server'
import { smsBelgeKodTemizle } from '@/lib/sms-belge'
import { tryCreateServiceRoleClient } from '@/lib/supabase/service-role'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, ctx: { params: Promise<{ kod: string }> }) {
  const { kod: kodHam } = await ctx.params
  const kod = smsBelgeKodTemizle(kodHam)
  const sb = tryCreateServiceRoleClient()
  if (!sb || !kod) {
    return NextResponse.json({ hata: 'Belge bulunamadı.' }, { status: 404 })
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = sb as any
  const { data: belge } = await db
    .from('sms_belgeler')
    .select('storage_path, dosya_adi, mime_type, durum')
    .ilike('kod', kod)
    .maybeSingle()

  if (!belge || belge.durum !== 'yayinda') {
    return NextResponse.json({ hata: 'Belge bulunamadı veya yayında değil.' }, { status: 404 })
  }

  const { data, error } = await sb.storage
    .from('sms-belgeler')
    .createSignedUrl(String(belge.storage_path), 120, { download: String(belge.dosya_adi || 'belge') })

  if (error || !data?.signedUrl) {
    return NextResponse.json({ hata: 'Dosya açılamadı.' }, { status: 500 })
  }

  return NextResponse.redirect(data.signedUrl, 302)
}
