'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { createClient } from '@/lib/supabase/client'
import { disDenetciSentetikEmailMi } from '@/lib/kullanici-adi'
import {
  anaSayfaGorunumKaydet,
  type AnaSayfaGorunum,
} from '@/app/(dashboard)/hesap/ana-sayfa-gorunum/actions'

interface HeaderProps {
  userEmail?: string
  onMenuClick?: () => void
  /** Kullanıcı rolü: üst şeritte "Sayın …, Hoşgeldiniz." */
  kullaniciKarsilamaAd?: string | null
  /** Ana sayfa görünüm tercihi */
  anaSayfaGorunum?: AnaSayfaGorunum
  /** Yalnızca kullanıcı rolünde Detaylı/Özet anahtarı (Adabel hariç) */
  gorunumSecimiAcik?: boolean
}

export default function Header({
  userEmail,
  onMenuClick,
  kullaniciKarsilamaAd,
  anaSayfaGorunum = 'detayli',
  gorunumSecimiAcik = false,
}: HeaderProps) {
  const router = useRouter()
  const [cikisYapiliyor, setCikisYapiliyor] = useState(false)
  const [gorunum, setGorunum] = useState<AnaSayfaGorunum>(anaSayfaGorunum)
  const [pending, startTransition] = useTransition()
  useEffect(() => {
    setGorunum(anaSayfaGorunum)
  }, [anaSayfaGorunum])
  const sagKimlik = disDenetciSentetikEmailMi(userEmail)
    ? kullaniciKarsilamaAd?.trim() || null
    : userEmail

  async function handleSignOut() {
    if (cikisYapiliyor) return
    setCikisYapiliyor(true)
    try {
      const supabase = createClient()
      await supabase.auth.signOut({ scope: 'local' })
    } catch {
      /* yine login'e git */
    }
    window.location.assign('/login')
  }

  function gorunumDegistir(yeni: AnaSayfaGorunum) {
    if (yeni === gorunum || pending) return
    const onceki = gorunum
    setGorunum(yeni)
    startTransition(async () => {
      const sonuc = await anaSayfaGorunumKaydet(yeni)
      if (!sonuc.ok) {
        setGorunum(onceki)
        return
      }
      router.refresh()
      if (typeof window !== 'undefined' && window.location.pathname === '/') {
        /* ana sayfa zaten refresh ile güncellenir */
      } else {
        router.push('/')
      }
    })
  }

  const ozetAktif = gorunum === 'ozet'

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="grid grid-cols-1 items-center gap-3 px-4 py-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-6 lg:py-2.5">
        {/* Sol: menü + karşılama */}
        <div className="flex min-w-0 items-center gap-2 justify-self-start">
          {onMenuClick && (
            <button
              type="button"
              onClick={onMenuClick}
              className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-800 lg:hidden"
              aria-label="Menüyü aç/kapat"
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          )}
          {kullaniciKarsilamaAd ? (
            <p className="min-w-0 text-left text-sm leading-snug text-slate-700">
              <span className="text-slate-500">Sayın </span>
              <span className="font-semibold text-slate-900">{kullaniciKarsilamaAd}</span>
              <span className="text-slate-500">, Hoşgeldiniz.</span>
            </p>
          ) : null}
        </div>

        {/* Orta: şifre değiştir + görünüm anahtarı */}
        <div className="flex flex-col items-center justify-self-center gap-2 lg:px-4">
          <Link
            href="/hesap/sifre"
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-sm transition-colors hover:bg-slate-50"
          >
            Şifre değiştir
          </Link>

          {gorunumSecimiAcik ? (
            <div
              className="inline-flex items-center gap-2"
              role="group"
              aria-label="Ana sayfa görünümü"
            >
              <span
                className="text-xs font-medium"
                style={{ color: !ozetAktif ? '#0f172a' : '#94a3b8' }}
              >
                Detaylı
              </span>
              <button
                type="button"
                disabled={pending}
                onClick={() => gorunumDegistir(ozetAktif ? 'detayli' : 'ozet')}
                aria-pressed={ozetAktif}
                aria-label={ozetAktif ? 'Özet görünüm açık' : 'Detaylı görünüm açık'}
                style={{
                  position: 'relative',
                  flexShrink: 0,
                  width: 44,
                  height: 24,
                  borderRadius: 9999,
                  border: 'none',
                  padding: 0,
                  cursor: pending ? 'wait' : 'pointer',
                  opacity: pending ? 0.6 : 1,
                  backgroundColor: ozetAktif ? '#0f766e' : '#cbd5e1',
                  transition: 'background-color 150ms ease',
                }}
              >
                <span
                  aria-hidden
                  style={{
                    position: 'absolute',
                    top: 2,
                    left: ozetAktif ? 22 : 2,
                    width: 20,
                    height: 20,
                    borderRadius: 9999,
                    backgroundColor: '#fff',
                    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.25)',
                    transition: 'left 150ms ease',
                    pointerEvents: 'none',
                  }}
                />
              </button>
              <span
                className="text-xs font-medium"
                style={{ color: ozetAktif ? '#0f172a' : '#94a3b8' }}
              >
                Özet
              </span>
            </div>
          ) : null}
        </div>

        {/* Sağ: kimlik + çıkış */}
        <div className="flex flex-wrap items-center justify-end gap-3 justify-self-end">
          {sagKimlik ? (
            <span className="max-w-[min(100%,220px)] truncate text-sm text-slate-500" title={sagKimlik}>
              {sagKimlik}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={cikisYapiliyor}
            className="shrink-0 text-sm font-medium text-slate-600 transition-colors hover:text-red-600 disabled:opacity-60"
          >
            {cikisYapiliyor ? 'Çıkış yapılıyor…' : 'Çıkış Yap'}
          </button>
        </div>
      </div>
    </header>
  )
}
