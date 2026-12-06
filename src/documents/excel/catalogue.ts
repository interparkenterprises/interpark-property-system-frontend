import type { Workbook, Worksheet } from 'exceljs'
import { writeBranding, writeCover, writeGap, writeHorizontalSummary, writeInformation, writeSectionHeading, writeTitleBlock } from './blocks'
import { writeExcelTable, type ExcelColumn } from './table'
import { excelTokens as tokens } from './tokens'
import { addExcelWorksheet, createExcelWorkbook, setPrintArea } from './workbook'

export const excelSections = [
  { id: 'foundations', label: 'Foundations', description: 'Workbook metadata, typography, spacing and the worksheet grid.', variants: 'Regular cells, section bands and missing values' },
  { id: 'cover', label: 'Cover and Branding', description: 'Optional cover with the approved wordmark, company name and website.', variants: 'Branded cover or a workbook that opens directly on the report' },
  { id: 'information', label: 'Title and Information', description: 'Report context and aligned property, landlord and manager details.', variants: 'Optional property, period, currency and supporting blocks' },
  { id: 'summaries', label: 'Financial Summaries', description: 'Compact and horizontal layouts for financial and occupancy metrics.', variants: 'Label and value rows, horizontal metrics' },
  { id: 'tables', label: 'Tables and Totals', description: 'Sortable tables with configurable columns, filters and totals under the matching headings.', variants: 'Supplied totals, sum formulas and empty results' },
  { id: 'formats', label: 'Formats and Statuses', description: 'Native numbers, dates and percentages, text identifiers and existing status values.', variants: 'Currency, amount, date, percentage, quantity, text and status' },
  { id: 'print', label: 'Print and Export', description: 'Portrait and landscape print settings, page numbering and repeated table headings.', variants: 'A4 portrait, A4 landscape and A3 landscape for wide reports' },
  { id: 'collection', label: 'Collection Statement', description: 'A multi-section example demonstrating the Units & Tenants totals alignment on a shared worksheet grid.', variants: 'Optional provider section and a sortable Units & Tenants table' },
] as const

export type ExcelSection = (typeof excelSections)[number]['id']

const property = 'Riverside Court'
const period = 'November 2026'
const amountWidth = tokens.width.amount
const context = { property, period, currency: 'KES' }

const units = [
  { unit: '001', type: 'Maisonette', status: 'OCCUPIED', tenant: 'Acacia Consulting and Property Advisory LLP', phone: '0712000011', email: 'accounts@example.com', pin: 'A001234567B', policy: 'MONTHLY', rent: 49400, deposit: 49400, collected: 32110, service: 0, vat: 0, bills: 1800, outstanding: 17290 },
  { unit: '002', type: 'Maisonette', status: 'OCCUPIED', tenant: 'Baobab Studio Ltd', phone: '0712000022', email: 'office@example.com', pin: 'A002345678C', policy: 'MONTHLY', rent: 45000, deposit: 45000, collected: 45000, service: 2500, vat: 400, bills: 1200, outstanding: 0 },
  { unit: '003', type: 'Maisonette', status: 'VACANT', tenant: null, phone: null, email: null, pin: null, policy: null, rent: 42000, deposit: null, collected: null, service: null, vat: null, bills: null, outstanding: null },
]

export const unitColumns = [
  { key: 'unit', heading: 'Unit No', width: 17, kind: 'text', total: 'label' },
  { key: 'type', heading: 'Unit Type', width: 17, kind: 'text' },
  { key: 'status', heading: 'Status', width: 15, kind: 'status' },
  { key: 'tenant', heading: 'Tenant Name', width: 28, kind: 'text' },
  { key: 'phone', heading: 'Contact', width: 16, kind: 'text' },
  { key: 'email', heading: 'Email', width: 25, kind: 'text' },
  { key: 'pin', heading: 'KRA PIN', width: 16, kind: 'text' },
  { key: 'policy', heading: 'Payment Policy', width: 18, kind: 'text' },
  { key: 'rent', heading: 'Rent Amount', width: amountWidth, kind: 'amount', total: 'sum' },
  { key: 'deposit', heading: 'Deposit', width: amountWidth, kind: 'amount', total: 'provided' },
  { key: 'collected', heading: 'Rent Collected', width: amountWidth, kind: 'amount', total: 'provided' },
  { key: 'service', heading: 'Service Charge', width: amountWidth, kind: 'amount', total: 'provided' },
  { key: 'vat', heading: 'VAT Collected', width: amountWidth, kind: 'amount', total: 'provided' },
  { key: 'bills', heading: 'Bills Amount', width: amountWidth, kind: 'amount', total: 'provided' },
  { key: 'outstanding', heading: 'Outstanding', width: amountWidth, kind: 'amount', total: 'provided' },
] as const satisfies readonly ExcelColumn<(typeof units)[number]>[]

