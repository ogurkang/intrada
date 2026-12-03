'use client'

import Link from 'next/link'

type Props = {
  aktifSayisi: number
  pasifSayisi: number
}

const RENKLER = [
  'bg-teal-50 border-teal-200 text-teal-800',
  'bg-slate-50 border-slate-200 text-slate-800',
  'bg-blue-50 border-blue-200 text-blue-800',
  'bg-orange-50 border-orange-200 text-orange-800',
  'bg-violet-50 border-violet-200 text-violet-800',
  'bg-amber-50 border-amber-200 text-amber-800',
  'bg-rose-50 border-rose-200 text-rose-800',
] as const

type Kart = {
  baslik: string
  deger: number | string
  alt?: string
  href?: string
  renk: string
}

function KpiKart({ baslik, deger, alt, renk, href }: Kart) {
  const icerik = (
    <div className={`rounded-xl border p-5 h-full ${renk} transition-shadow hover:shadow-md`}>
      <p className="text-xs font-semibold uppercase tracking-widest opacity-70 mb-2">{baslik}</p>
      <p className="text-4xl font-bold leading-none mb-1">{deger}</p>
      {alt ? <p className="text-xs opacity-60 mt-1">{alt}</p> : null}
    </div>
  )
  if (!href) return icerik
  return (
    <Link href={href} className="block h-full">
      {icerik}
    </Link>
  )
}

/** ADABEL yöneticisi ana sayfası — admin düzeninde 7 widget; şimdilik aktif/pasif sayıları. */
export default function AdabelAnaSayfa({ aktifSayisi, pasifSayisi }: Props) {
  const toplam = aktifSayisi + pasifSayisi
  const kartlar: Kart[] = [
    {
      baslik: 'Aktif Personel',
      deger: aktifSayisi,
      alt: 'ayrılmamış ADABEL',
      renk: RENKLER[0],
      href: '/firma-calisanlar',
    },
    {
      baslik: 'Pasif Personel',
      deger: pasifSayisi,
      alt: 'ayrılmış ADABEL',
      renk: RENKLER[1],
      href: '/firma-calisanlar',
    },
    {
      baslik: 'Toplam Personel',
      deger: toplam,
      alt: 'aktif + pasif',
      renk: RENKLER[2],
      href: '/firma-calisanlar',
    },
    { baslik: '—', deger: '—', renk: RENKLER[3] },
    { baslik: '—', deger: '—', renk: RENKLER[4] },
    { baslik: '—', deger: '—', renk: RENKLER[5] },
    { baslik: '—', deger: '—', renk: RENKLER[6] },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Genel Bakış</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          {new Date().toLocaleDateString('tr-TR', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </p>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-500 mb-3">
          ADABEL personeli
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-4">
          {kartlar.map((k, i) => (
            <KpiKart key={`${k.baslik}-${i}`} {...k} />
          ))}
        </div>
      </div>
    </div>
  )
}
