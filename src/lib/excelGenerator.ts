import type { ManagerCommission, Property, PropertyCollectionStatement, PropertyCollectionStatementUnit, Unit } from '@/types'
import { writeBranding, writeGap, writeInformation, writeSectionHeading, writeTitleBlock } from '../documents/excel/blocks'
import { downloadExcelWorkbook } from '../documents/excel/export'
import { writeExcelTable, type ExcelColumn } from '../documents/excel/table'
import { excelTokens } from '../documents/excel/tokens'
import { addExcelWorksheet, createExcelWorkbook, setPrintArea } from '../documents/excel/workbook'

export interface ExportSection {
  id: string
  label: string
  selected: boolean
}

type StatementTotals = {
  totalCommissions: number
}

const amount = excelTokens.width.amount

const unitColumns = [
  { key: 'unit', heading: 'Unit No', width: 24, kind: 'text', total: 'label' },
  { key: 'type', heading: 'Unit Type', width: 17, kind: 'text' },
  { key: 'status', heading: 'Status', width: 15, kind: 'status' },
  { key: 'tenant', heading: 'Tenant Name', width: 28, kind: 'text' },
  { key: 'contact', heading: 'Contact', width: 17, kind: 'text' },
  { key: 'email', heading: 'Email', width: 25, kind: 'text' },
  { key: 'pin', heading: 'KRA PIN', width: 17, kind: 'text' },
  { key: 'policy', heading: 'Payment Policy', width: 18, kind: 'text' },
  { key: 'rent', heading: 'Rent Amount', width: amount, kind: 'amount', total: 'sum' },
  { key: 'deposit', heading: 'Deposit', width: amount, kind: 'amount', total: 'sum' },
  { key: 'collected', heading: 'Rent Collected', width: amount, kind: 'amount', total: 'sum' },
  { key: 'service', heading: 'Service Charge', width: amount, kind: 'amount', total: 'sum' },
  { key: 'vat', heading: 'VAT Collected', width: amount, kind: 'amount', total: 'sum' },
  { key: 'bills', heading: 'Bills Amount', width: amount, kind: 'amount', total: 'sum' },
  { key: 'outstanding', heading: 'Outstanding', width: amount, kind: 'amount', total: 'sum' },
] as const satisfies readonly ExcelColumn<ReturnType<typeof unitRow>>[]

const incomeColumns = [
  { key: 'tenant', heading: 'Tenant', width: 24, kind: 'text', total: 'label' },
  { key: 'amount', heading: 'Amount', width: amount, kind: 'amount', total: 'provided' },
  { key: 'frequency', heading: 'Frequency', width: 16, kind: 'text' },
  { key: 'date', heading: 'Date', width: 17, kind: 'date' },
] as const satisfies readonly ExcelColumn<{ tenant: string; amount: number; frequency: string; date: Date | null }>[]

const commissionColumns = [
  { key: 'manager', heading: 'Manager', width: 24, kind: 'text', total: 'label' },
  { key: 'rate', heading: 'Commission Fee', width: 18, kind: 'percent' },
  { key: 'income', heading: 'Income Amount', width: amount, kind: 'amount' },
  { key: 'amount', heading: 'Commission Amount', width: 22, kind: 'amount', total: 'provided' },
  { key: 'start', heading: 'Period Start', width: 17, kind: 'date' },
  { key: 'end', heading: 'Period End', width: 17, kind: 'date' },
  { key: 'status', heading: 'Status', width: 16, kind: 'status' },
  { key: 'paid', heading: 'Paid Date', width: 17, kind: 'date' },
] as const satisfies readonly ExcelColumn<ReturnType<typeof commissionRow>>[]

const providerColumns = [
  { key: 'name', heading: 'Provider Name', width: 24, kind: 'text', total: 'label' },
  { key: 'contact', heading: 'Contact', width: 18, kind: 'text' },
  { key: 'service', heading: 'Service', width: 24, kind: 'text' },
  { key: 'period', heading: 'Contract Period', width: 20, kind: 'text' },
  { key: 'amount', heading: 'Charge Amount', width: amount, kind: 'amount', total: 'provided' },
  { key: 'frequency', heading: 'Frequency', width: 18, kind: 'text' },
] as const satisfies readonly ExcelColumn<{ name: string; contact: string; service: string; period: string; amount: number; frequency: string }>[]

const widths = unitColumns.map(({ width }, index) => Math.max(
  width,
  incomeColumns[index]?.width ?? 0,
  commissionColumns[index]?.width ?? 0,
  providerColumns[index]?.width ?? 0,
))

function calendarDate(source?: string | Date) {
  if (!source) return null
  const date = new Date(source)
  if (!Number.isFinite(date.getTime())) return null
  // Excel has no timezone. Keep the same local calendar day as the previous export.
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
}

