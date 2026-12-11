import type { Cell, CellValue, Fill, Font } from 'exceljs'
import { excelTokens as tokens } from './tokens'

export type ExcelCellKind = keyof typeof tokens.format | 'status' | 'dateOrText'
export type ExcelValue = string | number | Date | null | undefined
export type CellPresentation = {
  kind?: ExcelCellKind
  format?: string
  alignment?: 'left' | 'center' | 'right'
}

export const cellFont: Partial<Font> = {
  name: tokens.font.family,
  size: tokens.font.body,
  color: { argb: tokens.color.text },
}

export const fill = (argb: string): Fill => ({
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb },
})

export const rule = { style: tokens.border.style, color: { argb: tokens.color.border } }
const numeric = new Set<ExcelCellKind>(['currency', 'amount', 'percent', 'quantity'])

const statusTones = {
  PAID: 'positive', OCCUPIED: 'positive', UNPAID: 'negative', OVERDUE: 'negative',
  PARTIAL: 'warning', UPCOMING: 'brand', VACANT: 'muted',
  CREDIT: 'brand', PREPAID: 'brand', OVERPAID: 'brand',
  DUE_TODAY: 'warning', DUE_SOON: 'warning', GRACE_PERIOD_SOON: 'warning',
  EXCELLENT: 'positive', GOOD: 'positive', AVERAGE: 'warning', POOR: 'negative',
} as const

export function cellValue(value: ExcelValue, kind: ExcelCellKind): string | number | Date | null {
  if (value == null || value === '') return null
  if (kind === 'date') return value instanceof Date && Number.isFinite(value.getTime()) ? value : null
  if (kind === 'dateOrText') return value instanceof Date ? cellValue(value, 'date') : String(value)
  if (numeric.has(kind)) return typeof value === 'number' && Number.isFinite(value) ? value : null
  return String(value)
}

export function styleCell(cell: Cell, { kind = 'text', format, alignment }: CellPresentation = {}) {
  cell.font = cellFont
  const formatKind = kind === 'status' ? 'text' : kind === 'dateOrText' ? 'date' : kind
  const defaultFormat = tokens.format[formatKind]
  const wholeQuantity = kind === 'quantity' && typeof cell.value === 'number' && Number.isInteger(cell.value)
  cell.numFmt = format ?? (wholeQuantity ? tokens.wholeQuantityFormat : defaultFormat)
  cell.alignment = {
    horizontal: alignment ?? (numeric.has(kind) ? tokens.align.numeric : tokens.align.body),
    vertical: tokens.align.vertical,
    wrapText: true,
  }

  if (kind === 'status' && typeof cell.value === 'string') {
    const key = cell.value.trim().toUpperCase().replace(/[ -]+/g, '_')
    if (!Object.hasOwn(statusTones, key)) return
    const tone = statusTones[key as keyof typeof statusTones]
    cell.font = { ...cellFont, bold: tokens.font.bold, color: { argb: tokens.color[tone] } }
    const background = tone === 'brand' || tone === 'muted' ? tokens.color.header : tokens.color[`${tone}Fill`]
    cell.fill = fill(background)
  }
}

export function formatPreviewValue(value: CellValue, format: string): string {
  if (value == null) return ''
  if (value instanceof Date) {
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
    }).format(value)
  }
  if (typeof value === 'object') {
    return 'result' in value ? formatPreviewValue(value.result, format) : ''
  }
  if (typeof value !== 'number') return String(value)

  if (format === tokens.format.percent) {
    return new Intl.NumberFormat('en-KE', { style: 'percent', minimumFractionDigits: 2 }).format(value)
  }
  const precision = format === tokens.wholeQuantityFormat ? 0 : 2
  const amount = new Intl.NumberFormat('en-KE', {
    minimumFractionDigits: precision, maximumFractionDigits: 2,
  }).format(Math.abs(value))
  const label = format === tokens.format.currency ? `KES ${amount}` : amount
  if (value >= 0) return label
  return format.includes(';(') ? `(${label})` : `-${label}`
}
