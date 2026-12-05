'use client'

import type { PpFaaliyetMaliyetRapor } from '@/lib/pp-faaliyet-maliyet-rapor'
import { PP_RAPORLAR_BASE } from '@/lib/pp-rapor-listesi'
import PpRaporYilListeKabuk from '@/components/stratejik/PpRaporYilListeKabuk'

const LISTE = `${PP_RAPORLAR_BASE}/faaliyetler-duzeyinde-idare-pp-maliyeti`
const GOR = `${LISTE}/gor`
const EXCEL = '/api/performans-programi/raporlar/faaliyet-maliyet/excel'

export default function PpFaaliyetDuzeyiMaliyetListeClient({
  rapor,
}: {
  rapor: PpFaaliyetMaliyetRapor
}) {
  return (
    <PpRaporYilListeKabuk
      baslik="Faaliyetler Düzeyinde İdare Performans Programı Maliyeti Tablosu"
      aciklama="Faaliyet toplamları alt programa, alt program toplamları programa yazılır. Üç yıl BÜTÇE İÇİ; ekonomik sınıflandırma yoktur."
      maddeler={[
        { baslik: 'Yıl', metin: 'Varsayılan olarak bir sonraki takvim yılıdır. Tablo seçili yıl, yıl+1 ve yıl+2 BÜTÇE İÇİ sütunlarını gösterir.' },
        { baslik: 'Göz', metin: 'Program → alt program → faaliyet hiyerarşisindeki maliyet tablosunu açar.' },
        { baslik: 'İndir', metin: 'Aynı tablonun Excel dosyasını indirir.' },
      ]}
      listeYol={LISTE}
      gorYol={GOR}
      excelYol={EXCEL}
      yil={rapor.yil}
      yillar={rapor.yillar}
      ozetEtiket="Satır"
      ozetDeger={rapor.satirlar.length}
    />
  )
}