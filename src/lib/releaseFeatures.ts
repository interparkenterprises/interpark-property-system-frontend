const explicitlyEnabled = (value: string | undefined) => value === 'true'

export const releaseFeatures = {
  landlordPortal: explicitlyEnabled(process.env.NEXT_PUBLIC_RELEASE_LANDLORD_PORTAL),
  tenantPortal: explicitlyEnabled(process.env.NEXT_PUBLIC_RELEASE_TENANT_PORTAL),
  serviceProviderPortal: explicitlyEnabled(process.env.NEXT_PUBLIC_RELEASE_SERVICE_PROVIDER_PORTAL),
  propertyNotifications: explicitlyEnabled(process.env.NEXT_PUBLIC_RELEASE_PROPERTY_NOTIFICATIONS ?? 'true'),
  commercialHeadTerms: explicitlyEnabled(process.env.NEXT_PUBLIC_RELEASE_COMMERCIAL_HEAD_TERMS ?? 'true'),
  residentialTenancyAgreement: explicitlyEnabled(process.env.NEXT_PUBLIC_RELEASE_RESIDENTIAL_TENANCY_AGREEMENT ?? 'true'),
  comprehensiveTenantReport: explicitlyEnabled(process.env.NEXT_PUBLIC_RELEASE_COMPREHENSIVE_TENANT_REPORT ?? 'true'),
} as const

export function requireComprehensiveTenantReport() {
  if (!releaseFeatures.comprehensiveTenantReport) {
    throw new Error('The comprehensive tenant report is temporarily unavailable.')
  }
}

export function isPortalReleased(role: unknown): boolean {
  switch (role) {
    case 'LANDLORD': return releaseFeatures.landlordPortal
    case 'TENANT': return releaseFeatures.tenantPortal
    case 'SERVICE_PROVIDER': return releaseFeatures.serviceProviderPortal
    default: return false
  }
}

// Existing invitation links do not identify the portal before acceptance.
export const canAcceptPortalInvitations = releaseFeatures.landlordPortal &&
  releaseFeatures.tenantPortal && releaseFeatures.serviceProviderPortal

export function releasedPortalPath(portal: unknown, path: string): boolean {
  if (!isPortalReleased(portal)) return false
  const prefix = portal === 'SERVICE_PROVIDER' ? '/service-provider' : portal === 'TENANT' ? '/tenant' : '/landlord'
  return path === prefix || path.startsWith(prefix + '/')
}
