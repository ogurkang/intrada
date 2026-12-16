'use client'

import { useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import type { Tables } from '@/types/database'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import {
  performansImzaAuditDiffSatirlari,
  performansImzaAuditDegerGoster,
} from '@/lib/performans-imza-audit'
import { performansAmirImzaYukle } from '@/app/(dashboard)/performans/actions'
import PerformansEk5FormIcerik from '@/components/performans/PerformansEk5FormIcerik'
import {
  performansEk5TaslakVeri,
  type Ek5TaslakKriter,
} from '@/lib/performans-ek5-taslak'
import { performansEk5Yazdir } from '@/lib/performans-ek5-print'

export type PerformansAmirImzaSatir = {
  sicil_no: string
  ad_soyad: string
  unvan: string | null
  roller: ('1. amir' | '2. amir')[]
  imza_url: string | null
  dosya_adi: string | null
  updated_at: string | null
}

export default function PerformansImzalarClient({
  amirler,
  isAdmin,
  auditLoglarBySicil,
  taslakKriterler,
}: {
  amirler: PerformansAmirImzaSatir[]
  isAdmin: boolean
  auditLoglarBySicil: Record<string, Tables<'personel_audit_log'>[]>
  taslakKriterler: Ek5TaslakKriter[]
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [hata, setHata] = useState<string | null>(null)
  const [mesaj, setMesaj] = useState<string | null>(null)
  const [gecmisSicil, setGecmisSicil] = useState<string | null>(null)
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({})

  const varsayilanAmir1 =
    amirler.find(a => a.roller.includes('1. amir') && a.imza_url)?.sicil_no ??
    amirler.find(a => a.roller.includes('1. amir'))?.sicil_no ??
    amirler[0]?.sicil_no ??
    ''
  const varsayilanAmir2 =
    amirler.find(a => a.roller.includes('2. amir') && a.imza_url && a.sicil_no !== varsayilanAmir1)
      ?.sicil_no ??
    amirler.find(a => a.roller.includes('2. amir') && a.sicil_no !== varsayilanAmir1)?.sicil_no ??
    ''

  const [taslakAmir1, setTaslakAmir1] = useState(varsayilanAmir1)
  const [taslakAmir2, setTaslakAmir2] = useState(varsayilanAmir2)

  const taslakVeri = useMemo(() => {
    const a1 = amirler.find(a => a.sicil_no === taslakAmir1) ?? null
    const a2 = amirler.find(a => a.sicil_no === taslakAmir2) ?? null
    return performansEk5TaslakVeri({
      kriterler: taslakKriterler,
      amir1: a1
        ? {
            sicil_no: a1.sicil_no,
            ad_soyad: a1.ad_soyad,
            unvan: a1.unvan,
            imza_url: a1.imza_url,
          }
        : null,
      amir2: a2
        ? {
            sicil_no: a2.sicil_no,
            ad_soyad: a2.ad_soyad,
            unvan: a2.unvan,
            imza_url: a2.imza_url,
          }
        : null,
    })
  }, [amirler, taslakAmir1, taslakAmir2, taslakKriterler])

  function yukle(sicil: string) {
    const input = fileRefs.current[sicil]
    const file = input?.files?.[0]
    if (!file) {
      setHata('Lütfen bir görsel dosyası seçin (PNG, JPEG veya WebP).')
      return
    }
    setHata(null)
    setMesaj(null)
    const fd = new FormData()
    fd.set('sicil_no', sicil)
    fd.set('file', file)
    start(async () => {
      const r = await performansAmirImzaYukle(fd)
      if (r.hata) setHata(r.hata)
      else {
        setMesaj(`${sicil} imzası kaydedildi.`)
        if (input) input.value = ''
        router.refresh()
      }
    })
  }

  const gecmisAmir = gecmisSicil ? amirler.find(a => a.sicil_no === gecmisSicil) : null

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/performans/tanimlar"
          className="text-sm text-slate-500 hover:text-slate-700 inline-flex items-center gap-1 mb-2"
        >
          ← Tanımlar
        </Link>
        <h1 className="text-2xl font-bold text-slate-800">Amir İmzaları</h1>
        <p className="text-sm text-slate-600 mt-1">
          1. ve 2. amir personellerin Ek-5 formlarında kullanılacak imza görselleri. Yükleme ve
          değiştirme işlemleri log kaydına alınır.
        </p>
      </div>

      {(hata || mesaj) && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            hata
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {hata ?? mesaj}
        </div>
      )}

      <section className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">Ek-5 taslak önizleme</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Yüklediğiniz imzaların formda nasıl görüneceğini örnek veriyle kontrol edin. Gerçek
              değerlendirme değildir.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const root = document.getElementById('performans-ek5-taslak')
              if (root) performansEk5Yazdir(root)
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50"
          >
            Yazdır
          </button>
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="text-sm">
            <span className="block text-xs text-slate-500 mb-1">1. Amir</span>
            <select
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm min-w-[200px]"
              value={taslakAmir1}
              onChange={e => setTaslakAmir1(e.target.value)}
            >
              <option value="">— Seçin —</option>
              {amirler.map(a => (
                <option key={a.sicil_no} value={a.sicil_no}>
                  {a.ad_soyad} ({a.sicil_no})
                  {a.imza_url ? '' : ' · imza yok'}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="block text-xs text-slate-500 mb-1">2. Amir</span>
            <select
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm min-w-[200px]"
              value={taslakAmir2}
              onChange={e => setTaslakAmir2(e.target.value)}
            >
              <option value="">— Yok (tek amir) —</option>
              {amirler.map(a => (
                <option key={a.sicil_no} value={a.sicil_no}>
                  {a.ad_soyad} ({a.sicil_no})
                  {a.imza_url ? '' : ' · imza yok'}
                </option>
              ))}
            </select>
          </label>
        </div>
        {taslakKriterler.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            Aktif kriter bulunamadı. Önce Tanımlar → Kriterler ekranından kriter ekleyin.
          </p>
        ) : (
          <div className="rounded-lg border border-dashed border-amber-300 bg-white p-3 overflow-x-auto">
            <PerformansEk5FormIcerik
              veri={taslakVeri}
              rootId="performans-ek5-taslak"
              taslakEtiket
            />
          </div>
        )}
      </section>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="px-4 py-3">Sicil</th>
              <th className="px-4 py-3">Ad Soyad</th>
              <th className="px-4 py-3">Ünvan</th>
              <th className="px-4 py-3">Rol</th>
              <th className="px-4 py-3">İmza</th>
              {isAdmin && <th className="px-4 py-3">Yükle / Değiştir</th>}
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {amirler.length === 0 ? (
              <tr>
                <td colSpan={isAdmin ? 7 : 6} className="px-4 py-10 text-center text-slate-400">
                  Henüz değerlendirme kaydında amir atanmamış.
                </td>
              </tr>
            ) : (
              amirler.map(a => (
                <tr key={a.sicil_no} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-mono text-xs">{a.sicil_no}</td>
                  <td className="px-4 py-3">{a.ad_soyad}</td>
                  <td className="px-4 py-3 text-slate-600">{a.unvan ?? '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {a.roller.map(r => (
                        <span
                          key={r}
                          className="text-xs px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {a.imza_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={a.imza_url}
                        alt={`${a.ad_soyad} imzası`}
                        className="h-10 max-w-[120px] object-contain"
                      />
                    ) : (
                      <span className="text-slate-400 text-xs">Yüklenmedi</span>
                    )}
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <input
                          ref={el => {
                            fileRefs.current[a.sicil_no] = el
                          }}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="text-xs max-w-[160px]"
                          disabled={pending}
                        />
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => yukle(a.sicil_no)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs hover:bg-slate-50 disabled:opacity-50"
                        >
                          {a.imza_url ? 'Değiştir' : 'Yükle'}
                        </button>
                      </div>
                    </td>
                  )}
                  <td className="px-4 py-3 text-right">
                    {(auditLoglarBySicil[a.sicil_no]?.length ?? 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => setGecmisSicil(a.sicil_no)}
                        className="text-xs text-sky-700 hover:underline"
                        title="İmza geçmişi"
                      >
                        Geçmiş ({auditLoglarBySicil[a.sicil_no]?.length})
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <AuditGecmisPanel
        acik={gecmisSicil != null}
        onKapat={() => setGecmisSicil(null)}
        baslik={`İmza Geçmişi — ${gecmisAmir?.ad_soyad ?? gecmisSicil ?? ''}`}
        aciklama="İmza yükleme ve değiştirme kayıtları."
        auditLoglar={gecmisSicil ? auditLoglarBySicil[gecmisSicil] ?? [] : []}
        diffSatirlari={performansImzaAuditDiffSatirlari}
        degerGoster={performansImzaAuditDegerGoster}
      />
    </div>
  )
}
