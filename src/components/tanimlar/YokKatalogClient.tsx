'use client'

import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useState, useTransition } from 'react'

export type YokKatalogSekme = 'universite' | 'birim' | 'program'

export type YokUniSatir = {
  id: number
  yok_id: number
  adi: string
  turu: string | null
  il_adi: string | null
  aktif: boolean
}

export type YokBirimSatir = {
  id: number
  yok_fymk_id: number
  adi: string
  turu: string | null
  il_adi: string | null
  aktif: boolean
  universite_adi: string | null
}

export type YokProgramSatir = {
  id: number
  kilavuz_kodu: number | null
  adi: string
  birim_grup_adi: string | null
  duzey: string | null
  ogrenim_suresi_yil: number | null
  puan_turu: string | null
  ogrenim_dili_adi: string | null
  aktif: boolean
  universite_adi: string | null
  birim_adi: string | null
}

type SyncOzet = {
  id: number
  kaynak: string
  baslangic: string
  bitis: string | null
  universite_sayisi: number | null
  birim_sayisi: number | null
  program_sayisi: number | null
  hata: string | null
} | null

type Props = {
  sekme: YokKatalogSekme
  q: string
  sayfa: number
  sayfaBoyutu: number
  toplam: number
  sayilar: { universite: number; birim: number; program: number }
  sonSync: SyncOzet
  universiteler: YokUniSatir[]
  birimler: YokBirimSatir[]
  programlar: YokProgramSatir[]
}

function fmtTarih(iso: string | null | undefined) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('tr-TR')
  } catch {
    return iso
  }
}

