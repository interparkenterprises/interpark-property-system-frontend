import { Document, Text, View } from '@react-pdf/renderer'
import type { DailyReport } from '@/types'
import { PdfInformationBlock, PdfPageLayout, PdfSection, PdfTable, PdfTitleBlock, PdfTwoColumn, money } from '@/documents/design-system'
import { financialDate } from '@/documents/financial/FinancialDocument'

const text = (value?: string | number | null) => value === undefined || value === null || value === '' ? '—' : String(value)
const list = (values?: string[]) => values?.filter(Boolean).join(', ') || '—'
const amount = (value?: number) => value === undefined ? '—' : money(value)

function Narrative({ label, value }: { label: string; value?: string | null }) {
  return <View style={{ marginBottom: 8 }} wrap={false}><Text style={{ fontSize: 8, fontWeight: 700, color: '#425466', marginBottom: 3 }}>{label}</Text><Text style={{ fontSize: 8.5, lineHeight: 1.4 }}>{text(value)}</Text></View>
}

/** Uses only the existing DailyReport fields; missing reference-only fields remain deliberately absent. */
export function DailyOperationsReportDocument({ report }: { report: DailyReport }) {
  const financial = report.financial
  return <Document title={`Daily operations report ${financialDate(report.reportDate)}`} author="Interpark Enterprises Limited">
    <PdfPageLayout reference={report.id}>
      <PdfTitleBlock classification="PROPERTY MANAGEMENT" title="Property manager daily operations report" subtitle="Daily operations and management documentation" />
      <PdfTwoColumn>
        <PdfInformationBlock heading="Property" primary={report.property?.name || '—'} details={[
          ['Location', report.property?.address || '—'], ['Landlord', report.property?.landlord?.name || '—'], ['Report date', financialDate(report.reportDate)], ['Day', new Intl.DateTimeFormat('en-GB', { weekday: 'long' }).format(new Date(report.reportDate))],
        ]} />
        <PdfInformationBlock heading="Report details" details={[
          ['Prepared by', report.preparedBy], ['Time submitted', report.timeSubmitted || '—'], ['Status', report.status], ['Reviewed by', report.reviewedBy || '—'], ['Reviewed at', financialDate(report.reviewedAt)],
        ]} />
      </PdfTwoColumn>
      {report.overview && <PdfSection heading="Overview"><Narrative label="Daily summary" value={report.overview.summary} /><Narrative label="Issues encountered" value={report.overview.issuesEncountered} /><Narrative label="Resolutions" value={report.overview.resolutions} /><Narrative label="Recommendations" value={report.overview.recommendations} /></PdfSection>}
      <PdfSection heading="1. Security report"><PdfTable columns={[{ label: 'Incidents', width: 0.7 }, { label: 'Patrols', width: 0.7 }, { label: 'Access control', width: 1.5 }, { label: 'CCTV status', width: 1.1 }]} rows={[[text(report.security?.incidents), text(report.security?.patrols), text(report.security?.accessControl), text(report.security?.cctvStatus)]]} /><Narrative label="Security notes" value={report.security?.notes} /></PdfSection>
      <PdfSection heading="2. Cleaning & sanitation"><PdfTable columns={[{ label: 'Rating', width: 0.55 }, { label: 'Areas inspected', width: 1.7 }, { label: 'Issues found', width: 1.7 }]} rows={[[report.cleanliness?.rating ? `${report.cleanliness.rating}/5` : '—', list(report.cleanliness?.areasInspected), list(report.cleanliness?.issues)]]} /><Narrative label="Cleanliness notes" value={report.cleanliness?.notes} /></PdfSection>
      <PdfSection heading="3. Maintenance & repairs"><PdfTable columns={[{ label: 'Completed', width: 0.8 }, { label: 'Pending', width: 0.8 }, { label: 'Urgent', width: 0.8 }, { label: 'Notes', width: 2 }]} rows={[[text(report.maintenance?.completedTasks), text(report.maintenance?.pendingTasks), text(report.maintenance?.urgentIssues), text(report.maintenance?.notes)]]} />
        {(report.maintenance?.repairs?.length ?? 0) > 0 && <View style={{ marginTop: 8 }}><Text style={{ fontSize: 8, fontWeight: 700, color: '#425466', marginBottom: 4 }}>Repair details</Text><PdfTable columns={[{ label: 'Description', width: 2 }, { label: 'Status', width: 0.9 }, { label: 'Cost', width: 0.8, align: 'right' }, { label: 'Notes', width: 1.5 }]} rows={report.maintenance!.repairs!.map((repair) => [repair.description, repair.status, repair.cost === undefined ? '—' : money(repair.cost), repair.notes || '—'])} /></View>}
      </PdfSection>
      <PdfSection heading="4. Tenants' complaints & requests"><PdfTable columns={[{ label: 'Complaints', width: 0.8 }, { label: 'Resolved', width: 0.8 }, { label: 'Pending', width: 0.8 }, { label: 'Notes', width: 2 }]} rows={[[text(report.tenantIssues?.complaints), text(report.tenantIssues?.resolved), text(report.tenantIssues?.pending), text(report.tenantIssues?.notes)]]} />
        {(report.tenantIssues?.issues?.length ?? 0) > 0 && <View style={{ marginTop: 8 }}><PdfTable columns={[{ label: 'Tenant', width: 1 }, { label: 'Unit', width: 0.6 }, { label: 'Issue', width: 1.8 }, { label: 'Status', width: 0.9 }, { label: 'Reported', width: 0.9 }]} rows={report.tenantIssues!.issues!.map((issue) => [issue.tenantName, issue.unit, issue.issue, issue.status, financialDate(issue.dateReported)])} /></View>}
      </PdfSection>
    </PdfPageLayout>
    <PdfPageLayout reference={report.id}>
      <PdfSection heading="5. Bookings & occupancy"><PdfTable columns={[{ label: 'Total units', width: 0.8 }, { label: 'Occupied', width: 0.8 }, { label: 'Vacant', width: 0.8 }, { label: 'Occupancy', width: 0.9 }, { label: 'New tenants', width: 0.9 }, { label: 'Move-outs', width: 0.8 }]} rows={[[text(report.occupancy?.totalUnits), text(report.occupancy?.occupiedUnits), text(report.occupancy?.vacantUnits), report.occupancy ? `${report.occupancy.occupancyRate}%` : '—', text(report.occupancy?.newTenants), text(report.occupancy?.moveOuts)]]} /><Narrative label="Occupancy notes" value={report.occupancy?.notes} /></PdfSection>
      <PdfSection heading="6. Financial position"><PdfTable columns={[{ label: 'Rent collected', width: 1 }, { label: 'Pending rent', width: 1 }, { label: 'Arrears', width: 1 }, { label: 'Expenses', width: 1 }, { label: 'Net income', width: 1 }]} rows={[[amount(financial?.rentCollected), amount(financial?.pendingRent), amount(financial?.arrears), amount(financial?.expenses), amount(financial?.netIncome)]]} /><PdfTable columns={[{ label: 'Bills paid', width: 1 }, { label: 'Pending bills', width: 1 }, { label: 'Notes', width: 3 }]} rows={[[amount(financial?.billsPaid), amount(financial?.pendingBills), text(financial?.notes)]]} /></PdfSection>
      <PdfSection heading="7. General observations & risks"><Narrative label="Other observations" value={report.otherObservations} /><Narrative label="Review comments" value={report.reviewComments} /></PdfSection>
      <PdfTwoColumn><PdfInformationBlock heading="Property manager" primary={report.preparedBy} details={[["Prepared date", financialDate(report.reportDate)], ["Signature", '____________________________']]} /><PdfInformationBlock heading="Review" primary={report.reviewedBy || 'Landlord / supervisor'} details={[["Reviewed date", financialDate(report.reviewedAt)], ["Signature", '____________________________']]} /></PdfTwoColumn>
    </PdfPageLayout>
  </Document>
}
