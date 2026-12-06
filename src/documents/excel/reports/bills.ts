import type { PropertyBillsPaymentReportResponse } from '@/types'
import type { ExcelInfoEntry } from '../blocks'
import { downloadExcelWorkbook, loadExcelBrandLogo } from '../export'
import type { ExcelColumn } from '../table'
import { excelTokens } from '../tokens'
import { createExcelWorkbook } from '../workbook'
import { addReportCover, addReportSummary, addReportTable, reportDate, reportMonth, reportPeriodLabel } from './layout'

type BillsReport = PropertyBillsPaymentReportResponse['data']
type BillsOptions = { periodFrom?: string; periodTo?: string; billType?: string; status?: string }

const trendsColumns = [
  { key: 'month', heading: 'Month', width: 16, kind: 'dateOrText', format: excelTokens.monthFormat },
  { key: 'waterExpected', heading: 'Water Expected', width: 18, kind: 'amount' },
  { key: 'waterCollected', heading: 'Water Collected', width: 18, kind: 'amount' },
  { key: 'waterArrears', heading: 'Water Arrears', width: 17, kind: 'amount' },
  { key: 'electricityExpected', heading: 'Electricity Expected', width: 22, kind: 'amount' },
  { key: 'electricityCollected', heading: 'Electricity Collected', width: 22, kind: 'amount' },
  { key: 'electricityArrears', heading: 'Electricity Arrears', width: 21, kind: 'amount' },
  { key: 'totalExpected', heading: 'Total Expected', width: 18, kind: 'amount' },
  { key: 'totalCollected', heading: 'Total Collected', width: 18, kind: 'amount' },
  { key: 'totalArrears', heading: 'Total Arrears', width: 17, kind: 'amount' },
] as const satisfies readonly ExcelColumn<ReturnType<typeof trendsRow>>[]

const outstandingColumns = [
  { key: 'tenantName', heading: 'Tenant Name', width: 28, kind: 'text' },
  { key: 'unitNo', heading: 'Unit Number', width: 15, kind: 'text' },
  { key: 'unitType', heading: 'Unit Type', width: 16, kind: 'text' },
  { key: 'waterTotal', heading: 'Water Total', width: 16, kind: 'amount' },
  { key: 'waterPaid', heading: 'Water Paid', width: 16, kind: 'amount' },
  { key: 'waterOutstanding', heading: 'Water Outstanding', width: 22, kind: 'amount' },
  { key: 'waterStatus', heading: 'Water Status', width: 17, kind: 'status' },
  { key: 'electricityTotal', heading: 'Electricity Total', width: 19, kind: 'amount' },
  { key: 'electricityPaid', heading: 'Electricity Paid', width: 19, kind: 'amount' },
  { key: 'electricityOutstanding', heading: 'Electricity Outstanding', width: 25, kind: 'amount' },
  { key: 'electricityStatus', heading: 'Electricity Status', width: 20, kind: 'status' },
  { key: 'totalOutstanding', heading: 'Total Outstanding', width: 21, kind: 'amount' },
] as const satisfies readonly ExcelColumn<ReturnType<typeof outstandingRow>>[]

const delinquentColumns = [
  { key: 'invoiceNumber', heading: 'Invoice Number', width: 22, kind: 'text' },
  { key: 'tenantName', heading: 'Tenant Name', width: 28, kind: 'text' },
  { key: 'unitNo', heading: 'Unit Number', width: 15, kind: 'text' },
  { key: 'billType', heading: 'Bill Type', width: 16, kind: 'text' },
  { key: 'amount', heading: 'Total Amount', width: 18, kind: 'amount' },
  { key: 'amountPaid', heading: 'Amount Paid', width: 17, kind: 'amount' },
  { key: 'balance', heading: 'Balance', width: 16, kind: 'amount' },
  { key: 'issueDate', heading: 'Issue Date', width: 17, kind: 'date' },
  { key: 'dueDate', heading: 'Due Date', width: 17, kind: 'date' },
  { key: 'daysOverdue', heading: 'Days Overdue', width: 16, kind: 'quantity' },
  { key: 'status', heading: 'Status', width: 15, kind: 'status' },
] as const satisfies readonly ExcelColumn<BillsReport['delinquentBills'][number]>[]

const invoiceColumns = [
  { key: 'invoiceNumber', heading: 'Invoice Number', width: 22, kind: 'text' },
  { key: 'tenantName', heading: 'Tenant Name', width: 28, kind: 'text' },
  { key: 'unitNo', heading: 'Unit Number', width: 15, kind: 'text' },
  { key: 'billType', heading: 'Bill Type', width: 16, kind: 'text' },
  { key: 'billReferenceNumber', heading: 'Bill Reference', width: 19, kind: 'text' },
  { key: 'issueDate', heading: 'Issue Date', width: 17, kind: 'date' },
  { key: 'dueDate', heading: 'Due Date', width: 17, kind: 'date' },
  { key: 'unitsConsumed', heading: 'Units', width: 12, kind: 'quantity' },
  { key: 'chargePerUnit', heading: 'Rate/Unit', width: 16, kind: 'amount' },
  { key: 'previousReading', heading: 'Prev Reading', width: 17, kind: 'quantity' },
  { key: 'currentReading', heading: 'Current Reading', width: 19, kind: 'quantity' },
  { key: 'totalAmount', heading: 'Total Amount', width: 18, kind: 'amount' },
  { key: 'amountPaid', heading: 'Amount Paid', width: 17, kind: 'amount' },
  { key: 'balance', heading: 'Balance', width: 16, kind: 'amount' },
  { key: 'vatRate', heading: 'VAT Rate', width: 14, kind: 'percent' },
  { key: 'vatAmount', heading: 'VAT Amount', width: 16, kind: 'amount' },
  { key: 'status', heading: 'Status', width: 15, kind: 'status' },
] as const satisfies readonly ExcelColumn<BillsReport['billInvoices'][number]>[]

