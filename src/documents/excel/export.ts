import type { Workbook } from 'exceljs'
import { downloadBlob } from '../../lib/documentDownload'
import { excelBrand } from './tokens'

const workbookMime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export function excelFilename(...segments: string[]) {
  const name = segments.map((segment) => segment.trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '')).filter(Boolean).join('-')
  return `${name || 'Interpark-Workbook'}.xlsx`
}

export async function excelBlob(workbook: Workbook) {
  return new Blob([await workbook.xlsx.writeBuffer()], { type: workbookMime })
}

export async function downloadExcelWorkbook(workbook: Workbook, ...filenameParts: string[]) {
  downloadBlob(await excelBlob(workbook), excelFilename(...filenameParts))
}

let logoRequest: Promise<string> | undefined

export function loadExcelBrandLogo() {
  logoRequest ??= fetch(excelBrand.logo)
    .then(async (response) => {
      if (!response.ok) throw new Error('The Interpark wordmark could not be loaded.')
      const bytes = new Uint8Array(await response.arrayBuffer())
      return `data:image/png;base64,${btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))}`
    })
    .catch((error: unknown) => {
      logoRequest = undefined
      throw error
    })
  return logoRequest
}
