import { Document } from '@react-pdf/renderer'
import { PdfInformationBlock, PdfNotes, PdfPageLayout, PdfSection, PdfSummary, PdfTable, PdfTitleBlock, PdfTwoColumn } from '@/documents/design-system'
import { missingPdfValue as missing } from '@/documents/format'
import type { FinancialDocumentData } from './FinancialDocument'

export function TenantHistoryDocument({ data, bills = false }: { data: FinancialDocumentData; bills?: boolean }) {
  const table = data.table
  const summary = (data.summary || []).filter((item): item is [string, number] => typeof item[1] === 'number')
  return <Document title={data.title} author="Interpark Enterprises Limited">
    <PdfPageLayout landscape repeatHeader reference={bills ? 'TENANT-BILL-PAYMENT-REPORT' : 'TENANT-PAYMENT-REPORT'}>
      <PdfTitleBlock classification={bills ? 'BILL PAYMENT REPORT' : 'PAYMENT REPORT'} title={bills ? 'Tenant bill payment report' : data.title} subtitle={data.subtitle} />
      <PdfTwoColumn>
        <PdfInformationBlock heading="Tenant" primary={data.recipient?.[0] || missing} details={[
          ['Property', data.recipient?.[1] || missing],
          ['Unit', data.recipient?.[2] || missing],
          ...(!bills ? [['Contact', data.recipient?.[3]?.replace(/^Contact:\s*/, '') || missing] as [string, string]] : []),
        ]} />
        <PdfInformationBlock heading="Report details" details={(data.metadata || []).map(([label, value]) => [label, value || missing])} />
      </PdfTwoColumn>
      {summary.length > 0 && <PdfSection heading="Financial summary"><PdfSummary items={summary} /></PdfSection>}
      {table && <PdfSection heading={table.heading}><PdfTable columns={table.columns} rows={table.rows} footerRow={table.footerRow} repeatHeader /></PdfSection>}
      {data.note && <PdfNotes>{data.note}</PdfNotes>}
    </PdfPageLayout>
  </Document>
}

export function TenantPaymentReportDocument({ data }: { data: FinancialDocumentData }) {
  return <TenantHistoryDocument data={data} />
}
