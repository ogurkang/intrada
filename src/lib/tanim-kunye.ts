import type { SupabaseClient } from '@supabase/supabase-js'

export interface KunyeKayit {
  unvan: string
  adres: string
  tel: string
  faks: string
  eposta: string
}

export interface KunyeSgkKayit {
  id: number
  sgk_sicil_no: string
  mudurlukler: { id: number; mudurluk_adi: string }[]
}

export interface KunyeIsyeri {
  unvan: string
  sgk: string
  adres: string
  tel: string
  faks: string
  eposta: string
}

function metin(v: unknown): string {
  return String(v ?? '').trim()
}

function mudurlukAnahtar(v: string): string {
  return v.trim().toLocaleLowerCase('tr-TR')
}

export async function kunyeOku(supabase: SupabaseClient): Promise<{ kunye: KunyeKayit | null; hata: string | null }> {
  const { data, error } = await supabase
    .from('tanim_kunye')
    .select('unvan, adres, tel, faks, eposta')
    .eq('id', 1)
    .maybeSingle()

  if (error) return { kunye: null, hata: error.message }
  if (!data) {
    return { kunye: { unvan: '', adres: '', tel: '', faks: '', eposta: '' }, hata: null }
  }
  return {
    kunye: {
      unvan: metin(data.unvan),
      adres: metin(data.adres),
      tel: metin(data.tel),
      faks: metin(data.faks),
      eposta: metin(data.eposta),
    },
    hata: null,
  }
}

export async function kunyeSgkListele(supabase: SupabaseClient): Promise<{ kayitlar: KunyeSgkKayit[]; hata: string | null }> {
  const { data, error } = await supabase
    .from('tanim_kunye_sgk')
    .select('id, sgk_sicil_no, created_at, tanim_kunye_sgk_mudurluk ( mudurluk_id, tanim_mudurluk ( id, mudurluk_adi ) )')
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })

  if (error) return { kayitlar: [], hata: error.message }

  const kayitlar: KunyeSgkKayit[] = (data ?? []).map(row => {
    const ham = row.tanim_kunye_sgk_mudurluk
    const baglar = Array.isArray(ham) ? ham : []
    return {
      id: row.id,
      sgk_sicil_no: metin(row.sgk_sicil_no),
      mudurlukler: baglar
        .map(b => {
          const iliski = b.tanim_mudurluk
          const mudurluk = Array.isArray(iliski) ? iliski[0] : iliski
          return {
            id: Number(mudurluk?.id ?? b.mudurluk_id),
            mudurluk_adi: metin(mudurluk?.mudurluk_adi),
          }
        })
        .filter(m => m.mudurluk_adi)
        .sort((a, b) => a.mudurluk_adi.localeCompare(b.mudurluk_adi, 'tr')),
    }
  })
  return { kayitlar, hata: null }
}

/** Personelin müdürlüğü bir SGK kaydına bağlıysa o işyeri bilgilerini döndürür. */
export async function kunyeIsyeriBul(
  supabase: SupabaseClient,
  mudurluk: string,
): Promise<KunyeIsyeri> {
  const bos: KunyeIsyeri = { unvan: '', sgk: '', adres: '', tel: '', faks: '', eposta: '' }
  const { kunye } = await kunyeOku(supabase)
  if (kunye) {
    bos.unvan = kunye.unvan
    bos.adres = kunye.adres
    bos.tel = kunye.tel
    bos.faks = kunye.faks
    bos.eposta = kunye.eposta
  }

  const hedef = mudurlukAnahtar(mudurluk)
  if (!hedef) return bos

  const { kayitlar } = await kunyeSgkListele(supabase)
  const eslesen = kayitlar.find(k => k.mudurlukler.some(m => mudurlukAnahtar(m.mudurluk_adi) === hedef))
  if (eslesen) bos.sgk = eslesen.sgk_sicil_no
  return bos
}
