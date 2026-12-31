'use client'

import { usePublishNotificationProperty } from '@/components/notifications/ActivePropertyContext'
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, ChevronDown, Download, FileText, ReceiptText, RefreshCw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { useGlobalPermissions } from '@/app/providers/PermissionsProvider'
import { useAuth } from '@/context/AuthContext'
import { useBreadcrumbOverride, useBreadcrumbRouteTrail } from '@/components/layout/BreadcrumbContext'
import { DemandLetterGenerationDialog, useCanGenerateDemandLetter } from '@/components/tenant/DemandLetterGenerationDialog'
import { TenantFinancialNavigation } from '@/components/tenant/TenantFinancialNavigation'
import { WhatsAppSendButton } from '@/components/tenant/WhatsAppSendButton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/page-header'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { FormDatePicker } from '@/components/ui/form-date-picker'
import { billInvoicesAPI, demandLettersAPI, invoicesAPI, paymentsAPI, tenantsAPI } from '@/lib/api'
import { createInvoicePdf } from '@/lib/invoicePdf'
import { downloadBlob as saveBlob } from '@/lib/documentDownload'
import { createPaymentReceiptPdf, paymentReceiptData } from '@/lib/financialPdf'
import { financialFilename, invoiceFilename, receiptFilename } from '@/lib/financialFilename'
import { isReceiptSnapshotUnavailable, readPreparedPaymentReceipt } from '@/lib/preparedPaymentReceipt'
import { requireTenantDownloadPermission, tenantReportPermissions } from '@/lib/tenantReportDownload'
import { useTenantReportDownload } from '@/hooks/useTenantReportDownload'
import { downloadUtilityBillInvoice } from '@/lib/utilityBillInvoiceDownload'
import { formatExactKes } from '@/lib/numberFormat'
import { canViewTenantFinancialPage, type TenantFinancialPageKind } from '@/lib/tenantFinancialAccess'
import { BillInvoice, DemandLetter, DemandLetterStatus, Invoice, PaymentReport, PermissionCode, Tenant } from '@/types'

type Row = Invoice | PaymentReport | BillInvoice | DemandLetter
type DemandLetterFilter = 'all' | 'open' | 'settled'

const demandLetterStatusLabels: Record<DemandLetterStatus, string> = {
  DRAFT: 'Draft',
  GENERATED: 'Generated',
  SENT: 'Sent',
  ACKNOWLEDGED: 'Acknowledged',
  ESCALATED: 'Escalated',
  SETTLED: 'Settled',
}
const demandLetterStatuses = Object.keys(demandLetterStatusLabels) as DemandLetterStatus[]

const pageMeta: Record<TenantFinancialPageKind, { title: string; description: string; empty: string }> = {
  invoices: { title: 'Invoices', description: 'Rent invoices, balances and payment status for this tenant.', empty: 'No invoices found' },
  'payment-reports': { title: 'Payment reports', description: 'Recorded rent payments and the balances they produced. The report covers the tenant’s full payment history.', empty: 'No payment reports found' },
  'bill-invoices': { title: 'Bill invoices', description: 'Utility and service bill invoices issued to this tenant.', empty: 'No bill invoices found' },
  'demand-letters': { title: 'Demand letters', description: 'Demand notices generated for outstanding tenant balances.', empty: 'No demand letters found' },
  'overdue-invoices': { title: 'Overdue invoices', description: 'Invoices with an outstanding balance beyond their due date.', empty: 'No overdue invoices found' },
}

function statusAppearance(status: string): 'neutral' | 'info' | 'success' | 'warning' | 'destructive' {
  if (status === 'PAID' || status === 'SETTLED' || status === 'ACKNOWLEDGED') return 'success'
  if (status === 'PARTIAL' || status === 'DRAFT') return 'warning'
  if (status === 'PREPAID') return 'info'
  if (status === 'UNPAID' || status === 'OVERDUE' || status === 'ESCALATED') return 'destructive'
  if (status === 'GENERATED' || status === 'SENT') return 'info'
  return 'neutral'
}

