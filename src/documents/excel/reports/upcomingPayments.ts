import type { NextPaymentItem, NextPaymentsResponse } from '@/types'
import { downloadExcelWorkbook } from '../export'
import type { ExcelColumn } from '../table'
import { createExcelWorkbook } from '../workbook'
import { addReportSummary, addReportTable, reportDate, reportPeriodLabel } from './layout'

type UpcomingOptions = { propertyName: string; dateFrom?: string; dateTo?: string }

const columns = [
  { key: 'index', heading: '#', width: 8, kind: 'quantity' },
  { key: 'status', heading: 'Status', width: 20, kind: 'status' },
  { key: 'tenantName', heading: 'Tenant Name', width: 29, kind: 'text', total: 'label' },
  { key: 'unitNumber', heading: 'Unit Number', width: 15, kind: 'text' },
  { key: 'unitType', heading: 'Unit Type', width: 17, kind: 'text' },
  { key: 'floor', heading: 'Floor', width: 12, kind: 'text' },
  { key: 'unitSize', heading: 'Unit Size (sq ft)', width: 18, kind: 'quantity' },
  { key: 'paymentPolicy', heading: 'Payment Policy', width: 18, kind: 'text' },
  { key: 'dueDate', heading: 'Due Date', width: 17, kind: 'dateOrText' },
  { key: 'overdueSince', heading: 'Overdue Since', width: 18, kind: 'dateOrText' },
  { key: 'daysUntilDue', heading: 'Days Until Due', width: 17, kind: 'quantity' },
  { key: 'daysOverdue', heading: 'Days Overdue', width: 17, kind: 'quantity' },
  { key: 'currentRent', heading: 'Current Rent', width: 16, kind: 'amount' },
  { key: 'rentAmount', heading: 'Rent Amount Due', width: 20, kind: 'amount', total: 'provided' },
  { key: 'serviceCharge', heading: 'Service Charge', width: 18, kind: 'amount', total: 'provided' },
  { key: 'vatOnRent', heading: 'VAT on Rent', width: 16, kind: 'amount' },
  { key: 'vatOnServiceCharge', heading: 'VAT on Service Charge', width: 23, kind: 'amount' },
  { key: 'vat', heading: 'Total VAT', width: 16, kind: 'amount', total: 'provided' },
  { key: 'totalAmount', heading: 'Total Amount Due', width: 21, kind: 'amount', total: 'provided' },
  { key: 'outstandingBalance', heading: 'Outstanding Balance', width: 23, kind: 'amount', total: 'provided' },
  { key: 'regularPeriodAmount', heading: 'Regular Period Amount', width: 24, kind: 'amount' },
  { key: 'totalPaid', heading: 'Total Paid', width: 17, kind: 'amount', total: 'provided' },
  { key: 'totalExpected', heading: 'Total Expected', width: 18, kind: 'amount', total: 'provided' },
  { key: 'paymentsBehind', heading: 'Payments Behind', width: 20, kind: 'quantity', total: 'provided' },
  { key: 'duePerPeriod', heading: 'Due Per Period', width: 18, kind: 'amount' },
  { key: 'email', heading: 'Email', width: 30, kind: 'text' },
  { key: 'phone', heading: 'Phone', width: 17, kind: 'text' },
  { key: 'kraPin', heading: 'KRA PIN', width: 17, kind: 'text' },
  { key: 'escalationRate', heading: 'Escalation Rate', width: 18, kind: 'percent' },
  { key: 'escalationFrequency', heading: 'Escalation Frequency', width: 23, kind: 'text' },
  { key: 'nextEscalationDate', heading: 'Next Escalation Date', width: 23, kind: 'dateOrText' },
  { key: 'lastPaymentDate', heading: 'Last Payment Date', width: 21, kind: 'dateOrText' },
  { key: 'paymentsMade', heading: 'Payments Made', width: 18, kind: 'quantity' },
] as const satisfies readonly ExcelColumn<ReturnType<typeof paymentRow>>[]

function displayStatus(payment: NextPaymentItem['payment']) {
  if (payment.isOverdue) return 'OVERDUE'
  if (payment.status === 'OVERPAID') return 'OVERPAID'
  if (payment.status === 'GRACE_PERIOD_SOON') return 'GRACE PERIOD SOON'
  if (payment.daysUntilDue === 0) return 'DUE TODAY'
  if (payment.daysUntilDue > 0 && payment.daysUntilDue <= 5) return 'DUE SOON'
  return payment.status
}

function paymentRow(item: NextPaymentItem, index: number) {
  const { payment, unit, rent, history, contact } = item
  const vatOnRent = payment.amount.vatOnRent || 0
  const vatOnServiceCharge = payment.amount.vatOnServiceCharge || 0
  return {
    index: index + 1,
    status: displayStatus(payment),
    tenantName: item.name,
    unitNumber: unit.number,
    unitType: unit.type,
    floor: unit.floor,
    unitSize: unit.size,
    paymentPolicy: payment.policy.charAt(0) + payment.policy.slice(1).toLowerCase(),
    dueDate: reportDate(payment.dueDate) ?? payment.dueDate,
    overdueSince: reportDate(payment.overdueSince) ?? (payment.overdueSince || 'N/A'),
    daysUntilDue: payment.daysUntilDue,
    daysOverdue: payment.daysOverdue || null,
    currentRent: rent.current,
    rentAmount: payment.amount.rent,
    serviceCharge: payment.amount.serviceCharge,
    vatOnRent,
    vatOnServiceCharge,
    vat: vatOnRent + vatOnServiceCharge,
    totalAmount: payment.amount.total,
    outstandingBalance: payment.outstandingBalance || 0,
    regularPeriodAmount: payment.regularPeriodAmount || 0,
    totalPaid: payment.totalPaid || 0,
    totalExpected: payment.totalExpected || 0,
    paymentsBehind: payment.paymentsBehind || 0,
    duePerPeriod: payment.totalDuePerPeriod || 0,
    email: contact.email || 'N/A',
    phone: contact.phone || 'N/A',
    kraPin: contact.kra || 'N/A',
    escalationRate: rent.escalation ? rent.escalation.rate / 100 : null,
    escalationFrequency: rent.escalation?.frequency ?? 'N/A',
    nextEscalationDate: reportDate(rent.escalation?.nextDate) ?? 'N/A',
    lastPaymentDate: reportDate(history?.lastPayment) ?? (history?.lastPayment || 'N/A'),
    paymentsMade: history?.paymentsMade || 0,
  }
}

