import Link from 'next/link'
import YokOgrenimEslemeClient from '@/components/rapor/YokOgrenimEslemeClient'
import { yokOgrenimEslemeListele } from './actions'

export default async function YokOgrenimEslemePage() {
  const { satirlar, hata } = await yokOgrenimEslemeListele({ minGuven: 'dusuk', limit: 250 })

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">YÖK Öğrenim Eşleme</h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Okul/bölüm metninden YÖK üniversite ve program önerisi (Faz 4 fuzzy). Yüksek/orta güven
            toplu uygulanabilir; düşük güveni tek tek kontrol edin. Lisansüstünde yalnız üniversite
            bağlanır.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/rapor/ogrenim-isaret-tutarlilik"
            className="text-sm border border-slate-300 rounded-lg px-4 py-2 hover:bg-slate-50"
          >
            İşaret tutarlılığı
          </Link>
          <Link
            href="/bildirim/ogrenim"
            className="text-sm border border-slate-300 rounded-lg px-4 py-2 hover:bg-slate-50"
          >
            Öğrenim Bildirimi
          </Link>
        </div>
      </div>

      <YokOgrenimEslemeClient baslangic={satirlar} hata={hata} />
    </div>
  )
}
