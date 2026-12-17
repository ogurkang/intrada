'use client'

import type { PpFaaliyetBirimRapor } from '@/lib/pp-faaliyet-birim-rapor'
import { PP_RAPORLAR_BASE } from '@/lib/pp-rapor-listesi'
import PpRaporYilListeKabuk from '@/components/stratejik/PpRaporYilListeKabuk'

const LISTE = `${PP_RAPORLAR_BASE}/faaliyetlerden-sorumlu-harcama-birimleri`
const GOR = `${LISTE}/gor`
const EXCEL = '/api/performans-programi/raporlar/faaliyet-birim/excel'

export default function PpFaaliyetBirimListeClient({ rapor }: { rapor: PpFaaliyetBirimRapor }) {
  const satir = rapor.bloklar.reduce((a, b) => a + b.satirlar.length, 0)
  return (
    <PpRaporYilListeKabuk
      baslik="Faaliyetlerden Sorumlu Harcama Birimleri Tablosu"
      aciklama="Tek tablo; satırlar performans hedefi koduna göre sıralanır. Program adı her satırda tekrarlanır (hücre birleştirme yok)."
      maddeler={[
        { baslik: 'Yıl', metin: 'Varsayılan bir sonraki takvim yılıdır.' },
        { baslik: 'Sıra', metin: 'Performans hedefi koduna göre; programdan bağımsız.' },
        { baslik: 'Sorumlu', metin: 'Alt program hedefi eklerken seçilen müdürlük yazılır.' },
      ]}
      listeYol={LISTE}
      gorYol={GOR}
      excelYol={EXCEL}
      yil={rapor.yil}
      yillar={rapor.yillar}
      ozetEtiket="Satır"
      ozetDeger={satir}
    />
  )
}
