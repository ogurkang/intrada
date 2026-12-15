import { NextResponse } from 'next/server'
import {
  raporExcelStandartBuffer,
  type RaporExcelStandartGirdi,
} from '@/lib/rapor-excel-standart-core'

export type { RaporExcelStandartGirdi } from '@/lib/rapor-excel-standart-core'
export {
  raporExcelStandartBuffer,
  raporExcelStandartWorkbook,
} from '@/lib/rapor-excel-standart-core'

/**
 * Rapor Yönetimi Excel standardı HTTP yanıtı.
 * Yeni rapor Excel'leri bu helper üzerinden üretilmelidir.
 */
export function raporExcelStandartResponse(input: RaporExcelStandartGirdi) {
  const buf = raporExcelStandartBuffer(input)
  const downloadFileName = input.downloadFileName.endsWith('.xlsx')
    ? input.downloadFileName
    : `${input.downloadFileName.replace(/\.csv$/i, '')}.xlsx`
  const encodedFilename = encodeURIComponent(downloadFileName)
  // NextResponse BodyInit: Buffer yerine Uint8Array
  const body = new Uint8Array(buf)

  return new NextResponse(body, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${downloadFileName}"; filename*=UTF-8''${encodedFilename}`,
    },
  })
}