function unitRow(unit: Unit | PropertyCollectionStatementUnit) {
  const tenant = unit.tenant
  const financial = 'financialSummary' in unit ? unit.financialSummary : null
  return {
    unit: unit.unitNo || 'N/A',
    type: unit.unitType || 'N/A',
    status: unit.status || 'N/A',
    tenant: tenant?.fullName || 'Vacant',
    contact: tenant?.contact || '-',
    email: tenant?.email || '-',
    pin: tenant?.KRAPin || '-',
    policy: tenant?.paymentPolicy || '-',
    rent: unit.rentAmount || 0,
    deposit: financial ? financial.deposit || 0 : tenant?.deposit || 0,
    collected: financial ? financial.rentCollected || 0 : null,
    service: financial ? financial.serviceCharge || 0 : null,
    vat: financial ? financial.vatCollected || 0 : null,
    bills: financial ? financial.billsAmount || 0 : null,
    outstanding: financial ? financial.outstanding || 0 : null,
  }
}

function commissionRow(record: ManagerCommission, property: Property) {
  return {
    manager: property.manager?.name || record.managerId || 'N/A',
    rate: (record.commissionFee || 0) / 100,
    income: record.incomeAmount || 0,
    amount: record.commissionAmount || 0,
    start: calendarDate(record.periodStart),
    end: calendarDate(record.periodEnd),
    status: record.status || 'PENDING',
    paid: calendarDate(record.paidDate),
  }
}

export function getPropertyStatementRecords(property: Property, statement?: PropertyCollectionStatement | null) {
  return {
    unitsAndTenants: statement?.unitSummaries ?? property.units ?? [],
    incomeRecords: statement?.rawData?.incomes ?? property.incomes ?? [],
    commissionRecords: statement?.rawData?.commissions ?? property.commissions ?? [],
    serviceProviders: statement?.serviceProviders ?? property.serviceProviders ?? [],
  }
}

