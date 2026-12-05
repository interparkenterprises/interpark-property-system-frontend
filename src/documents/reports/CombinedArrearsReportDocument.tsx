import { Document, Text } from '@react-pdf/renderer'
import type { ArrearsResponse, OverdueTenantsResponse, Property, Tenant } from '@/types'
import { PdfInformationBlock, PdfPageLayout, PdfSection, PdfSummary, PdfTable, PdfTitleBlock, PdfTwoColumn, money } from '@/documents/design-system'
import { financialDate } from '@/documents/financial/FinancialDocument'

type OverdueTenant = Tenant & { overdueDetails?: { daysOverdue?: number; periodText?: string } }
const chunks = <T,>(items: T[], size: number) => Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size))
const asOverdue = (value: Tenant): OverdueTenant => value as OverdueTenant

function ArrearsTable({ items }: { items: ArrearsResponse['arrears'] }) {
  return <PdfTable columns={[{ label: 'Tenant', width: 1.2 }, { label: 'Unit', width: 0.65 }, { label: 'Invoice', width: 1.3 }, { label: 'Type', width: 0.7 }, { label: 'Due date', width: 0.85 }, { label: 'Expected', width: 0.9, align: 'right' }, { label: 'Paid', width: 0.8, align: 'right' }, { label: 'Balance', width: 0.9, align: 'right' }, { label: 'Status', width: 0.75 }]} rows={items.map((item) => [item.tenantName, item.unitNo || '—', item.invoiceNumber, item.invoiceType === 'BILL' ? item.billType || 'Bill' : 'Rent', financialDate(String(item.dueDate)), money(item.expectedAmount), money(item.paidAmount), money(item.balance), item.status.replace('_', ' ')])} />
}

function OverdueTable({ tenants }: { tenants: OverdueTenant[] }) {
  return <PdfTable columns={[{ label: 'Tenant', width: 1.2 }, { label: 'Unit', width: 0.75 }, { label: 'Contact', width: 1.05 }, { label: 'Periods behind', width: 0.8, align: 'right' }, { label: 'Overdue days', width: 0.8, align: 'right' }, { label: 'Outstanding', width: 1, align: 'right' }, { label: 'Next due', width: 0.9 }, { label: 'Status', width: 0.75 }]} rows={tenants.map((tenant) => [tenant.fullName, tenant.unit?.unitNo || '—', tenant.contact || tenant.email || '—', String(tenant.paymentSummary?.nextPayment?.paymentsBehind || 0), `${tenant.overdueDetails?.daysOverdue || 0} days`, money(tenant.paymentSummary?.paymentHistory?.outstandingBalance || 0), financialDate(tenant.paymentSummary?.nextPayment?.dueDate), (tenant.paymentSummary?.status || 'OVERDUE').replaceAll('_', ' ')])} />
}

/** Landscape export. Invoice arrears and payment-schedule overdues remain distinct, even where a tenant occurs in both datasets. */
export function CombinedArrearsReportDocument({ property, arrears, overdue, filterDays }: { property: Property; arrears: ArrearsResponse | null; overdue: OverdueTenantsResponse | null; filterDays?: number | null }) {
  const arrearsItems = arrears?.arrears || []
  const overdueTenants = (overdue?.tenants || []).map(asOverdue)
  const distribution = overdueTenants.reduce((buckets, tenant) => {
    const days = tenant.overdueDetails?.daysOverdue || 0
    if (days <= 7) buckets.week1 += 1
    else if (days <= 14) buckets.week2 += 1
    else if (days <= 30) buckets.month1 += 1
    else if (days <= 60) buckets.month2 += 1
    else if (days <= 90) buckets.month3 += 1
    else buckets.more += 1
    return buckets
  }, { week1: 0, week2: 0, month1: 0, month2: 0, month3: 0, more: 0 })
  const totalOverdue = overdueTenants.reduce((sum, tenant) => sum + Number(tenant.paymentSummary?.paymentHistory?.outstandingBalance || 0), 0)
  const ref = `ARREARS-${property.id}`
  const filter = filterDays ? `${filterDays} days or more` : 'All accessible records'
  const categories = [['1 week', distribution.week1], ['2 weeks', distribution.week2], ['1 month', distribution.month1], ['2 months', distribution.month2], ['3 months', distribution.month3], ['Over 3 months', distribution.more]] as const
  return <Document title={`Comprehensive arrears report - ${property.name}`} author="Interpark Enterprises Limited">
    <PdfPageLayout landscape reference={ref}><PdfTitleBlock classification="PROPERTY FINANCIALS" title="Comprehensive arrears report" subtitle={property.name} /><PdfTwoColumn><PdfInformationBlock heading="Property" primary={property.name} details={[["Address", property.address || '—'], ["LR number", property.lrNumber || '—']]} /><PdfInformationBlock heading="Report details" details={[["Generated", financialDate(new Date().toISOString())], ["Overdue filter", filter]]} /></PdfTwoColumn><PdfSection heading="Section 1: Arrears summary"><PdfSummary items={[["Total arrears", Number(arrears?.summary.totalArrears || 0)], ["Total expected", Number(arrears?.summary.totalExpected || 0)], ["Total paid", Number(arrears?.summary.totalPaid || 0)], ["Outstanding items", Number(arrears?.summary.itemCount || 0)]]} /></PdfSection><PdfSection heading="Section 2: Arrears details by invoice"><ArrearsTable items={arrearsItems.slice(0, 13)} /></PdfSection><Text style={{ fontSize: 7.5, color: '#62676d' }}>Arrears values are taken from outstanding invoices. Overdue tenants are reported separately and are not added to arrears totals.</Text></PdfPageLayout>
    {chunks(arrearsItems.slice(13), 19).map((items, index) => <PdfPageLayout key={`arrears-${index}`} landscape reference={ref}><PdfTitleBlock classification="PROPERTY FINANCIALS" title="Arrears details" subtitle={`${property.name} · continuation`} /><ArrearsTable items={items} /></PdfPageLayout>)}
    <PdfPageLayout landscape reference={ref}><PdfTitleBlock classification="PROPERTY FINANCIALS" title="Overdue tenants" subtitle={`${property.name} · ${filter}`} /><PdfSection heading="Section 3: Overdue tenants"><PdfSummary items={[["Overdue tenants", overdueTenants.length], ["Total overdue amount", totalOverdue], ["Average overdue", overdueTenants.length ? totalOverdue / overdueTenants.length : 0]]} /></PdfSection><PdfSection><OverdueTable tenants={overdueTenants.slice(0, 15)} /></PdfSection><PdfSection heading="Section 4: Overdue distribution"><PdfTable columns={[{ label: 'Overdue period', width: 1.5 }, { label: 'Number of tenants', width: 1, align: 'right' }, { label: 'Percentage', width: 1, align: 'right' }]} rows={categories.map(([label, count]) => [label, String(count), `${overdueTenants.length ? (count / overdueTenants.length * 100).toFixed(1) : '0.0'}%`])} /></PdfSection></PdfPageLayout>
    {chunks(overdueTenants.slice(15), 20).map((tenants, index) => <PdfPageLayout key={`overdue-${index}`} landscape reference={ref}><PdfTitleBlock classification="PROPERTY FINANCIALS" title="Overdue tenants" subtitle={`${property.name} · continuation`} /><OverdueTable tenants={tenants} /></PdfPageLayout>)}
  </Document>
}