function trendsRow(trend: BillsReport['monthlyTrends'][number]) {
  return {
    month: reportMonth(trend.month),
    waterExpected: trend.water.expected,
    waterCollected: trend.water.collected,
    waterArrears: trend.water.arrears,
    electricityExpected: trend.electricity.expected,
    electricityCollected: trend.electricity.collected,
    electricityArrears: trend.electricity.arrears,
    totalExpected: trend.total.expected,
    totalCollected: trend.total.collected,
    totalArrears: trend.total.arrears,
  }
}

function outstandingRow(tenant: BillsReport['tenantOutstanding'][number]) {
  return {
    tenantName: tenant.tenantName,
    unitNo: tenant.unitNo,
    unitType: tenant.unitType,
    waterTotal: tenant.water.total,
    waterPaid: tenant.water.paid,
    waterOutstanding: tenant.water.outstanding,
    waterStatus: tenant.water.status,
    electricityTotal: tenant.electricity.total,
    electricityPaid: tenant.electricity.paid,
    electricityOutstanding: tenant.electricity.outstanding,
    electricityStatus: tenant.electricity.status,
    totalOutstanding: tenant.totalOutstanding,
  }
}

function billTotals(summary: BillsReport['summary']['water'] | BillsReport['summary']['overall']): ExcelInfoEntry[] {
  return [
    { label: 'Total Billed', value: summary.totalBilled, kind: 'amount' },
    { label: 'Total Collected', value: summary.totalCollected, kind: 'amount' },
    { label: 'Total Arrears', value: summary.totalArrears, kind: 'amount' },
    { label: 'Collection Rate', value: summary.collectionRate / 100, kind: 'percent' },
  ]
}

export function createBillsReportWorkbook(data: BillsReport, options: BillsOptions, logo: string, generated = new Date()) {
  const title = 'Property Bills Payment Report'
  const book = createExcelWorkbook(title, generated)
  const { property, summary } = data
  addReportCover(book, {
    title, generated, logo,
    details: [
      { label: 'Property Name', value: property.name },
      { label: 'Property Address', value: property.address },
      { label: 'Period', value: reportPeriodLabel(options.periodFrom, options.periodTo) },
      { label: 'Bill Type', value: options.billType || 'All' },
      { label: 'Status Filter', value: options.status || 'All' },
    ],
  })
  addReportSummary(book, 'Property Bills Summary', [
    { entries: [
      { label: 'Total Tenants', value: summary.totalTenants, kind: 'quantity' },
      { label: 'Total Bill Invoices', value: summary.totalBillInvoices, kind: 'quantity' },
    ] },
    { title: 'Water Bills', entries: [...billTotals(summary.water), { label: 'Status', value: summary.water.status, kind: 'status' }] },
    { title: 'Electricity Bills', entries: [...billTotals(summary.electricity), { label: 'Status', value: summary.electricity.status, kind: 'status' }] },
    { title: 'Overall Summary', entries: [
      ...billTotals(summary.overall),
      { label: 'Delinquent Bills (>30 days)', value: summary.overall.delinquentBillsCount, kind: 'quantity' },
    ] },
    { title: 'Payment Breakdown', entries: [
      { label: 'Paid', value: summary.overall.paymentBreakdown.paid, kind: 'quantity' },
      { label: 'Partial', value: summary.overall.paymentBreakdown.partial, kind: 'quantity' },
      { label: 'Unpaid', value: summary.overall.paymentBreakdown.unpaid, kind: 'quantity' },
      { label: 'Overdue', value: summary.overall.paymentBreakdown.overdue, kind: 'quantity' },
    ] },
  ])
  if (data.monthlyTrends.length) {
    addReportTable(book, {
      sheetName: 'Monthly Trends', tableName: 'BillsTrends', title: 'Monthly Bills Trends',
      columns: trendsColumns, rows: data.monthlyTrends.map(trendsRow),
    })
  }
  if (data.tenantOutstanding.length) {
    addReportTable(book, {
      sheetName: 'Outstanding Bills', tableName: 'BillsOutstanding', title: 'Tenant Outstanding Bills',
      columns: outstandingColumns, rows: data.tenantOutstanding.map(outstandingRow), freezeColumns: 2,
    })
  }
  if (data.delinquentBills.length) {
    addReportTable(book, {
      sheetName: 'Delinquent Bills', tableName: 'BillsDelinquent', title: 'Delinquent Bills (>30 Days Overdue)',
      columns: delinquentColumns, freezeColumns: 2,
      rows: data.delinquentBills.map((bill) => ({ ...bill, issueDate: reportDate(bill.issueDate), dueDate: reportDate(bill.dueDate) })),
    })
  }
  if (data.billInvoices.length) {
    addReportTable(book, {
      sheetName: 'Bill Invoices', tableName: 'BillsInvoices', title: 'Bill Invoices Details',
      columns: invoiceColumns, freezeColumns: 2,
      rows: data.billInvoices.map((invoice) => ({
        ...invoice,
        issueDate: reportDate(invoice.issueDate),
        dueDate: reportDate(invoice.dueDate),
        vatRate: invoice.vatRate == null ? null : invoice.vatRate / 100,
      })),
    })
  }
  return book
}

export async function exportBillsReportToExcel(data: BillsReport, options: BillsOptions) {
  const generated = new Date()
  const workbook = createBillsReportWorkbook(data, options, await loadExcelBrandLogo(), generated)
  await downloadExcelWorkbook(workbook, data.property.name, 'Bills Report', generated.toISOString().slice(0, 19))
}
