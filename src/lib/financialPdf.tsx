import { pdf } from '@react-pdf/renderer'
import { requireComprehensiveTenantReport } from '@/lib/releaseFeatures'
import type { FinancialDocumentData } from '@/documents/financial/FinancialDocument'
import { financialDate, financialMoney, financialNumber as paymentReportAmount } from '@/documents/format'
import { CommissionInvoiceDocument, OtherIncomeInvoiceDocument } from '@/documents/financial/IncomeInvoiceDocuments'
import { PaymentReceiptDocument } from '@/documents/financial/PaymentReceiptDocument'
import { TenantBillPaymentReportDocument } from '@/documents/financial/TenantBillPaymentReportDocument'
import { comprehensiveTenantReportData } from '@/documents/financial/comprehensiveTenantReportData'
import type { TenantPaymentReportData } from '@interpark/pdf'
import type { PreparedComprehensiveTenantReport } from '@/lib/preparedComprehensiveTenantReport'
import type { PreparedPaymentReceipt } from '@/lib/preparedPaymentReceipt'
import type { PreparedTenantPaymentReport } from '@/lib/preparedTenantPaymentReport'
import { renderComprehensiveTenantReportBlob, renderTenantPaymentReportBlob, renderUtilityBillInvoiceBlob } from '@interpark/pdf/browser'
import { DailyOperationsReportDocument } from '@/documents/reports/DailyOperationsReportDocument'
import { CombinedArrearsReportDocument } from '@/documents/reports/CombinedArrearsReportDocument'
import type { ArrearsResponse, BillInvoice, CommissionInvoiceResponse, DailyReport, ManagerCommission, OtherIncome, OverdueTenantsResponse, Property, Tenant } from '@/types'

export async function createCommissionInvoicePdf(data: CommissionInvoiceResponse['data'], commission: ManagerCommission) {
  return pdf(<CommissionInvoiceDocument data={data} commission={commission} />).toBlob()
}

export async function createOtherIncomeInvoicePdf(income: OtherIncome) {
  return pdf(<OtherIncomeInvoiceDocument income={income} />).toBlob()
}

export async function createPaymentReceiptPdf(data: FinancialDocumentData) {
  return pdf(<PaymentReceiptDocument data={data} />).toBlob()
}

export async function createTenantPaymentReportPdf(data: TenantPaymentReportData) {
  return renderTenantPaymentReportBlob(data)
}

export async function createTenantBillPaymentReportPdf(data: FinancialDocumentData) {
  return pdf(<TenantBillPaymentReportDocument data={data} />).toBlob()
}

export async function createComprehensiveTenantReportPdf(report: PreparedComprehensiveTenantReport) {
  requireComprehensiveTenantReport()
  return renderComprehensiveTenantReportBlob(comprehensiveTenantReportData(report))
}

export async function createUtilityBillInvoicePdf(invoice: BillInvoice) {
  return renderUtilityBillInvoiceBlob(invoice)
}

export async function createDailyOperationsReportPdf(report: DailyReport) {
  return pdf(<DailyOperationsReportDocument report={report} />).toBlob()
}

export async function createCombinedArrearsReportPdf(property: Property, arrears: ArrearsResponse | null, overdue: OverdueTenantsResponse | null, filterDays?: number | null) {
  return pdf(<CombinedArrearsReportDocument property={property} arrears={arrears} overdue={overdue} filterDays={filterDays} />).toBlob()
}

export function paymentReceiptData(receipt: PreparedPaymentReceipt): FinancialDocumentData {
  const metadata: FinancialDocumentData['metadata'] = [
    ['Receipt no.', receipt.receiptNumber], ['Payment period', receipt.paymentPeriod],
    ['Date paid', financialDate(receipt.paymentDate)], ['Status', receipt.status],
    ['Date issued', financialDate(receipt.issuedAt)], ['Payment method', receipt.paymentMethod],
  ]
  if (receipt.creditUsed > 0) metadata.push(['Credit applied', financialMoney(receipt.creditUsed)])
  if (receipt.overpaymentAmount > 0) metadata.push(['Overpayment', financialMoney(receipt.overpaymentAmount)])
  return {
    title: 'Payment receipt', subtitle: receipt.paymentPeriod || undefined,
    recipient: [receipt.tenantName, receipt.propertyName, `Unit ${receipt.unitNo || '—'}`],
    metadata,
    lines: [
      { description: 'Payment received', detail: receipt.paymentPeriod ? `Payment period: ${receipt.paymentPeriod}` : undefined, amount: receipt.amountReceived },
      ...receipt.invoices.map(invoice => ({
        description: invoice.reference,
        detail: `${invoice.paymentPeriod ? `${invoice.paymentPeriod} · ` : ''}Monthly amount ${financialMoney(invoice.monthlyAmount)} · Paid to date ${financialMoney(invoice.amountPaid)} · Remaining balance ${financialMoney(invoice.remainingBalance)} · ${invoice.status}`,
      })),
    ],
    summary: [['Total due', receipt.totalDue], ['Amount received', receipt.amountReceived], ['Outstanding balance', receipt.outstandingBalance]],
    note: receipt.notes || undefined,
  }
}