export default function YokKatalogClient({
  sekme,
  q,
  sayfa,
  sayfaBoyutu,
  toplam,
  sayilar,
  sonSync,
  universiteler,
  birimler,
  programlar,
}: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const [arama, setArama] = useState(q)
  const [isPending, startTransition] = useTransition()

  const toplamSayfa = Math.max(1, Math.ceil(toplam / sayfaBoyutu))

  function git(patch: Record<string, string | null>) {
    const next = new URLSearchParams(sp.toString())
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === '') next.delete(k)
      else next.set(k, v)
    }
    startTransition(() => {
      router.push(`${pathname}?${next.toString()}`)
    })
  }

  function araSubmit(e: React.FormEvent) {
    e.preventDefault()
    git({ q: arama.trim() || null, sayfa: '1' })
  }

  const sekmeBtn = (s: YokKatalogSekme, label: string, n: number) => (
    <button
      key={s}
      type="button"
      onClick={() => git({ sekme: s, sayfa: '1' })}
      className={`px-4 py-1.5 text-sm rounded-md transition-colors ${
        sekme === s ? 'bg-white shadow text-slate-800 font-medium' : 'text-slate-500 hover:text-slate-700'
      }`}
    >
      {label} <span className="text-slate-400 tabular-nums">({n.toLocaleString('tr-TR')})</span>
    </button>
  )

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">YÖK Kataloğu</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          YÖK Atlas üniversite / akademik birim / program listesi (öğrenim süresi dahil). Görevde yükselme ve unvan
          değişikliği çalışmalarında altlık olarak kullanılacak.
        </p>
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-700">
        {sonSync ? (
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            <span>
              Son sync: <span className="font-medium tabular-nums">{fmtTarih(sonSync.bitis ?? sonSync.baslangic)}</span>
            </span>
            <span className="tabular-nums">
              {sonSync.universite_sayisi?.toLocaleString('tr-TR') ?? '—'} üni ·{' '}
              {sonSync.birim_sayisi?.toLocaleString('tr-TR') ?? '—'} birim ·{' '}
              {sonSync.program_sayisi?.toLocaleString('tr-TR') ?? '—'} program
            </span>
            {sonSync.hata ? <span className="text-red-600">Hata: {sonSync.hata}</span> : null}
          </div>
        ) : (
          <p>
            Sync kaydı yok. Katalog doldurmak için:{' '}
            <code className="text-xs bg-white border border-slate-200 px-1.5 py-0.5 rounded">npm run yok:katalog-sync</code>
          </p>
        )}
        <p className="text-xs text-slate-500 mt-1">
          DB sayıları: {sayilar.universite.toLocaleString('tr-TR')} / {sayilar.birim.toLocaleString('tr-TR')} /{' '}
          {sayilar.program.toLocaleString('tr-TR')}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex bg-slate-100 rounded-lg p-1 gap-1">
          {sekmeBtn('universite', 'Üniversiteler', sayilar.universite)}
          {sekmeBtn('birim', 'Akademik Birimler', sayilar.birim)}
          {sekmeBtn('program', 'Programlar', sayilar.program)}
        </div>
        <form onSubmit={araSubmit} className="flex gap-2 ml-auto">
          <input
            value={arama}
            onChange={e => setArama(e.target.value)}
            placeholder="Ara…"
            className="w-56 px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <button
            type="submit"
            disabled={isPending}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg hover:bg-slate-700 disabled:opacity-50"
          >
            Ara
          </button>
        </form>
      </div>

      <div className={`bg-white border border-slate-200 rounded-xl overflow-hidden ${isPending ? 'opacity-60' : ''}`}>
        <div className="overflow-x-auto">
          {sekme === 'universite' && (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-left">
                  <th className="px-3 py-2.5 font-semibold text-slate-600">YÖK ID</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-600">Adı</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-600">Tür</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-600">İl</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {universiteler.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-slate-400">Kayıt yok.</td>
                  </tr>
                ) : (
                  universiteler.map(u => (
                    <tr key={u.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2 font-mono text-xs text-slate-500">{u.yok_id}</td>
                      <td className="px-3 py-2 font-medium text-slate-800">{u.adi}</td>
                      <td className="px-3 py-2 text-slate-600">{u.turu ?? '—'}</td>
                      <td className="px-3 py-2 text-slate-600">{u.il_adi ?? '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {sekme === 'birim' && (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-left">
                  <th className="px-3 py-2.5 font-semibold text-slate-600">Üniversite</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-600">Birim</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-600">Tür</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-600">İl</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {birimler.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-slate-400">Kayıt yok.</td>
                  </tr>
                ) : (
                  birimler.map(b => (
                    <tr key={b.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2 text-slate-700">{b.universite_adi ?? '—'}</td>
                      <td className="px-3 py-2 font-medium text-slate-800">{b.adi}</td>
                      <td className="px-3 py-2 text-slate-600">{b.turu ?? '—'}</td>
                      <td className="px-3 py-2 text-slate-600">{b.il_adi ?? '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {sekme === 'program' && (
            <table className="w-full text-sm min-w-[960px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-left">
                  <th className="px-3 py-2.5 font-semibold text-slate-600">Üniversite</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-600">Birim</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-600">Program</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-600">Düzey</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-600 whitespace-nowrap">Süre (yıl)</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-600">Puan</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-600">Dil</th>
                  <th className="px-3 py-2.5 font-semibold text-slate-600">Kılavuz</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {programlar.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-400">Kayıt yok.</td>
                  </tr>
                ) : (
                  programlar.map(p => (
                    <tr key={p.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2 text-slate-700 max-w-[14rem]">{p.universite_adi ?? '—'}</td>
                      <td className="px-3 py-2 text-slate-600 max-w-[12rem]">{p.birim_adi ?? '—'}</td>
                      <td className="px-3 py-2 font-medium text-slate-800">
                        {p.adi}
                        {p.birim_grup_adi && p.birim_grup_adi !== p.adi ? (
                          <span className="block text-[11px] text-slate-400 font-normal">{p.birim_grup_adi}</span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{p.duzey ?? '—'}</td>
                      <td className="px-3 py-2 tabular-nums text-slate-800">{p.ogrenim_suresi_yil ?? '—'}</td>
                      <td className="px-3 py-2 text-slate-600">{p.puan_turu ?? '—'}</td>
                      <td className="px-3 py-2 text-slate-600">{p.ogrenim_dili_adi ?? '—'}</td>
                      <td className="px-3 py-2 font-mono text-xs text-slate-500">{p.kilavuz_kodu ?? '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 text-sm text-slate-600">
          <span className="tabular-nums">
            {toplam.toLocaleString('tr-TR')} kayıt · Sayfa {sayfa} / {toplamSayfa}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={sayfa <= 1 || isPending}
              onClick={() => git({ sayfa: String(sayfa - 1) })}
              className="px-3 py-1.5 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
            >
              Önceki
            </button>
            <button
              type="button"
              disabled={sayfa >= toplamSayfa || isPending}
              onClick={() => git({ sayfa: String(sayfa + 1) })}
              className="px-3 py-1.5 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
            >
              Sonraki
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
