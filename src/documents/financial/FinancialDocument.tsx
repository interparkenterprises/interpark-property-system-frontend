export type FinancialLine = { description: string; amount?: number | null; detail?: string | null }
export type FinancialTableColumn = { label: string; width?: number; align?: 'left' | 'right' | 'center' }
export type FinancialTableRow = Array<string | number | null | undefined>
export type FinancialDocumentData = {
  title: string
  subtitle?: string
  landscape?: boolean
  recipient?: string[]
  metadata?: Array<[string, string | undefined | null]>
  summary?: Array<[string, number | undefined | null]>
  lines?: FinancialLine[]
  table?: { heading?: string; columns: FinancialTableColumn[]; rows: FinancialTableRow[]; footerRow?: FinancialTableRow }
  note?: string
}

export const financialMoney = (amount?: number | null) => `KES ${new Intl.NumberFormat('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(amount || 0))}`
export const financialDate = (value?: string | null) => value ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value)) : '—'
