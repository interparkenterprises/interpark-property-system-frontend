'use client'

import { Calculator, Check, ChevronDown, Clock, FileText, Receipt, ReceiptText, UserRound } from 'lucide-react'
import Link from 'next/link'

import { useGlobalPermissions } from '@/app/providers/PermissionsProvider'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { canViewTenantFinancialPage } from '@/lib/tenantFinancialAccess'

const financialDestinations = [
  { page: 'invoices', label: 'Rent invoices', icon: FileText },
  { page: 'payment-reports', label: 'Payment reports', icon: ReceiptText },
  { page: 'bill-invoices', label: 'Bill invoices', icon: Receipt },
  { page: 'bills', label: 'My bills', icon: Calculator },
  { page: 'overdue-invoices', label: 'Overdue invoices', icon: Clock },
] as const

export function TenantFinancialNavigation({ tenantId, activePage }: {
  tenantId: string
  activePage: (typeof financialDestinations)[number]['page']
}) {
  const access = useGlobalPermissions()
  const tenantDetailsHref = `/properties/${tenantId}/tenant-details`
  const showDetails = canViewTenantFinancialPage('details', access)
  const destinations = financialDestinations.filter(({ page }) => canViewTenantFinancialPage(page, access))

  if (!showDetails && destinations.length === 0) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline">
          Go to <ChevronDown className="size-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={12} className="w-52 max-w-[calc(100vw-1.5rem)]">
        {showDetails && (
          <DropdownMenuItem asChild>
            <Link href={tenantDetailsHref} prefetch={false}>
              <UserRound aria-hidden="true" /> Tenant details
            </Link>
          </DropdownMenuItem>
        )}
        {showDetails && destinations.length > 0 && <DropdownMenuSeparator />}
        {destinations.length > 0 && (
          <DropdownMenuGroup aria-label="Financial records">
            <DropdownMenuLabel>Financial records</DropdownMenuLabel>
            {destinations.map(({ page, label, icon: Icon }) => (
              <DropdownMenuItem key={page} asChild>
                <Link href={`${tenantDetailsHref}/${page}`} prefetch={false} aria-current={page === activePage ? 'page' : undefined}>
                  <Icon aria-hidden="true" />
                  {label}
                  {page === activePage && <Check className="ml-auto" aria-hidden="true" />}
                </Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
