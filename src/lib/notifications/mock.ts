import { PermissionCode, type PaymentPolicy } from '@/types'
import type { DemoGrant, NotificationEvent, PropertyScope } from './model'

export const notificationDemoEnabled = process.env.NODE_ENV === 'development' &&
  process.env.NEXT_PUBLIC_PROPERTY_NOTIFICATIONS_DEMO === '1'

const emptyProperties = new Set((process.env.NEXT_PUBLIC_PROPERTY_NOTIFICATIONS_DEMO_EMPTY_PROPERTIES ?? '')
  .split(',').map((id) => id.trim()).filter(Boolean))
const viewCodes = new Set<string>([PermissionCode.VIEW_INVOICES, PermissionCode.VIEW_BILL_INVOICES])

function parseGrants(value?: string): DemoGrant[] {
  if (!value) return []
  try {
    const parsed: unknown = JSON.parse(value)
    if (!Array.isArray(parsed)) return []
    return parsed.flatMap((grant: unknown) => {
      if (typeof grant !== 'object' || grant === null || !('userId' in grant) || !('propertyId' in grant) ||
          !('permissions' in grant) || typeof grant.userId !== 'string' || typeof grant.propertyId !== 'string' ||
          !Array.isArray(grant.permissions)) return []
      return [{
        userId: grant.userId,
        propertyId: grant.propertyId,
        permissions: grant.permissions.filter((code): code is PermissionCode => typeof code === 'string' && viewCodes.has(code)),
      }]
    })
  } catch {
    return []
  }
}

export const demoGrants = notificationDemoEnabled
  ? parseGrants(process.env.NEXT_PUBLIC_PROPERTY_NOTIFICATIONS_DEMO_GRANTS)
  : []

export function mockNotifications(
  property: PropertyScope,
  { count = 12, now = new Date() }: { count?: number; now?: Date } = {},
): NotificationEvent[] {
  if (process.env.NODE_ENV !== 'development' || emptyProperties.has(property.id)) return []
  const variants = ['rent', 'water', 'rent', 'electricity', 'rent'] as const
  const frequencies: PaymentPolicy[] = ['MONTHLY', 'QUARTERLY', 'ANNUAL']
  const demoTenantGroups = [
    [
      'Demo Acme Legal LLP',
      'Demo Summit Enterprises',
      'Demo Meridian Consulting and International Property Advisory Partnership',
    ],
    ['Demo Baobab Studio', 'Demo Horizon Retail', 'Demo Maji Logistics and Commercial Advisory Services'],
    ['Demo Cedar Market', 'Demo Savanna Design', 'Demo Aster Business and Distribution Services'],
  ]
  const scopeCode = Array.from(property.id).reduce((hash, character) => (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0, 0)
  const demoTenants = demoTenantGroups[scopeCode % demoTenantGroups.length]
  const referenceSuffix = scopeCode.toString(36).toUpperCase()
  return Array.from({ length: count }, (_, index) => {
    const number = index + 1
    const type = variants[index % variants.length]
    const demoTenantIndex = index % demoTenants.length
    const billingFrequency = frequencies[Math.floor((index % variants.length) / 2)]
    const billedMonths = type === 'rent' && billingFrequency === 'ANNUAL' ? 12
      : type === 'rent' && billingFrequency === 'QUARTERLY' ? 3 : 1
    const periodStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - Math.floor(index / variants.length), 1))
    const periodEnd = new Date(Date.UTC(periodStart.getUTCFullYear(), periodStart.getUTCMonth() + billedMonths, 0))
    const common = {
      id: `notification-demo:${property.id}:${number}`,
      propertyId: property.id,
      propertyName: property.name,
      tenantId: `notification-demo:${property.id}:tenant:${demoTenantIndex}`,
      tenantName: demoTenants[demoTenantIndex],
      unitId: `notification-demo:${property.id}:unit:${demoTenantIndex}`,
      unitReference: `DEMO-${101 + demoTenantIndex}`,
      documentId: `notification-demo:${property.id}:document:${number}`,
      documentReference: `DEMO-${type.toUpperCase()}-${String(number).padStart(3, '0')}-${referenceSuffix}`,
      billingPeriodStart: periodStart.toISOString(),
      billingPeriodEnd: periodEnd.toISOString(),
      createdAt: new Date(now.getTime() - number * (index < 3 ? 60 * 60_000 : 12 * 60 * 60_000)).toISOString(),
    }
    return type === 'rent'
      ? { ...common, type, documentType: 'rent-invoice', billingFrequency }
      : { ...common, type, documentType: 'utility-bill-invoice' }
  })
}

export function canPreviewMockNotification(event: NotificationEvent, propertyId: string): boolean {
  const prefix = `notification-demo:${propertyId}:`
  return event.propertyId === propertyId && event.documentId.startsWith(`${prefix}document:`) &&
    event.tenantId.startsWith(`${prefix}tenant:`) && event.unitId.startsWith(`${prefix}unit:`)
}
