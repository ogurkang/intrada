/** YÖK Atlas düzey / öğrenim türü eşlemesi (sunucu + istemci). */

export type AtlasKatalogModu = 'LISANS' | 'ÖNLISANS' | 'YUKSEK_LISANS' | 'DOKTORA'

export function atlasDuzeyFiltre(ogrenimTuru: string | null | undefined): AtlasKatalogModu | null {
  const t = String(ogrenimTuru ?? '').toLocaleLowerCase('tr-TR').trim()
  if (!t) return null
  if (t.includes('önlisans') || t.includes('onlisans')) return 'ÖNLISANS'
  if (t.includes('doktora')) return 'DOKTORA'
  if (t.includes('yüksek lisans') || t.includes('yuksek lisans') || t === 'yüksek' || t === 'yuksek') {
    return 'YUKSEK_LISANS'
  }
  if (t.includes('yüksek') || t.includes('yuksek')) return 'YUKSEK_LISANS'
  if (t.includes('lise') || t.includes('ilköğretim') || t.includes('ilkogretim') || t.includes('ortaokul')) {
    return null
  }
  if (t === 'lisans' || t.startsWith('lisans ')) return 'LISANS'
  if (t.includes('lisans') && !t.includes('ön') && !t.includes('on')) return 'LISANS'
  return null
}

export function lisansustuMu(modu: AtlasKatalogModu | null | undefined): boolean {
  return modu === 'YUKSEK_LISANS' || modu === 'DOKTORA'
}

/** Program `duzey` alanı LISANS / ÖNLISANS ile uyumlu mu? */
export function programDuzeyUyumluMu(
  programDuzey: string | null | undefined,
  modu: AtlasKatalogModu | null,
): boolean {
  if (!modu || modu === 'YUKSEK_LISANS' || modu === 'DOKTORA') return true
  const d = String(programDuzey ?? '').toLocaleUpperCase('tr-TR')
  if (modu === 'ÖNLISANS') return d.includes('ÖNL') || d.includes('ONL')
  if (modu === 'LISANS') {
    return d.includes('LISANS') && !d.includes('ÖNL') && !d.includes('ONL')
  }
  return true
}
