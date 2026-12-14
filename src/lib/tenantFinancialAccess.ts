import { releaseFeatures } from '@/lib/releaseFeatures'
import { PermissionCode } from '@/types'

const pagePermissions = {
  details: [
    PermissionCode.VIEW_TENANT_FINANCIALS,
    PermissionCode.VIEW_INVOICES,
    PermissionCode.VIEW_PAYMENT_REPORTS,
    PermissionCode.VIEW_BILL_INVOICES,
    PermissionCode.VIEW_DEMAND_LETTERS,
    PermissionCode.VIEW_OVERDUE_INVOICES,
    PermissionCode.RECORD_PAYMENTS,
    PermissionCode.CREATE_INVOICES,
    PermissionCode.CREATE_BILL_INVOICE,
    PermissionCode.DOWNLOAD_INVOICES,
    PermissionCode.CREATE_DEMAND_LETTER,
    PermissionCode.SEND_DEMAND_LETTERS,
    PermissionCode.AUTO_GENERATE_DEMAND_LETTER,
    PermissionCode.DOWNLOAD_DEMAND_LETTER,
    PermissionCode.DOWNLOAD_PAYMENT_REPORT,
    PermissionCode.DOWNLOAD_BILL_REPORT,
    ...(releaseFeatures.comprehensiveTenantReport ? [PermissionCode.DOWNLOAD_COMPREHENSIVE_REPORT] : []),
  ],
  invoices: [PermissionCode.VIEW_INVOICES, PermissionCode.CREATE_INVOICES, PermissionCode.DOWNLOAD_INVOICES],
  'payment-reports': [PermissionCode.VIEW_PAYMENT_REPORTS, PermissionCode.RECORD_PAYMENTS],
  'bill-invoices': [PermissionCode.VIEW_BILL_INVOICES],
  // The My Bills records workspace requires view access even when a user has bill action permissions.
  bills: [PermissionCode.VIEW_BILLS],
  'overdue-invoices': [PermissionCode.VIEW_OVERDUE_INVOICES],
  'demand-letters': [
    PermissionCode.VIEW_DEMAND_LETTERS,
    PermissionCode.SEND_DEMAND_LETTERS,
    PermissionCode.AUTO_GENERATE_DEMAND_LETTER,
    PermissionCode.DOWNLOAD_DEMAND_LETTER,
  ],
} satisfies Record<string, readonly PermissionCode[]>

export type TenantFinancialPageKind = Exclude<keyof typeof pagePermissions, 'details' | 'bills'>

export function canViewTenantFinancialPage(
  page: keyof typeof pagePermissions,
  { isAdmin, isManager, hasPermission }: {
    isAdmin: boolean
    isManager: boolean
    hasPermission: (permission: PermissionCode) => boolean
  },
) {
  return isAdmin || isManager || pagePermissions[page].some(permission => hasPermission(permission))
}
