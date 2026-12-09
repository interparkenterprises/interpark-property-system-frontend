import type { PdfStatus } from './design-system.js'
import { financialMoney, missingPdfValue } from './format.js'
import { TenantHistoryDocument } from './tenant-history.js'

interface BillReportInvoice {
  invoiceNumber: string
  billType: 'WATER' | 'ELECTRICITY'
  billingPeriod: string
  issueDate: string
  dueDate: string
  datePaid: string | null
  units: number
  grandTotal: number
  amountPaid: number
  balance: number
  status: PdfStatus
}

/** Full authorized history and its existing summary, prepared from saved records. */
export interface TenantBillPaymentReportData {
  tenantName: string
  propertyName: string
  unitNumber: string | null
  generatedAt: string
  invoices: BillReportInvoice[]
  totals: { billed: number; paid: number; balance: number }
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi',
})
const reportDate = (value: string | null) => value ? dateFormat.format(new Date(value)) : missingPdfValue

export function TenantBillPaymentReportDocument({ data }: { data: TenantBillPaymentReportData }) {
  const { tenantName, propertyName, unitNumber, generatedAt, invoices, totals } = data
  const date = reportDate(generatedAt)
  return <TenantHistoryDocument bills data={{
    title: 'Tenant bill payment report',
    subtitle: `Bill invoices summary · Generated ${date} · Amounts in KES`,
    recipient: [tenantName, propertyName, `Unit ${unitNumber || missingPdfValue}`],
    metadata: [['Generated', date], ['Records', String(invoices.length)]],
    summary: [['Total billed', totals.billed], ['Total paid', totals.paid], ['Total balance', totals.balance]],
    table: {
      heading: `Bill invoices · ${invoices.length} ${invoices.length === 1 ? 'record' : 'records'}`,
      columns: [
        { label: 'Invoice reference', width: 1.45 }, { label: 'Type', width: 0.75 }, { label: 'Issue date', width: 0.9 }, { label: 'Due date', width: 0.9 }, { label: 'Units', width: 0.55, align: 'right' }, { label: 'Total', width: 0.85, align: 'right' }, { label: 'Paid', width: 0.85, align: 'right' }, { label: 'Date paid', width: 0.9 }, { label: 'Balance', width: 0.90, align: 'right' }, { label: 'Status', width: 0.75 },
      ],
      rows: invoices.map(invoice => [
        invoice.invoiceNumber, invoice.billType, reportDate(invoice.issueDate), reportDate(invoice.dueDate),
        String(invoice.units), financialMoney(invoice.grandTotal), financialMoney(invoice.amountPaid),
        reportDate(invoice.datePaid), financialMoney(invoice.balance), invoice.status,
      ]),
    },
    note: 'This report includes the bill invoices available to you for this tenant at the time it was generated.',
  }} />
}
