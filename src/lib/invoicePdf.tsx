import { pdf } from '@react-pdf/renderer'
import { InvoiceDocument } from '@/documents/financial/InvoiceDocument'
import type { Invoice } from '@/types'

export async function createInvoicePdf(invoice: Invoice) {
  return pdf(<InvoiceDocument invoice={invoice} />).toBlob()
}
