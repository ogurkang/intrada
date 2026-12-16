'use client'

import { useState } from 'react'
import Sidebar from './Sidebar'
import Header from './Header'
import PermissionGate from '@/components/auth/PermissionGate'
import IntradaAsistanWidget from '@/components/asistan/IntradaAsistanWidget'
import EpostaGelenBildirim from '@/components/iletisim/EpostaGelenBildirim'
import HayaletProfilBanner from '@/components/layout/HayaletProfilBanner'
import TarayiciGeriIleriKilidi from '@/components/layout/TarayiciGeriIleriKilidi'
import { isAdminLike, type AppAccess } from '@/lib/app-access'
import type { HayaletProfilDurum } from '@/lib/hayalet-profil'

interface DashboardShellProps {
  children: React.ReactNode
  userEmail?: string
  /** Kullanıcı rolü üst şerit karşılaması (calisan.ad_soyad). */
  kullaniciKarsilamaAd?: string | null
  /** Sunucudan gelir; opak terfi yolu (ör. /abc123). */
  terfiMenuHref?: string
  access: AppAccess
  /** Aktif hayalet profil oturumu */
  hayaletDurum?: HayaletProfilDurum | null
  /** Aktif deploy/build kimliği (debug amaçlı). */
  buildMarker?: string
  denetimAgac?: import('@/lib/denetim-menu').DenetimSidebarDonem[]
  kysAgac?: import('@/lib/kys-menu').KysSidebarMenu[]
  tasinirGorevlendirmeMenuAcik?: boolean
  thHizmetYiliMenuAcik?: boolean
  askerlikSureleriMenuAcik?: boolean
  /** Amir/hayalet için güncel dönem URL’si; admin için dönem listesi. */
  performansDegerlendirmeHref?: string
  /** Ana sayfa: detayli | ozet */
  anaSayfaGorunum?: 'detayli' | 'ozet'
}

export default function DashboardShell({
  children,
  userEmail,
  kullaniciKarsilamaAd,
  terfiMenuHref = '/terfi',
  access,
  hayaletDurum,
  buildMarker,
  denetimAgac,
  kysAgac,
  tasinirGorevlendirmeMenuAcik = false,
  thHizmetYiliMenuAcik = false,
  askerlikSureleriMenuAcik = false,
  performansDegerlendirmeHref = '/performans/degerlendirme',
  anaSayfaGorunum = 'detayli',
}: DashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="flex min-h-screen bg-slate-50">
      <TarayiciGeriIleriKilidi />
      {/* Mobil overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar - mobilde drawer, masaüstünde sabit */}
      <aside
        className={`
          fixed lg:static inset-y-0 left-0 z-50
          w-64 min-h-screen bg-slate-900 text-slate-100 flex flex-col
          transform transition-transform duration-300 ease-in-out
          lg:transform-none
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        <Sidebar
          onNavigate={() => setSidebarOpen(false)}
          terfiMenuHref={terfiMenuHref}
          access={access}
          hayaletDurum={hayaletDurum}
          denetimAgac={denetimAgac}
          kysAgac={kysAgac}
          tasinirGorevlendirmeMenuAcik={tasinirGorevlendirmeMenuAcik}
          thHizmetYiliMenuAcik={thHizmetYiliMenuAcik}
          askerlikSureleriMenuAcik={askerlikSureleriMenuAcik}
          performansDegerlendirmeHref={performansDegerlendirmeHref}
        />
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          userEmail={userEmail}
          kullaniciKarsilamaAd={hayaletDurum?.aktif ? hayaletDurum.hedefAdSoyad : kullaniciKarsilamaAd}
          onMenuClick={() => setSidebarOpen((o) => !o)}
          anaSayfaGorunum={anaSayfaGorunum}
          gorunumSecimiAcik={access.mode === 'kullanici'}
        />
        <main className="flex-1 p-6 overflow-auto">
          {hayaletDurum?.aktif ? (
            <HayaletProfilBanner hedefAdSoyad={hayaletDurum.hedefAdSoyad} hedefSicil={hayaletDurum.hedefSicil} />
          ) : null}
          <PermissionGate
            access={access}
            terfiMenuHref={terfiMenuHref}
            hayaletDurum={hayaletDurum}
            performansDegerlendirmeHref={performansDegerlendirmeHref}
          >
            {children}
          </PermissionGate>
        </main>
        <div className="px-6 pb-3 text-[11px] text-slate-400 text-right">
          build: {buildMarker ?? 'unknown'}
        </div>
      </div>
      {!hayaletDurum?.aktif && access.mode !== 'dis_denetci' && access.mode !== 'adabel_yonetici' ? (
        <IntradaAsistanWidget access={access} />
      ) : null}
      {isAdminLike(access) ? <EpostaGelenBildirim /> : null}
    </div>
  )
}
