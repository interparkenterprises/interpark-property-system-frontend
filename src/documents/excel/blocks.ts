import type { Worksheet } from 'exceljs'
import { cellFont, cellValue, fill, rule, styleCell, type CellPresentation, type ExcelValue } from './cells'
import { excelBrand, excelTokens as tokens } from './tokens'

export type ExcelInfoEntry = CellPresentation & { label: string; value: ExcelValue }

function span(sheet: Worksheet, row: number, first: number, last: number) {
  if (last > first) sheet.mergeCells(row, first, row, last)
  const cell = sheet.getCell(row, first)
  styleCell(cell)
  return cell
}

function fitText(sheet: Worksheet, row: number, first: number, last: number, value: ExcelValue) {
  if (typeof value !== 'string') return
  let width = 0
  for (let column = first; column <= last; column++) width += sheet.getColumn(column).width ?? tokens.width.identifier
  const lines = value.split('\n').reduce((count, line) => count + Math.max(1, Math.ceil(line.length / Math.max(1, width - 3))), 0)
  const entry = sheet.getRow(row)
  entry.height = Math.min(tokens.row.max, Math.max(entry.height ?? tokens.row.body, tokens.row.body + (lines - 1) * tokens.row.extraLine))
}

export function writeSectionHeading(sheet: Worksheet, row: number, title: string, lastColumn: number) {
  const heading = span(sheet, row, 1, lastColumn)
  heading.value = title
  heading.font = { ...cellFont, bold: tokens.font.bold, size: tokens.font.section }
  heading.fill = fill(tokens.color.header)
  heading.border = { bottom: rule }
  sheet.getRow(row).height = tokens.row.section
  return row + 1
}

export function writeGap(sheet: Worksheet, row: number) {
  sheet.getRow(row).height = tokens.row.gap
  return row + 1
}

export function writeTitleBlock(
  sheet: Worksheet,
  row: number,
  lastColumn: number,
  meta: { title: string; property?: string; period?: string; generated: Date; generatedFormat?: string; currency?: string },
) {
  const title = span(sheet, row, 1, lastColumn)
  title.value = meta.title
  title.font = { ...cellFont, size: tokens.font.title, bold: tokens.font.bold }
  title.border = { bottom: rule }
  sheet.getRow(row).height = tokens.row.title
  fitText(sheet, row, 1, lastColumn, meta.title)

  const entries: ExcelInfoEntry[] = [
    { label: 'Property', value: meta.property },
    { label: 'Reporting period', value: meta.period },
    { label: 'Generated', value: meta.generated, kind: 'date', format: meta.generatedFormat },
    { label: 'Currency', value: meta.currency },
  ]
  const metadataColumns = Math.min(lastColumn, 4)
  const labelColumns = metadataColumns >= 3 && (sheet.getColumn(1).width ?? tokens.width.identifier) < 12 ? 2 : 1
  return writeInformation(sheet, row + 1, metadataColumns, entries.filter(({ value }) => value != null), labelColumns)
}

export function writeInformation(sheet: Worksheet, row: number, lastColumn: number, entries: readonly ExcelInfoEntry[], labelColumns = 1) {
  for (const { label, value, ...presentation } of entries) {
    const labelCell = span(sheet, row, 1, labelColumns)
    labelCell.value = label
    labelCell.font = { ...cellFont, bold: tokens.font.bold }
    const valueCell = span(sheet, row, labelColumns + 1, lastColumn)
    valueCell.value = cellValue(value, presentation.kind ?? 'text')
    styleCell(valueCell, presentation)
    fitText(sheet, row, 1, labelColumns, label)
    fitText(sheet, row, labelColumns + 1, lastColumn, value)
    row++
  }
  return row
}

export function writeHorizontalSummary(sheet: Worksheet, row: number, entries: readonly ExcelInfoEntry[], columnsPerMetric = 1) {
  entries.forEach(({ label, value, ...presentation }, index) => {
    const first = 1 + index * columnsPerMetric
    const last = first + columnsPerMetric - 1
    const labelCell = span(sheet, row, first, last)
    labelCell.value = label
    labelCell.font = { ...cellFont, bold: tokens.font.bold }
    labelCell.fill = fill(tokens.color.header)
    const valueCell = span(sheet, row + 1, first, last)
    valueCell.value = cellValue(value, presentation.kind ?? 'text')
    styleCell(valueCell, presentation)
    valueCell.border = { bottom: rule }
    fitText(sheet, row, first, last, label)
    fitText(sheet, row + 1, first, last, value)
  })
  return row + 2
}

export function writeBranding(sheet: Worksheet, row: number, lastColumn: number) {
  const brand = span(sheet, row, 1, lastColumn)
  brand.value = excelBrand.name
  brand.font = { ...cellFont, bold: tokens.font.bold, color: { argb: tokens.color.brand } }
  brand.border = { top: rule }
  const site = span(sheet, row + 1, 1, lastColumn)
  site.value = { text: excelBrand.website, hyperlink: `https://${excelBrand.website}` }
  site.font = { ...cellFont, underline: true, color: { argb: tokens.color.brand } }
  return row + 1
}

export function writeCover(
  sheet: Worksheet, title: string, generated: Date, logoBase64: string, lastColumn: number,
  options?: { details: readonly ExcelInfoEntry[]; signature?: boolean; generatedFormat?: string },
) {
  const logo = sheet.workbook.addImage({ base64: logoBase64, extension: 'png' })
  sheet.addImage(logo, {
    tl: { col: 0, row: 0 },
    ext: { width: excelBrand.logoWidth, height: excelBrand.logoHeight },
  })
  sheet.getRow(1).height = 42
  let row = writeTitleBlock(sheet, 3, lastColumn, { title, generated, generatedFormat: options?.generatedFormat })
  if (options) {
    row = writeInformation(sheet, writeGap(sheet, row), lastColumn, options.details)
    if (options.signature) {
      row = writeInformation(sheet, writeGap(sheet, row), lastColumn, [
        { label: 'Report Prepared By', value: '_________________________' },
        { label: 'Signature', value: null },
      ])
    }
  }
  return writeBranding(sheet, row + 2, lastColumn)
}
