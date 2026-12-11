import type { PropertyRentPaymentReportResponse } from '@/types'
import { downloadExcelWorkbook, loadExcelBrandLogo } from '../export'
import type { ExcelColumn } from '../table'
import { excelTokens } from '../tokens'
import { createExcelWorkbook } from '../workbook'
import { addReportCover, addReportSummary, addReportTable, reportDate, reportMonth, reportPeriod, reportPeriodLabel } from './layout'

type RentReport = PropertyRentPaymentReportResponse['data']
type RentOptions = { periodFrom?: string; periodTo?: string; status?: string }
type TrendRow = Omit<RentReport['monthlyTrends'][number], 'month'> & { month: Date | string; collectionRate: number }
type OutstandingRow = Omit<RentReport['tenantOutstanding'][number], 'lastPaymentDate' | 'invoiceStatuses'> & { lastPaymentDate: Date | string }
type PaymentRow = ReturnType<typeof paymentRow>

const trendsColumns = [
  { key: 'month', heading: 'Month', width: 16, kind: 'dateOrText', format: excelTokens.monthFormat },
  { key: 'expected', heading: 'Expected', width: 18, kind: 'amount' },
  { key: 'collected', heading: 'Collected', width: 18, kind: 'amount' },
  { key: 'arrears', heading: 'Arrears', width: 18, kind: 'amount' },
  { key: 'collectionRate', heading: 'Collection Rate', width: 18, kind: 'percent' },
] as const satisfies readonly ExcelColumn<TrendRow>[]

const outstandingColumns = [
  { key: 'tenantName', heading: 'Tenant Name', width: 28, kind: 'text' },
  { key: 'unitNo', heading: 'Unit Number', width: 15, kind: 'text' },
  { key: 'unitType', heading: 'Unit Type', width: 16, kind: 'text' },
  { key: 'expectedTotal', heading: 'Expected Total', width: 19, kind: 'amount' },
  { key: 'paidTotal', heading: 'Paid Total', width: 16, kind: 'amount' },
  { key: 'outstandingBalance', heading: 'Outstanding Balance', width: 22, kind: 'amount' },
  { key: 'lastPaymentDate', heading: 'Last Payment Date', width: 20, kind: 'dateOrText' },
  { key: 'paymentStatus', heading: 'Payment Status', width: 17, kind: 'status' },
  { key: 'invoiceCount', heading: 'Invoice Count', width: 16, kind: 'quantity' },
] as const satisfies readonly ExcelColumn<OutstandingRow>[]

const paymentColumns = [
  { key: 'tenantName', heading: 'Tenant Name', width: 28, kind: 'text' },
  { key: 'unitNo', heading: 'Unit Number', width: 15, kind: 'text' },
  { key: 'paymentPeriod', heading: 'Payment Period', width: 21, kind: 'dateOrText' },
  { key: 'expectedAmount', heading: 'Expected Amount', width: 21, kind: 'amount' },
  { key: 'amountPaid', heading: 'Amount Paid', width: 17, kind: 'amount' },
  { key: 'arrears', heading: 'Arrears', width: 16, kind: 'amount' },
  { key: 'status', heading: 'Status', width: 15, kind: 'status' },
  { key: 'invoiceCount', heading: 'Invoice Count', width: 16, kind: 'quantity' },
  { key: 'datePaid', heading: 'Date Paid', width: 17, kind: 'dateOrText' },
  { key: 'note', heading: 'Note', width: 34, kind: 'text' },
] as const satisfies readonly ExcelColumn<PaymentRow>[]

function paymentRow(report: RentReport['paymentReports'][number]) {
  let note = ''
  if (report.status === 'CREDIT') {
    note = `Overpayment/Credit: Ksh ${report.amountPaid.toLocaleString()}`
  } else if (report.arrears > 0 && report.amountPaid > 0) {
    note = `Partial payment: Ksh ${report.amountPaid.toLocaleString()} paid, Ksh ${report.arrears.toLocaleString()} remaining`
  } else if (report.arrears === 0 && report.amountPaid > 0 && report.status === 'PAID') {
    note = 'Fully paid'
  }
  return {
    ...report,
    paymentPeriod: reportPeriod(report.paymentPeriod),
    datePaid: reportDate(report.datePaid) ?? '-',
    note,
  }
}

