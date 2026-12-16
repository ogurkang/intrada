import type { SupabaseClient } from '@supabase/supabase-js'
import { aktifOrganizasyonSemasiYukle } from '@/lib/organizasyon-aktif-yukle'
import { BIRIM_TURU_ETIKET, mudurlukBazEslesir } from '@/lib/organizasyon-birim'
import type { AppAccess } from '@/lib/app-access'

export type AnaSayfaOzetVeri = {
  sicilNo: string
  menuIzinleri: Record<string, boolean>
  tumModuller: boolean
  karsilamaAd: string | null
  izinOzet: { toplam: number; kalan: number; kullanilan: number; yil: number }
  organizasyon: { mudurluk: string; unvan: string; gorevYeri: string }
  orgZincir: { baslik: string; alt: string; tur: string; kendisi: boolean }[]
  egitimOzet: {
    ayAdi: string
    toplam: number
    tamamlanan: number
    liste: { adi: string; tamam: boolean }[]
  }
}

function sicilBirimdeMi(personelSicil: string | null | undefined, sn: string): boolean {
  return String(personelSicil ?? '')
    .split(/[,;|]/)
    .map(s => s.trim())
    .filter(Boolean)
    .includes(sn)
}

export async function anaSayfaOzetYukle(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any>,
  access: AppAccess,
): Promise<AnaSayfaOzetVeri> {
  const tumModuller =
    access.mode === 'full' || access.mode === 'admin' || access.mode === 'dis_denetci'

  const sicilNo =
    access.mode === 'kullanici' || access.mode === 'adabel_yonetici' ? access.sicilNo : '000'

  const menuIzinleri =
    access.mode === 'kullanici' || access.mode === 'adabel_yonetici' ? access.menuIzinleri : {}

  let karsilamaAd: string | null = null
  let izinOzet = { toplam: 20, kalan: 12, kullanilan: 8, yil: new Date().getFullYear() }
  let organizasyon = { mudurluk: '—', unvan: '—', gorevYeri: '—' }
  let orgZincir: AnaSayfaOzetVeri['orgZincir'] = []
  let egitimOzet: AnaSayfaOzetVeri['egitimOzet'] = {
    ayAdi: new Date().toLocaleDateString('tr-TR', { month: 'long' }),
    toplam: 4,
    tamamlanan: 1,
    liste: [
      { adi: 'İş sağlığı ve güvenliği', tamam: true },
      { adi: 'Kişisel verilerin korunması', tamam: false },
      { adi: 'Yangın ve tahliye', tamam: false },
      { adi: 'Etik ve kamu görevlisi', tamam: false },
    ],
  }

  const sn =
    access.mode === 'kullanici' || access.mode === 'adabel_yonetici' ? access.sicilNo.trim() : ''

  if (access.mode === 'dis_denetci') {
    karsilamaAd = (access.adSoyad ?? '').trim() || null
  }

  if (sn) {
    const yil = new Date().getFullYear()
    const ay = new Date().getMonth()
    const ayBas = `${yil}-${String(ay + 1).padStart(2, '0')}-01`
    const aySonGun = new Date(yil, ay + 1, 0).getDate()
    const aySon = `${yil}-${String(ay + 1).padStart(2, '0')}-${String(aySonGun).padStart(2, '0')}`

    const [{ data: cal }, { data: hak }, { data: kadro }, egitimRes, katilimRes, sema] =
      await Promise.all([
        supabase.from('calisan').select('ad_soyad, gorev_yeri').eq('sicil_no', sn).maybeSingle(),
        supabase
          .from('izin_haklari')
          .select('devreden_gun, hak_edilen_gun, kullanilan_gun, kalan_gun')
          .eq('sicil_no', sn)
          .eq('yil', yil)
          .maybeSingle(),
        supabase
          .from('personel_kadro_ozet')
          .select('gorev_mudurlugu, kadro_mudurlugu, gorev_unvani, kadro_unvani')
          .eq('sicil_no', sn)
          .maybeSingle(),
        supabase
          .from('egitim_takvimi_egitim')
          .select('id, egitim_adi, egitim_baslangic, egitim_bitis')
          .or(
            `and(egitim_baslangic.gte.${ayBas},egitim_baslangic.lte.${aySon}),and(egitim_bitis.gte.${ayBas},egitim_bitis.lte.${aySon})`,
          )
          .limit(8),
        supabase.from('egitim_istatistik_katilim').select('egitim_id').eq('sicil_no', sn),
        aktifOrganizasyonSemasiYukle(supabase),
      ])

    karsilamaAd = (cal?.ad_soyad ?? '').trim() || null
    const mudurluk = (kadro?.gorev_mudurlugu || kadro?.kadro_mudurlugu || '—').trim() || '—'
    const unvan = (kadro?.gorev_unvani || kadro?.kadro_unvani || '—').trim() || '—'
    organizasyon = {
      mudurluk,
      unvan,
      gorevYeri: (cal?.gorev_yeri || '—').trim() || '—',
    }

    if (hak) {
      const devreden = Number(hak.devreden_gun ?? 0)
      const hakEdilen = Number(hak.hak_edilen_gun ?? 0)
      const kullanilan = Number(hak.kullanilan_gun ?? 0)
      const toplam = Math.max(0, devreden + hakEdilen)
      const kalan =
        hak.kalan_gun != null ? Number(hak.kalan_gun) : Math.max(0, toplam - kullanilan)
      izinOzet = { toplam: toplam || 1, kalan, kullanilan, yil }
    }

    const egitimler = egitimRes.data ?? []
    const katilimSet = new Set((katilimRes.data ?? []).map(k => Number(k.egitim_id)))
    if (egitimler.length > 0) {
      const liste = egitimler.map(e => ({
        adi: String(e.egitim_adi || 'Eğitim'),
        tamam: katilimSet.has(Number(e.id)),
      }))
      egitimOzet = {
        ayAdi: new Date().toLocaleDateString('tr-TR', { month: 'long' }),
        toplam: liste.length,
        tamamlanan: liste.filter(x => x.tamam).length,
        liste: liste.slice(0, 5),
      }
    }

    if (sema?.birimler?.length) {
      const byId = new Map(sema.birimler.map(b => [b.id, b]))
      const sicille = sema.birimler.find(b => sicilBirimdeMi(b.personel_sicil_no, sn))
      const mudurlukle =
        !sicille && mudurluk !== '—'
          ? sema.birimler.find(
              b => b.birim_turu === 'mudurluk' && mudurlukBazEslesir(b.ad, mudurluk),
            )
          : undefined
      const hedef = sicille ?? mudurlukle
      if (hedef) {
        const ters: typeof hedef[] = []
        let cur: typeof hedef | undefined = hedef
        const ziyaret = new Set<number>()
        while (cur && !ziyaret.has(cur.id)) {
          ziyaret.add(cur.id)
          ters.push(cur)
          cur = cur.ust_birim_id != null ? byId.get(cur.ust_birim_id) : undefined
        }
        orgZincir = ters.reverse().map(b => ({
          baslik: b.ad,
          alt: b.personel_adi || BIRIM_TURU_ETIKET[b.birim_turu] || '',
          tur: BIRIM_TURU_ETIKET[b.birim_turu] || b.birim_turu,
          kendisi: sicille ? b.id === sicille.id : false,
        }))
        if (!sicille && mudurlukle) {
          orgZincir.push({
            baslik: karsilamaAd || sn,
            alt: unvan !== '—' ? unvan : 'Personel',
            tur: 'Siz',
            kendisi: true,
          })
        }
      }
    }

    if (orgZincir.length === 0) {
      orgZincir = [
        { baslik: 'Belediye Başkanı', alt: '', tur: 'Belediye Başkanı', kendisi: false },
        {
          baslik: mudurluk !== '—' ? mudurluk : 'Müdürlük',
          alt: '',
          tur: 'Müdürlük',
          kendisi: false,
        },
        {
          baslik: karsilamaAd || sn,
          alt: unvan !== '—' ? unvan : 'Personel',
          tur: 'Siz',
          kendisi: true,
        },
      ]
    }
  }

  return {
    sicilNo,
    menuIzinleri,
    tumModuller,
    karsilamaAd,
    izinOzet,
    organizasyon,
    orgZincir,
    egitimOzet,
  }
}
