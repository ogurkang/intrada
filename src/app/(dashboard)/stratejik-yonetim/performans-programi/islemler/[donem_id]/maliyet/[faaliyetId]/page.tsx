import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import PpOdenekClient, { type PpOdenekKod, type PpOdenekSatir } from '@/components/stratejik/PpOdenekClient'
import { ppNorm, ppOturum } from '@/lib/pp-erisim'
import { ppOdenekKaydet } from '../actions'

export default async function PpOdenekPage({
  params,
  searchParams,
}: {
  params: Promise<{ donem_id: string; faaliyetId: string }>
  searchParams: Promise<{ m?: string }>
}) {
  const p = await params
  const yil = Number.parseInt(p.donem_id, 10)
  const faaliyetId = Number.parseInt(p.faaliyetId, 10)
  const mudurluk = ((await searchParams).m ?? '').trim()
  if (!Number.isFinite(yil) || !Number.isFinite(faaliyetId) || !mudurluk) notFound()

  const supabase = await createClient()
  const ot = await ppOturum(supabase)
  if (!ot) notFound()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any
  const { data: faaliyet } = await sb
    .from('performans_programi_faaliyet')
    .select('id, kodu, faaliyet_adi, alt_program_id')
    .eq('id', faaliyetId)
    .maybeSingle()
  if (!faaliyet) notFound()
  const { data: bag } = await sb.from('performans_programi_faaliyet_mudurluk').select('mudurluk').eq('faaliyet_id', faaliyetId)
  if (!(bag ?? []).some((b: { mudurluk: string }) => ppNorm(b.mudurluk) === ppNorm(mudurluk))) notFound()

  const [{ data: kodRaw }, { data: satirRaw }] = await Promise.all([
    sb.from('performans_programi_butce_kodu').select('id, ekonomik_kod, hesap_adi, adim_1').eq('aktif', true).order('ekonomik_kod'),
    sb.from('performans_programi_faaliyet_odenek').select('id, butce_kodu_id, tutar, sonraki_yil_1, sonraki_yil_2').eq('faaliyet_id', faaliyetId).eq('yil', yil).eq('mudurluk', mudurluk),
  ])
  const kodlar: PpOdenekKod[] = (kodRaw ?? []).map((k: { id: number; ekonomik_kod: string; hesap_adi: string; adim_1: string }) => ({
    id: k.id,
    ekonomik_kod: k.ekonomik_kod,
    hesap_adi: k.hesap_adi,
    duzey1: k.adim_1,
  }))
  const kodById = new Map(kodlar.map(k => [k.id, k]))
  const satirlar: PpOdenekSatir[] = (satirRaw ?? []).map((s: { id: number; butce_kodu_id: number; tutar: number; sonraki_yil_1: number | null; sonraki_yil_2: number | null }) => {
    const kod = kodById.get(s.butce_kodu_id)
    return {
      id: s.id,
      kod: kod?.ekonomik_kod ?? '',
      ad: kod?.hesap_adi ?? '',
      duzey1: kod?.duzey1 ?? '',
      tutar: Number(s.tutar ?? 0),
      sonraki1: s.sonraki_yil_1 == null ? null : Number(s.sonraki_yil_1),
      sonraki2: s.sonraki_yil_2 == null ? null : Number(s.sonraki_yil_2),
    }
  })

  return (
    <div className="space-y-4">
      <Link href={`/stratejik-yonetim/performans-programi/islemler/${yil}/maliyet?m=${encodeURIComponent(mudurluk)}`} className="text-sm text-slate-500 hover:text-slate-700">
        ← Faaliyetler
      </Link>
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{faaliyet.kodu} {faaliyet.faaliyet_adi}</h1>
        <p className="text-sm text-slate-600 mt-1">{mudurluk} · {yil} · dördüncü düzey ödenek</p>
      </div>
      <PpOdenekClient
        yil={yil}
        faaliyetId={faaliyetId}
        mudurluk={mudurluk}
        kodlar={kodlar}
        satirlar={satirlar}
        onKaydet={ppOdenekKaydet}
      />
    </div>
  )
}
