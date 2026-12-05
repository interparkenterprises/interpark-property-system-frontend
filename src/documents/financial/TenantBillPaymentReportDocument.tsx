import { Document, Text } from '@react-pdf/renderer'
import { PdfInformationBlock, PdfPageLayout, PdfSection, PdfSummary, PdfTable, PdfTitleBlock, PdfTwoColumn } from '@/documents/design-system'
import type { FinancialDocumentData } from './FinancialDocument'

const amounts = (data: FinancialDocumentData) => (data.summary || []).filter((item): item is [string, number] => typeof item[1] === 'number')

/** Bill-payment report shell. Source rows and totals remain in financialPdf.tsx. */
export function TenantBillPaymentReportDocument({ data }: { data: FinancialDocumentData }) {
  const table = data.table
  const summary = amounts(data)
  const rows = table?.rows || []
  const pages = Array.from({ length: Math.max(1, Math.ceil(rows.length / 14)) }, (_, index) => rows.slice(index * 14, (index + 1) * 14))
  return <Document title={data.title} author="Interpark Enterprises Limited">{pages.map((pageRows, pageIndex) => {
    const first = pageIndex === 0
    const last = pageIndex === pages.length - 1
    return <PdfPageLayout key={pageIndex} landscape reference="TENANT-BILL-PAYMENT-REPORT">
      {first && <><PdfTitleBlock classification="BILL PAYMENT REPORT" title="Tenant bill payment report" subtitle={data.subtitle} /><PdfTwoColumn><PdfInformationBlock heading="Tenant" primary={data.recipient?.[0] || '—'} details={[['Property', data.recipient?.[1] || '—'], ['Unit', data.recipient?.[2] || '—']]} /><PdfInformationBlock heading="Report details" details={(data.metadata || []).map(([label, value]) => [label, value || '—'])} /></PdfTwoColumn>{summary.length > 0 && <PdfSection heading="Financial summary"><PdfSummary items={summary} /></PdfSection>}</>}
      {table && <PdfSection heading={first ? table.heading : `${table.heading} · continued`}><PdfTable columns={table.columns} rows={pageRows} footerRow={last ? table.footerRow : undefined} /></PdfSection>}
      {last && data.note && <PdfSection heading="Notes"><Text style={{ color: '#62676d', lineHeight: 1.45 }}>{data.note}</Text></PdfSection>}
    </PdfPageLayout>
  })}</Document>
}
