import { pdf } from '@react-pdf/renderer'
import { UtilityBillInvoiceDocument, type UtilityBillInvoiceData } from './utility-bill-invoice.js'

export function renderUtilityBillInvoiceBlob(invoice: UtilityBillInvoiceData): Promise<Blob> {
  return pdf(<UtilityBillInvoiceDocument invoice={invoice} />).toBlob()
}
