import { NextResponse } from 'next/server'
import { smsBelgeKodTemizle } from '@/lib/sms-belge'
import { tryCreateServiceRoleClient } from '@/lib/supabase/service-role'

export const dynamic = 'force-dynamic'

function dosyaAdiHeader(ad: string): string {
  const guvenli = ad.replace(/[^\w.\- ()\[\]çÇğĞıİöÖşŞüÜ]+/g, '_').slice(0, 180) || 'belge'
  const ascii = guvenli.replace(/[^\x20-\x7E]/g, '_') || 'belge'
  return `inline; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(guvenli)}`
}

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

  const { data, error } = await sb.storage.from('sms-belgeler').download(String(belge.storage_path))
  if (error || !data) {
    return NextResponse.json({ hata: 'Dosya açılamadı.' }, { status: 500 })
  }

  const dosyaAdi = String(belge.dosya_adi || 'belge')
  const mime = String(belge.mime_type || 'application/octet-stream')
  const buffer = Buffer.from(await data.arrayBuffer())

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': mime,
      'Content-Disposition': dosyaAdiHeader(dosyaAdi),
      'Cache-Control': 'private, max-age=60',
      'Content-Length': String(buffer.length),
    },
  })
}
