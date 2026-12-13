import type { Workbook } from 'exceljs'
import { writeCover, writeGap, writeInformation, writeSectionHeading, writeTitleBlock, type ExcelInfoEntry } from '../blocks'
import type { ExcelValue } from '../cells'
import { writeExcelTable, type ExcelColumn } from '../table'
import { excelTokens } from '../tokens'
import { addExcelWorksheet, setPrintArea } from '../workbook'

export function reportDate(value?: string | Date | null) {
  if (!value) return null
  // A date-only string denotes a calendar day. Timestamps use the same local day
  // the existing exports displayed, then store that day as an Excel date.
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const day = new Date(`${value}T00:00:00Z`)
    return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value ? day : null
  }
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return null
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
}

export function reportMonth(value: string) {
  const match = /^([A-Za-z]{3,9}) (\d{4})$/.exec(value)
  if (match) return reportDate(`${match[1]} 1, ${match[2]}`) ?? value
  if (/^\d{4}-\d{2}$/.test(value)) return reportDate(`${value}-01`) ?? value
  return value
}

export function reportPeriod(value: string) {
  // Keep arbitrary period labels and date ranges as supplied.
  return /^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value) ? reportDate(value) ?? value : value
}

export function reportPeriodLabel(from?: string, to?: string, fallback = 'All Time') {
  if (from && to) return `${from} to ${to}`
  if (from) return `From ${from}`
  if (to) return `To ${to}`
  return fallback
}

export function addReportCover(
  book: Workbook,
  { title, generated, logo, details }: { title: string; generated: Date; logo: string; details: readonly ExcelInfoEntry[] },
) {
  const widths = [30, 52]
  const sheet = addExcelWorksheet(book, 'Cover', widths)
  const localTimestamp = new Date(Date.UTC(
    generated.getFullYear(), generated.getMonth(), generated.getDate(),
    generated.getHours(), generated.getMinutes(), generated.getSeconds(),
  ))
  const end = writeCover(sheet, title, localTimestamp, logo, widths.length, {
    details, signature: true, generatedFormat: excelTokens.dateTimeFormat,
  })
  setPrintArea(sheet, end, widths.length)
}

export function addReportSummary(
  book: Workbook,
  title: string,
  groups: readonly { title?: string; entries: readonly ExcelInfoEntry[] }[],
) {
  const widths = [34, 34]
  const sheet = addExcelWorksheet(book, 'Summary', widths)
  let row = writeTitleBlock(sheet, 1, widths.length, {
    title, generated: reportDate(book.created) ?? book.created, currency: 'KES',
  })
  for (const group of groups) {
    row = writeGap(sheet, row)
    if (group.title) row = writeSectionHeading(sheet, row, group.title, widths.length)
    row = writeInformation(sheet, row, widths.length, group.entries)
  }
  setPrintArea(sheet, row - 1, widths.length)
}

export function addReportTable<Row extends { [Key in keyof Row]: ExcelValue }>(
  book: Workbook,
  options: {
    sheetName: string
    tableName: string
    title: string
    columns: readonly ExcelColumn<Row>[]
    rows: readonly Row[]
    freezeColumns?: number
    paginateHorizontally?: boolean
    totals?: Parameters<typeof writeExcelTable<Row>>[1]['totals']
  },
) {
  const { columns, rows } = options
  const sheet = addExcelWorksheet(book, options.sheetName, columns.map(({ width }) => width), {
    orientation: 'landscape',
    wide: columns.length > 10,
    printScale: options.paginateHorizontally ? excelTokens.print.wideTableScale : undefined,
  })
  let row = writeTitleBlock(sheet, 1, columns.length, {
    title: options.title, generated: reportDate(book.created) ?? book.created, currency: 'KES',
  })
  row = writeGap(sheet, row)
  const freezeColumns = options.freezeColumns ?? 1
  const table = writeExcelTable(sheet, {
    name: options.tableName, row, columns, rows,
    freezeColumns,
    totals: options.totals,
  })
  if (options.paginateHorizontally && freezeColumns > 0) {
    sheet.pageSetup.printTitlesColumn = `A:${sheet.getColumn(freezeColumns).letter}`
  }
  setPrintArea(sheet, table.endRow, table.lastColumn)
}
