import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import BasitTanimClient from '@/components/tanimlar/BasitTanimClient'
import { adabelGorevEkle, adabelGorevGuncelle, adabelGorevToggleAktif } from './actions'

type GorevTanim = { id: number; isim: string; aktif: boolean; created_at?: string }

export const dynamic = 'force-dynamic'

export default async function AdabelGorevTanimPage() {
  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from('tanim_adabel_gorev')
    .select('*')
    .order('isim', { ascending: true })

  const kayitlar = ((data ?? []) as GorevTanim[]).slice().sort((a, b) =>
    a.isim.localeCompare(b.isim, 'tr'),
  )

  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-slate-500 mb-6">
        <span className="text-slate-500">ADABEL Süreç Yönetimi</span>
        <span className="text-slate-300">/</span>
        <span className="text-slate-500">Tanımlar</span>
        <span className="text-slate-300">/</span>
        <span className="text-slate-800 font-medium">Görev Tanımları</span>
      </nav>

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm">
          {String(error.message).includes('tanim_adabel_gorev') || String(error.message).includes('schema cache') ? (
            <>
              Görev tanımları tablosu henüz yok. Supabase’de{' '}
              <code className="bg-red-100 px-1 rounded">20261201160000_adabel_gorev_tanim_hakedis.sql</code>{' '}
              migration’ını çalıştırın.
            </>
          ) : (
            <>Veri yüklenirken hata: {error.message}</>
          )}
        </div>
      )}

      <p className="mb-4 text-sm text-slate-600">
        Buradaki görevler ADABEL Personeli kartındaki «Görevi» alanına düşer.{' '}
        <Link href="/firma-calisanlar" className="font-medium text-slate-800 underline underline-offset-2">
          ADABEL Personeli
        </Link>
      </p>

      <BasitTanimClient<GorevTanim>
        baslik="Görev Tanımları"
        data={kayitlar}
        nameField="isim"
        nameLabel="Görev Adı"
        onAdd={adabelGorevEkle}
        onUpdate={adabelGorevGuncelle}
        onToggle={adabelGorevToggleAktif}
      />
    </div>
  )
}
