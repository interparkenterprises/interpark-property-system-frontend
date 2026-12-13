import { renderToBuffer } from '@react-pdf/renderer'
import { ComprehensiveTenantReportDocument, type ComprehensiveTenantReportData } from './comprehensive-tenant-report.js'
import { TenantPaymentReportDocument, type TenantPaymentReportData } from './tenant-payment-report.js'
import { RentInvoiceDocument, type RentInvoiceData } from './rent-invoice.js'
import { TenantBillPaymentReportDocument, type TenantBillPaymentReportData } from './tenant-bill-payment-report.js'
import { UtilityBillInvoiceDocument, type UtilityBillInvoiceData } from './utility-bill-invoice.js'

export function renderUtilityBillInvoiceBuffer(invoice: UtilityBillInvoiceData): Promise<Buffer> {
  return renderToBuffer(<UtilityBillInvoiceDocument invoice={invoice} />)
}

export function renderTenantBillPaymentReportBuffer(data: TenantBillPaymentReportData): Promise<Buffer> {
  return renderToBuffer(<TenantBillPaymentReportDocument data={data} />)
}

export function renderRentInvoiceBuffer(data: RentInvoiceData): Promise<Buffer> {
  return renderToBuffer(<RentInvoiceDocument data={data} />)
}

export function renderTenantPaymentReportBuffer(data: TenantPaymentReportData): Promise<Buffer> {
  return renderToBuffer(<TenantPaymentReportDocument data={data} />)
}

export function renderComprehensiveTenantReportBuffer(data: ComprehensiveTenantReportData): Promise<Buffer> {
  return renderToBuffer(<ComprehensiveTenantReportDocument data={data} />)
}