export function createRentReportWorkbook(data: RentReport, options: RentOptions, logo: string, generated = new Date()) {
  const title = 'Property Rent Payment Report'
  const book = createExcelWorkbook(title, generated)
  const { property, summary } = data
  addReportCover(book, {
    title, generated, logo,
    details: [
      { label: 'Property Name', value: property.name },
      { label: 'Property Address', value: property.address },
      { label: 'Period', value: reportPeriodLabel(options.periodFrom, options.periodTo) },
      { label: 'Status Filter', value: options.status || 'All' },
    ],
  })
  addReportSummary(book, 'Property Rent Summary', [
    { entries: [
      { label: 'Total Tenants', value: summary.totalTenants, kind: 'quantity' },
      { label: 'Total Rent Expected', value: summary.totalRentExpected, kind: 'amount' },
      { label: 'Total Rent Collected', value: summary.totalRentCollected, kind: 'amount' },
      { label: 'Total Arrears', value: summary.totalArrears, kind: 'amount' },
      { label: 'Collection Rate', value: summary.collectionRate / 100, kind: 'percent' },
      { label: 'Collection Rate Status', value: summary.collectionRateStatus, kind: 'status' },
    ] },
    { title: 'Payment Breakdown', entries: [
      { label: 'Fully Paid Tenants', value: summary.paymentBreakdown.fullyPaid, kind: 'quantity' },
      { label: 'Partially Paid Tenants', value: summary.paymentBreakdown.partiallyPaid, kind: 'quantity' },
      { label: 'Unpaid Tenants', value: summary.paymentBreakdown.unpaid, kind: 'quantity' },
      { label: 'Overdue Tenants', value: summary.paymentBreakdown.overdue, kind: 'quantity' },
    ] },
  ])
  if (data.monthlyTrends.length) {
    addReportTable(book, {
      sheetName: 'Monthly Trends', tableName: 'RentTrends', title: 'Monthly Rent Trends', columns: trendsColumns,
      rows: data.monthlyTrends.map((trend) => ({
        ...trend, month: reportMonth(trend.month),
        collectionRate: trend.expected > 0 ? Number(((trend.collected / trend.expected) * 100).toFixed(2)) / 100 : 0,
      })),
    })
  }
  if (data.tenantOutstanding.length) {
    addReportTable(book, {
      sheetName: 'Outstanding Balances', tableName: 'RentOutstanding', title: 'Tenant Outstanding Balances',
      columns: outstandingColumns, freezeColumns: 2,
      rows: data.tenantOutstanding.map((tenant) => ({
        tenantName: tenant.tenantName, unitNo: tenant.unitNo, unitType: tenant.unitType,
        expectedTotal: tenant.expectedTotal, paidTotal: tenant.paidTotal, outstandingBalance: tenant.outstandingBalance,
        lastPaymentDate: reportDate(tenant.lastPaymentDate) ?? 'No payments', paymentStatus: tenant.paymentStatus,
        invoiceCount: tenant.invoiceCount || 0,
      })),
    })
  }
  if (data.paymentReports.length) {
    addReportTable(book, {
      sheetName: 'Payment Reports', tableName: 'RentPayments', title: 'Payment Reports Details',
      columns: paymentColumns, rows: data.paymentReports.map(paymentRow), freezeColumns: 2,
    })
  }
  return book
}

export async function exportRentReportToExcel(data: RentReport, options: RentOptions) {
  const generated = new Date()
  const workbook = createRentReportWorkbook(data, options, await loadExcelBrandLogo(), generated)
  await downloadExcelWorkbook(workbook, data.property.name, 'Rent Report', generated.toISOString().slice(0, 19))
}