export function createPropertyCollectionWorkbook(
  property: Property,
  selectedSectionIds: readonly string[],
  totals: StatementTotals,
  statement?: PropertyCollectionStatement | null,
  generated = new Date(),
) {
  const selected = new Set(selectedSectionIds)
  const records = getPropertyStatementRecords(property, statement)
  const hasUnits = selected.has('unitsAndTenants')
  const lastColumn = Math.max(
    4,
    hasUnits ? unitColumns.length : 0,
    selected.has('incomeRecords') ? incomeColumns.length : 0,
    selected.has('commissionRecords') ? commissionColumns.length : 0,
    selected.has('serviceProviders') ? providerColumns.length : 0,
  )
  const book = createExcelWorkbook('Property Collection Statement', generated)
  const sheet = addExcelWorksheet(book, 'Collection Statement', widths.slice(0, lastColumn), {
    orientation: 'landscape',
    wide: hasUnits,
  })
  const generatedDay = calendarDate(generated) ?? generated
  let row = writeTitleBlock(sheet, 1, lastColumn, {
    title: 'Property Collection Statement',
    generated: generatedDay,
    currency: 'KES',
  })

  if (selected.has('propertyInfo')) {
    row = writeSectionHeading(sheet, writeGap(sheet, row), 'Property Information', 4)
    row = writeInformation(sheet, row, 4, [
      { label: 'Property Name', value: property.name },
      { label: 'Address', value: property.address },
      { label: 'LR Number', value: property.lrNumber || 'N/A' },
      { label: 'Form', value: property.form || 'N/A' },
      { label: 'Usage', value: property.usage || 'N/A' },
      { label: 'Landlord', value: property.landlord?.name || 'N/A' },
      { label: 'Manager', value: property.manager?.name || 'N/A' },
      { label: 'Commission Fee', kind: 'percent', value: property.commissionFee ? property.commissionFee / 100 : null },
      { label: 'Period Start', kind: 'date', value: calendarDate(statement?.dateRange?.startDate) },
      { label: 'Period End', kind: 'date', value: calendarDate(statement?.dateRange?.endDate) ?? generatedDay },
    ])
  }

  if (selected.has('financialSummary')) {
    const summary = statement?.summary
    row = writeSectionHeading(sheet, writeGap(sheet, row), 'Financial Summary', 2)
    row = writeInformation(sheet, row, 2, [
      { label: 'Metric', value: 'Amount' },
      { label: 'Total Units', kind: 'quantity', value: summary?.totalUnits || property.units?.length || 0 },
      { label: 'Occupied Units', kind: 'quantity', value: summary?.occupiedUnits || 0 },
      { label: 'Vacant Units', kind: 'quantity', value: summary?.vacantUnits || 0 },
      { label: 'Occupancy Rate', kind: 'percent', value: (summary?.occupancyRate || 0) / 100 },
      { label: 'Total Rent Potential', kind: 'amount', value: summary?.totalRentPotential || 0 },
      { label: 'Total Deposits', kind: 'amount', value: summary?.totalDeposits || 0 },
      { label: 'Total Rent Collected', kind: 'amount', value: summary?.totalRentCollected || 0 },
      { label: 'Total Service Charge', kind: 'amount', value: summary?.totalServiceCharge || 0 },
      { label: 'Total VAT Collected', kind: 'amount', value: summary?.totalVATCollected || 0 },
      { label: 'Total Bills Amount', kind: 'amount', value: summary?.totalBillsAmount || 0 },
      { label: 'Total Other Incomes', kind: 'amount', value: summary?.totalOtherIncomes || 0 },
      { label: 'Total Commissions', kind: 'amount', value: summary?.totalCommissions || totals.totalCommissions || 0 },
      { label: 'Total Outstanding', kind: 'amount', value: summary?.totalOutstanding || 0 },
      { label: 'Total Revenue', kind: 'amount', value: summary?.totalRevenue || 0 },
      { label: 'Net Revenue', kind: 'amount', value: summary?.netRevenue || 0 },
    ])
  }

  if (hasUnits) {
    const units = records.unitsAndTenants
    const table = writeExcelTable(sheet, {
      name: 'StatementUnits',
      row: writeGap(sheet, row),
      title: 'Units & Tenants',
      columns: unitColumns,
      rows: units.map(unitRow),
      totals: { label: 'Grand Total' },
      emptyMessage: 'No units found',
      ...(selected.size === 1 && units.length ? { freezeColumns: 1 } : {}),
    })
    row = table.endRow + 1
    if (selected.size > 1 && units.length) {
      // Keep the title and unit identifiers visible without pinning the summary above the table.
      sheet.views = [{ state: 'frozen', showGridLines: false, xSplit: 1, ySplit: 1 }]
    }
  }

  if (selected.has('incomeRecords')) {
    const incomes = records.incomeRecords
    const rows = incomes.map((income) => ({
      tenant: income.tenantId
        ? property.units?.find((unit) => unit.tenant?.id === income.tenantId)?.tenant?.fullName || 'Unknown'
        : 'Property Income',
      amount: income.amount || 0,
      frequency: income.frequency || 'MONTHLY',
      date: calendarDate(income.createdAt),
    }))
    row = writeExcelTable(sheet, {
      name: 'StatementIncome',
      row: writeGap(sheet, row),
      title: 'Income Records',
      columns: incomeColumns,
      rows,
      totals: { label: 'Total Income', values: { amount: rows.reduce((sum, income) => sum + income.amount, 0) } },
      emptyMessage: 'No income records found',
    }).endRow + 1
  }

  if (selected.has('commissionRecords')) {
    const commissions = records.commissionRecords
    let total = 0
    let pending = 0
    let paid = 0
    const rows = commissions.map((record) => {
      const entry = commissionRow(record, property)
      total += entry.amount
      if (record.status === 'PENDING') pending += entry.amount
      if (record.status === 'PAID') paid += entry.amount
      return entry
    })
    row = writeExcelTable(sheet, {
      name: 'StatementCommissions',
      row: writeGap(sheet, row),
      title: 'Commission Records',
      columns: commissionColumns,
      rows,
      totals: { label: 'Total Commissions', values: { amount: total } },
      emptyMessage: 'No commission records found',
    }).endRow + 1
    row = writeInformation(sheet, row, 2, [
      { label: 'Pending Commissions', kind: 'amount', value: pending },
      { label: 'Paid Commissions', kind: 'amount', value: paid },
    ])
  }

  if (selected.has('serviceProviders')) {
    const providers = records.serviceProviders
    const rows = providers.map((provider) => ({
      name: provider.name || 'N/A',
      contact: provider.contact || '-',
      service: provider.serviceContract || '-',
      period: provider.contractPeriod || '-',
      amount: provider.chargeAmount || 0,
      frequency: provider.chargeFrequency || 'MONTHLY',
    }))
    row = writeExcelTable(sheet, {
      name: 'StatementProviders',
      row: writeGap(sheet, row),
      title: 'Service Providers',
      columns: providerColumns,
      rows,
      totals: { label: 'Total Charges', values: { amount: rows.reduce((sum, provider) => sum + provider.amount, 0) } },
      emptyMessage: 'No service providers found',
    }).endRow + 1
  }

  row = writeBranding(sheet, writeGap(sheet, row), 4) + 1
  row = writeInformation(sheet, row, 4, [
    { label: 'Phone', value: '+254 700 000 000' },
    { label: 'Email', value: 'info@interpark.co.ke' },
  ])
  setPrintArea(sheet, row - 1, lastColumn)
  return book
}

export async function exportPropertyToExcel(
  property: Property,
  selectedSectionIds: readonly string[],
  totals: StatementTotals,
  statement?: PropertyCollectionStatement | null,
) {
  const generated = new Date()
  const workbook = createPropertyCollectionWorkbook(property, selectedSectionIds, totals, statement, generated)
  await downloadExcelWorkbook(workbook, property.name, 'Collection Statement', generated.toISOString().slice(0, 10))
}
