import type { BillInvoice, DailyReport, Invoice, ManagerCommission, OtherIncome, PaymentReport, Property, Tenant } from '@/types'

export const headTermsFilename = (offerNumber: string, now = new Date()) =>
  `Commercial-Head-Terms-${offerNumber}-${now.toISOString().replace(/[:.]/g, '-')}.pdf`
export const pdfCatalogueFilename = (component?: string) =>
  `Interpark-PDF-${component?.replaceAll(' ', '-') ?? 'Component-Catalogue'}.pdf`

const part = (value?: string | null, fallback = 'NotSpecified') => (value || fallback)
  .trim()
  .replace(/[^a-z0-9]+/gi, '-')
  .replace(/^-+|-+$/g, '') || fallback

const datePart = (value?: string | null) => value ? value.slice(0, 10) : 'Undated'
const tenantParts = (tenant?: Tenant | null) => [tenant?.unit?.property?.name, tenant?.fullName]

export function financialFilename({ property, tenant, documentType, period, extension = 'pdf' }: { property?: string | null; tenant?: string | null; documentType: string; period?: string | null; extension?: 'pdf' | 'zip' }) {
  return [part(property, 'Interpark'), part(tenant, 'AllTenants'), part(documentType), part(period, 'Undated')].join('-') + `.${extension}`
}

export function nonTenantFinancialFilename({ property, documentType, subject, period, extension = 'pdf' }: { property?: string | null; documentType: string; subject?: string | null; period?: string | null; extension?: 'pdf' | 'zip' }) {
  return [part(property, 'Interpark'), part(documentType), ...(subject ? [part(subject)] : []), part(period, 'Undated')].join('-') + `.${extension}`
}

export function invoiceFilename(invoice: Invoice) {
  const [property, tenant] = tenantParts(invoice.tenant)
  return financialFilename({ property, tenant, documentType: invoice.paymentReportId ? 'BalanceInvoice' : 'ProFormaInvoice', period: invoice.paymentPeriod || invoice.issueDate })
}

export function receiptFilename(report: PaymentReport, tenant?: Tenant | null) {
  const [property, tenantName] = tenantParts(tenant || report.tenant)
  return financialFilename({ property, tenant: tenantName, documentType: 'PaymentReceipt', period: report.paymentPeriod || report.datePaid })
}

export function billInvoiceFilename(invoice: BillInvoice) {
  const [property, tenant] = tenantParts(invoice.tenant)
  return financialFilename({ property, tenant, documentType: 'UtilityBillInvoice', period: invoice.billReferenceDate || invoice.issueDate })
}

export function tenantReportFilename(tenant: Tenant, documentType: string, period = 'FullHistory') {
  const [property, tenantName] = tenantParts(tenant)
  return financialFilename({ property, tenant: tenantName, documentType, period })
}

export function dailyReportFilename(report: DailyReport) {
  return nonTenantFinancialFilename({ property: report.property?.name, documentType: 'DailyOperationsReport', period: datePart(report.reportDate) })
}

export function activationRequestFilename(requestNumber: string) {
  return `activation-request-${requestNumber}.pdf`
}

export function commissionInvoiceFilename(commission: ManagerCommission) {
  return nonTenantFinancialFilename({ property: commission.property?.name, documentType: 'CommissionInvoice', subject: commission.manager?.name || 'PropertyManager', period: commission.periodStart })
}

export function otherIncomeInvoiceFilename(income: OtherIncome) {
  return nonTenantFinancialFilename({ property: 'Interpark', documentType: 'OtherIncomeInvoice', subject: income.clientName, period: income.issueDate })
}

export function arrearsReportFilename(property: Property) {
  return nonTenantFinancialFilename({ property: property.name, documentType: 'ComprehensiveArrearsReport', period: new Date().toISOString().slice(0, 10) })
}