const providers = [
  { name: 'Greenway Facilities', phone: '0712000033', service: 'Common-area maintenance and landscaping', period: 'Jan–Dec 2026', charge: 8500, frequency: 'MONTHLY' },
  { name: 'Acacia Security', phone: '0712000044', service: 'Security', period: 'Jan–Dec 2026', charge: 12000, frequency: 'MONTHLY' },
]
const providerColumns = [
  { key: 'name', heading: 'Provider Name', width: 17, kind: 'text', total: 'label' },
  { key: 'phone', heading: 'Contact', width: 17, kind: 'text' },
  { key: 'service', heading: 'Service', width: 15, kind: 'text' },
  { key: 'period', heading: 'Contract Period', width: 20, kind: 'text' },
  { key: 'charge', heading: 'Charge Amount', width: amountWidth, kind: 'amount', total: 'provided' },
  { key: 'frequency', heading: 'Frequency', width: 18, kind: 'text' },
] as const satisfies readonly ExcelColumn<(typeof providers)[number]>[]

const payments = [
  { reference: 'INV-2026-001', name: 'Acacia Consulting and Property Advisory LLP', date: new Date('2026-11-05'), due: 49400, paid: 32110, status: 'PARTIAL' },
  { reference: 'INV-2026-002', name: 'Baobab Studio Ltd', date: new Date('2026-11-05'), due: 45000, paid: 45000, status: 'PAID' },
  { reference: 'INV-2026-003', name: 'Cedar Works Ltd', date: new Date('2026-12-05'), due: 32000, paid: 0, status: 'UPCOMING' },
]
const paymentColumns = [
  { key: 'reference', heading: 'Invoice Reference', width: 21, kind: 'text', total: 'label' },
  { key: 'name', heading: 'Tenant', width: 31, kind: 'text' },
  { key: 'date', heading: 'Due Date', width: 16, kind: 'date' },
  { key: 'due', heading: 'Amount Due', width: 18, kind: 'currency', total: 'provided' },
  { key: 'paid', heading: 'Amount Paid', width: 18, kind: 'currency', total: 'sum' },
  { key: 'status', heading: 'Status', width: 15, kind: 'status' },
] as const satisfies readonly ExcelColumn<(typeof payments)[number]>[]

const widths = (columns: readonly { width: number }[]) => columns.map(({ width }) => width)
const summary = [
  { label: 'Rent collected', value: 77110, kind: 'currency' },
  { label: 'Outstanding rent', value: 17290, kind: 'currency' },
  { label: 'Units occupied', value: 2, kind: 'quantity' },
  { label: 'Occupancy', value: 2 / 3, kind: 'percent' },
] as const

function composeCollection(book: Workbook, generated: Date, includeProviders: boolean) {
  const sheet = addExcelWorksheet(book, 'Collection Statement', widths(unitColumns), { orientation: 'landscape', wide: true })
  let row = writeTitleBlock(sheet, 1, unitColumns.length, { title: 'Property Collection Statement', ...context, generated })
  row = writeSectionHeading(sheet, writeGap(sheet, row), 'Property Information', 6)
  row = writeInformation(sheet, row, 6, [
    { label: 'Property address', value: '14 Riverside Drive, Nairobi, Kenya' },
    { label: 'Landlord', value: 'Riverside Property Holdings Ltd' },
    { label: 'Manager', value: 'Interpark Enterprises Limited' },
  ])
  row = writeSectionHeading(sheet, writeGap(sheet, row), 'Financial Summary', 8)
  row = writeHorizontalSummary(sheet, row, summary, 2)
  const unitsTable = writeExcelTable(sheet, {
    name: 'CollectionUnits',
    row: writeGap(sheet, row),
    title: 'Units & Tenants',
    columns: unitColumns,
    rows: units,
    totals: { label: 'Grand Total', values: { deposit: 94400, collected: 77110, service: 2500, vat: 400, bills: 3000, outstanding: 17290 } },
    freezeColumns: 1,
  })
  row = unitsTable.endRow + 1
  if (includeProviders) {
    row = writeExcelTable(sheet, {
      name: 'CollectionProviders', row: writeGap(sheet, row), title: 'Service Providers',
      columns: providerColumns, rows: providers, totals: { label: 'Total charges', values: { charge: 20500 } },
    }).endRow + 1
  }
  return { sheet, end: writeBranding(sheet, writeGap(sheet, row), 6), width: unitColumns.length }
}

