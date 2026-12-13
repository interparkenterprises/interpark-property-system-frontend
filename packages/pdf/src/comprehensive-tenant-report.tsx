import { Document } from '@react-pdf/renderer'
import { PdfInformationBlock, PdfPageLayout, PdfSection, PdfTable, PdfTitleBlock, PdfTwoColumn } from './design-system.js'
import { financialMoney, missingPdfValue as missing } from './format.js'

type Totals = { due: number; paid: number; balance: number }
type RentRow = [period: string, invoice: string, issueDate: string, datePaid: string, rent: string, serviceCharge: string, vat: string, due: string, paid: string, arrears: string, status: string]
type BillRow = [invoice: string, type: string, issueDate: string, units: string, rate: string, subtotal: string, vat: string, due: string, paid: string, balance: string, status: string]

export interface ComprehensiveTenantReportData {
  tenantName: string
  contact?: string | null
  unitNumber?: string | null
  taxPin?: string | null
  monthlyRent: number
  generatedOn: string
  rentRows: RentRow[]
  billRows: BillRow[]
  rentTotals: Totals
  billTotals: Totals
  overallTotals: Totals
}

const totalCells = ({ due, paid, balance }: Totals) => [financialMoney(due), financialMoney(paid), financialMoney(balance)]

export function ComprehensiveTenantReportDocument({ data }: { data: ComprehensiveTenantReportData }) {
  const { rentRows, billRows, rentTotals, billTotals, overallTotals } = data
  const ref = 'COMPREHENSIVE-TENANT-REPORT'
  return <Document title="Comprehensive payment report" author="Interpark Enterprises Limited">
    <PdfPageLayout landscape repeatHeader reference={ref}>
      <PdfTitleBlock classification="TENANT FINANCIALS" title="Comprehensive payment report" subtitle={`Generated on: ${data.generatedOn}`} /><PdfTwoColumn><PdfInformationBlock heading="Tenant information" primary={data.tenantName} details={[[ "Contact", data.contact || missing], ["Unit", data.unitNumber || missing], ["KRA PIN", data.taxPin || missing], ["Monthly rent", financialMoney(data.monthlyRent)]]} /><PdfInformationBlock heading="Report details" details={[[ "Rent records", String(rentRows.length)], ["Bill invoices", String(billRows.length)]]} /></PdfTwoColumn>
      <PdfSection heading="Rent payment history"><PdfTable columns={[{ label: 'Period', width: 0.74 }, { label: 'Invoice #', width: 1.25 }, { label: 'Issue date', width: 0.78 }, { label: 'Date paid', width: 0.78 }, { label: 'Rent', width: 0.7, align: 'right' }, { label: 'Service charge', width: 0.82, align: 'right' }, { label: 'VAT', width: 0.52, align: 'right' }, { label: 'Total due', width: 0.78, align: 'right' }, { label: 'Amount paid', width: 0.82, align: 'right' }, { label: 'Arrears', width: 0.72, align: 'right' }, { label: 'Status', width: 0.65 }]} repeatHeader rows={rentRows} /></PdfSection>
    </PdfPageLayout>
    <PdfPageLayout landscape repeatHeader reference={ref}>
      <PdfTitleBlock classification="TENANT FINANCIALS" title="Bill payment history" subtitle={`${billRows.length} bill invoice${billRows.length === 1 ? '' : 's'}`} />
      <PdfSection heading="Bill payment history"><PdfTable columns={[{ label: 'Invoice #', width: 1.25 }, { label: 'Type', width: 0.72 }, { label: 'Issue date', width: 0.78 }, { label: 'Units', width: 0.48, align: 'right' }, { label: 'Rate', width: 0.72, align: 'right' }, { label: 'Amount', width: 0.82, align: 'right' }, { label: 'VAT', width: 0.72, align: 'right' }, { label: 'Total', width: 0.8, align: 'right' }, { label: 'Amount paid', width: 0.85, align: 'right' }, { label: 'Balance', width: 0.8, align: 'right' }, { label: 'Status', width: 0.68 }]} repeatHeader rows={billRows} /></PdfSection>
      <PdfSection heading="Comprehensive summary" keepTogether><PdfTable columns={[{ label: 'Category', width: 1 }, { label: 'Total due', width: 1.2, align: 'right' }, { label: 'Total paid', width: 1.2, align: 'right' }, { label: 'Balance', width: 1.2, align: 'right' }]} rows={[[ "Rent", ...totalCells(rentTotals)], ["Bills", ...totalCells(billTotals)]]} footerRow={['Overall', ...totalCells(overallTotals)]} /></PdfSection>
    </PdfPageLayout>
  </Document>
}
