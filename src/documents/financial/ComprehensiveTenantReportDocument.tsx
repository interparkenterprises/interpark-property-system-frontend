import { Document } from '@react-pdf/renderer'
import type { BillInvoice, Invoice, PaymentReport, Tenant } from '@/types'
import { PdfInformationBlock, PdfPageLayout, PdfSection, PdfTable, PdfTitleBlock, PdfTwoColumn } from '@/documents/design-system'
import { financialDate, financialMoney } from './FinancialDocument'

import { pdfMonth as period, financialNumber as number } from '@/documents/format'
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
  const ref = 'COMPREHENSIVE-TENANT-REPORT'
  return <Document title="Comprehensive payment report" author="Interpark Enterprises Limited">
    <PdfPageLayout landscape repeatHeader reference={ref}>
      <PdfTitleBlock classification="TENANT FINANCIALS" title="Comprehensive payment report" subtitle={`Generated on: ${financialDate(new Date().toISOString())}`} /><PdfTwoColumn><PdfInformationBlock heading="Tenant information" primary={tenant.fullName} details={[["Contact", tenant.contact || '—'], ["Unit", tenant.unit?.unitNo || '—'], ["KRA PIN", tenant.KRAPin || '—'], ["Monthly rent", financialMoney(tenant.rent)]]} /><PdfInformationBlock heading="Report details" details={[["Rent records", String(rentRows.length)], ["Bill invoices", String(bills.length)]]} /></PdfTwoColumn>
      <PdfSection heading="Rent payment history"><PdfTable columns={[{ label: 'Period', width: 0.74 }, { label: 'Invoice #', width: 1.25 }, { label: 'Issue date', width: 0.78 }, { label: 'Date paid', width: 0.78 }, { label: 'Rent', width: 0.7, align: 'right' }, { label: 'Service charge', width: 0.82, align: 'right' }, { label: 'VAT', width: 0.52, align: 'right' }, { label: 'Total due', width: 0.78, align: 'right' }, { label: 'Amount paid', width: 0.82, align: 'right' }, { label: 'Arrears', width: 0.72, align: 'right' }, { label: 'Status', width: 0.65 }]} repeatHeader rows={rentRows.map(({ report, invoice }) => {
        const arrears = report.status === 'PREPAID' || report.status === 'CREDIT' ? 0 : Number(report.arrears || 0)
        const paid = settled(report.status) ? Number(report.totalDue || 0) : Number(report.amountPaid || 0)
        return [period(report.paymentPeriod), invoice?.invoiceNumber || '—', financialDate(invoice?.issueDate), financialDate(report.datePaid), number(report.rent), report.serviceCharge ? number(report.serviceCharge) : '—', report.vat ? number(report.vat) : '—', number(report.totalDue), number(paid), number(arrears), report.status]
      })} /></PdfSection>
    </PdfPageLayout>
    <PdfPageLayout landscape repeatHeader reference={ref}>
      <PdfTitleBlock classification="TENANT FINANCIALS" title="Bill payment history" subtitle={`${bills.length} bill invoice${bills.length === 1 ? '' : 's'}`} />
      <PdfSection heading="Bill payment history"><PdfTable columns={[{ label: 'Invoice #', width: 1.25 }, { label: 'Type', width: 0.72 }, { label: 'Issue date', width: 0.78 }, { label: 'Due date', width: 0.78 }, { label: 'Units', width: 0.52, align: 'right' }, { label: 'Total', width: 0.8, align: 'right' }, { label: 'Amount paid', width: 0.85, align: 'right' }, { label: 'Date paid', width: 0.8 }, { label: 'Balance', width: 0.8, align: 'right' }, { label: 'Status', width: 0.68 }]} repeatHeader rows={bills.map((bill) => [bill.invoiceNumber, bill.billType, financialDate(bill.issueDate), financialDate(bill.dueDate), String(bill.units), financialMoney(bill.grandTotal), financialMoney(bill.amountPaid), financialDate(bill.paymentReport?.datePaid), financialMoney(bill.balance), bill.status])} /></PdfSection>
      <PdfSection heading="Comprehensive summary" keepTogether><SummaryTable rows={[["Rent", rentTotals.due, rentTotals.paid, rentTotals.balance], ["Bills", billTotals.due, billTotals.paid, billTotals.balance]]} /></PdfSection>
    </PdfPageLayout>
  </Document>
}