export function createUpcomingPaymentsWorkbook(
  data: NextPaymentsResponse, options: UpcomingOptions, filteredPayments?: NextPaymentItem[], generated = new Date(),
) {
  const book = createExcelWorkbook('Tenant Payments', generated)
  const payments = [...(filteredPayments ?? data.payments)].sort((a, b) => {
    if (a.payment.isOverdue !== b.payment.isOverdue) return a.payment.isOverdue ? -1 : 1
    return a.payment.daysUntilDue - b.payment.daysUntilDue
  })
  const rows = payments.map(paymentRow)
  const sum = (field: 'totalAmount' | 'rentAmount' | 'serviceCharge' | 'totalPaid' | 'totalExpected' | 'outstandingBalance' | 'paymentsBehind') =>
    rows.reduce((total, row) => total + row[field], 0)
  const totals = {
    totalAmount: sum('totalAmount'),
    rentAmount: sum('rentAmount'),
    serviceCharge: sum('serviceCharge'),
    vat: rows.reduce((total, row) => total + row.vatOnRent + row.vatOnServiceCharge, 0),
    totalPaid: sum('totalPaid'),
    totalExpected: sum('totalExpected'),
    outstandingBalance: sum('outstandingBalance'),
    paymentsBehind: sum('paymentsBehind'),
  }
  addReportTable(book, {
    sheetName: 'All Tenant Payments', tableName: 'UpcomingPayments', title: 'Tenant Payment Details', columns, rows,
    freezeColumns: 4, paginateHorizontally: true,
    totals: { label: 'Exported Totals', values: totals },
  })

  const count = (test: (payment: NextPaymentItem['payment']) => boolean) =>
    payments.filter(({ payment }) => test(payment)).length
  const { summary } = data
  addReportSummary(book, 'Tenant Payment Summary', [
    { entries: [
      { label: 'Property Name', value: options.propertyName },
      { label: 'Date Range', value: reportPeriodLabel(options.dateFrom, options.dateTo, 'All tenants') },
    ] },
    { title: 'Filtered Results', entries: [
      { label: 'Total Tenants in Filter', value: rows.length, kind: 'quantity' },
      { label: 'Overdue', value: count((payment) => payment.isOverdue), kind: 'quantity' },
      { label: 'Overpaid', value: count((payment) => payment.status === 'OVERPAID'), kind: 'quantity' },
      { label: 'Due Today', value: count((payment) => payment.daysUntilDue === 0), kind: 'quantity' },
      { label: 'Due Within 7 Days', value: count((payment) => payment.daysUntilDue > 0 && payment.daysUntilDue <= 7), kind: 'quantity' },
      { label: 'Next due >7 days (any status)', value: count((payment) => payment.daysUntilDue > 7), kind: 'quantity' },
      { label: 'Total Amount Due', value: totals.totalAmount, kind: 'amount' },
      { label: 'Total Rent Due', value: totals.rentAmount, kind: 'amount' },
      { label: 'Total Service Charge', value: totals.serviceCharge, kind: 'amount' },
      { label: 'Total VAT', value: totals.vat, kind: 'amount' },
      { label: 'Total Paid (All Time)', value: totals.totalPaid, kind: 'amount' },
      { label: 'Total Expected (All Time)', value: totals.totalExpected, kind: 'amount' },
      { label: 'Total Outstanding Balance', value: totals.outstandingBalance, kind: 'amount' },
      { label: 'Total Payments Behind', value: totals.paymentsBehind, kind: 'quantity' },
    ] },
    { title: 'All Data Summary', entries: [
      { label: 'Total Tenants (All)', value: summary.total, kind: 'quantity' },
      { label: 'Upcoming Payments (All)', value: summary.upcoming, kind: 'quantity' },
      { label: 'Overdue Payments (All)', value: summary.overdue, kind: 'quantity' },
      { label: 'Total Upcoming Amount (All)', value: summary.amounts.upcoming, kind: 'amount' },
      { label: 'Total Outstanding Amount (All)', value: summary.amounts.outstanding, kind: 'amount' },
    ] },
    { title: 'Payment Policy Breakdown (All)', entries: [
      { label: 'Monthly', value: summary.byPolicy.MONTHLY, kind: 'quantity' },
      { label: 'Quarterly', value: summary.byPolicy.QUARTERLY, kind: 'quantity' },
      { label: 'Annual', value: summary.byPolicy.ANNUAL, kind: 'quantity' },
    ] },
  ])
  return book
}

export async function exportUpcomingPaymentsToExcel(data: NextPaymentsResponse, options: UpcomingOptions, filteredPayments?: NextPaymentItem[]) {
  const generated = new Date()
  const workbook = createUpcomingPaymentsWorkbook(data, options, filteredPayments, generated)
  const period = options.dateFrom || options.dateTo ? reportPeriodLabel(options.dateFrom, options.dateTo) : ''
  await downloadExcelWorkbook(workbook, options.propertyName, 'Tenant Payments', period, generated.toISOString().slice(0, 10))
}