export function tenantPaymentReportData(report: PreparedTenantPaymentReport): TenantPaymentReportData {
  const { tenant, property, totals, rows } = report
  const generated = financialDate(report.generatedAt)
  return {
    title: 'Tenant payment report',
    subtitle: `Summary · Generated ${generated} · Amounts in KES`,
    landscape: true,
    recipient: [tenant.fullName || '—', property.name || '—', `Unit ${tenant.unitNumber || '—'}`, `Contact: ${tenant.contact || '—'}`],
    metadata: [['Monthly rent', financialMoney(tenant.rent)], ['KRA PIN', tenant.kraPin || '—'], ['Generated', generated]],
    summary: [['Total due', totals.totalDue], ['Total paid', totals.amountPaid], ['Arrears', totals.arrears]],
    table: {
      heading: `Payment history · ${rows.length} ${rows.length === 1 ? 'record' : 'records'}`,
      rows: rows.map(row => [
        row.periodLabel, row.invoiceReference ?? '—', financialDate(row.invoiceDate),
        paymentReportAmount(row.rent), row.serviceCharge === null ? '—' : paymentReportAmount(row.serviceCharge),
        row.vat === null ? '—' : paymentReportAmount(row.vat), paymentReportAmount(row.totalDue),
        paymentReportAmount(row.displayPaid), financialDate(row.datePaid), paymentReportAmount(row.arrears),
        row.status ?? '—',
      ]),
      footerRow: ['Totals', '', '', paymentReportAmount(totals.rent), paymentReportAmount(totals.serviceCharge), paymentReportAmount(totals.vat), paymentReportAmount(totals.totalDue), paymentReportAmount(totals.amountPaid), '', paymentReportAmount(totals.arrears), ''],
    },
  }
}

export function tenantBillReportData(tenant: Tenant, invoices: BillInvoice[]): FinancialDocumentData {
  const totals = invoices.reduce((summary, invoice) => ({ billed: summary.billed + Number(invoice.grandTotal || 0), paid: summary.paid + Number(invoice.amountPaid || 0), balance: summary.balance + Number(invoice.balance || 0) }), { billed: 0, paid: 0, balance: 0 })
  return {
    title: 'Tenant bill payment report', subtitle: `Bill invoices summary · Generated ${financialDate(new Date().toISOString())} · Amounts in KES`, landscape: true,
    recipient: [tenant.fullName, tenant.unit?.property?.name || '—', `Unit ${tenant.unit?.unitNo || '—'}`],
    metadata: [['Generated', financialDate(new Date().toISOString())], ['Records', String(invoices.length)]],
    summary: [['Total billed', totals.billed], ['Total paid', totals.paid], ['Total balance', totals.balance]],
    table: {
      heading: `Bill invoices · ${invoices.length} ${invoices.length === 1 ? 'record' : 'records'}`,
      columns: [
        { label: 'Invoice reference', width: 1.45 }, { label: 'Type', width: 0.75 }, { label: 'Issue date', width: 0.9 }, { label: 'Due date', width: 0.9 }, { label: 'Units', width: 0.55, align: 'right' }, { label: 'Total', width: 0.85, align: 'right' }, { label: 'Paid', width: 0.85, align: 'right' }, { label: 'Date paid', width: 0.9 }, { label: 'Balance', width: 0.9, align: 'right' }, { label: 'Status', width: 0.75 },
      ],
      rows: invoices.map(invoice => [invoice.invoiceNumber, invoice.billType, financialDate(invoice.issueDate), financialDate(invoice.dueDate), String(invoice.units), financialMoney(invoice.grandTotal), financialMoney(invoice.amountPaid), financialDate(invoice.paymentReport?.datePaid), financialMoney(invoice.balance), invoice.status]),
    },
    note: 'This report includes the bill invoices available to you for this tenant at the time it was generated.',
  }
}
