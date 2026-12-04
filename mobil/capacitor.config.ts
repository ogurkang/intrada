import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'tr.bel.adapazari.intrada',
  appName: 'Intrada',
  webDir: 'www',
  server: {
    url: 'https://intrada.adapazari.bel.tr',
    errorPath: 'cevrimdisi.html',
    allowNavigation: ['intrada.adapazari.bel.tr', '*.supabase.co'],
  },
  android: {
    backgroundColor: '#0f172a',
  },
  ios: {
    backgroundColor: '#0f172a',
    contentInset: 'automatic',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#0f172a',
      showSpinner: false,
    },
  },
}

export default config
