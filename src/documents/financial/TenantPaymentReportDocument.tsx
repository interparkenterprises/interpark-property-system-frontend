import { Document, Text } from '@react-pdf/renderer'
import { PdfInformationBlock, PdfPageLayout, PdfSection, PdfSummary, PdfTable, PdfTitleBlock, PdfTwoColumn } from '@/documents/design-system'
import type { FinancialDocumentData } from './FinancialDocument'

const amounts = (data: FinancialDocumentData) => (data.summary || []).filter((item): item is [string, number] => typeof item[1] === 'number')

/** Presents the established tenant payment-report data with the shared PDF design system. */
export function TenantPaymentReportDocument({ data }: { data: FinancialDocumentData }) {
  const table = data.table
  const summary = amounts(data)
  // React-PDF does not carry a wrapped table's flow offset to its next page.
  // Explicit page chunks preserve the masthead, footer, and table heading on
  // every page without touching the underlying report rows or calculations.
  const firstPageRows = table?.rows.slice(0, 2) || []
  const remainingRows = table?.rows.slice(2) || []
  const continuationPages = Array.from({ length: Math.ceil(remainingRows.length / 12) }, (_, index) => remainingRows.slice(index * 12, (index + 1) * 12))
  const pages = [firstPageRows, ...continuationPages]

  return <Document title={data.title} author="Interpark Enterprises Limited">{pages.map((rows, pageIndex) => {
    const isFirstPage = pageIndex === 0
    const isLastPage = pageIndex === pages.length - 1
    return <PdfPageLayout key={pageIndex} landscape reference="TENANT-PAYMENT-REPORT">
      {isFirstPage && <>
        <PdfTitleBlock classification="PAYMENT REPORT" title={data.title} subtitle={data.subtitle} />
        <PdfTwoColumn>
          <PdfInformationBlock heading="Tenant" primary={data.recipient?.[0] || '—'} details={[
            ['Property', data.recipient?.[1] || '—'],
            ['Unit', data.recipient?.[2] || '—'],
            ['Contact', data.recipient?.[3]?.replace(/^Contact:\s*/, '') || '—'],
          ]} />
          <PdfInformationBlock heading="Report details" details={(data.metadata || []).map(([label, value]) => [label, value || '—'])} />
        </PdfTwoColumn>
        {summary.length > 0 && <PdfSection heading="Financial summary"><PdfSummary items={summary} /></PdfSection>}
      </>}
      {table && <PdfSection heading={isFirstPage ? table.heading : `${table.heading} · continued`}><PdfTable columns={table.columns} rows={rows} footerRow={isLastPage ? table.footerRow : undefined} /></PdfSection>}
      {isLastPage && data.note && <PdfSection heading="Notes"><Text style={{ color: '#62676d', lineHeight: 1.45 }}>{data.note}</Text></PdfSection>}
    </PdfPageLayout>
  })}</Document>
}
