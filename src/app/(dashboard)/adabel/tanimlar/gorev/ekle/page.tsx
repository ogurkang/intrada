import TanimEkleListeGeriLink from '@/components/tanimlar/TanimEkleListeGeriLink'
import AdabelGorevTopluEkleForm from '@/components/tanimlar/AdabelGorevTopluEkleForm'

export default function AdabelGorevEklePage() {
  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-6 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Görev Ekle</h1>
          <p className="text-sm text-slate-600 mt-1">Birden fazla satır ekleyebilirsiniz.</p>
        </div>
        <TanimEkleListeGeriLink href="/adabel/tanimlar/gorev" label="Görev tanımları listesi" />
      </div>
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <AdabelGorevTopluEkleForm redirectTo="/adabel/tanimlar/gorev" />
      </div>
    </div>
  )
}
