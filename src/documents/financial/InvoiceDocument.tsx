import { Document, Text } from '@react-pdf/renderer'
import type { Invoice } from '@/types'
import { PdfInformationBlock, PdfPageLayout, PdfPaymentInstructionsBlock, PdfSection, PdfTable, PdfTitleBlock, PdfTotals, PdfTwoColumn, money, type PdfStatus } from '@/documents/design-system'

const date = (value?: string) => value ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value)) : '—'
const isBalance = (invoice: Invoice) => Boolean(invoice.paymentReportId && invoice.amountPaid > 0 && invoice.balance > 0)

function invoiceAmounts(invoice: Invoice) {
  const tenant = invoice.tenant
  const rent = Number(invoice.rent || 0)
  const serviceCharge = Number(invoice.serviceCharge || 0)
  const rentVatRate = Number(tenant?.vatRate || 0)
  const serviceChargeVatRate = Number(tenant?.serviceCharge?.vatRate || 0)
  const rentVat = tenant?.vatType === 'EXCLUSIVE' ? rent * rentVatRate / 100 : tenant?.vatType === 'INCLUSIVE' && rentVatRate > 0 ? rent - rent / (1 + rentVatRate / 100) : 0
  const serviceChargeVat = tenant?.serviceCharge?.vatType === 'EXCLUSIVE' ? serviceCharge * serviceChargeVatRate / 100 : tenant?.serviceCharge?.vatType === 'INCLUSIVE' && serviceChargeVatRate > 0 ? serviceCharge - serviceCharge / (1 + serviceChargeVatRate / 100) : 0
  const subtotal = (tenant?.vatType === 'INCLUSIVE' ? rent - rentVat : rent) + (tenant?.serviceCharge?.vatType === 'INCLUSIVE' ? serviceCharge - serviceChargeVat : serviceCharge)
  return { subtotal, vat: rentVat + serviceChargeVat }
}

export function InvoiceDocument({ invoice }: { invoice: Invoice }) {
  const balance = isBalance(invoice)
  const tenant = invoice.tenant
  const property = tenant?.unit?.property
  const title = balance ? 'Balance invoice' : 'Pro Forma Invoice'
  const period = invoice.paymentPeriod || 'Billing period not supplied'
  const items = [
    ['Monthly rent', period, 1, Number(invoice.rent || 0)],
    ['Service charge', period, 1, Number(invoice.serviceCharge || 0)],
    ['VAT', period, 1, Number(invoice.vat || 0)],
  ].filter((item) => item[3] !== 0)
  const amounts = invoiceAmounts(invoice)
  return <Document title={title} author="Interpark Enterprises Limited"><PdfPageLayout reference={invoice.invoiceNumber}>
    <PdfTitleBlock classification="INVOICE" title={title} subtitle={balance ? `Outstanding payment · ${period}` : period} status={invoice.status as PdfStatus} />
    <PdfTwoColumn>
      <PdfInformationBlock heading="Billed to" primary={tenant?.fullName || '—'} details={[["Property", property?.name || '—'], ['Unit', tenant?.unit?.unitNo ? `Unit ${tenant.unit.unitNo}` : '—'], ['KRA PIN', tenant?.KRAPin || '—']]} />
      <PdfInformationBlock heading="Document details" details={[["Invoice no.", invoice.invoiceNumber], ['Payment period', period], ['Issued', date(invoice.issueDate)], ['Due', date(invoice.dueDate)], ...(balance ? [['Payment record', invoice.paymentReportId || '—'] as [string, string]] : [])]} />
    </PdfTwoColumn>
    <PdfSection heading="Invoice items"><PdfTable columns={[{ label: 'Description', width: 2.1 }, { label: 'Billing period', width: 1.25 }, { label: 'Qty', width: 0.45, align: 'center' }, { label: 'Amount', width: 0.9, align: 'right' }]} rows={items.map(([description, detail, quantity, amount]) => [String(description), String(detail), String(quantity), money(Number(amount))])} /></PdfSection>
    <PdfSection><PdfTotals items={[["Subtotal", amounts.subtotal], ['VAT', amounts.vat], ['Grand total', Number(invoice.totalDue || 0)], ['Amount paid', Number(invoice.amountPaid || 0)], [balance ? 'Outstanding balance' : 'Balance due', Number(invoice.balance || 0)]]} /></PdfSection>
    <PdfSection><PdfPaymentInstructionsBlock details={[["Bank", property?.bank], ['Account name', property?.accountName], ['Account number', property?.accountNo], ['Branch', property?.branch]]} /></PdfSection>
    {invoice.notes && <PdfSection heading="Notes"><Text style={{ color: '#62676d', lineHeight: 1.45 }}>{invoice.notes}</Text></PdfSection>}
  </PdfPageLayout></Document>
}