export function TenantFinancialPage({ kind }: { kind: TenantFinancialPageKind }) {
  const params = useParams()
  const router = useRouter()
  const tenantId = params.id as string
  const tenantDetailsHref = `/properties/${tenantId}/tenant-details`
  const meta = pageMeta[kind]
  const { permissions, isAdmin, isManager, hasPermission } = useGlobalPermissions()
  const { refreshAccess, userId, canViewProperty } = useAuth()
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const canGenerate = useCanGenerateDemandLetter(tenant)
  const { downloadReport, downloadingReport } = useTenantReportDownload(tenantId, tenant?.id)
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [demandLetterFilter, setDemandLetterFilter] = useState<DemandLetterFilter>('all')
  const [letterToSettle, setLetterToSettle] = useState<DemandLetter | null>(null)
  const [letterToDelete, setLetterToDelete] = useState<DemandLetter | null>(null)
  const [showDemandLetterGeneration, setShowDemandLetterGeneration] = useState(false)
  const [updatingLetterId, setUpdatingLetterId] = useState<string | null>(null)
  const statusUpdateInProgress = useRef(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [receiptByInvoiceId, setReceiptByInvoiceId] = useState<Map<string, PaymentReport>>(new Map())
  const [partialReport, setPartialReport] = useState<PaymentReport | null>(null)
  const [partialDueDate, setPartialDueDate] = useState('')
  const [partialNotes, setPartialNotes] = useState('')
  const [payingBillInvoice, setPayingBillInvoice] = useState<BillInvoice | null>(null)
  const [billPaymentAmount, setBillPaymentAmount] = useState('')

  const canView = canViewTenantFinancialPage(kind, { isAdmin, isManager, hasPermission })

  const report = kind === 'payment-reports' ? 'payment' : kind === 'bill-invoices' ? 'bill' : null
  const canDownloadReport = report !== null && canView && tenant?.id === tenantId &&
    (isAdmin || isManager || hasPermission(tenantReportPermissions[report]))

  const canDelete = isAdmin || isManager || (kind === 'invoices'
    ? hasPermission(PermissionCode.DELETE_INVOICES)
    : kind === 'payment-reports'
      ? hasPermission(PermissionCode.DELETE_PAYMENT_RECORDS)
      : kind === 'bill-invoices'
        ? hasPermission(PermissionCode.DELETE_BILL_INVOICE)
        : false)
  const canCreateInvoices = isAdmin || isManager || hasPermission(PermissionCode.CREATE_INVOICES)
  const canPayBillInvoices = isAdmin || isManager || permissions.billInvoices.canEdit
  const canDownload = isAdmin || isManager || ({
    invoices: hasPermission(PermissionCode.DOWNLOAD_INVOICES),
    'payment-reports': hasPermission(PermissionCode.DOWNLOAD_PAYMENT_RECEIPT),
    'bill-invoices': hasPermission(PermissionCode.DOWNLOAD_BILL_INVOICE),
    'demand-letters': hasPermission(PermissionCode.DOWNLOAD_DEMAND_LETTER),
    'overdue-invoices': hasPermission(PermissionCode.DOWNLOAD_INVOICES),
  } satisfies Record<TenantFinancialPageKind, boolean>)[kind]
  const canDownloadReceipt = isAdmin || isManager || hasPermission(PermissionCode.DOWNLOAD_PAYMENT_RECEIPT)

  function canManageDemandLetter(letter: DemandLetter, permission: boolean) {
    if (isAdmin) return true
    if (isManager) return Boolean(userId && letter.property?.managerId === userId)
    return permission && canViewProperty(letter.propertyId)
  }

  usePublishNotificationProperty('tenant', tenant?.id, tenant?.unit?.property, !loading && !error && tenant?.id === tenantId && canView, tenant?.unit?.propertyId)
  const tenantWorkspaceHref = tenant?.unit?.propertyId ? `/properties/${tenant.unit.propertyId}?tab=tenants` : '/properties'
  useBreadcrumbOverride(`/properties/${tenantId}`, loading ? 'Loading…' : tenant?.unit?.property?.name ?? 'Property details', tenant?.unit?.propertyId ? `/properties/${tenant.unit.propertyId}` : '/properties')
  useBreadcrumbRouteTrail([
    { label: 'Tenants', href: tenantWorkspaceHref },
    { label: loading ? 'Loading…' : tenant?.fullName ?? 'Tenant details', href: tenantDetailsHref },
    { label: meta.title },
  ], `/properties/${tenantId}`, tenantDetailsHref)

  const load = useCallback(async (silent = false) => {
    if (!canView) {
      router.replace('/unauthorized')
      return
    }
    if (!silent) {
      setLoading(true)
      setError(null)
    }
    try {
      const tenantRecord = await tenantsAPI.getById(tenantId)
      setTenant(tenantRecord)
      if (kind === 'invoices') {
        setRows((await invoicesAPI.getInvoicesByTenant(tenantId)).data)
        const reports = canDownloadReceipt ? await paymentsAPI.getAllPaymentsByTenant(tenantId) : []
        const receipts = new Map<string, PaymentReport>()
        reports.forEach((report) => {
          if (report.receiptUrl || report.receiptNumber) report.invoices?.forEach((invoice) => receipts.set(invoice.id, report))
        })
        setReceiptByInvoiceId(receipts)
      }
      if (kind === 'payment-reports') setRows(await paymentsAPI.getAllPaymentsByTenant(tenantId))
      if (kind === 'bill-invoices') setRows((await billInvoicesAPI.getByTenant(tenantId)).data)
      if (kind === 'demand-letters') {
        const limit = 100
        const { data, pagination } = await demandLettersAPI.getAll({ tenantId, page: 1, limit })
        const letters = [...data]
        for (let page = 2; page <= pagination.pages; page++) {
          const result = await demandLettersAPI.getAll({ tenantId, page, limit })
          letters.push(...result.data)
        }
        setRows(letters)
      }
      if (kind === 'overdue-invoices') setRows((await demandLettersAPI.getOverdueInvoices(tenantId)).invoices)
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : `Failed to load ${meta.title.toLowerCase()}`
      setError(message)
      toast.error(message)
    } finally {
      if (!silent) setLoading(false)
    }
  }, [canDownloadReceipt, canView, kind, meta.title, router, tenantId])

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0)
    return () => window.clearTimeout(timer)
  }, [load])

  const hasPrepaidPayments = kind === 'payment-reports' && rows.some((row) => (row as PaymentReport).status === 'PREPAID')
  useEffect(() => {
    if (!hasPrepaidPayments) return
    let polls = 0
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || polls >= 18) return
      polls += 1
      void load(true)
    }, 5000)
    return () => window.clearInterval(interval)
  }, [hasPrepaidPayments, load])

  const filteredRows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const matchesStatus = kind !== 'demand-letters' || demandLetterFilter === 'all'
      ? rows
      : rows.filter((row) => (row.status === 'SETTLED') === (demandLetterFilter === 'settled'))
    if (!needle) return matchesStatus
    return matchesStatus.filter((row) => JSON.stringify(row).toLowerCase().includes(needle))
  }, [demandLetterFilter, kind, query, rows])

  async function updateDemandLetterStatus(letter: DemandLetter, status: DemandLetterStatus) {
    if (!canManageDemandLetter(letter, permissions.demandLetters.canEdit) || status === letter.status || statusUpdateInProgress.current) return
    statusUpdateInProgress.current = true
    setUpdatingLetterId(letter.id)
    try {
      const updated = await demandLettersAPI.updateStatus(letter.id, { status })
      setRows((current) => current.map((row) => 'letterNumber' in row && row.id === letter.id
        ? { ...row, status: updated.status, updatedAt: updated.updatedAt }
        : row))
      setLetterToSettle(null)
      toast.success(`${letter.letterNumber} marked as ${demandLetterStatusLabels[updated.status].toLowerCase()}.`)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : 'Unable to update the demand letter status')
    } finally {
      statusUpdateInProgress.current = false
      setUpdatingLetterId(null)
    }
  }

  function renderDemandLetterStatus(letter: DemandLetter) {
    const label = demandLetterStatusLabels[letter.status]
    const badge = <Badge variant={statusAppearance(letter.status)}>{label}</Badge>
    if (!canManageDemandLetter(letter, permissions.demandLetters.canEdit)) return badge

    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Change status for ${letter.letterNumber}: ${label}`}
            aria-busy={updatingLetterId === letter.id}
            disabled={updatingLetterId !== null}
            className="inline-flex items-center gap-1 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {badge}
            <ChevronDown className="size-3 text-muted-foreground" aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {demandLetterStatuses.filter((status) => status !== letter.status).map((status) => (
            <DropdownMenuItem key={status} onSelect={() => {
              if (status === 'SETTLED') setLetterToSettle(letter)
              else void updateDemandLetterStatus(letter, status)
            }}>
              Mark as {demandLetterStatusLabels[status].toLowerCase()}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  async function deleteDemandLetter(letter: DemandLetter) {
    if (!canManageDemandLetter(letter, permissions.demandLetters.canDelete) || statusUpdateInProgress.current) return
    statusUpdateInProgress.current = true
    setUpdatingLetterId(letter.id)
    try {
      await demandLettersAPI.delete(letter.id)
      setRows((current) => current.filter((row) => row.id !== letter.id))
      setLetterToDelete(null)
      toast.success(`Demand letter ${letter.letterNumber} deleted.`)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : 'Unable to delete the demand letter')
    } finally {
      statusUpdateInProgress.current = false
      setUpdatingLetterId(null)
    }
  }

  function renderDemandLetterDelete(letter: DemandLetter) {
    if (!canManageDemandLetter(letter, permissions.demandLetters.canDelete)) return null
    return (
      <Button type="button" size="sm" variant="outline" className="text-destructive hover:text-destructive"
        aria-label={`Delete ${letter.letterNumber}`} disabled={updatingLetterId !== null}
        onClick={() => setLetterToDelete(letter)}
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </Button>
    )
  }

  async function download(row: Row) {
    try {
      setBusyId(row.id)
      if (kind === 'invoices' || kind === 'overdue-invoices') {
        const invoice = row as Invoice
        const fullInvoice = await invoicesAPI.getInvoiceById(invoice.id)
        saveBlob(await createInvoicePdf(fullInvoice), invoiceFilename(fullInvoice))
      } else if (kind === 'bill-invoices') {
        await downloadUtilityBillInvoice(row.id)
      } else {
        const letter = row as DemandLetter
        saveBlob(await demandLettersAPI.downloadPDF(letter.id), `${letter.letterNumber}.pdf`)
      }
      toast.success('Download started')
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : 'Download failed')
    } finally {
      setBusyId(null)
    }
  }

  async function remove(row: Row) {
    if (!canDelete || !window.confirm('Delete this record? This action cannot be undone.')) return
    try {
      setBusyId(row.id)
      if (kind === 'invoices') await invoicesAPI.deleteInvoice(row.id)
      if (kind === 'payment-reports') await paymentsAPI.deletePaymentReport(row.id, {
        deleteLinkedInvoices: true,
        deleteBillInvoices: false,
        deleteIncome: true,
        force: false,
      })
      if (kind === 'bill-invoices') await billInvoicesAPI.deleteBillInvoice(row.id)
      setRows((current) => current.filter((item) => item.id !== row.id))
      toast.success('Record deleted')
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : 'Delete failed')
    } finally {
      setBusyId(null)
    }
  }

  async function downloadIssuedReceipt(report: PaymentReport) {
    try {
      setBusyId(report.id)
      requireTenantDownloadPermission(await refreshAccess(), PermissionCode.DOWNLOAD_PAYMENT_RECEIPT)
      const blob = await paymentsAPI.downloadReceipt(report.id)
      if (await blob.slice(0, 5).text() !== '%PDF-') throw new Error('The issued receipt PDF is unavailable.')
      saveBlob(blob, receiptFilename(report, tenant))
      toast.success('Issued receipt download started')
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : 'Issued receipt download failed')
    } finally {
      setBusyId(null)
    }
  }

  async function downloadReceipt(report: PaymentReport) {
    if (!canDownloadReceipt) return
    try {
      setBusyId(report.id)
      requireTenantDownloadPermission(await refreshAccess(), PermissionCode.DOWNLOAD_PAYMENT_RECEIPT)
      const response = await paymentsAPI.getPreparedReceipt(report.id, tenantId)
      if (response.status === 404 && isReceiptSnapshotUnavailable(response.data)) {
        toast.info('Prepared data is unavailable for this receipt.', {
          description: 'The original issued PDF is available to download.',
          action: { label: 'Download issued PDF', onClick: () => void downloadIssuedReceipt(report) },
        })
        return
      }
      if (response.status === 403) throw new Error('You do not have permission to download this receipt.')
      if (response.status === 404) throw new Error('This receipt is unavailable for the selected tenant.')
      const propertyId = tenant?.unit?.propertyId ?? tenant?.unit?.property?.id
      const prepared = readPreparedPaymentReceipt(response.data, report.id, tenantId, propertyId)
      const filename = financialFilename({
        property: prepared.propertyName, tenant: prepared.tenantName, documentType: 'PaymentReceipt', period: prepared.filenamePeriod,
      })
      saveBlob(await createPaymentReceiptPdf(paymentReceiptData(prepared)), filename)
      toast.success('Receipt download started')
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : 'Receipt download failed')
    } finally {
      setBusyId(null)
    }
  }

  function openPartialInvoice(report: PaymentReport) {
    setPartialReport(report)
    setPartialDueDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0])
    setPartialNotes(`Balance invoice for ${report.paymentPeriod}`)
  }

  async function generatePartialInvoice() {
    if (!partialReport || !partialDueDate) return
    try {
      setBusyId(partialReport.id)
      await invoicesAPI.generateFromPartialPayment({ paymentReportId: partialReport.id, dueDate: partialDueDate, notes: partialNotes })
      toast.success('Balance invoice generated')
      setPartialReport(null)
      await load()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : 'Failed to generate balance invoice')
    } finally {
      setBusyId(null)
    }
  }

  async function recordBillInvoicePayment() {
    if (!payingBillInvoice) return
    const amount = Number(billPaymentAmount)
    const remaining = payingBillInvoice.grandTotal - payingBillInvoice.amountPaid
    if (!Number.isFinite(amount) || amount <= 0 || amount > remaining + 0.01) {
      toast.error(`Enter an amount up to ${formatExactKes(remaining)}`)
      return
    }
    try {
      setBusyId(payingBillInvoice.id)
      await billInvoicesAPI.recordPayment(payingBillInvoice.id, {
        amountPaid: amount,
        paymentDate: new Date().toISOString().split('T')[0],
        notes: `Payment recorded for bill invoice ${payingBillInvoice.invoiceNumber}`,
      })
      toast.success('Payment recorded')
      setPayingBillInvoice(null)
      setBillPaymentAmount('')
      await load()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : 'Failed to record payment')
    } finally {
      setBusyId(null)
    }
  }

  if (loading) return <TenantFinancialPageLoading />

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader
        className={kind === 'demand-letters' ? undefined : 'sm:flex-col xl:flex-row'}
        title={`${tenant?.fullName ?? 'Tenant'} · ${meta.title}`}
        description={meta.description}
        leading={<div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary"><ReceiptText className="size-5" /></div>}
        actions={<>
          <Button variant="outline" disabled={loading || updatingLetterId !== null} onClick={() => void load()}><RefreshCw className="size-4" />Refresh</Button>
          {canDownloadReport && report && (
            <Button type="button" variant="outline" loading={downloadingReport === report} onClick={() => void downloadReport(report)}>
              {downloadingReport !== report && <Download className="size-4" aria-hidden="true" />}
              Download Report
            </Button>
          )}
          {kind === 'payment-reports' && tenant && rows.length > 0 && <WhatsAppSendButton tenantId={tenant.id} documentType="All Payment Reports" tenantPhone={tenant.contact} size="sm" showLabel />}
          {kind === 'demand-letters'
            ? <Button variant="outline" onClick={() => router.push(tenantDetailsHref)}><ArrowLeft className="size-4" />Tenant details</Button>
            : <TenantFinancialNavigation tenantId={tenantId} activePage={kind} />}
          {kind === 'demand-letters' && tenant?.id === tenantId && canGenerate && (
            <Button type="button" variant="primary" onClick={() => setShowDemandLetterGeneration(true)}>Generate</Button>
          )}
        </>}
      />

      <Card>
        <CardContent className="space-y-4 pt-5">
          <div className={`flex flex-col gap-3 sm:flex-row sm:items-center ${kind === 'demand-letters' ? 'sm:flex-wrap' : 'sm:justify-between'}`}>
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${meta.title.toLowerCase()}…`} className="sm:max-w-sm" />
            {kind === 'demand-letters' && (
              <Select value={demandLetterFilter} onValueChange={(value) => setDemandLetterFilter(value as DemandLetterFilter)}>
                <SelectTrigger aria-label="Filter demand letters" className="sm:w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All letters</SelectItem>
                  <SelectItem value="open">Open letters</SelectItem>
                  <SelectItem value="settled">Settled letters</SelectItem>
                </SelectContent>
              </Select>
            )}
            <p className={`text-sm text-muted-foreground ${kind === 'demand-letters' ? 'sm:ml-auto' : ''}`}>{filteredRows.length} {filteredRows.length === 1 ? 'record' : 'records'}</p>
          </div>

          {error ? (
            <EmptyState title={`Unable to load ${meta.title.toLowerCase()}`} description={error} action={<Button onClick={() => void load()}>Try again</Button>} />
          ) : filteredRows.length === 0 ? (
            <EmptyState icon={FileText} title={meta.empty} description={kind === 'demand-letters' && (demandLetterFilter !== 'all' || query.trim()) ? 'No letters match the current filters.' : 'Records will appear here when they are available.'} />
          ) : (
            <FinancialTable kind={kind} rows={filteredRows} tenant={tenant} busyId={busyId} receiptByInvoiceId={receiptByInvoiceId} canDownloadReceipt={canDownloadReceipt} canDelete={canDelete} canDownload={canDownload} canCreateInvoices={canCreateInvoices} canPayBillInvoices={canPayBillInvoices} onDownload={download} onDownloadReceipt={downloadReceipt} onDelete={remove} onPartialInvoice={openPartialInvoice} renderDemandLetterStatus={renderDemandLetterStatus} renderDemandLetterDelete={renderDemandLetterDelete} onPayBillInvoice={(invoice) => { setPayingBillInvoice(invoice); setBillPaymentAmount(String(Math.max(0, invoice.grandTotal - invoice.amountPaid))) }} />
          )}
        </CardContent>
      </Card>

      {showDemandLetterGeneration && tenant?.id === tenantId && (
        <DemandLetterGenerationDialog
          tenant={tenant}
          canGenerate={canGenerate}
          onClose={() => setShowDemandLetterGeneration(false)}
          onGenerated={() => {
            setDemandLetterFilter('all')
            setQuery('')
            void load()
          }}
        />
      )}

      <Dialog open={Boolean(letterToDelete)} onOpenChange={(open) => {
        if (!open && !statusUpdateInProgress.current) setLetterToDelete(null)
      }}>
        <DialogContent role="alertdialog">
          <DialogHeader>
            <DialogTitle>Delete demand letter?</DialogTitle>
            <DialogDescription>This permanently deletes {letterToDelete?.letterNumber} from the tenant’s Demand Letters history. The underlying invoices and payments will remain unchanged.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={updatingLetterId !== null} onClick={() => setLetterToDelete(null)}>Cancel</Button>
            <Button variant="destructive" loading={updatingLetterId !== null} disabled={!letterToDelete}
              onClick={() => { if (letterToDelete) void deleteDemandLetter(letterToDelete) }}
            >Delete demand letter</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(letterToSettle)} onOpenChange={(open) => {
        if (!open && !statusUpdateInProgress.current) setLetterToSettle(null)
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark demand letter as settled?</DialogTitle>
            <DialogDescription>Confirm that the obligations for {letterToSettle?.letterNumber} have been settled. The letter and its original PDF will remain available in the historical records.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={updatingLetterId !== null} onClick={() => setLetterToSettle(null)}>Cancel</Button>
            <Button
              loading={updatingLetterId !== null}
              disabled={!letterToSettle || updatingLetterId !== null}
              onClick={() => { if (letterToSettle) void updateDemandLetterStatus(letterToSettle, 'SETTLED') }}
            >Mark as settled</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(partialReport)} onOpenChange={(open) => !open && setPartialReport(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Generate balance invoice</DialogTitle><DialogDescription>Create the remaining invoice for {partialReport?.paymentPeriod}.</DialogDescription></DialogHeader>
          <div className="space-y-4 py-2">
            <FormDatePicker id="partial-due-date" label="Due date" required value={partialDueDate} onChange={setPartialDueDate} />
            <div className="space-y-2"><Label htmlFor="partial-notes">Notes</Label><Textarea id="partial-notes" value={partialNotes} onChange={(event) => setPartialNotes(event.target.value)} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setPartialReport(null)}>Cancel</Button><Button disabled={!partialDueDate || busyId === partialReport?.id} onClick={() => void generatePartialInvoice()}>Generate invoice</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(payingBillInvoice)} onOpenChange={(open) => !open && setPayingBillInvoice(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Record bill invoice payment</DialogTitle><DialogDescription>Record a payment against {payingBillInvoice?.invoiceNumber}.</DialogDescription></DialogHeader>
          <div className="space-y-2 py-2"><Label htmlFor="bill-payment-amount">Amount paid</Label><Input id="bill-payment-amount" type="number" min="0.01" step="0.01" value={billPaymentAmount} onChange={(event) => setBillPaymentAmount(event.target.value)} /></div>
          <DialogFooter><Button variant="outline" onClick={() => setPayingBillInvoice(null)}>Cancel</Button><Button disabled={!billPaymentAmount || busyId === payingBillInvoice?.id} onClick={() => void recordBillInvoicePayment()}>Record payment</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function FinancialTable({ kind, rows, tenant, busyId, receiptByInvoiceId, canDownloadReceipt, canDelete, canDownload, canCreateInvoices, canPayBillInvoices, onDownload, onDownloadReceipt, onDelete, onPartialInvoice, onPayBillInvoice, renderDemandLetterStatus, renderDemandLetterDelete }: {
  kind: TenantFinancialPageKind
  rows: Row[]
  tenant: Tenant | null
  busyId: string | null
  receiptByInvoiceId: Map<string, PaymentReport>
  canDelete: boolean
  canDownload: boolean
  canDownloadReceipt: boolean
  canCreateInvoices: boolean
  canPayBillInvoices: boolean
  onDownload: (row: Row) => void
  onDownloadReceipt: (report: PaymentReport) => void
  onDelete: (row: Row) => void
  onPartialInvoice: (report: PaymentReport) => void
  onPayBillInvoice: (invoice: BillInvoice) => void
  renderDemandLetterStatus: (letter: DemandLetter) => ReactNode
  renderDemandLetterDelete: (letter: DemandLetter) => ReactNode
}) {
  return (
    <Table>
      <TableHead>
        <TableHeader>Reference</TableHeader>
        <TableHeader>Period / type</TableHeader>
        <TableHeader>Date</TableHeader>
        <TableHeader className="text-right">Amount</TableHeader>
        <TableHeader>Status</TableHeader>
        <TableHeader className="text-right">Actions</TableHeader>
      </TableHead>
      <TableBody>
        {rows.map((row) => {
          const display = rowDisplay(kind, row)
          return (
            <TableRow key={row.id}>
              <TableCell className="font-medium">{display.reference}</TableCell>
              <TableCell>{display.period}</TableCell>
              <TableCell>{display.date ? new Date(display.date).toLocaleDateString() : '—'}</TableCell>
              <TableCell className="text-right font-medium" title={formatExactKes(display.amount)}>{formatExactKes(display.amount)}</TableCell>
              <TableCell>{kind === 'demand-letters'
                ? renderDemandLetterStatus(row as DemandLetter)
                : <Badge variant={statusAppearance(display.status)} title={display.status === 'PREPAID' ? 'Recorded and awaiting scheduled allocation' : undefined}>{display.status}</Badge>}
              </TableCell>
              <TableCell>
                <div className="flex justify-end gap-2">
                  {tenant && (kind === 'invoices' || kind === 'demand-letters') && (
                    <WhatsAppSendButton tenantId={tenant.id} documentType={kind === 'invoices' ? 'Invoice' : 'Demand Letter'} documentId={row.id} tenantPhone={tenant.contact} size="sm" />
                  )}
                  {kind === 'payment-reports' && canCreateInvoices && (row as PaymentReport).status === 'PARTIAL' && (row as PaymentReport).arrears > 0 && (
                    <Button size="sm" variant="outline" onClick={() => onPartialInvoice(row as PaymentReport)}>Balance invoice</Button>
                  )}
                  {kind === 'bill-invoices' && canPayBillInvoices && (row as BillInvoice).balance > 0 && (
                    <Button size="sm" variant="outline" onClick={() => onPayBillInvoice(row as BillInvoice)}>Record payment</Button>
                  )}
                  {canDownload && kind !== 'payment-reports' && <Button size="sm" variant="outline" disabled={busyId === row.id} onClick={() => onDownload(row)} aria-label={`Download ${display.reference}`}><Download className="size-4" /></Button>}
                  {kind === 'demand-letters' && renderDemandLetterDelete(row as DemandLetter)}
                  {kind === 'payment-reports' && canDownloadReceipt && ((row as PaymentReport).receiptUrl || (row as PaymentReport).receiptNumber) && (
                    <Button size="sm" variant="outline" disabled={busyId === row.id} onClick={() => onDownloadReceipt(row as PaymentReport)}>Download receipt</Button>
                  )}
                  {kind === 'invoices' && canDownloadReceipt && receiptByInvoiceId.has(row.id) && (
                    <Button size="sm" variant="outline" disabled={busyId === receiptByInvoiceId.get(row.id)?.id} onClick={() => { const report = receiptByInvoiceId.get(row.id); if (report) onDownloadReceipt(report) }}>Download receipt</Button>
                  )}
                  {canDelete && (kind === 'invoices' || kind === 'payment-reports' || kind === 'bill-invoices') && (
                    <Button size="sm" variant="outline" disabled={busyId === row.id} onClick={() => onDelete(row)} aria-label={`Delete ${display.reference}`} className="text-destructive hover:text-destructive"><Trash2 className="size-4" /></Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

function rowDisplay(kind: TenantFinancialPageKind, row: Row) {
  if (kind === 'payment-reports') {
    const report = row as PaymentReport
    return { reference: report.receiptNumber || report.id.slice(0, 8), period: report.paymentPeriod, date: report.datePaid, amount: report.amountPaid, status: report.status }
  }
  if (kind === 'bill-invoices') {
    const invoice = row as BillInvoice
    return { reference: invoice.invoiceNumber, period: invoice.billType, date: invoice.issueDate, amount: invoice.grandTotal, status: invoice.status }
  }
  if (kind === 'demand-letters') {
    const letter = row as DemandLetter
    return { reference: letter.letterNumber, period: letter.rentalPeriod, date: letter.issueDate, amount: letter.outstandingAmount, status: letter.status }
  }
  const invoice = row as Invoice
  return { reference: invoice.invoiceNumber, period: invoice.paymentPeriod, date: invoice.issueDate, amount: kind === 'overdue-invoices' ? invoice.balance : invoice.totalDue, status: invoice.status }
}

function TenantFinancialPageLoading() {
  return <div className="space-y-6 p-4 sm:p-6 lg:p-8"><Skeleton className="h-16 w-full" /><Skeleton className="h-96 w-full" /></div>
}
