import { pdf } from '@react-pdf/renderer'
import { ComprehensiveTenantReportDocument, type ComprehensiveTenantReportData } from './comprehensive-tenant-report.js'
import { TenantPaymentReportDocument, type TenantPaymentReportData } from './tenant-payment-report.js'
import { RentInvoiceDocument, type RentInvoiceData } from './rent-invoice.js'
import { TenantBillPaymentReportDocument, type TenantBillPaymentReportData } from './tenant-bill-payment-report.js'
import { UtilityBillInvoiceDocument, type UtilityBillInvoiceData } from './utility-bill-invoice.js'

export function renderUtilityBillInvoiceBlob(invoice: UtilityBillInvoiceData): Promise<Blob> {
  return pdf(<UtilityBillInvoiceDocument invoice={invoice} />).toBlob()
}

export function renderTenantBillPaymentReportBlob(data: TenantBillPaymentReportData): Promise<Blob> {
  return pdf(<TenantBillPaymentReportDocument data={data} />).toBlob()
}

export function renderRentInvoiceBlob(data: RentInvoiceData): Promise<Blob> {
  return pdf(<RentInvoiceDocument data={data} />).toBlob()
}

export function renderTenantPaymentReportBlob(data: TenantPaymentReportData): Promise<Blob> {
  return pdf(<TenantPaymentReportDocument data={data} />).toBlob()
}

export function renderComprehensiveTenantReportBlob(data: ComprehensiveTenantReportData): Promise<Blob> {
  return pdf(<ComprehensiveTenantReportDocument data={data} />).toBlob()
}
