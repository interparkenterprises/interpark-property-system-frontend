import { Document, Text } from '@react-pdf/renderer'
import {
  money,
  PdfInformationBlock,
  PdfPageLayout,
  PdfPaymentInstructionsBlock,
  PdfSection,
  PdfTable,
  PdfTitleBlock,
  PdfTotals,
  PdfTwoColumn,
  pdfDocumentDefinitions,
  pdfTokens,
} from '@/documents/design-system'
import type { CommissionInvoiceResponse, ManagerCommission, OtherIncome } from '@/types'
import { financialDate } from './FinancialDocument'

const { classification } = pdfDocumentDefinitions.invoice

function BankingInstructions({ record, currency }: {
  record: Pick<OtherIncome, 'bankName' | 'accountName' | 'accountNumber'>
    & Partial<Pick<OtherIncome, 'branch' | 'bankCode' | 'swiftCode'>>
  currency?: string
}) {
  return <PdfSection>
    <PdfPaymentInstructionsBlock details={[
      ['Bank', record.bankName],
      ['Account name', record.accountName],
      ['Account number', record.accountNumber],
      ['Branch', record.branch],
      ...(record.bankCode ? [['Bank code', record.bankCode] as [string, string]] : []),
      ...(record.swiftCode ? [['SWIFT code', record.swiftCode] as [string, string]] : []),
      ...(currency ? [['Currency', currency] as [string, string]] : []),
    ]} />
  </PdfSection>
}

export function CommissionInvoiceDocument({ data, commission }: {
  data: CommissionInvoiceResponse['data']
  commission: ManagerCommission
}) {
  const { invoice, vatDetails } = data
  const title = 'Commission invoice'
  const currency = invoice.currency || 'KES'
  const period = `${financialDate(commission.periodStart)} – ${financialDate(commission.periodEnd)}`
  const rate = `${new Intl.NumberFormat('en-KE', { maximumFractionDigits: 4 }).format(invoice.commissionRate * 100)}%`
  const referenceMonth = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' })
    .format(new Date(commission.periodStart)).toUpperCase()
  const referenceYear = new Date(commission.periodStart).getUTCFullYear()
  const collection = money(invoice.collectionAmount, currency)

  return <Document title={title} author="Interpark Enterprises Limited">
    <PdfPageLayout reference={invoice.invoiceNumber}>
      <PdfTitleBlock classification={classification} title={title} subtitle={invoice.propertyName} />
      <PdfTwoColumn>
        <PdfInformationBlock heading="Billed to" primary={invoice.landlordName} details={[
          ['Recipient', 'Landlord'],
          ['Address', invoice.landlordAddress || '—'],
        ]} />
        <PdfInformationBlock heading="Document details" details={[
          ['Invoice no.', invoice.invoiceNumber],
          ['Issued', financialDate(invoice.invoiceDate)],
          ['Reference', `COM-${referenceMonth}-${referenceYear}-${invoice.propertyName || 'PROPERTY'}`],
          ['Period', period],
          ['LR number', invoice.lrNumber || '—'],
          ['Status', commission.status],
        ]} />
      </PdfTwoColumn>
      <PdfTwoColumn>
        <PdfInformationBlock heading="Collection details" details={[
          ['Total collected', money(vatDetails?.originalAmount ?? invoice.collectionAmount, currency)],
          ['Commission base', money(vatDetails?.vatExclusiveBase ?? invoice.collectionAmount, currency)],
        ]} />
        <PdfInformationBlock heading="Rates" details={[
          ['Collection VAT', vatDetails ? `${vatDetails.vatType.replace(/_/g, ' ')} · ${vatDetails.vatRate}%` : '—'],
          ['Commission rate', rate],
        ]} />
      </PdfTwoColumn>
      <PdfSection heading="Invoice items">
        <PdfTable columns={[
          { label: 'Description', width: 2.6 },
          { label: 'Calculation', width: 1.45, align: 'right' },
          { label: 'Amount', width: 1.1, align: 'right' },
        ]} rows={[[invoice.description, `${collection} × ${rate}`, money(invoice.commissionAmount, currency)]]} />
      </PdfSection>
      <PdfSection>
        <PdfTotals currency={currency} items={[
          ...(invoice.vatAmount ? [['VAT', invoice.vatAmount] as [string, number]] : []),
          ['Total commission due', invoice.totalAmount],
        ]} />
      </PdfSection>
      <BankingInstructions record={invoice} currency={currency} />
    </PdfPageLayout>
  </Document>
}

export function OtherIncomeInvoiceDocument({ income }: { income: OtherIncome }) {
  const title = 'Other income invoice'
  const currency = income.currency || 'KES'
  const hasVat = income.vatType !== 'NOT_APPLICABLE'
  const vatLabel = hasVat ? `VAT (${income.vatRate ?? 0}% · ${income.vatType})` : 'VAT'
  const hasBankDetails = [
    income.bankName, income.accountName, income.accountNumber, income.branch, income.bankCode, income.swiftCode,
  ].some(Boolean)

  return <Document title={title} author="Interpark Enterprises Limited">
    <PdfPageLayout reference={income.invoiceNumber}>
      <PdfTitleBlock classification={classification} title={title} subtitle={income.category.replace(/_/g, ' ')} status={income.status} />
      <PdfTwoColumn>
        <PdfInformationBlock heading="Billed to" primary={income.clientName} details={[
          ['Company', income.clientCompany || '—'],
          ['Address', income.clientAddress || '—'],
          ['Email', income.clientEmail || '—'],
          ['Phone', income.clientPhone || '—'],
        ]} />
        <PdfInformationBlock heading="Document details" details={[
          ['Invoice no.', income.invoiceNumber],
          ['Issued', financialDate(income.issueDate)],
          ['Due', financialDate(income.dueDate)],
        ]} />
      </PdfTwoColumn>
      <PdfSection heading="Invoice items">
        <PdfTable columns={[
          { label: 'Description', width: 2.5 },
          { label: 'Qty', width: 0.4, align: 'center' },
          { label: 'Amount', width: 1, align: 'right' },
          { label: 'VAT', width: 1, align: 'right' },
          { label: 'Total', width: 1, align: 'right' },
        ]} rows={[[
          income.title,
          1,
          money(income.amount, currency),
          hasVat ? money(income.vatAmount ?? 0, currency) : 'N/A',
          money(income.totalAmount, currency),
        ]]} />
      </PdfSection>
      <PdfSection>
        <PdfTotals currency={currency} items={[
          ['Subtotal', income.amount],
          [vatLabel, income.vatAmount ?? 0],
          ['Total due', income.totalAmount],
        ]} />
      </PdfSection>
      {hasBankDetails && <BankingInstructions record={income} />}
      {income.description && <PdfSection heading="Notes">
        <Text style={{ color: pdfTokens.color.muted, lineHeight: 1.45 }}>{income.description}</Text>
      </PdfSection>}
    </PdfPageLayout>
  </Document>
}
