import { Document } from '@react-pdf/renderer'
import type { BillInvoice, Invoice, PaymentReport, Tenant } from '@/types'
import { PdfInformationBlock, PdfPageLayout, PdfSection, PdfTable, PdfTitleBlock, PdfTwoColumn } from '@/documents/design-system'
import { financialDate, financialMoney } from './FinancialDocument'

const period = (value?: string | null) => value ? new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(value)) : '—'
const number = (value?: number | null) => new Intl.NumberFormat('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value || 0))
const chunks = <T,>(items: T[], size: number) => Array.from({ length: Math.max(1, Math.ceil(items.length / size)) }, (_, index) => items.slice(index * size, (index + 1) * size))
const settled = (status: PaymentReport['status']) => status === 'PAID' || status === 'PREPAID' || status === 'CREDIT'

function latestReports(reports: PaymentReport[]) {
  const byPeriod = new Map<string, PaymentReport>()
  reports.forEach((report) => {
    const key = report.paymentPeriod ? new Date(report.paymentPeriod).toISOString().slice(0, 7) : report.id
    const current = byPeriod.get(key)
    if (!current || new Date(report.updatedAt || report.createdAt).getTime() > new Date(current.updatedAt || current.createdAt).getTime()) byPeriod.set(key, report)
  })
  return [...byPeriod.values()].sort((left, right) => new Date(right.paymentPeriod).getTime() - new Date(left.paymentPeriod).getTime())
}

function SummaryTable({ rows }: { rows: Array<[string, number, number, number]> }) {
  return <PdfTable columns={[{ label: 'Category', width: 1 }, { label: 'Total due', width: 1.2, align: 'right' }, { label: 'Total paid', width: 1.2, align: 'right' }, { label: 'Balance', width: 1.2, align: 'right' }]} rows={rows.map(([category, due, paid, balance]) => [category, financialMoney(due), financialMoney(paid), financialMoney(balance)])} footerRow={['Overall', financialMoney(rows.reduce((sum, [, due]) => sum + due, 0)), financialMoney(rows.reduce((sum, [, , paid]) => sum + paid, 0)), financialMoney(rows.reduce((sum, [, , , balance]) => sum + balance, 0))]} />
}

/** Uses the approved D08 report structure and does not recalculate source records. */
export function ComprehensiveTenantReportDocument({ tenant, invoices, reports, bills }: { tenant: Tenant; invoices: Invoice[]; reports: PaymentReport[]; bills: BillInvoice[] }) {
  const rentRows = latestReports(reports).map((report) => ({ report, invoice: report.invoices?.[0] || invoices.find((invoice) => invoice.paymentReportId === report.id || invoice.paymentPeriod === report.paymentPeriod) }))
  const rentTotals = rentRows.reduce((summary, { report }) => {
    const arrears = report.status === 'PREPAID' || report.status === 'CREDIT' ? 0 : Math.max(0, Number(report.arrears || 0))
    summary.due += Number(report.totalDue || 0)
    summary.paid += Math.max(0, Number(report.totalDue || 0) - arrears)
    summary.balance += arrears
    return summary
  }, { due: 0, paid: 0, balance: 0 })
  const billTotals = bills.reduce((summary, bill) => ({ due: summary.due + Number(bill.grandTotal || 0), paid: summary.paid + Number(bill.amountPaid || 0), balance: summary.balance + Number(bill.balance || 0) }), { due: 0, paid: 0, balance: 0 })
  // The tenant-information block leaves room for four rows on page one. Later
  // pages can carry ten rows with their own masthead and table heading.
  const rentPages = [rentRows.slice(0, 4), ...chunks(rentRows.slice(4), 10)]
  const billPages = chunks(bills, 15)
  const ref = 'COMPREHENSIVE-TENANT-REPORT'
  return <Document title="Comprehensive payment report" author="Interpark Enterprises Limited">
    {rentPages.map((rows, pageIndex) => <PdfPageLayout key={`rent-${pageIndex}`} reference={ref} landscape>
      {pageIndex === 0 && <><PdfTitleBlock classification="TENANT FINANCIALS" title="Comprehensive payment report" subtitle={`Generated on: ${financialDate(new Date().toISOString())}`} /><PdfTwoColumn><PdfInformationBlock heading="Tenant information" primary={tenant.fullName} details={[["Contact", tenant.contact || '—'], ["Unit", tenant.unit?.unitNo || '—'], ["KRA PIN", tenant.KRAPin || '—'], ["Monthly rent", financialMoney(tenant.rent)]]} /><PdfInformationBlock heading="Report details" details={[["Rent records", String(rentRows.length)], ["Bill invoices", String(bills.length)]]} /></PdfTwoColumn></>}
      <PdfSection heading={pageIndex === 0 ? 'Rent payment history' : 'Rent payment history · continued'}><PdfTable columns={[{ label: 'Period', width: 0.74 }, { label: 'Invoice #', width: 1.25 }, { label: 'Issue date', width: 0.78 }, { label: 'Date paid', width: 0.78 }, { label: 'Rent', width: 0.7, align: 'right' }, { label: 'Service charge', width: 0.82, align: 'right' }, { label: 'VAT', width: 0.52, align: 'right' }, { label: 'Total due', width: 0.78, align: 'right' }, { label: 'Amount paid', width: 0.82, align: 'right' }, { label: 'Arrears', width: 0.72, align: 'right' }, { label: 'Status', width: 0.65 }]} rows={rows.map(({ report, invoice }) => {
        const arrears = report.status === 'PREPAID' || report.status === 'CREDIT' ? 0 : Number(report.arrears || 0)
        const paid = settled(report.status) ? Number(report.totalDue || 0) : Number(report.amountPaid || 0)
        return [period(report.paymentPeriod), invoice?.invoiceNumber || '—', financialDate(invoice?.issueDate), financialDate(report.datePaid), number(report.rent), report.serviceCharge ? number(report.serviceCharge) : '—', report.vat ? number(report.vat) : '—', number(report.totalDue), number(paid), number(arrears), report.status]
      })} /></PdfSection>
    </PdfPageLayout>)}
    {billPages.map((pageBills, pageIndex) => <PdfPageLayout key={`bills-${pageIndex}`} reference={ref} landscape>
      <PdfTitleBlock classification="TENANT FINANCIALS" title="Bill payment history" subtitle={pageIndex ? 'Continuation' : `${bills.length} bill invoice${bills.length === 1 ? '' : 's'}`} />
      <PdfSection heading="Bill payment history"><PdfTable columns={[{ label: 'Invoice #', width: 1.25 }, { label: 'Type', width: 0.72 }, { label: 'Issue date', width: 0.78 }, { label: 'Due date', width: 0.78 }, { label: 'Units', width: 0.52, align: 'right' }, { label: 'Total', width: 0.8, align: 'right' }, { label: 'Amount paid', width: 0.85, align: 'right' }, { label: 'Date paid', width: 0.8 }, { label: 'Balance', width: 0.8, align: 'right' }, { label: 'Status', width: 0.68 }]} rows={pageBills.map((bill) => [bill.invoiceNumber, bill.billType, financialDate(bill.issueDate), financialDate(bill.dueDate), String(bill.units), financialMoney(bill.grandTotal), financialMoney(bill.amountPaid), financialDate(bill.paymentReport?.datePaid), financialMoney(bill.balance), bill.status])} /></PdfSection>
      {pageIndex === billPages.length - 1 && <PdfSection heading="Comprehensive summary"><SummaryTable rows={[["Rent", rentTotals.due, rentTotals.paid, rentTotals.balance], ["Bills", billTotals.due, billTotals.paid, billTotals.balance]]} /></PdfSection>}
    </PdfPageLayout>)}
  </Document>
}