function composeExample(
  book: Workbook, section: ExcelSection, generated: Date, logoBase64: string,
  { includeProviders, printRows, printOrientation }: { includeProviders: boolean; printRows: number; printOrientation: 'portrait' | 'landscape' },
): { sheet: Worksheet; end: number; width: number } {
  if (section === 'collection') return composeCollection(book, generated, includeProviders)

  if (section === 'tables' || section === 'print') {
    const printColumns = printOrientation === 'portrait'
      ? paymentColumns.filter(({ key }) => ['reference', 'date', 'paid', 'status'].includes(key))
      : paymentColumns
    const columns = section === 'print' ? printColumns : paymentColumns
    const width = columns.length
    const printing = section === 'print'
    const title = printing ? 'Tenant Payment Schedule' : 'Invoice Table'
    const sheet = addExcelWorksheet(book, printing ? 'Print and Export' : 'Tables and Totals', widths(columns), {
      orientation: printing ? printOrientation : 'landscape',
    })
    const row = writeTitleBlock(sheet, 1, width, { title, ...context, generated })
    const rows = printing ? Array.from({ length: printRows }, (_, index) => ({
      ...payments[index % payments.length], reference: `QA-${String(index + 1).padStart(5, '0')}`,
    })) : payments
    const table = writeExcelTable(sheet, {
      name: printing ? 'PrintPayments' : 'InvoiceExample',
      row: writeGap(sheet, row),
      columns, rows, freezeColumns: 1,
      ...(printing ? {} : { totals: { label: 'Grand Total', values: { due: 126400 } } }),
    })
    const end = printing ? table.endRow : writeExcelTable(sheet, {
      name: 'EmptyInvoiceExample',
      row: writeGap(sheet, table.endRow + 1),
      title: 'Empty Results', columns, rows: [],
    }).endRow
    return { sheet, end, width }
  }

  const label = excelSections.find(({ id }) => id === section)?.label ?? section
  const grid = [23, 23, 23, 23]
  const sheet = addExcelWorksheet(book, section === 'cover' ? 'Cover' : label, grid)
  const width = grid.length
  if (section === 'cover') return { sheet, width, end: writeCover(sheet, 'Excel Component Catalogue', generated, logoBase64, width) }

  let row = writeTitleBlock(sheet, 1, width, {
    title: section === 'information' ? 'Property Performance' : label,
    ...context, generated,
  })
  row = writeGap(sheet, row)
  switch (section) {
    case 'foundations':
      row = writeSectionHeading(sheet, row, 'Type, Colour and Spacing', width)
      row = writeInformation(sheet, row, width, [
        { label: 'Workbook author', value: book.creator },
        { label: 'Typeface', value: tokens.font.family },
        { label: 'Title and heading', value: `${tokens.font.title} pt and ${tokens.font.section} pt` },
        { label: 'Body text', value: `${tokens.font.body} pt` },
        { label: 'Missing value', value: null, kind: 'amount' },
      ])
      break
    case 'information':
      row = writeSectionHeading(sheet, row, 'Property Details', width)
      row = writeInformation(sheet, row, width, [
        { label: 'Address', value: '14 Riverside Drive, Riverside Court Business Centre, Nairobi, Kenya' },
        { label: 'Property reference', value: '001-RIVERSIDE' },
      ])
      row = writeSectionHeading(sheet, writeGap(sheet, row), 'Landlord and Manager', width)
      row = writeInformation(sheet, row, width, [
        { label: 'Landlord', value: 'Riverside Property Holdings Ltd' },
        { label: 'Property manager', value: book.creator },
      ])
      break
    case 'summaries':
      row = writeSectionHeading(sheet, row, 'Collection Summary', 3)
      row = writeInformation(sheet, row, 3, summary)
      row = writeSectionHeading(sheet, writeGap(sheet, row), 'Financial and Occupancy Metrics', width)
      row = writeHorizontalSummary(sheet, row, summary)
      break
    case 'formats':
      row = writeSectionHeading(sheet, row, 'Cell Formats', width)
      row = writeInformation(sheet, row, 3, [
        { label: 'Currency', value: 49400.25, kind: 'currency' },
        { label: 'Financial amount', value: -1234.5, kind: 'amount' },
        { label: 'Date', value: new Date('2026-11-05'), kind: 'date' },
        { label: 'Percentage', value: 0.875, kind: 'percent' },
        { label: 'Quantity', value: 1234.5, kind: 'quantity' },
        { label: 'Phone', value: '0712000011' },
        { label: 'KRA PIN', value: 'A001234567B' },
        { label: 'Invoice reference', value: '000193' },
        { label: 'Missing amount', value: null, kind: 'amount' },
      ])
      row = writeSectionHeading(sheet, writeGap(sheet, row), 'Status Cells', width)
      row = writeExcelTable(sheet, {
        name: 'StatusExamples', row, columns: [{ key: 'status', heading: 'Status', width: 18, kind: 'status' }],
        rows: ['PAID', 'UNPAID', 'PARTIAL', 'OVERDUE', 'UPCOMING', 'OCCUPIED', 'VACANT'].map((status) => ({ status })),
      }).endRow + 1
      break
  }
  return { sheet, end: row - 1, width }
}

export function createExcelCatalogue({
  logoBase64, section, generated = new Date(), includeProviders = true, printRows = 120, printOrientation = 'landscape',
}: {
  logoBase64: string
  section?: ExcelSection
  generated?: Date
  includeProviders?: boolean
  printRows?: number
  printOrientation?: 'portrait' | 'landscape'
}) {
  const book = createExcelWorkbook('Interpark Excel Component Catalogue', generated)
  const sections = section ? [section] : ['cover', ...excelSections.map(({ id }) => id).filter((id) => id !== 'cover')] as ExcelSection[]
  for (const id of sections) {
    const { sheet, end, width } = composeExample(book, id, generated, logoBase64, { includeProviders, printRows, printOrientation })
    setPrintArea(sheet, end, width)
  }
  return book
}
