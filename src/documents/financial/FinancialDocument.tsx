import type { PdfTableColumn, PdfTableRow } from '@/documents/design-system'

export type FinancialLine = { description: string; amount?: number | null; detail?: string | null }
export type FinancialDocumentData = {
  title: string
  subtitle?: string
  landscape?: boolean
  recipient?: string[]
  metadata?: Array<[string, string | undefined | null]>
  summary?: Array<[string, number | undefined | null]>
  lines?: FinancialLine[]
  table?: { heading?: string; columns: PdfTableColumn[]; rows: PdfTableRow[]; footerRow?: PdfTableRow }
  note?: string
}

export { financialDate, financialMoney } from '@/documents/format'
