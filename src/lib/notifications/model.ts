import { PermissionCode, type PaymentPolicy, type PropertyAccess } from '@/types'

export const notificationCategories = {
  rent: { permission: PermissionCode.VIEW_INVOICES, section: 'Invoices', documentType: 'rent-invoice' },
  water: { permission: PermissionCode.VIEW_BILL_INVOICES, section: 'Bill Invoices', documentType: 'utility-bill-invoice' },
  electricity: { permission: PermissionCode.VIEW_BILL_INVOICES, section: 'Bill Invoices', documentType: 'utility-bill-invoice' },
} as const

export type NotificationCategory = keyof typeof notificationCategories
type CommonEvent = {
  id: string
  propertyId: string
  propertyName: string
  tenantId: string
  tenantName: string
  unitId: string
  unitReference: string
  documentId: string
  documentReference: string
  billingPeriodStart: string
  billingPeriodEnd: string
  createdAt: string
}
export type NotificationEvent = CommonEvent & (
  | { type: 'rent'; documentType: 'rent-invoice'; billingFrequency: PaymentPolicy }
  | { type: 'water' | 'electricity'; documentType: 'utility-bill-invoice'; billingFrequency?: never }
)
export type NotificationReadState = Readonly<Record<string, string>>
export type PropertyScope = { id: string; name: string; managerId?: string | null }
export type DemoGrant = { userId: string; propertyId: string; permissions: PermissionCode[] }
type NotificationAccess = {
  userId: string
  role: 'ADMIN' | 'MANAGER' | 'USER'
  property: PropertyScope
  assignments: readonly PropertyAccess[]
  hasPermission: (permission: PermissionCode) => boolean
  demoGrants?: readonly DemoGrant[]
}

export function eligibleCategories(access: NotificationAccess, now = Date.now()): NotificationCategory[] {
  const categories = Object.keys(notificationCategories) as NotificationCategory[]
  if (access.role === 'ADMIN') return categories

  // Managers' existing invoice routes grant view access for both document families.
  // Require saved ownership here because the generic frontend property helper is broad.
  if (access.role === 'MANAGER') {
    return access.property.managerId === access.userId ? categories : []
  }

  const hasAssignment = access.assignments.some((assignment) =>
    assignment.id === access.property.id && assignment.isActive && assignment.canView &&
    (!assignment.expiresAt || Date.parse(assignment.expiresAt) > now),
  )
  if (!hasAssignment || !access.hasPermission(PermissionCode.VIEW_TENANTS)) return []

  const grant = access.demoGrants?.find((candidate) =>
    candidate.userId === access.userId && candidate.propertyId === access.property.id,
  )
  // The tenant endpoint requires tenant view access. The document view code then
  // allows Tenant Details and its corresponding financial destination.
  return categories.filter((category) => {
    const permission = notificationCategories[category].permission
    return access.hasPermission(permission) && (!access.demoGrants || grant?.permissions.includes(permission))
  })
}

export function eligibleEvents(
  events: readonly NotificationEvent[],
  propertyId: string,
  categories: readonly NotificationCategory[],
): NotificationEvent[] {
  return events.filter((event) => event.propertyId === propertyId && categories.includes(event.type) &&
    event.documentType === notificationCategories[event.type]?.documentType)
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt))
}

export function updateReadState(
  state: NotificationReadState,
  ids: readonly string[],
  readAt: string | null,
): NotificationReadState {
  const next = { ...state }
  for (const id of ids) {
    if (!readAt) delete next[id]
    else next[id] ??= readAt
  }
  return next
}

export type WorkspaceEntity = 'property' | 'unit' | 'tenant'

/**
 * The single source of truth for a notification's destination.
 *
 * The tenant financial routes live at /properties/[id]/tenant-details/[section]
 * where [id] is the TENANT id — TenantFinancialPage reads params.id and calls
 * tenantsAPI.getById() with it. Never put the property id in the URL here, and
 * never add a second id segment: that produces
 * /properties/{propertyId}/tenant-details/{tenantId}/{section}, which matches
 * no route and 404s.
 */
export function notificationDocumentHref(
  event: Pick<NotificationEvent, 'type' | 'tenantId'>,
): string {
  const section = notificationCategories[event.type].documentType === 'rent-invoice'
    ? 'invoices'
    : 'bill-invoices'
  return `/properties/${event.tenantId}/tenant-details/${section}`
}

export function notificationRoute(pathname: string): { entity: WorkspaceEntity; id: string } | null {
  const segments = pathname.split('/').filter(Boolean)
  const [root, id, section, document, ...rest] = segments
  if (root !== 'properties' || !id || rest.length > 0) return null
  if ((!section || section === 'details') && !document) return { entity: 'property', id }
  if (section === 'unit-details' && !document) return { entity: 'unit', id }
  if (section === 'tenant-details' && (!document || [
    'invoices', 'bill-invoices', 'payment-reports', 'overdue-invoices', 'demand-letters', 'bills',
  ].includes(document))) return { entity: 'tenant', id }
  return null
}

export function matchesNotificationProperty(
  pathname: string,
  entity: WorkspaceEntity,
  recordId: string | undefined,
  propertyId: string,
  relatedPropertyId?: string,
): boolean {
  const route = notificationRoute(pathname)
  return route?.entity === entity && route.id === recordId &&
    propertyId === (entity === 'property' ? recordId : relatedPropertyId)
}
