import { Document, Text } from '@react-pdf/renderer'
import type { BillInvoice } from '@/types'
import { PdfInformationBlock, PdfPageLayout, PdfPaymentInstructionsBlock, PdfSection, PdfTable, PdfTitleBlock, PdfTotals, PdfTwoColumn, money, type PdfStatus } from '@/documents/design-system'
import { financialDate } from './FinancialDocument'

const titleCase = (value: string) => value.toLowerCase().replace(/(^|_)([a-z])/g, (_, separator: string, character: string) => `${separator === '_' ? ' ' : ''}${character.toUpperCase()}`)
const quantity = (value?: number | null) => new Intl.NumberFormat('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value || 0))

/** Renders an existing utility invoice without recalculating its bill, VAT, or balance data. */
export function UtilityBillInvoiceDocument({ invoice }: { invoice: BillInvoice }) {
  const tenant = invoice.tenant
  const property = tenant?.unit?.property
  const billType = titleCase(invoice.billType)
  const utilityUnit = invoice.billType === 'WATER' ? 'm³' : 'kWh'
  const period = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(invoice.billReferenceDate || invoice.issueDate))

  return <Document title="Utility bill invoice" author="Interpark Enterprises Limited"><PdfPageLayout reference={invoice.invoiceNumber}>
    <PdfTitleBlock classification="UTILITY INVOICE" title="Utility bill invoice" subtitle={`${billType} · ${period}`} status={invoice.status as PdfStatus} />
    <PdfTwoColumn>
      <PdfInformationBlock heading="Billed to" primary={tenant?.fullName || '—'} details={[
        ['Property', property?.name || '—'],
        ['Unit', tenant?.unit?.unitNo ? `Unit ${tenant.unit.unitNo}` : '—'],
        ['Contact', tenant?.contact || '—'],
        ['KRA PIN', tenant?.KRAPin || '—'],
      ]} />
      <PdfInformationBlock heading="Document details" details={[
        ['Invoice no.', invoice.invoiceNumber],
        ['Bill reference', invoice.billReferenceNumber],
        ['Issued', financialDate(invoice.issueDate)],
        ['Bill date', financialDate(invoice.billReferenceDate)],
        ['Due', financialDate(invoice.dueDate)],
      ]} />
    </PdfTwoColumn>
    <PdfSection heading="Meter readings"><PdfTable columns={[{ label: 'Reading', width: 2 }, { label: 'Value', width: 1, align: 'right' }, { label: 'Unit', width: 0.7 }]} rows={[
      ['Previous reading', quantity(invoice.previousReading), utilityUnit],
      ['Current reading', quantity(invoice.currentReading), utilityUnit],
      ['Total units consumed', quantity(invoice.units), utilityUnit],
    ]} /></PdfSection>
    <PdfSection heading="Invoice items"><PdfTable columns={[{ label: 'Description', width: 2 }, { label: 'Billing period', width: 1.25 }, { label: 'Rate', width: 1.1, align: 'right' }, { label: 'Amount', width: 1, align: 'right' }]} rows={[[`${billType} consumption · ${quantity(invoice.units)} ${utilityUnit}`, period, `${money(Number(invoice.chargePerUnit || 0))} / unit`, money(Number(invoice.totalAmount || 0))]]} /></PdfSection>
    <PdfSection><PdfTotals items={[
      ['Subtotal', Number(invoice.totalAmount || 0)],
      [`VAT${invoice.vatRate ? ` (${invoice.vatRate}%)` : ''}`, Number(invoice.vatAmount || 0)],
      ['Grand total', Number(invoice.grandTotal || 0)],
      ['Amount paid', Number(invoice.amountPaid || 0)],
      ['Balance due', Number(invoice.balance || 0)],
    ]} /></PdfSection>
    <PdfSection><PdfPaymentInstructionsBlock details={[
      ['Bank', property?.bank],
      ['Account name', property?.accountName],
      ['Account number', property?.accountNo],
      ['Branch', property?.branch],
    ]} /></PdfSection>
    {invoice.notes && <PdfSection heading="Notes"><Text style={{ color: '#62676d', lineHeight: 1.45 }}>{invoice.notes}</Text></PdfSection>}
  </PdfPageLayout></Document>
}
