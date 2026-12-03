import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import MalDetayClient from '@/components/bildirim/MalDetayClient'
import PersonelDetayClient from '@/components/personel/PersonelDetayClient'
import { resolveAppLinkSlug } from '@/lib/app-link-resolve'
import {
  fetchMalBildirimDetayKayit,
  parseSlugAsMalParam,
  type MalBildirimUrlParsedOk,
} from '@/lib/mal-bildirim-detail-load'
import { fetchPersonelDetayPageData } from '@/lib/personel-detay-load'
import { loadFirmaCalisanDetayPageData } from '@/lib/firma-calisan-load'
import { calisanGuncelle } from '@/app/(dashboard)/personel/[sicil_no]/actions'
import FirmaCalisanDetayView from '@/components/personel/FirmaCalisanDetayView'
import { loadKadroDetayPageData } from '@/lib/kadro-detay-load'
import KadroDetayClient from '@/components/kadro/KadroDetayClient'
import { kadroGuncelle } from '@/app/(dashboard)/kadro/actions'
import { personelHareketiGuncelle } from '@/app/(dashboard)/personel-hareketleri/actions'
import PersonelHareketiDuzenleClient from '@/components/personel/PersonelHareketiDuzenleClient'
import IzinHareketDetayView from '@/components/izin/IzinHareketDetayView'
import { loadIzinHareketAuditLoglar } from '@/lib/izin-hareket-detay-load'
import { asilKadroThMi } from '@/lib/th-hizmet-yili-data'
import type { Tables } from '@/types/database'
import { yukleGidisAyrilisNedenleri } from '@/lib/hareket-tanim-gidis'
import { anaKadroSec } from '@/lib/kadro-ana-sicil'
import {
  buildPersonelKonumCtx,
  fetchSirketYerleskeTanimSatirlari,
  personelKonumMetni,
} from '@/lib/personel-gorev-konum'
import {
  fetchMudurlukYerleskeTanimSatirlari,
  etkinYerleskeId,
  yerleskeSecenekleri,
} from '@/lib/yerleske-adresi'

interface Props {
  params: Promise<{ slug: string }>
}

/**
 * Canonical detay: `/link/{slug}` — mal, personel, firma, kadro, personel hareketi, izin (`app_links`).
 */
