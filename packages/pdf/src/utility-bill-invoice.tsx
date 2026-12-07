import { Document } from '@react-pdf/renderer'
import type { ComponentProps } from 'react'
import { PdfInformationBlock, PdfNotes, PdfPageLayout, PdfPaymentInstructionsBlock, PdfSection, PdfTable, PdfTitleBlock, PdfTotals, PdfTwoColumn, money, type PdfStatus } from './design-system.js'
import { financialNumber as quantity, missingPdfValue, pdfMonth } from './format.js'

const invoiceDateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi',
})
const invoiceDate = (value?: string | Date | null) =>
  value ? invoiceDateFormat.format(new Date(value)) : missingPdfValue

const titleCase = (value: string) => value.toLowerCase().replace(/(^|_)([a-z])/g, (_, separator: string, character: string) => `${separator === '_' ? ' ' : ''}${character.toUpperCase()}`)

interface UtilityBillTenant {
  fullName: string
  contact?: string | null
  KRAPin?: string | null
  unit?: {
    unitNo?: string | null
    property?: {
      name?: string | null
      bank?: string | null
      accountName?: string | null
      accountNo?: string | null
      branch?: string | null
      branchCode?: string | null
    } | null
  } | null
}

/** The saved invoice presentation fields. Numbers are supplied by the caller. */
export interface UtilityBillInvoiceData {
  invoiceNumber: string
  billReferenceNumber: string
  issueDate: string | Date
  billReferenceDate?: string | Date | null
  dueDate: string | Date
  billType: 'WATER' | 'ELECTRICITY'
  previousReading?: number | null
  currentReading?: number | null
  units: number
  chargePerUnit: number
  totalAmount: number
  vatRate?: number | null
  vatAmount?: number | null
  grandTotal: number
  amountPaid: number
  balance: number
  status: PdfStatus
  tenant?: UtilityBillTenant | null
  notes?: string | null
}

/** Renders an existing utility invoice without recalculating its bill, VAT, or balance data. */
export function UtilityBillInvoiceDocument({ invoice }: { invoice: UtilityBillInvoiceData }) {
  const tenant = invoice.tenant
  const property = tenant?.unit?.property
  const billType = titleCase(invoice.billType)
  const utilityUnit = invoice.billType === 'WATER' ? 'm³' : 'kWh'
  const period = pdfMonth(invoice.billReferenceDate || invoice.issueDate)
  const paymentDetails: ComponentProps<typeof PdfPaymentInstructionsBlock>['details'] = [
    ['Bank', property?.bank],
    ['Account name', property?.accountName],
    ['Account number', property?.accountNo],
    ['Branch', property?.branch],
  ]
  if (property?.branchCode) paymentDetails.push(['Branch code', property.branchCode])

  return <Document title="Utility bill invoice" author="Interpark Enterprises Limited"><PdfPageLayout reference={invoice.invoiceNumber}>
    <PdfTitleBlock classification="UTILITY INVOICE" title="Utility bill invoice" subtitle={`${billType} · ${period}`} status={invoice.status} />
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
        ['Issued', invoiceDate(invoice.issueDate)],
        ['Bill date', invoiceDate(invoice.billReferenceDate)],
        ['Due', invoiceDate(invoice.dueDate)],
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
    <PdfSection><PdfPaymentInstructionsBlock details={paymentDetails} /></PdfSection>
    {invoice.notes && <PdfNotes>{invoice.notes}</PdfNotes>}
  </PdfPageLayout></Document>
}
