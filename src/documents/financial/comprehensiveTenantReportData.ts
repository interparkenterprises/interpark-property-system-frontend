import type { ComprehensiveTenantReportData } from '@interpark/pdf'
import type { BillInvoice, Invoice, PaymentReport, Tenant } from '@/types'
import { financialDate, financialMoney, pdfMonth as period, financialNumber as number } from '@/documents/format'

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

export function comprehensiveTenantReportData(
  tenant: Tenant,
  invoices: Invoice[],
  reports: PaymentReport[],
  bills: BillInvoice[],
): ComprehensiveTenantReportData {
  const rentRows = latestReports(reports).map((report) => ({ report, invoice: report.invoices?.[0] || invoices.find((invoice) => invoice.paymentReportId === report.id || invoice.paymentPeriod === report.paymentPeriod) }))
  const rentTotals = rentRows.reduce((summary, { report }) => {
    const arrears = report.status === 'PREPAID' || report.status === 'CREDIT' ? 0 : Math.max(0, Number(report.arrears || 0))
    summary.due += Number(report.totalDue || 0)
    summary.paid += Math.max(0, Number(report.totalDue || 0) - arrears)
    summary.balance += arrears
    return summary
  }, { due: 0, paid: 0, balance: 0 })
  const billTotals = bills.reduce((summary, bill) => ({ due: summary.due + Number(bill.grandTotal || 0), paid: summary.paid + Number(bill.amountPaid || 0), balance: summary.balance + Number(bill.balance || 0) }), { due: 0, paid: 0, balance: 0 })
  return {
    tenantName: tenant.fullName,
    contact: tenant.contact,
    unitNumber: tenant.unit?.unitNo,
    taxPin: tenant.KRAPin,
    monthlyRent: tenant.rent,
    generatedOn: financialDate(new Date().toISOString()),
    rentRows: rentRows.map(({ report, invoice }) => {
      const arrears = report.status === 'PREPAID' || report.status === 'CREDIT' ? 0 : Number(report.arrears || 0)
      const paid = settled(report.status) ? Number(report.totalDue || 0) : Number(report.amountPaid || 0)
      return [period(report.paymentPeriod), invoice?.invoiceNumber || '—', financialDate(invoice?.issueDate), financialDate(report.datePaid), number(report.rent), report.serviceCharge ? number(report.serviceCharge) : '—', report.vat ? number(report.vat) : '—', number(report.totalDue), number(paid), number(arrears), report.status]
    }),
    billRows: bills.map((bill) => [bill.invoiceNumber, bill.billType, financialDate(bill.issueDate), financialDate(bill.dueDate), String(bill.units), financialMoney(bill.grandTotal), financialMoney(bill.amountPaid), financialDate(bill.paymentReport?.datePaid), financialMoney(bill.balance), bill.status]),
    rentTotals,
    billTotals,
    overallTotals: {
      due: rentTotals.due + billTotals.due,
      paid: rentTotals.paid + billTotals.paid,
      balance: rentTotals.balance + billTotals.balance,
    },
  }
}
