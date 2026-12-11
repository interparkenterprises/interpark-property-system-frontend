import { Document } from '@react-pdf/renderer'
import { PdfInformationBlock, PdfNotes, PdfPageLayout, PdfPaymentInstructionsBlock, PdfSection, PdfTable, PdfTitleBlock, PdfTotals, PdfTwoColumn, money, type PdfStatus } from './design-system.js'
import { missingPdfValue as missing } from './format.js'

export interface RentInvoiceData {
  variant: 'pro-forma' | 'balance'
  invoiceNumber: string
  period: string
  issued: string
  due: string
  paymentRecord?: string | null
  tenantName?: string | null
  propertyName?: string | null
  unitNumber?: string | null
  taxPin?: string | null
  paymentInstructions: {
    bank?: string | null
    accountName?: string | null
    accountNo?: string | null
    branch?: string | null
  }
  rent: number
  serviceCharge: number
  itemVat: number
  subtotal: number
  vat: number
  totalDue: number
  amountPaid: number
  balance: number
  status: PdfStatus
  notes?: string | null
}

export function RentInvoiceDocument({ data }: { data: RentInvoiceData }) {
  const balance = data.variant === 'balance'
  const title = balance ? 'Balance invoice' : 'Pro Forma Invoice'
  const { period, paymentInstructions } = data
  const items: Array<[string, number]> = [['Monthly rent', data.rent], ['Service charge', data.serviceCharge], ['VAT', data.itemVat]]

  return <Document title={title} author="Interpark Enterprises Limited"><PdfPageLayout reference={data.invoiceNumber}>
    <PdfTitleBlock classification="INVOICE" title={title} subtitle={balance ? `Outstanding payment · ${period}` : period} status={data.status} />
    <PdfTwoColumn>
      <PdfInformationBlock heading="Billed to" primary={data.tenantName || missing} details={[[ "Property", data.propertyName || missing], ['Unit', data.unitNumber ? `Unit ${data.unitNumber}` : missing], ['KRA PIN', data.taxPin || missing]]} />
      <PdfInformationBlock heading="Document details" details={[[ "Invoice no.", data.invoiceNumber], ['Payment period', period], ['Issued', data.issued], ['Due', data.due], ...(balance ? [['Payment record', data.paymentRecord || missing] as [string, string]] : [])]} />
    </PdfTwoColumn>
    <PdfSection heading="Invoice items"><PdfTable columns={[{ label: 'Description', width: 2.1 }, { label: 'Billing period', width: 1.25 }, { label: 'Qty', width: 0.45, align: 'center' }, { label: 'Amount', width: 0.9, align: 'right' }]} rows={items.filter(([, amount]) => amount !== 0).map(([description, amount]) => [description, period, '1', money(amount)])} /></PdfSection>
    <PdfSection><PdfTotals items={[[ "Subtotal", data.subtotal], ['VAT', data.vat], ['Grand total', data.totalDue], ['Amount paid', data.amountPaid], [balance ? 'Outstanding balance' : 'Balance due', data.balance]]} /></PdfSection>
    <PdfSection><PdfPaymentInstructionsBlock details={[[ "Bank", paymentInstructions.bank], ['Account name', paymentInstructions.accountName], ['Account number', paymentInstructions.accountNo], ['Branch', paymentInstructions.branch]]} /></PdfSection>
    {data.notes && <PdfNotes>{data.notes}</PdfNotes>}
  </PdfPageLayout></Document>
}
