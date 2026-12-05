import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getKullaniciGorevMudurlukleri } from '@/lib/kullanici-mudurluk'
import PpMaliyetClient, { type PpMaliyetFaaliyet } from '@/components/stratejik/PpMaliyetClient'
import { ppMaliyetSeciciMi, ppNorm, ppOturum } from '@/lib/pp-erisim'

export default async function PpMaliyetPage({
  params,
  searchParams,
}: {
  params: Promise<{ donem_id: string }>
  searchParams: Promise<{ m?: string }>
}) {
  const yil = Number.parseInt((await params).donem_id, 10)
  if (!Number.isFinite(yil)) notFound()
  const secilen = ((await searchParams).m ?? '').trim()

  const supabase = await createClient()
  const ot = await ppOturum(supabase)
  if (!ot) notFound()
  const secici = await ppMaliyetSeciciMi(supabase, ot.access)
  const kendi = ot.access.mode === 'kullanici'
    ? (await getKullaniciGorevMudurlukleri(supabase, ot.access.sicilNo)).mudurlukler
    : []
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any
  const { data: mudRaw } = await sb.from('tanim_mudurluk').select('mudurluk_adi').eq('aktif', true).order('mudurluk_adi')
  const tum = (mudRaw ?? []).map((m: { mudurluk_adi: string }) => m.mudurluk_adi).filter(Boolean) as string[]
  const secenekler = secici ? tum : kendi
  const mudurluk = secilen && secenekler.some(m => ppNorm(m) === ppNorm(secilen))
    ? secenekler.find(m => ppNorm(m) === ppNorm(secilen))!
    : (secici ? '' : (secenekler[0] ?? ''))

  const { data: programRaw } = await sb.from('performans_programi_program').select('id, kodu, program_adi').eq('yil', yil)
  const programlar = programRaw ?? []
  const programIds = programlar.map((p: { id: number }) => p.id)
  const { data: altRaw } = programIds.length
    ? await sb.from('performans_programi_alt_program').select('id, program_id, kodu, alt_program_adi').in('program_id', programIds)
    : { data: [] }
  const altlar = altRaw ?? []
  const altIds = altlar.map((a: { id: number }) => a.id)
  const { data: faaliyetRaw } = altIds.length
    ? await sb.from('performans_programi_faaliyet').select('id, alt_program_id, kodu, faaliyet_adi').in('alt_program_id', altIds).order('kodu')
    : { data: [] }
  const faaliyetler = faaliyetRaw ?? []
  const faaliyetIds = faaliyetler.map((f: { id: number }) => f.id)
  const { data: bagRaw } = faaliyetIds.length
    ? await sb.from('performans_programi_faaliyet_mudurluk').select('faaliyet_id, mudurluk').in('faaliyet_id', faaliyetIds)
    : { data: [] }
  const uygun = new Set(
    (bagRaw ?? [])
      .filter((b: { mudurluk: string }) => mudurluk && ppNorm(b.mudurluk) === ppNorm(mudurluk))
      .map((b: { faaliyet_id: number }) => b.faaliyet_id),
  )
  const { data: odenekRaw } = mudurluk && faaliyetIds.length
    ? await sb.from('performans_programi_faaliyet_odenek').select('faaliyet_id, tutar').eq('yil', yil).eq('mudurluk', mudurluk).in('faaliyet_id', faaliyetIds)
    : { data: [] }
  const toplam = new Map<number, number>()
  for (const o of odenekRaw ?? []) {
    const id = Number(o.faaliyet_id)
    toplam.set(id, (toplam.get(id) ?? 0) + Number(o.tutar ?? 0))
  }

  const satirlar: PpMaliyetFaaliyet[] = faaliyetler
    .filter((f: { id: number }) => uygun.has(f.id))
    .map((f: { id: number; kodu: string | null; faaliyet_adi: string; alt_program_id: number }) => {
      const alt = altlar.find((a: { id: number }) => a.id === f.alt_program_id)
      const program = programlar.find((p: { id: number }) => p.id === alt?.program_id)
      return {
        id: f.id,
        kodu: f.kodu ?? '',
        faaliyet_adi: f.faaliyet_adi,
        program: program ? `${program.kodu ?? ''} ${program.program_adi}`.trim() : '',
        alt: alt ? `${alt.kodu ?? ''} ${alt.alt_program_adi}`.trim() : '',
        tutar: toplam.get(f.id) ?? 0,
      }
    })

  return (
    <PpMaliyetClient
      yil={yil}
      secici={secici}
      mudurluk={mudurluk}
      secenekler={secenekler}
      satirlar={satirlar}
    />
  )
}