export default async function Page({ params }: Props) {
  const { slug } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const access = user ? await getAppAccess(supabase, user.id) : null
  const gecmisGoster = access ? isAdminLike(access) : false
  const performansGoster = access ? isAdminLike(access) : false

  const linked = await resolveAppLinkSlug(supabase, slug)

  /** ADABEL yöneticisi yalnızca firma (ADABEL) personel detay linklerini açabilir. */
  if (access?.mode === 'adabel_yonetici' && linked && linked.kind !== 'firma_calisan') {
    return (
      <div className="max-w-lg mx-auto mt-16 rounded-xl border border-emerald-300 bg-emerald-50 px-6 py-8 text-center">
        <p className="text-lg font-bold text-emerald-950">ADABEL yöneticisi erişimi</p>
        <p className="mt-2 text-sm text-emerald-900/90">
          Bu profil yalnızca ADABEL Süreç Yönetimi ekranlarını kullanabilir.
        </p>
        <p className="mt-5">
          <Link
            href="/firma-calisanlar"
            className="text-sm font-semibold text-emerald-950 underline underline-offset-2"
          >
            ADABEL Personeli
          </Link>
        </p>
      </div>
    )
  }

  if (linked?.kind === 'personel') {
    const data = await fetchPersonelDetayPageData(supabase, linked.sicil_no, '')
    if (!data) notFound()
    const { calisan, kaynak, ...rest } = data

    const [mudSatirlar, sirketSatirlar] = await Promise.all([
      fetchMudurlukYerleskeTanimSatirlari(supabase),
      fetchSirketYerleskeTanimSatirlari(supabase),
    ])
    const konumCtx = buildPersonelKonumCtx(mudSatirlar, sirketSatirlar)
    const anaKadro = anaKadroSec(rest.kadrolar, calisan.sicil_no ?? '')
    const gorevMud = String(anaKadro?.gorev_mudurlugu ?? anaKadro?.kadro_mudurlugu ?? '').trim()
    const kayitliYerleskeId =
      (calisan as Tables<'calisan'> & { yerleske_adresi_id?: number | null }).yerleske_adresi_id ?? null
    const yerleskeOpts = yerleskeSecenekleri(konumCtx.yerleskeHarita, gorevMud)
    const yId = etkinYerleskeId(konumCtx.yerleskeHarita, gorevMud, kayitliYerleskeId)
    const yerleskeAdi =
      (yId != null ? yerleskeOpts.find(y => y.id === yId)?.ad : null)
      ?? (yId != null ? konumCtx.yerleskeAdById.get(yId) ?? null : null)
      ?? (kayitliYerleskeId != null ? konumCtx.yerleskeAdById.get(kayitliYerleskeId) ?? null : null)
    let konumMetni = personelKonumMetni(konumCtx, {
      gorevYeri: calisan.gorev_yeri,
      gorevMudurlugu: gorevMud,
      yerleskeId: yId,
    })
    if ((calisan.gorev_turu ?? '') === 'Kurum Görevlendirme') konumMetni = 'Dış'

    const asilKadroTh = await asilKadroThMi(supabase, calisan.sicil_no)

    let performansKayitlari: { yil: number; ortalama: number | null }[] = []
    if (performansGoster) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: perfRows } = await (supabase as any)
          .from('performans_degerlendirme')
          .select('ortalama, durum, donem:performans_donem(yil)')
          .eq('sicil_no', calisan.sicil_no)
          .in('durum', ['tamamlandi', 'amir2_onay'])
          .not('ortalama', 'is', null)
        performansKayitlari = (perfRows ?? [])
          .map((r: { ortalama: number | null; donem: { yil: number } | null }) => ({
            yil: r.donem?.yil ?? 0,
            ortalama: r.ortalama,
          }))
          .filter((r: { yil: number }) => r.yil > 0)
          .sort((a: { yil: number }, b: { yil: number }) => b.yil - a.yil)
      } catch {
        performansKayitlari = []
      }
    }

    return (
      <div>
        <nav className="flex items-center gap-2 text-sm text-slate-500 mb-6">
          <Link
            href={kaynak === 'ayrilanlar' ? '/personel/ayrilanlar' : '/personel'}
            className="hover:text-slate-800 transition-colors"
          >
            {kaynak === 'ayrilanlar' ? 'Ayrılanlar' : 'Çalışanlar'}
          </Link>
          <span className="text-slate-300">/</span>
          <span className="text-slate-800 font-medium">{calisan.ad_soyad}</span>
        </nav>

        <PersonelDetayClient
          kaynak={kaynak}
          calisan={calisan as Tables<'calisan'>}
          kadrolar={rest.kadrolar}
          hareketler={rest.hareketler}
          auditLoglar={gecmisGoster ? rest.auditLoglar : []}
          izinHaklari={rest.izinHaklari}
          izinHareketleri={rest.izinHareketleri}
          terfiKayitlari={rest.terfiKayitlari}
          ogrenimler={rest.ogrenimler}
          sendikalar={rest.sendikalar}
          aileBildirimi={rest.aileBildirimi}
          malKayitlari={rest.malKayitlari}
          egitimKatilimlari={rest.egitimKatilimlari}
          yevmiyeFazlaMesaiAylik={rest.yevmiyeFazlaMesaiAylik}
          tanimGostergeKha={rest.tanimGostergeKha}
          terfiOncesiTarihce={rest.terfiOncesiTarihce}
          tasinirTutarByGorev={rest.tasinirTutarByGorev}
          onKisiselGuncelle={calisanGuncelle}
          gecmisGoster={gecmisGoster}
          performansGoster={performansGoster}
          performansKayitlari={performansKayitlari}
          yerleskeAdi={yerleskeAdi}
          konumMetni={konumMetni}
          asilKadroTh={asilKadroTh}
          yuruttuguUnvanAdi={rest.yuruttuguUnvanAdi}
        />
      </div>
    )
  }

  if (linked?.kind === 'firma_calisan') {
    const detail = await loadFirmaCalisanDetayPageData(supabase, linked.id)
    if (!detail) notFound()
    return (
      <FirmaCalisanDetayView
        row={detail.row}
        auditLoglar={detail.auditLoglar}
        yerleskeMap={detail.yerleskeMap}
        konumMetni={detail.konumMetni}
      />
    )
  }

  if (linked?.kind === 'kadro_hareketi') {
    const detail = await loadKadroDetayPageData(supabase, linked.id)
    if (!detail) notFound()
    const { row, ...rest } = detail
    const r = row as Tables<'kadro_hareketleri'>
    const kadroBaslik =
      [r.kadro_sira_no, r.kadro_unvani ?? r.gorev_unvani]
        .filter(Boolean)
        .join(' – ') || `#${r.id}`
    return (
      <div>
        <nav className="flex items-center gap-2 text-sm text-slate-500 mb-6">
          <Link href="/kadro" className="hover:text-slate-800 transition-colors">
            Kadro Hareketleri
          </Link>
          <span className="text-slate-300">/</span>
          <span className="text-slate-800 font-medium">{kadroBaslik}</span>
        </nav>

        <KadroDetayClient
          row={r}
          adMap={rest.adMap}
          personeller={rest.personeller}
          statuler={rest.statuler}
          mudurluler={rest.mudurluler}
          unvanlar={rest.unvanlar}
          gelisNedenleri={rest.gelisNedenleri}
          ayrilisNedenleri={rest.ayrilisNedenleri}
          onGuncelle={kadroGuncelle}
          auditLoglar={rest.auditLoglar}
          isgalGecmisi={rest.isgalGecmisi}
        />
      </div>
    )
  }

  if (linked?.kind === 'personel_hareketi') {
    const [{ data: hareket }, { data: unvanRows }, ayrilisNedenleri] = await Promise.all([
      supabase.from('personel_hareketleri').select('*').eq('id', linked.id).single(),
      supabase.from('tanim_unvan').select('id, unvan_adi').eq('aktif', true).order('sira_no'),
      yukleGidisAyrilisNedenleri(supabase),
    ])
    if (!hareket) notFound()
    const unvanlar = (unvanRows ?? [])
      .map(r => ({ id: r.id, unvan_adi: r.unvan_adi }))
      .filter(u => u.unvan_adi)
    return (
      <PersonelHareketiDuzenleClient
        hareket={hareket as Tables<'personel_hareketleri'>}
        unvanlar={unvanlar}
        ayrilisNedenleri={ayrilisNedenleri}
        onGuncelle={personelHareketiGuncelle}
      />
    )
  }

  if (linked?.kind === 'izin_hareketi') {
    const { data: izin, error } = await supabase
      .from('izin_hareketleri')
      .select('*')
      .eq('id', linked.id)
      .single()
    if (error || !izin) notFound()
    const { data: calisanRow } = await supabase
      .from('calisan')
      .select('ad_soyad')
      .eq('sicil_no', izin.sicil_no)
      .maybeSingle()
    const h = izin as Tables<'izin_hareketleri'>
    const listeyeYil = h.yil ?? new Date().getFullYear()
    const auditLoglar = await loadIzinHareketAuditLoglar(supabase, h.id)
    return (
      <IzinHareketDetayView
        h={h}
        adSoyad={calisanRow?.ad_soyad}
        listeyeYil={listeyeYil}
        duzenleHref={`/izin/${h.id}/duzenle`}
        auditLoglar={auditLoglar}
      />
    )
  }

  let parsed: MalBildirimUrlParsedOk | null = null
  if (linked?.kind === 'mal_bildirimi') {
    parsed = { ok: true, by: 'public_id', public_id: linked.public_id }
  } else {
    parsed = parseSlugAsMalParam(slug)
  }

  if (!parsed) notFound()

  const kayit = await fetchMalBildirimDetayKayit(supabase, parsed)
  if (!kayit) notFound()

  return <MalDetayClient kayit={kayit} />
}
