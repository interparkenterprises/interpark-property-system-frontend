'use client'

import { useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Skeleton } from '@/components/ui/skeleton'

const sections = [
  'invoices',
  'bill-invoices',
  'payment-reports',
  'overdue-invoices',
  'demand-letters',
  'bills',
]

/**
 * Legacy URLs from older notifications looked like
 * /properties/{propertyId}/tenant-details/{tenantId}/{section}. The real
 * tenant financial routes are /properties/{tenantId}/tenant-details/{section}
 * (the [id] slot is the TENANT id). Catch the legacy shape, keep only the
 * tenant id and the section, and forward the user instead of 404-ing.
 */
export default function LegacyTenantFinancialRoute() {
  const params = useParams()
  const router = useRouter()
  const tenantId = params.tenantId as string
  const section = params.section as string

  useEffect(() => {
    if (!tenantId) return
    const target = sections.includes(section)
      ? `/properties/${tenantId}/tenant-details/${section}`
      : `/properties/${tenantId}/tenant-details`
    router.replace(target)
  }, [router, section, tenantId])

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  )
}
