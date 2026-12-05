import { pdf } from '@react-pdf/renderer'
import { financialDate, financialMoney, type FinancialDocumentData } from '@/documents/financial/FinancialDocument'
import { CommissionInvoiceDocument, OtherIncomeInvoiceDocument } from '@/documents/financial/IncomeInvoiceDocuments'
import { PaymentReceiptDocument } from '@/documents/financial/PaymentReceiptDocument'
import { TenantPaymentReportDocument } from '@/documents/financial/TenantPaymentReportDocument'
import { TenantBillPaymentReportDocument } from '@/documents/financial/TenantBillPaymentReportDocument'
import { ComprehensiveTenantReportDocument } from '@/documents/financial/ComprehensiveTenantReportDocument'
import { UtilityBillInvoiceDocument } from '@/documents/financial/UtilityBillInvoiceDocument'
import { DailyOperationsReportDocument } from '@/documents/reports/DailyOperationsReportDocument'
import { CombinedArrearsReportDocument } from '@/documents/reports/CombinedArrearsReportDocument'
import type { ArrearsResponse, BillInvoice, CommissionInvoiceResponse, DailyReport, Invoice, ManagerCommission, OtherIncome, OverdueTenantsResponse, PaymentReport, Property, Tenant } from '@/types'

export async function createCommissionInvoicePdf(data: CommissionInvoiceResponse['data'], commission: ManagerCommission) {
  return pdf(<CommissionInvoiceDocument data={data} commission={commission} />).toBlob()
}

export async function createOtherIncomeInvoicePdf(income: OtherIncome) {
  return pdf(<OtherIncomeInvoiceDocument income={income} />).toBlob()
}

export async function createPaymentReceiptPdf(data: FinancialDocumentData) {
  return pdf(<PaymentReceiptDocument data={data} />).toBlob()
}

export async function createTenantPaymentReportPdf(data: FinancialDocumentData) {
  return pdf(<TenantPaymentReportDocument data={data} />).toBlob()
}

export async function createTenantBillPaymentReportPdf(data: FinancialDocumentData) {
  return pdf(<TenantBillPaymentReportDocument data={data} />).toBlob()
}

export async function createComprehensiveTenantReportPdf(tenant: Tenant, invoices: Invoice[], reports: PaymentReport[], bills: BillInvoice[]) {
  return pdf(<ComprehensiveTenantReportDocument tenant={tenant} invoices={invoices} reports={reports} bills={bills} />).toBlob()
}

export async function createUtilityBillInvoicePdf(invoice: BillInvoice) {
  return pdf(<UtilityBillInvoiceDocument invoice={invoice} />).toBlob()
}

export async function createDailyOperationsReportPdf(report: DailyReport) {
  return pdf(<DailyOperationsReportDocument report={report} />).toBlob()
}

export async function createCombinedArrearsReportPdf(property: Property, arrears: ArrearsResponse | null, overdue: OverdueTenantsResponse | null, filterDays?: number | null) {
  return pdf(<CombinedArrearsReportDocument property={property} arrears={arrears} overdue={overdue} filterDays={filterDays} />).toBlob()
}

export function paymentReceiptData(report: PaymentReport, tenant?: Tenant | null): FinancialDocumentData {
  return {
    title: 'Payment receipt', subtitle: report.paymentPeriod || undefined,
    recipient: [tenant?.fullName || report.tenant?.fullName || '—', tenant?.unit?.property?.name || report.tenant?.unit?.property?.name || '—', `Unit ${tenant?.unit?.unitNo || report.tenant?.unit?.unitNo || '—'}`],
    metadata: [['Receipt no.', report.receiptNumber || report.id], ['Payment period', report.paymentPeriod], ['Date paid', financialDate(report.datePaid)], ['Status', report.status]],
    lines: [{ description: 'Payment received', detail: report.paymentPeriod ? `Payment period: ${report.paymentPeriod}` : undefined, amount: report.amountPaid }],
    summary: [['Total due', report.totalDue], ['Amount received', report.amountPaid], ['Outstanding balance', report.arrears]],
    note: report.notes || undefined,
  }
}

