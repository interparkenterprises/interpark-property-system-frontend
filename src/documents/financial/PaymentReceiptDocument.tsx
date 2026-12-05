import { Document, Text } from '@react-pdf/renderer'
import { PdfInformationBlock, PdfPageLayout, PdfSection, PdfSummary, PdfTable, PdfTitleBlock, PdfTwoColumn, money, type PdfStatus } from '@/documents/design-system'
import type { FinancialDocumentData } from './FinancialDocument'

const details = (data: FinancialDocumentData): Array<[string, string]> => [
  ['Property', data.recipient?.[1] || '—'],
  ['Unit', data.recipient?.[2] || '—'],
]

const amounts = (data: FinancialDocumentData) => (data.summary || []).filter((item): item is [string, number] => typeof item[1] === 'number')
const status = (data: FinancialDocumentData): PdfStatus | undefined => {
  const value = data.metadata?.find(([label]) => label === 'Status')?.[1]
  return value && ['PAID', 'UNPAID', 'PARTIAL', 'OVERDUE', 'PREPAID', 'CREDIT', 'CANCELLED'].includes(value) ? value as PdfStatus : undefined
}

/** Renders the existing receipt data without changing its source mapping or totals. */
export function PaymentReceiptDocument({ data }: { data: FinancialDocumentData }) {
  const lineItems = data.lines || []
  const summary = amounts(data)
  return <Document title={data.title} author="Interpark Enterprises Limited"><PdfPageLayout reference={data.metadata?.find(([label]) => label === 'Receipt no.')?.[1] || 'PAYMENT-RECEIPT'}>
    <PdfTitleBlock classification="PAYMENT RECEIPT" title="Payment receipt" subtitle={data.subtitle} status={status(data)} />
    <PdfTwoColumn>
      <PdfInformationBlock heading="Received from" primary={data.recipient?.[0] || '—'} details={details(data)} />
      <PdfInformationBlock heading="Receipt details" details={(data.metadata || []).map(([label, value]) => [label, value || '—'])} />
    </PdfTwoColumn>
    <PdfSection heading="Payment details"><PdfTable columns={[{ label: 'Description', width: 2 }, { label: 'Details', width: 2 }, { label: 'Amount received', width: 1, align: 'right' }]} rows={lineItems.map((line) => [line.description, line.detail || '—', line.amount === undefined || line.amount === null ? '—' : money(line.amount)])} /></PdfSection>
    {summary.length > 0 && <PdfSection heading="Payment summary"><PdfSummary items={summary} /></PdfSection>}
    {data.note && <PdfSection heading="Notes"><Text style={{ color: '#62676d', lineHeight: 1.45 }}>{data.note}</Text></PdfSection>}
  </PdfPageLayout></Document>
}
