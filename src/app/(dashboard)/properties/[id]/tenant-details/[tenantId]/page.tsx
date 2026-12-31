'use client'

import { useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Skeleton } from '@/components/ui/skeleton'

/**
 * Legacy URLs from older notifications looked like
 * /properties/{propertyId}/tenant-details/{tenantId}. The real tenant details
 * route is /properties/{tenantId}/tenant-details. Catch the legacy shape and
 * forward the user instead of showing a 404.
 */
export default function LegacyTenantDetailsRoute() {
  const params = useParams()
  const router = useRouter()
  const tenantId = params.tenantId as string

  useEffect(() => {
    if (!tenantId) return
    router.replace(`/properties/${tenantId}/tenant-details`)
  }, [router, tenantId])

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  )
}
