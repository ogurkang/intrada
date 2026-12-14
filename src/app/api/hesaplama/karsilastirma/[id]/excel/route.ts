import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import { kullaniciPathAllowed } from '@/lib/menu-yetki'
import { raporExcelStandartResponse } from '@/lib/rapor-excel-standart'
import { KAZANC_ALANLARI } from '@/lib/kazanc-sapma'
import type { KarsilastirmaSnapshot } from '@/app/(dashboard)/hesaplama/karsilastirma/actions'
import type { KarsilastirmaSatir } from '@/lib/hesaplama-karsilastirma'

export const dynamic = 'force-dynamic'

const PATH = '/hesaplama/karsilastirma'

function hucreSayi(n: number | null | undefined): number | string {
  if (n == null || !Number.isFinite(n)) return '—'
  return Math.round((n + Number.EPSILON) * 100) / 100
}

export async function GET(
  _request: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const { id: idHam } = await ctx.params
    const kayitId = Number(idHam)
    if (!Number.isFinite(kayitId) || kayitId <= 0) {
      return NextResponse.json({ hata: 'Geçersiz kayıt.' }, { status: 400 })
    }

    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ hata: 'Oturum gerekli.' }, { status: 401 })

    const access = await getAppAccess(supabase, user.id)
    const izin =
      isAdminLike(access) ||
      (access.mode === 'kullanici' &&
        kullaniciPathAllowed(PATH, access.sicilNo, access.menuIzinleri))
    if (!izin) return NextResponse.json({ hata: 'Yetkiniz yok.' }, { status: 403 })

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sb = supabase as any
    const { data: kayit, error: kayitHata } = await sb
      .from('hesaplama_karsilastirma_kayit')
      .select('id, ad')
      .eq('id', kayitId)
      .maybeSingle()
    if (kayitHata || !kayit) {
      return NextResponse.json({ hata: 'Kayıt bulunamadı.' }, { status: 404 })
    }

    const { data: satirRows } = await sb
      .from('hesaplama_karsilastirma_satir')
      .select('snapshot')
      .eq('kayit_id', kayitId)

    const satirlar: KarsilastirmaSatir[] = []
    let donemEtiket = 'Karşılaştırma kaydı'
    for (const row of (satirRows ?? []) as Array<{ snapshot?: KarsilastirmaSnapshot | null }>) {
      const snap = row.snapshot
      if (snap?.meta?.donemEtiket) {
        donemEtiket = `Katsayı dönemi: ${snap.meta.donemEtiket}`
      }
      if (snap?.satir) satirlar.push(snap.satir)
    }
    satirlar.sort((a, b) => {
      const ad = (a.ad_soyad ?? '').localeCompare(b.ad_soyad ?? '', 'tr')
      if (ad !== 0) return ad
      return a.sicil_no.localeCompare(b.sicil_no, 'tr')
    })

    const kayitAd = String(kayit.ad ?? 'Karşılaştırma')
    const kolonlar = [
      'Sıra No',
      'Sicil No',
      'Adı Soyadı',
      'Mevcut Unvan',
      'Kıyas Unvan',
      ...KAZANC_ALANLARI.map(a => `${a.etiket} Fark`),
      'Maktu Mesai Fark',
      'Fark (TL)',
    ]

    let tlToplam = 0
    let tlVar = false
    const excelSatirlar = satirlar.map((s, i) => {
      const puanlar = KAZANC_ALANLARI.map(a => {
        const alan = s.alanlar.find(x => x.key === a.key)
        return s.kiyas_unvan_id ? hucreSayi(alan?.puanFark) : '—'
      })
      const tl = s.kiyas_unvan_id ? s.tlToplamFark : null
      if (tl != null && Number.isFinite(tl)) {
        tlToplam += tl
        tlVar = true
      }
      return [
        i + 1,
        s.sicil_no,
        s.ad_soyad ?? '—',
        s.mevcut_unvan_adi ?? '—',
        s.kiyas_unvan_adi ?? '—',
        ...puanlar,
        s.kiyas_unvan_id ? hucreSayi(s.maktu_mesai?.tlFark) : '—',
        s.kiyas_unvan_id ? hucreSayi(tl) : '—',
      ]
    })

    return raporExcelStandartResponse({
      baslik: `Karşılaştırma — ${kayitAd}`,
      donemEtiket,
      anlikTarihEtiket: `Anlık görüntü tarihi: ${new Date().toLocaleDateString('tr-TR')}`,
      kolonlar,
      satirlar: excelSatirlar,
      sheetName: 'Karşılaştırma',
      downloadFileName: `Karsilastirma_${kayitId}.xlsx`,
      totalLabel: `Toplam (${satirlar.length} personel)`,
      totalValue: tlVar ? Math.round((tlToplam + Number.EPSILON) * 100) / 100 : '—',
    })
  } catch (err) {
    console.error('KARSILASTIRMA_EXCEL_HATA', err)
    return NextResponse.json({ hata: 'Excel oluşturulamadı.' }, { status: 500 })
  }
}
