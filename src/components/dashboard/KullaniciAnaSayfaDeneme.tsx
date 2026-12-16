'use client'

import Link from 'next/link'
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import {
  MENU_YETKILENDIRME_TABLO_MODULLERI,
  menuModulAcik,
  type MenuModulKey,
} from '@/lib/menu-yetki'

type MenuIzin = Record<string, boolean | undefined>

type IzinOzet = {
  toplam: number
  kalan: number
  kullanilan: number
  yil: number
}

type OrganizasyonOzet = {
  mudurluk: string
  unvan: string
  gorevYeri: string
}

type OrgZincirSatir = {
  baslik: string
  alt: string
  tur: string
  kendisi: boolean
}

type EgitimOzet = {
  ayAdi: string
  toplam: number
  tamamlanan: number
  liste: { adi: string; tamam: boolean }[]
}

const AYLAR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
] as const

const GUNLER = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'] as const

const MODUL_IKON: Record<MenuModulKey, string> = {
  personel:
    'M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z',
  adabelYonetimi:
    'M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21',
  rapor:
    'M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z',
  terfi:
    'M4.26 10.147a60.436 60.436 0 00-.491 6.347A48.627 48.627 0 0112 20.904a48.627 48.627 0 018.232-4.41 60.46 60.46 0 00-.491-6.347m-15.482 0a50.57 50.57 0 00-2.658-.813A59.905 59.905 0 0112 3.493a59.902 59.902 0 0110.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.697 50.697 0 0112 13.489a50.702 50.702 0 017.74-3.342',
  izin: 'M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5',
  bildirim:
    'M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0',
  kesintiler:
    'M9 14.25l6-6m4.5-3.493V21.75l-3.75-1.5-3.75 1.5-3.75-1.5-3.75 1.5V4.757c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0c1.1.128 1.907 1.077 1.907 2.185z',
  hesaplamaYonetimi:
    'M15.75 15.75V18m-7.5-6.75h.008v.008H8.25v-.008zm0 2.25h.008v.008H8.25V15.75zm0 2.25h.008v.008H8.25v-.008zm0 2.25h.008v.008H8.25V18zm2.498-6.75h.007v.008h-.007v-.008zm0 2.25h.007v.008h-.007V15.75zm0 2.25h.007v.008h-.007v-.008zm0 2.25h.007v.008h-.007V18zm2.504-6.75h.008v.008h-.008v-.008zm0 2.25h.008v.008h-.008V15.75zm0 2.25h.008v.008h-.008v-.008zm0 2.25h.008v.008h-.008V18zm2.498-6.75h.008v.008h-.008v-.008zm0 2.25h.008v.008h-.008V15.75zm0 2.25h.008v.008h-.008v-.008zM8.25 6h7.5v2.25h-7.5V6zM12 2.25c-1.892 0-3.758.11-5.593.322C5.307 2.7 4.5 3.65 4.5 4.757V19.5a2.25 2.25 0 002.25 2.25h10.5a2.25 2.25 0 002.25-2.25V4.757c0-1.108-.806-2.057-1.907-2.185A48.507 48.507 0 0012 2.25z',
  egitim:
    'M4.26 10.147a60.436 60.436 0 00-.491 6.347A48.627 48.627 0 0112 20.904a48.627 48.627 0 018.232-4.41 60.46 60.46 0 00-.491-6.347m-15.482 0a50.57 50.57 0 00-2.658-.813A59.905 59.905 0 0112 3.493a59.902 59.902 0 0110.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.697 50.697 0 0112 13.489a50.702 50.702 0 017.74-3.342',
  performansYonetimi:
    'M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z',
  iletisimYonetimi:
    'M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z',
  stratejikYonetim:
    'M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5',
  yerelBilgi:
    'M9 6.75V15m6-6v8.25m.503 3.498l4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 00-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0z',
  isgYonetimi:
    'M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z',
  denetimYonetimi:
    'M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z',
  kysYonetimi: 'M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  icKontrolYonetimi:
    'M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z',
  yetkilendirme:
    'M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z',
  hayaletProfil:
    'M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z',
  tanimlar:
    'M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.174.1.347.218.652.218.26-.002.52-.04.78-.08.369-.058.767.1 1.008.43l.941 1.27c.34.46.245 1.093-.197 1.39l-1.156.78c-.298.201-.48.54-.48.905v.05c0 .365.182.704.48.905l1.156.78c.442.297.537.93.197 1.39l-.941 1.27c-.241.33-.639.488-1.008.43-.26-.04-.52-.078-.78-.08-.305 0-.478.118-.652.218-.332.184-.582.496-.645.87l-.213 1.281c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.063-.374-.313-.686-.645-.87a1.887 1.887 0 00-.652-.218 2.88 2.88 0 01-.78.08c-.369.058-.767-.1-1.008-.43l-.941-1.27a1.125 1.125 0 01.197-1.39l1.156-.78c.298-.201.48-.54.48-.905v-.05c0-.365-.182-.704-.48-.905l-1.156-.78a1.125 1.125 0 01-.197-1.39l.941-1.27c.241-.33.639-.488 1.008-.43.26.04.52.078.78.08.305 0 .478-.118.652-.218.332-.184.582-.496.645-.87l.213-1.281zM15 12a3 3 0 11-6 0 3 3 0 016 0z',
  link: 'M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244',
}

