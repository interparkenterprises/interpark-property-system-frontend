import { billInvoicesAPI, invoicesAPI, paymentsAPI, tenantReportsAPI } from '@/lib/api'
import { readPreparedTenantPaymentReport } from '@/lib/preparedTenantPaymentReport'
import { requireComprehensiveTenantReport } from '@/lib/releaseFeatures'
import { PermissionCode, type UserWithAccess } from '@/types'

export const tenantReportPermissions = {
  payment: PermissionCode.DOWNLOAD_PAYMENT_REPORT,
  bill: PermissionCode.DOWNLOAD_BILL_REPORT,
  comprehensive: PermissionCode.DOWNLOAD_COMPREHENSIVE_REPORT,
} as const

export type TenantReport = keyof typeof tenantReportPermissions

export function requireTenantDownloadPermission(user: UserWithAccess | undefined, permission: PermissionCode) {
  if (!user || user.portal || user.isEnabled === false || user.requiresPasswordChange ||
    (user.accountStatus && user.accountStatus !== 'ACTIVE') ||
    !(user.role === 'ADMIN' || user.role === 'MANAGER' ||
      user.permissions?.includes('*') || user.permissions?.includes(permission))) {
    throw new Error('You no longer have permission to download this document.')
  }
}

async function loadReportSource<T>(label: string, load: () => Promise<T>) {
  try {
    return await load()
  } catch {
    throw new Error(`Could not verify ${label} for this tenant. Check your access and retry.`)
  }
}

async function loadRentInvoices(tenantId: string) {
  const invoices = []
  let total: number | undefined
  let totalPages: number | undefined
  for (let page = 1; page <= Math.max(1, totalPages ?? 1); page += 1) {
    const result = await invoicesAPI.getInvoicesByTenant(tenantId, { page, limit: 1000 })
    const meta = result?.meta
    if (!Array.isArray(result?.data) || meta?.page !== page ||
      !Number.isSafeInteger(meta.total) || meta.total < 0 ||
      !Number.isSafeInteger(meta.totalPages) || meta.totalPages < 0 ||
      (total !== undefined && (meta.total !== total || meta.totalPages !== totalPages))) {
      throw new Error('Rent invoice history is incomplete.')
    }
    total = meta.total
    totalPages = meta.totalPages
    invoices.push(...result.data)
  }
  if (invoices.length !== total || new Set(invoices.map(invoice => invoice.id)).size !== invoices.length ||
    invoices.some(invoice => !invoice.id || invoice.tenantId !== tenantId)) {
    throw new Error('Rent invoice history is incomplete.')
  }
  return invoices
}

async function loadBillInvoices(tenantId: string) {
  // The existing release allowance caps this report at 1,000 bill invoices.
  const limit = 1000
  const result = await billInvoicesAPI.getByTenant(tenantId, { page: 1, limit })
  const total = result?.pagination?.total
  if (!Array.isArray(result?.data) || result.pagination?.page !== 1 ||
    !Number.isSafeInteger(total) || total < 0 || result.data.length !== Math.min(total, limit) ||
    new Set(result.data.map(invoice => invoice.id)).size !== result.data.length ||
    result.data.some(invoice => !invoice.id || invoice.tenantId !== tenantId)) {
    throw new Error('Bill invoice history is incomplete.')
  }
  return result.data
}

export async function loadTenantReportRecords(tenantId: string, reports: readonly TenantReport[]) {
  const comprehensive = reports.includes('comprehensive')
  if (comprehensive) requireComprehensiveTenantReport()
  const [invoices, payments, bills, preparedPaymentReport] = await Promise.all([
    comprehensive ? loadReportSource('rent invoice records', () => loadRentInvoices(tenantId)) : [],
    comprehensive
      ? loadReportSource('payment records', () => paymentsAPI.getAllPaymentsByTenant(tenantId)) : [],
    comprehensive || reports.includes('bill')
      ? loadReportSource('bill invoice records', () => loadBillInvoices(tenantId)) : [],
    reports.includes('payment')
      ? loadReportSource('prepared payment report data', () => tenantReportsAPI.getPreparedPaymentReport(tenantId)) : undefined,
  ])
  return {
    invoices,
    payments,
    bills,
    paymentReport: reports.includes('payment')
      ? readPreparedTenantPaymentReport(preparedPaymentReport, tenantId) : undefined,
  }
}
