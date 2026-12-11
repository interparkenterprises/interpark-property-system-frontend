import { billInvoicesAPI } from '@/lib/api'
import { downloadBlob } from '@/lib/documentDownload'
import { billInvoiceFilename } from '@/lib/financialFilename'
import { createUtilityBillInvoicePdf } from '@/lib/financialPdf'

export async function downloadUtilityBillInvoice(invoiceId: string) {
  const invoice = await billInvoicesAPI.getById(invoiceId)
  downloadBlob(await createUtilityBillInvoicePdf(invoice), billInvoiceFilename(invoice))
}
