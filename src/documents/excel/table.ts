import type { Worksheet } from 'exceljs'
import { cellFont, cellValue, fill, rule, styleCell, type CellPresentation, type ExcelValue } from './cells'
import { writeSectionHeading } from './blocks'
import { freezeTableHeadings } from './workbook'
import { excelTokens as tokens } from './tokens'

type Field<Row> = Extract<keyof Row, string>

export type ExcelColumn<Row> = Omit<CellPresentation, 'kind'> & {
  key: Field<Row>
  heading: string
  width: number
} & (
  | { kind: 'currency' | 'amount' | 'quantity' | 'percent'; total?: 'provided' | 'sum' }
  | { kind: 'text' | 'status' | 'date' | 'dateOrText'; total?: 'label' }
)

type TableOptions<Row> = {
  name: string
  row: number
  title?: string
  columns: readonly ExcelColumn<Row>[]
  rows: readonly Row[]
  totals?: { label: string; values?: Partial<Record<Field<Row>, number | null>> }
  filters?: boolean
  freezeColumns?: number
  emptyMessage?: string
}

function fitRow(sheet: Worksheet, row: number, values: readonly unknown[], header = false, filters = false) {
  const lines = Math.max(1, ...values.map((value, index) => {
    if (typeof value !== 'string') return 1
    const width = Math.max(1, (sheet.getColumn(index + 1).width ?? tokens.width.identifier) - (filters ? 5 : 2))
    return value.split('\n').reduce((count, text) => count + Math.max(1, Math.ceil(text.length / width)), 0)
  }))
  const base = header ? tokens.row.header : tokens.row.body
  sheet.getRow(row).height = Math.min(tokens.row.max, base + (lines - 1) * tokens.row.extraLine)
}

export function writeExcelTable<Row extends { [Key in keyof Row]: ExcelValue }>(sheet: Worksheet, options: TableOptions<Row>) {
  const { columns, rows, title, totals, filters = true } = options
  if (!columns.length) throw new Error('An Excel table needs at least one column.')
  if (new Set(columns.map(({ key }) => key)).size !== columns.length) throw new Error('Excel table field keys must be unique.')
  if (new Set(columns.map(({ heading }) => heading.toLowerCase())).size !== columns.length) throw new Error('Excel table headings must be unique.')
  columns.forEach(({ heading, width }, index) => {
    if ((sheet.getColumn(index + 1).width ?? 0) < width) throw new Error(`The worksheet grid is too narrow for ${heading}.`)
  })

  const headerRow = title ? writeSectionHeading(sheet, options.row, title, columns.length) : options.row
  const headings = columns.map(({ heading }) => heading)
  const values = rows.map((row) => columns.map(({ key, kind }) => cellValue(row[key], kind)))
  const firstData = headerRow + 1
  const lastData = headerRow + values.length
  if (values.length) {
    sheet.addTable({
      name: options.name,
      ref: sheet.getCell(headerRow, 1).address,
      headerRow: true,
      totalsRow: false,
      columns: headings.map((name) => ({ name, filterButton: filters })),
      rows: values,
      style: { theme: 'TableStyleLight1', showRowStripes: false },
    })
  }

  headings.forEach((heading, index) => {
    const cell = sheet.getCell(headerRow, index + 1)
    cell.value = heading
    styleCell(cell, { alignment: tokens.align.header })
    cell.font = { ...cellFont, bold: tokens.font.bold }
    cell.fill = fill(tokens.color.header)
    cell.border = { bottom: rule }
  })
  fitRow(sheet, headerRow, headings, true, filters && values.length > 0)

  values.forEach((row, index) => {
    const rowNumber = firstData + index
    columns.forEach((column, offset) => styleCell(sheet.getCell(rowNumber, offset + 1), column))
    fitRow(sheet, rowNumber, row)
  })
  if (!values.length) {
    const empty = sheet.getCell(firstData, 1)
    if (columns.length > 1) sheet.mergeCells(firstData, 1, firstData, columns.length)
    empty.value = options.emptyMessage ?? 'No records for this selection'
    styleCell(empty)
  }

  let endRow = Math.max(lastData, firstData)
  if (totals) {
    endRow++
    columns.forEach((column, index) => {
      const cell = sheet.getCell(endRow, index + 1)
      styleCell(cell, column)
      cell.font = { ...cellFont, bold: tokens.font.bold }
      cell.fill = fill(tokens.color.header)
      cell.border = { top: rule }
      if (column.total === 'label') cell.value = totals.label
      if (column.total === 'provided') cell.value = cellValue(totals.values?.[column.key], column.kind)
      if (column.total === 'sum' && values.length) {
        const first = sheet.getCell(firstData, index + 1).address
        const last = sheet.getCell(lastData, index + 1).address
        const result = values.reduce((sum, row) => {
          const value = row[index]
          return sum + (typeof value === 'number' ? value : 0)
        }, 0)
        cell.value = { formula: `SUM(${first}:${last})`, result }
      }
    })
    fitRow(sheet, endRow, columns.map(({ total }) => total === 'label' ? totals.label : null))
  }
  if (options.freezeColumns !== undefined) freezeTableHeadings(sheet, headerRow, options.freezeColumns)
  return { headerRow, endRow, lastColumn: columns.length }
}