function Ikon({ d, className = 'h-5 w-5' }: { d: string; className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  )
}

function modulHref(key: MenuModulKey, pathPrefixes: string[]): string {
  if (key === 'terfi') return '/terfi'
  return pathPrefixes[0] || '/'
}

/** Soft card — referans düzeni, sakin yüzey */
function Kart({
  children,
  className = '',
  style,
}: {
  children: ReactNode
  className?: string
  style?: CSSProperties
}) {
  return (
    <div
      className={`border border-slate-200/80 bg-white shadow-[0_8px_28px_rgba(15,23,42,0.06)] ${className}`}
      style={{ borderRadius: 28, ...style }}
    >
      {children}
    </div>
  )
}

function IzinHalka({ izin }: { izin: IzinOzet }) {
  const toplam = Math.max(izin.toplam, 1)
  const kalan = Math.max(0, izin.kalan)
  const oran = Math.min(1, kalan / toplam)
  const r = 54
  const c = 2 * Math.PI * r
  const dolu = c * oran
  const bos = c - dolu

  return (
    <Kart className="flex h-full min-h-[320px] w-full flex-col items-center justify-center p-5">
      <p
        className="mb-2 font-semibold uppercase tracking-[0.14em] text-slate-400"
        style={{ fontSize: 13 }}
      >
        Yıllık izin · {izin.yil}
      </p>
      <div className="relative h-[188px] w-[188px]">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" aria-hidden>
          <circle cx="70" cy="70" r={r} fill="none" stroke="#E2E8F0" strokeWidth="14" />
          <circle
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke="#0F766E"
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={`${dolu} ${bos}`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="font-bold leading-none tabular-nums tracking-tight text-slate-800"
            style={{ fontSize: 72 }}
          >
            {kalan}
          </span>
          <span className="mt-2 font-semibold text-slate-600" style={{ fontSize: 18 }}>
            gün kaldı
          </span>
        </div>
      </div>
      <div
        className="mt-4 flex w-full max-w-[220px] justify-between text-slate-500"
        style={{ fontSize: 14 }}
      >
        <span>
          Toplam <strong className="text-slate-700">{izin.toplam}</strong>
        </span>
        <span>
          Kullanılan <strong className="text-slate-700">{izin.kullanilan}</strong>
        </span>
      </div>
    </Kart>
  )
}

function TakvimWidget() {
  const bugun = useMemo(() => new Date(), [])
  const [gorunen, setGorunen] = useState(() => new Date(bugun.getFullYear(), bugun.getMonth(), 1))
  const yil = gorunen.getFullYear()
  const ay = gorunen.getMonth()

  const gunler = useMemo(() => {
    const ilk = new Date(yil, ay, 1)
    const baslangicOffset = (ilk.getDay() + 6) % 7
    const ayGunSayisi = new Date(yil, ay + 1, 0).getDate()
    const hucreler: { gun: number; buAy: boolean; tarih: Date }[] = []
    const oncekiAyGun = new Date(yil, ay, 0).getDate()
    for (let i = baslangicOffset - 1; i >= 0; i--) {
      const g = oncekiAyGun - i
      hucreler.push({ gun: g, buAy: false, tarih: new Date(yil, ay - 1, g) })
    }
    for (let g = 1; g <= ayGunSayisi; g++) {
      hucreler.push({ gun: g, buAy: true, tarih: new Date(yil, ay, g) })
    }
    let sonraki = 1
    while (hucreler.length % 7 !== 0) {
      hucreler.push({ gun: sonraki, buAy: false, tarih: new Date(yil, ay + 1, sonraki) })
      sonraki += 1
    }
    return hucreler
  }, [yil, ay])

  const bugunMu = (t: Date) =>
    t.getFullYear() === bugun.getFullYear() &&
    t.getMonth() === bugun.getMonth() &&
    t.getDate() === bugun.getDate()

  return (
    <div
      className="flex h-full min-h-[320px] w-full flex-col p-5 text-white shadow-[0_10px_32px_rgba(15,118,110,0.22)]"
      style={{
        borderRadius: 28,
        background: 'linear-gradient(160deg, #0F766E 0%, #115E59 48%, #134E4A 100%)',
      }}
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold tracking-[0.06em] uppercase" style={{ fontSize: 23 }}>
          {AYLAR[ay]} <span className="font-normal opacity-70">{yil}</span>
        </h2>
        <div className="flex gap-1">
          <button
            type="button"
            aria-label="Önceki ay"
            onClick={() => setGorunen(new Date(yil, ay - 1, 1))}
            className="px-2.5 py-1 text-white/80 hover:bg-white/10"
            style={{ borderRadius: 12, fontSize: 22 }}
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Sonraki ay"
            onClick={() => setGorunen(new Date(yil, ay + 1, 1))}
            className="px-2.5 py-1 text-white/80 hover:bg-white/10"
            style={{ borderRadius: 12, fontSize: 22 }}
          >
            ›
          </button>
        </div>
      </div>

      <div className="mb-1.5 grid grid-cols-7 gap-1">
        {GUNLER.map(g => (
          <div
            key={g}
            className="py-1 text-center font-semibold uppercase tracking-wide text-white/65"
            style={{ fontSize: 16 }}
          >
            {g}
          </div>
        ))}
      </div>

      <div className="grid flex-1 grid-cols-7 content-start gap-1">
        {gunler.map((h, i) => {
          const bugunIsaret = h.buAy && bugunMu(h.tarih)
          return (
            <div
              key={`${h.tarih.toISOString()}-${i}`}
              className="flex aspect-square items-center justify-center font-medium"
              style={{
                borderRadius: 12,
                fontSize: 20,
                ...(bugunIsaret
                  ? { background: '#fff', color: '#134E4A', fontWeight: 700 }
                  : { color: h.buAy ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.28)' }),
              }}
              aria-current={bugunIsaret ? 'date' : undefined}
            >
              {h.gun}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function OrganizasyonWidget({
  org,
  zincir,
}: {
  org: OrganizasyonOzet
  zincir: OrgZincirSatir[]
}) {
  const satirlar =
    zincir.length > 0
      ? zincir
      : [
          { baslik: org.mudurluk, alt: org.unvan, tur: 'Müdürlük', kendisi: false },
          { baslik: 'Siz', alt: org.unvan, tur: 'Personel', kendisi: true },
        ]

  return (
    <Kart className="flex h-full min-h-[280px] w-full flex-col p-5">
      <p className="mb-3 font-semibold uppercase tracking-[0.12em] text-slate-400" style={{ fontSize: 13 }}>
        Organizasyondaki yeriniz
      </p>
      <div className="flex flex-1 flex-col items-center justify-center">
        {satirlar.map((s, i) => (
          <div key={`${s.baslik}-${i}`} className="flex w-full flex-col items-center">
            {i > 0 ? (
              <div className="flex flex-col items-center" aria-hidden>
                <div style={{ width: 2, height: 10, background: '#99F6E4' }} />
                <div
                  style={{
                    width: 0,
                    height: 0,
                    borderLeft: '5px solid transparent',
                    borderRight: '5px solid transparent',
                    borderTop: '6px solid #5EEAD4',
                  }}
                />
              </div>
            ) : null}
            <div
              className="w-full text-center"
              style={{
                borderRadius: s.kendisi ? 20 : 16,
                padding: s.kendisi ? '14px 14px' : '8px 12px',
                border: s.kendisi ? '2px solid #0F766E' : '1px solid #E2E8F0',
                background: s.kendisi
                  ? 'linear-gradient(160deg, #0F766E 0%, #0D9488 100%)'
                  : '#F8FAFC',
                boxShadow: s.kendisi ? '0 10px 28px rgba(15,118,110,0.22)' : 'none',
                transform: s.kendisi ? 'scale(1.04)' : undefined,
              }}
            >
              <p
                style={{
                  fontSize: s.kendisi ? 12 : 11,
                  fontWeight: 600,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: s.kendisi ? 'rgba(255,255,255,0.7)' : '#94A3B8',
                }}
              >
                {s.tur}
              </p>
              <p
                style={{
                  marginTop: 2,
                  fontSize: s.kendisi ? 18 : 14,
                  fontWeight: 700,
                  color: s.kendisi ? '#F7F1E8' : '#1E293B',
                  lineHeight: 1.25,
                }}
              >
                {s.baslik}
              </p>
              {s.alt ? (
                <p
                  style={{
                    marginTop: 2,
                    fontSize: s.kendisi ? 14 : 12,
                    color: s.kendisi ? 'rgba(255,255,255,0.85)' : '#64748B',
                  }}
                >
                  {s.alt}
                </p>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </Kart>
  )
}

function EgitimWidget({ egitim }: { egitim: EgitimOzet }) {
  const oran =
    egitim.toplam > 0 ? Math.round((egitim.tamamlanan / egitim.toplam) * 100) : 0
  return (
    <Kart className="flex h-full min-h-[280px] w-full flex-col p-5">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold uppercase tracking-[0.12em] text-slate-400" style={{ fontSize: 13 }}>
            Bu ayın eğitimleri
          </p>
          <p className="mt-0.5 font-semibold capitalize text-slate-800" style={{ fontSize: 17 }}>
            {egitim.ayAdi}
          </p>
        </div>
        <div className="text-right">
          <p className="font-bold tabular-nums text-teal-800" style={{ fontSize: 28 }}>
            %{oran}
          </p>
          <p className="text-slate-500" style={{ fontSize: 12 }}>
            tamamlandı
          </p>
        </div>
      </div>
      <div className="mb-3 h-2.5 overflow-hidden bg-slate-100" style={{ borderRadius: 999 }}>
        <div
          className="h-full bg-teal-700"
          style={{ width: `${oran}%`, borderRadius: 999 }}
        />
      </div>
      <ul className="flex flex-1 flex-col gap-2 overflow-y-auto">
        {egitim.liste.map(e => (
          <li
            key={e.adi}
            className="flex items-center gap-2 text-slate-700"
            style={{ fontSize: 14 }}
          >
            <span
              className="flex h-5 w-5 shrink-0 items-center justify-center text-[11px] font-bold"
              style={{
                borderRadius: 999,
                background: e.tamam ? '#0F766E' : '#E2E8F0',
                color: e.tamam ? '#fff' : '#64748B',
              }}
            >
              {e.tamam ? '✓' : '·'}
            </span>
            <span className={e.tamam ? 'text-slate-500 line-through' : 'font-medium'}>{e.adi}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-slate-500" style={{ fontSize: 13 }}>
        {egitim.tamamlanan}/{egitim.toplam} eğitim
      </p>
    </Kart>
  )
}

function AdapazariWidget() {
  return (
    <Kart className="flex h-full min-h-[280px] w-full flex-col justify-between p-5">
      <div>
        <p className="font-semibold uppercase tracking-[0.12em] text-slate-400" style={{ fontSize: 13 }}>
          Adapazarı
        </p>
        <p className="mt-2 font-semibold text-slate-800" style={{ fontSize: 20 }}>
          Sakarya’nın kalbi
        </p>
        <p className="mt-2 leading-relaxed text-slate-600" style={{ fontSize: 15 }}>
          Adapazarı; tarım, sanayi ve lojistiğin buluştuğu Sakarya’nın merkez ilçesidir. Kurumsal
          hizmetlerimiz bu kentin ritmine göre planlanır.
        </p>
      </div>
      <div
        className="mt-4 border border-teal-100 bg-teal-50/80 px-3.5 py-3"
        style={{ borderRadius: 18 }}
      >
        <p className="font-medium text-teal-900" style={{ fontSize: 14 }}>
          Bugün: sakin bir hizmet günü — vatandaş odaklı süreçler öncelikli.
        </p>
      </div>
    </Kart>
  )
}

/** Local deneme: /1 */
export default function KullaniciAnaSayfaDeneme({
  sicilNo = '000',
  menuIzinleri = {},
  tumModuller = false,
  karsilamaAd,
  izinOzet = { toplam: 20, kalan: 12, kullanilan: 8, yil: new Date().getFullYear() },
  organizasyon = { mudurluk: '—', unvan: '—', gorevYeri: '—' },
  orgZincir = [],
  egitimOzet = {
    ayAdi: 'Aralık',
    toplam: 4,
    tamamlanan: 1,
    liste: [
      { adi: 'İş sağlığı ve güvenliği', tamam: true },
      { adi: 'Kişisel verilerin korunması', tamam: false },
      { adi: 'Yangın ve tahliye', tamam: false },
      { adi: 'Etik ve kamu görevlisi', tamam: false },
    ],
  },
}: {
  sicilNo?: string
  menuIzinleri?: MenuIzin
  tumModuller?: boolean
  karsilamaAd?: string | null
  izinOzet?: IzinOzet
  organizasyon?: OrganizasyonOzet
  orgZincir?: OrgZincirSatir[]
  egitimOzet?: EgitimOzet
}) {
  const [arama, setArama] = useState('')

  const kartlar = useMemo(() => {
    const list: { key: string; baslik: string; href: string; ikon: string }[] = []

    list.push({
      key: 'personel-kartim',
      baslik: 'Personel Kartım',
      href: `/personel/${encodeURIComponent(sicilNo.trim() || '000')}`,
      ikon: MODUL_IKON.personel,
    })

    for (const m of MENU_YETKILENDIRME_TABLO_MODULLERI) {
      if (m.key === 'hayaletProfil') continue
      if (!tumModuller && !menuModulAcik(m.key, menuIzinleri)) continue
      list.push({
        key: m.key,
        baslik: m.labelKisa,
        href: modulHref(m.key, m.pathPrefixes),
        ikon: MODUL_IKON[m.key],
      })
    }
    return list
  }, [sicilNo, menuIzinleri, tumModuller])

  const q = arama.trim().toLocaleLowerCase('tr-TR')
  const filtreli = !q
    ? kartlar
    : kartlar.filter(k => k.baslik.toLocaleLowerCase('tr-TR').includes(q))

  const ad = (karsilamaAd || '').trim()
  const bugunMetin = new Date().toLocaleDateString('tr-TR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  return (
    <div className="relative -m-6 min-h-[calc(100vh-5.5rem)] overflow-hidden bg-[#EEF1F4]">
      <style>{`
        .deneme-alti-widget {
          display: grid !important;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 1rem;
          align-items: stretch;
        }
        @media (max-width: 1100px) {
          .deneme-alti-widget {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 700px) {
          .deneme-alti-widget {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
      {/* Login flu — alta doğru silik, abartısız */}
      <div className="pointer-events-none absolute inset-0 z-0" aria-hidden>
        <div
          className="absolute inset-x-0 top-0 h-[42%]"
          style={{
            backgroundImage: "url('/branding/login-arka-plan.jpg')",
            backgroundSize: 'cover',
            backgroundPosition: 'center top',
            filter: 'blur(10px)',
            opacity: 0.28,
            WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 35%, transparent 100%)',
            maskImage: 'linear-gradient(to bottom, #000 0%, #000 35%, transparent 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to bottom, rgba(238,241,244,0.55) 0%, rgba(238,241,244,0.88) 38%, #EEF1F4 70%)',
          }}
        />
      </div>

      <div className="relative z-10 space-y-5 px-5 py-5 sm:px-6 sm:py-6">
        {/* Üst: karşılama + arama */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium capitalize text-slate-500">{bugunMetin}</p>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-800 sm:text-2xl">
              {ad ? `Merhaba, ${ad.split(' ')[0]}` : 'Merhaba'}
            </h1>
          </div>
          <label className="relative w-full sm:max-w-xs">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
              </svg>
            </span>
            <input
              type="search"
              value={arama}
              onChange={e => setArama(e.target.value)}
              placeholder="Modül ara…"
              className="w-full rounded-full border border-slate-200 bg-white py-2.5 pl-9 pr-4 text-sm text-slate-800 shadow-sm placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              style={{ backgroundColor: '#fff', color: '#0f172a' }}
            />
          </label>
        </div>

        {/* 6 widget · 2×3: izin | modüller | takvim / organizasyon | eğitim | Adapazarı */}
        <div className="deneme-alti-widget">
          <IzinHalka izin={izinOzet} />

          <div
            className="flex min-h-[300px] flex-col p-5 shadow-[0_12px_36px_rgba(15,118,110,0.18)]"
            style={{
              borderRadius: 28,
              background: 'linear-gradient(160deg, #0F766E 0%, #0D9488 55%, #14B8A6 100%)',
            }}
          >
            <div className="mb-4 flex items-center justify-between px-0.5">
              <p className="font-semibold tracking-tight text-white" style={{ fontSize: 18 }}>
                Modüller
              </p>
              <p className="text-white/70" style={{ fontSize: 14 }}>
                {filtreli.length} kısayol
              </p>
            </div>

            {filtreli.length === 0 ? (
              <div
                className="flex flex-1 items-center justify-center bg-white/15 px-4 py-8 text-center text-white/85"
                style={{ borderRadius: 22, fontSize: 16 }}
              >
                Eşleşen modül yok.
              </div>
            ) : (
              <ul className="flex flex-1 flex-col gap-4 overflow-y-auto pr-0.5">
                {filtreli.map(k => (
                  <li key={k.key}>
                    <Link
                      href={k.href}
                      className="flex w-full items-center gap-3 bg-white px-4 py-4 text-slate-800 shadow-md transition hover:bg-slate-50 hover:shadow-lg"
                      style={{ borderRadius: 22 }}
                    >
                      <span
                        className="flex h-12 w-12 shrink-0 items-center justify-center bg-teal-50 text-teal-800"
                        style={{ borderRadius: 16 }}
                      >
                        <Ikon d={k.ikon} className="h-6 w-6" />
                      </span>
                      <span className="font-semibold" style={{ fontSize: 17 }}>
                        {k.baslik}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <TakvimWidget />
          <OrganizasyonWidget org={organizasyon} zincir={orgZincir} />
          <EgitimWidget egitim={egitimOzet} />
          <AdapazariWidget />
        </div>
      </div>
    </div>
  )
}
