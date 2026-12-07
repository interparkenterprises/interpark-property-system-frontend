import { renderToBuffer } from '@react-pdf/renderer'
import { UtilityBillInvoiceDocument, type UtilityBillInvoiceData } from './utility-bill-invoice.js'

export function renderUtilityBillInvoiceBuffer(invoice: UtilityBillInvoiceData): Promise<Buffer> {
  return renderToBuffer(<UtilityBillInvoiceDocument invoice={invoice} />)
}