export function billInvoiceData(invoice: BillInvoice): FinancialDocumentData {
  const tenant = invoice.tenant
  return {
    title: 'Utility bill invoice', subtitle: invoice.billType,
    recipient: [tenant?.fullName || '—', tenant?.unit?.property?.name || '—', `Unit ${tenant?.unit?.unitNo || '—'}`],
    metadata: [['Invoice no.', invoice.invoiceNumber], ['Bill reference', invoice.billReferenceNumber], ['Issued', financialDate(invoice.issueDate)], ['Due', financialDate(invoice.dueDate)]],
    lines: [{ description: invoice.billType, detail: invoice.notes || undefined, amount: invoice.totalAmount }, ...(invoice.vatAmount ? [{ description: 'VAT', amount: invoice.vatAmount }] : [])],
    summary: [['Total due', invoice.grandTotal], ['Amount paid', invoice.amountPaid], ['Outstanding balance', invoice.balance]],
  }
}

const paymentPeriodLabel = (value?: string | null) => value
  ? new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(value))
  : '—'

const paymentPeriodKey = (value?: string | null) => value ? new Date(value).toISOString().slice(0, 7) : ''
const paymentReportAmount = (value?: number | null) => new Intl.NumberFormat('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value || 0))

export function tenantPaymentReportData(tenant: Tenant, reports: PaymentReport[]): FinancialDocumentData {
  const sortedReports = [...reports].sort((left, right) => new Date(right.paymentPeriod).getTime() - new Date(left.paymentPeriod).getTime())
  const latestByPeriod = new Map<string, PaymentReport>()
  sortedReports.forEach((report) => {
    const key = paymentPeriodKey(report.paymentPeriod) || report.id
    const current = latestByPeriod.get(key)
    if (!current || new Date(report.updatedAt || report.createdAt).getTime() > new Date(current.updatedAt || current.createdAt).getTime()) latestByPeriod.set(key, report)
  })
  const summaryReports = [...latestByPeriod.values()]
  const totals = summaryReports.reduce((summary, report) => {
    const arrears = report.status === 'PREPAID' || report.status === 'CREDIT' ? 0 : Math.max(0, Number(report.arrears || 0))
    summary.rent += Number(report.rent || 0)
    summary.serviceCharge += Number(report.serviceCharge || 0)
    summary.vat += Number(report.vat || 0)
    summary.totalDue += Number(report.totalDue || 0)
    summary.arrears += arrears
    return summary
  }, { rent: 0, serviceCharge: 0, vat: 0, totalDue: 0, arrears: 0 })
  const totalPaid = Math.max(0, totals.totalDue - totals.arrears)

  return {
    title: 'Tenant payment report',
    subtitle: `Summary · Generated ${financialDate(new Date().toISOString())} · Amounts in KES`,
    landscape: true,
    recipient: [tenant.fullName, tenant.unit?.property?.name || '—', `Unit ${tenant.unit?.unitNo || '—'}`, `Contact: ${tenant.contact || '—'}`],
    metadata: [['Monthly rent', financialMoney(tenant.rent)], ['KRA PIN', tenant.KRAPin || '—'], ['Generated', financialDate(new Date().toISOString())]],
    summary: [['Total due', totals.totalDue], ['Total paid', totalPaid], ['Arrears', totals.arrears]],
    table: {
      heading: `Payment history · ${sortedReports.length} ${sortedReports.length === 1 ? 'record' : 'records'}`,
      columns: [
        { label: 'Period', width: 0.72 }, { label: 'Invoice reference', width: 1.45 }, { label: 'Invoice date', width: 0.85 }, { label: 'Rent', width: 0.68, align: 'right' }, { label: 'Svc charge', width: 0.76, align: 'right' }, { label: 'VAT', width: 0.55, align: 'right' }, { label: 'Total due', width: 0.8, align: 'right' }, { label: 'Paid', width: 0.75, align: 'right' }, { label: 'Date paid', width: 0.82 }, { label: 'Arrears', width: 0.76, align: 'right' }, { label: 'Status', width: 0.68 },
      ],
      rows: sortedReports.map((report) => {
        const invoice = report.invoices?.[0]
        const settled = report.status === 'PAID' || report.status === 'PREPAID' || report.status === 'CREDIT'
        const paid = settled ? report.totalDue : report.amountPaid
        const arrears = report.status === 'PREPAID' || report.status === 'CREDIT' ? 0 : report.arrears
        return [paymentPeriodLabel(report.paymentPeriod), invoice?.invoiceNumber || '—', financialDate(invoice?.issueDate), paymentReportAmount(report.rent), report.serviceCharge ? paymentReportAmount(report.serviceCharge) : '—', report.vat ? paymentReportAmount(report.vat) : '—', paymentReportAmount(report.totalDue), paymentReportAmount(paid), financialDate(report.datePaid), paymentReportAmount(arrears), report.status]
      }),
      footerRow: ['Totals', '', '', paymentReportAmount(totals.rent), paymentReportAmount(totals.serviceCharge), paymentReportAmount(totals.vat), paymentReportAmount(totals.totalDue), paymentReportAmount(totalPaid), '', paymentReportAmount(totals.arrears), ''],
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

export function dailyOperationsReportData(report: DailyReport): FinancialDocumentData {
  const financial = report.financial
  return {
    title: 'Daily operations report', subtitle: report.property?.name || undefined,
    recipient: [report.property?.name || '—', report.property?.address || '—'],
    metadata: [['Report date', financialDate(report.reportDate)], ['Prepared by', report.preparedBy], ['Submitted', report.timeSubmitted || '—'], ['Status', report.status]],
    lines: [
      ...(report.overview?.summary ? [{ description: 'Overview', detail: report.overview.summary }] : []),
      ...(report.occupancy ? [{ description: 'Occupancy', detail: `${report.occupancy.occupiedUnits} occupied, ${report.occupancy.vacantUnits} vacant (${report.occupancy.occupancyRate}%)` }] : []),
      ...(report.maintenance ? [{ description: 'Maintenance', detail: `Completed: ${report.maintenance.completedTasks ?? 0}; pending: ${report.maintenance.pendingTasks ?? 0}; urgent: ${report.maintenance.urgentIssues ?? 0}` }] : []),
      ...(financial ? [{ description: 'Financial position', detail: `Rent collected ${financial.rentCollected}; pending rent ${financial.pendingRent}; arrears ${financial.arrears}` }] : []),
      ...(report.security?.notes ? [{ description: 'Security', detail: report.security.notes }] : []),
      ...(report.cleanliness?.notes ? [{ description: 'Cleanliness', detail: report.cleanliness.notes }] : []),
      ...(report.tenantIssues?.notes ? [{ description: 'Tenant issues', detail: report.tenantIssues.notes }] : []),
    ],
    note: report.otherObservations || undefined,
  }
}

export function comprehensiveArrearsReportData(property: Property, arrears: ArrearsResponse | null, overdue: OverdueTenantsResponse | null, filterDays?: number | null): FinancialDocumentData {
  return {
    title: 'Comprehensive arrears report', subtitle: property.name,
    recipient: [property.name, property.address, property.lrNumber ? `LR No. ${property.lrNumber}` : '—'],
    metadata: [['Generated', financialDate(new Date().toISOString())], ['Overdue filter', filterDays ? `${filterDays} days or more` : 'All accessible records']],
    lines: [
      ...(arrears?.arrears ?? []).map(item => ({ description: `${item.tenantName} · ${item.invoiceNumber}`, detail: `${item.unitNo} · due ${financialDate(String(item.dueDate))} · ${item.status}`, amount: item.balance })),
      ...(overdue?.tenants ?? []).map(tenant => ({ description: `Overdue tenant · ${tenant.fullName}`, detail: `Unit ${tenant.unit?.unitNo || '—'}` })),
    ],
    summary: arrears ? [['Recorded arrears', arrears.summary.totalArrears], ['Recorded expected', arrears.summary.totalExpected], ['Recorded paid', arrears.summary.totalPaid]] : undefined,
    note: 'The arrears and overdue sections are listed separately. A tenant or invoice may appear in both; this report does not combine them into a new calculated total.',
  }
}
