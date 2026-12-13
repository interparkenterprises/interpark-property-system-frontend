import type { ComprehensiveTenantReportData } from '@interpark/pdf'
import type { PreparedComprehensiveTenantReport } from '@/lib/preparedComprehensiveTenantReport'
import { financialMoney, financialNumber as number, missingPdfValue } from '@/documents/format'

const optionalNumber = (value: number | null) => value === null ? missingPdfValue : number(value)

export function comprehensiveTenantReportData(report: PreparedComprehensiveTenantReport): ComprehensiveTenantReportData {
  const { tenant, generatedOn, rentRows, billRows, rentTotals, billTotals, overallTotals } = report
  return {
    tenantName: tenant.fullName,
    contact: tenant.contact,
    unitNumber: tenant.unitNumber,
    taxPin: tenant.taxPin,
    monthlyRent: tenant.monthlyRent,
    generatedOn,
    rentRows: rentRows.map(row => [
      row.period, row.invoiceNo, row.issueDate, row.datePaid, number(row.rent),
      optionalNumber(row.serviceCharge), optionalNumber(row.vat), number(row.totalDue),
      number(row.amountPaid), number(row.arrears), row.status,
    ]),
    billRows: billRows.map(row => [
      row.invoiceNo, row.type, row.issueDate, row.units, financialMoney(row.rate),
      financialMoney(row.subtotal), financialMoney(row.vat), financialMoney(row.totalDue),
      financialMoney(row.amountPaid), financialMoney(row.balance), row.status,
    ]),
    rentTotals,
    billTotals,
    overallTotals,
  }
}
