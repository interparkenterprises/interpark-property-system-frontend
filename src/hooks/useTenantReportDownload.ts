import { useRef, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/context/AuthContext'
import { tenantsAPI } from '@/lib/api'
import { downloadBlob } from '@/lib/documentDownload'
import { tenantReportFilename } from '@/lib/financialFilename'
import {
  createComprehensiveTenantReportPdf,
  createTenantBillPaymentReportPdf,
  createTenantPaymentReportPdf,
  tenantBillReportData,
  tenantPaymentReportData,
} from '@/lib/financialPdf'
import {
  loadTenantReportRecords,
  requireTenantDownloadPermission,
  tenantReportPermissions,
  type TenantReport,
} from '@/lib/tenantReportDownload'

export function useTenantReportDownload(tenantId: string, loadedTenantId: string | undefined) {
  const { refreshAccess } = useAuth()
  const inFlight = useRef(false)
  const [downloadingReport, setDownloadingReport] = useState<TenantReport | null>(null)

  const downloadReport = async (report: TenantReport) => {
    if (loadedTenantId !== tenantId || inFlight.current) return
    inFlight.current = true
    setDownloadingReport(report)
    try {
      const user = await refreshAccess()
      requireTenantDownloadPermission(user, tenantReportPermissions[report])
      const reportTenant = await tenantsAPI.getById(tenantId)
      if (reportTenant?.id !== tenantId) throw new Error('The server could not verify the selected tenant.')
      const propertyId = reportTenant.unit?.propertyId ?? reportTenant.unit?.property?.id
      const records = await loadTenantReportRecords(tenantId, [report], propertyId)
      const reports = {
        payment: {
          name: 'TenantPaymentReport',
          render: () => {
            const prepared = records.paymentReport
            if (!prepared || prepared.property.id !== propertyId) {
              throw new Error('The server could not verify the property for this payment report.')
            }
            return createTenantPaymentReportPdf(tenantPaymentReportData(prepared))
          },
        },
        bill: { name: 'TenantBillPaymentReport', render: () => createTenantBillPaymentReportPdf(tenantBillReportData(reportTenant, records.bills)) },
        comprehensive: {
          name: 'ComprehensiveTenantPaymentReport',
          render: () => {
            if (!records.comprehensiveReport) throw new Error('The prepared comprehensive report is unavailable.')
            return createComprehensiveTenantReportPdf(records.comprehensiveReport)
          },
        },
      }
      const { name, render } = reports[report]
      downloadBlob(await render(), tenantReportFilename(reportTenant, name))
      toast.success('Report download started.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The report could not be downloaded.')
    } finally {
      inFlight.current = false
      setDownloadingReport(null)
    }
  }

  return { downloadReport, downloadingReport }
}
