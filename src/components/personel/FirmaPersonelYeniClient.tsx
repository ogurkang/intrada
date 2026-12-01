'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import GorevYeriListeGuncellendiModal from '@/components/rapor/GorevYeriListeGuncellendiModal'
import { broadcastIntradaRefresh } from '@/lib/intrada-tab-sync'
import {
  GOREV_DURUMU_OPTIONS,
  GOREV_TURU_OPTIONS,
  gorevTuruAciklamaGoster,
  gorevTuruBitisGoster,
  gorevTuruTarihZorunlu,
  gorevTuruYemekHakkiGoster,
} from '@/lib/gorev-bilgileri'
import { adabelGorevSecenekleri } from '@/lib/adabel-gorev-secenek'

interface Props {
  mudurluler: string[]
  gorevTanimlari: string[]
  ogrenimler: string[]
  onEkle: (fd: FormData) => Promise<{ hata?: string; id?: number; public_id?: string; gorev_yeri_liste_guncellendi?: boolean }>
}

export default function FirmaPersonelYeniClient({ mudurluler, gorevTanimlari, ogrenimler, onEkle }: Props) {
  const router = useRouter()
  const [hata, setHata] = useState<string | null>(null)
  const [isPending, setIsPending] = useState(false)
  const [gorevListeModal, setGorevListeModal] = useState(false)
  const [gorevTuru, setGorevTuru] = useState('Çalışan')

  const gorevSecenekleri = adabelGorevSecenekleri(gorevTanimlari)

  const gorevTarihGoster = gorevTuruBitisGoster(gorevTuru)
  const gorevTarihZorunlu = gorevTuruTarihZorunlu(gorevTuru)
  const gorevBitisGoster = gorevTuruBitisGoster(gorevTuru)
  const gorevAciklamaGoster = gorevTuruAciklamaGoster(gorevTuru)
  const gorevYemekHakkiGoster = gorevTuruYemekHakkiGoster(gorevTuru)

  async function kayitSonrasiYonlendir() {
    broadcastIntradaRefresh('firma-calisanlar')
    window.close()
    setTimeout(() => {
      if (document.visibilityState === 'visible') router.push('/firma-calisanlar')
    }, 300)
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setHata(null)
    const fd = new FormData(e.currentTarget)
    setIsPending(true)
    const res = await onEkle(fd)
    if (res.hata) {
      setHata(res.hata)
      setIsPending(false)
    } else if (res.gorev_yeri_liste_guncellendi) {
      setGorevListeModal(true)
      setIsPending(false)
    } else {
      await kayitSonrasiYonlendir()
    }
  }

  return (
    <div>
      <GorevYeriListeGuncellendiModal
        open={gorevListeModal}
        onClose={() => {
          setGorevListeModal(false)
          void kayitSonrasiYonlendir()
        }}
      />
      <div className="mb-6 flex items-center gap-4">
        <Link href="/firma-calisanlar"
          className="text-sm font-medium text-slate-600 border border-slate-300 px-4 py-2 rounded-lg hover:bg-slate-50">
          ← Listeye Dön
        </Link>
        <h1 className="text-2xl font-bold text-slate-800">Yeni ADABEL Personeli</h1>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Kimlik</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Ad Soyad *</label>
                <input name="ad_soyad" required
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">TCKN</label>
                <input name="tckn" maxLength={11}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 font-mono" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Cinsiyet</label>
                <select name="cinsiyet"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white">
                  <option value="">—</option>
                  <option value="Erkek">Erkek</option>
                  <option value="Kadın">Kadın</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Doğum Tarihi</label>
                <input name="dogum_tarihi" type="date"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Öğrenim</label>
                {ogrenimler.length ? (
                  <select name="ogrenim"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white">
                    <option value="">— Seçin —</option>
                    {ogrenimler.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : (
                  <input name="ogrenim"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Telefon</label>
                <input name="telefon"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">E-posta</label>
                <input name="e_posta" type="email" placeholder="ornek@adapazari.bel.tr"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">İş Bilgileri</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Kuruma Giriş Tarihi</label>
                <input name="kuruma_giris_tarihi" type="date"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Görevi</label>
                {gorevSecenekleri.length ? (
                  <select
                    name="gorevi"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white"
                  >
                    <option value="">— Seçin —</option>
                    {gorevSecenekleri.map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                ) : (
                  <p className="text-sm text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                    Önce ADABEL Süreç Yönetimi → Tanımlar → Görev Tanımları’ndan ekleyin.
                    <input type="hidden" name="gorevi" value="" />
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Mesleği</label>
                <input name="meslegi"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Görev Bilgileri</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Görev yeri</label>
                {mudurluler.length ? (
                  <select name="gorev_mudurlugu"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white">
                    <option value="">— Seçin —</option>
                    {mudurluler.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                ) : (
                  <input name="gorev_mudurlugu"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Hakediş Müdürlüğü</label>
                {mudurluler.length ? (
                  <select
                    name="hakedis_mudurlugu"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white"
                  >
                    <option value="">— Seçin —</option>
                    {mudurluler.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    name="hakedis_mudurlugu"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                  />
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Görev türü</label>
                <select
                  name="gorev_turu"
                  value={gorevTuru}
                  onChange={e => setGorevTuru(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500"
                >
                  {GOREV_TURU_OPTIONS.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Görev türü tarihi{gorevTarihZorunlu && <span className="text-red-500 ml-0.5">*</span>}
                </label>
                {!gorevTarihGoster && <input type="hidden" name="gorev_turu_tarihi" value="" />}
                {gorevTarihGoster ? (
                  <input
                    name="gorev_turu_tarihi"
                    type="date"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                  />
                ) : (
                  <p className="text-sm text-slate-400 py-2 border border-dashed border-slate-200 rounded-lg px-3 bg-slate-50">
                    —
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Görev türü bitiş tarihi</label>
                {!gorevBitisGoster && <input type="hidden" name="gorev_turu_bitis_tarihi" value="" />}
                {gorevBitisGoster ? (
                  <input
                    name="gorev_turu_bitis_tarihi"
                    type="date"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                  />
                ) : (
                  <p className="text-sm text-slate-400 py-2 border border-dashed border-slate-200 rounded-lg px-3 bg-slate-50">
                    —
                  </p>
                )}
              </div>
              <div className="md:col-span-2 lg:col-span-3">
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Görevlendirme açıklaması</label>
                {!gorevAciklamaGoster && <input type="hidden" name="gorev_turu_aciklama" value="" />}
                {gorevAciklamaGoster ? (
                  <input
                    name="gorev_turu_aciklama"
                    type="text"
                    placeholder="Görevlendirilen birim / not"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                  />
                ) : (
                  <p className="text-sm text-slate-400 py-2 border border-dashed border-slate-200 rounded-lg px-3 bg-slate-50">
                    —
                  </p>
                )}
              </div>
              {!gorevYemekHakkiGoster && <input type="hidden" name="gorev_turu_yemek_hakki" value="" />}
              {gorevYemekHakkiGoster && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Yemek hakkı var mı?</label>
                  <select
                    name="gorev_turu_yemek_hakki"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                  >
                    <option value="">— Seçin —</option>
                    <option value="evet">Evet</option>
                    <option value="hayir">Hayır</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Görev durumu</label>
                <select
                  name="gorev_durumu"
                  defaultValue="Diğer"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500"
                >
                  {GOREV_DURUMU_OPTIONS.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {hata && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{hata}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Link href="/firma-calisanlar"
              className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50">İptal</Link>
            <button type="submit" disabled={isPending}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg hover:bg-slate-700 disabled:opacity-50">
              {isPending ? 'Kaydediliyor…' : 'Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
