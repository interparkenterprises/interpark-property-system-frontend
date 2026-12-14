'use client'

import { useEffect, useState, type ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DetailItem, DetailList } from '@/components/ui/detail-list'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { formatExactKes } from '@/lib/numberFormat'
import {
  formatGraceDuration,
  formatPaymentDate,
  formatPaymentDeadline,
  getTenantPaymentPosition,
  paymentDurationParts,
} from '@/lib/tenantPaymentPosition'
import type { PaymentPolicy, Tenant } from '@/types'

const frequencyLabels: Record<PaymentPolicy, string> = { MONTHLY: 'Monthly', QUARTERLY: 'Quarterly', ANNUAL: 'Annually' }
const timerLabels = { due: 'Payment due in', grace: 'Grace period ends in', overdue: 'Overdue by' } as const
const timerColours = { due: 'text-foreground', grace: 'text-warning', overdue: 'text-destructive' } as const

function DeadlineDate({ timestamp }: { timestamp: number | null }) {
  if (timestamp === null) return <span className="font-semibold">—</span>

  const dateTime = new Date(timestamp).toISOString()
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <time
          dateTime={dateTime}
          tabIndex={0}
          className="cursor-help rounded-sm font-semibold decoration-muted-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {formatPaymentDate(dateTime)}
        </time>
      </TooltipTrigger>
      <TooltipContent>{formatPaymentDeadline(timestamp)}</TooltipContent>
    </Tooltip>
  )
}

export function TenantPaymentOverview({
  tenant,
  currentMonthlyRent,
  regularPaymentAmount,
  leaseInformation,
  children,
}: {
  tenant: Tenant
  currentMonthlyRent: number
  regularPaymentAmount: number
  leaseInformation: ReactNode
  children?: ReactNode
}) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const position = getTenantPaymentPosition(tenant, now)
  const period = tenant.paymentSummary?.currentPeriod
  const periodStart = formatPaymentDate(period?.periodStart)
  const periodEnd = formatPaymentDate(period?.periodEnd)
  const due = formatPaymentDeadline(position.dueAt)
  const graceDeadline = formatPaymentDeadline(position.graceAt)
  const timing = position.timing
  const graceRemaining = timing?.progress === undefined ? undefined : Math.ceil(timing.progress)

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Payment position</CardTitle>
            <CardDescription>Rent, charges, and the next expected payment.</CardDescription>
          </CardHeader>
          <CardContent>
            <DetailList>
              <DetailItem label="Payment status"><Badge variant={position.variant}>{position.label}</Badge></DetailItem>
              <DetailItem label="Payment frequency"><Badge variant="info">{frequencyLabels[tenant.paymentSummary?.paymentPolicy ?? tenant.paymentPolicy]}</Badge></DetailItem>
              <DetailItem label="Current billing period">{!period?.isPending && periodStart && periodEnd ? `${periodStart} – ${periodEnd}` : '—'}</DetailItem>
              <DetailItem label="Current monthly rent">{formatExactKes(currentMonthlyRent)}</DetailItem>
              {tenant.rent !== currentMonthlyRent && (
                <DetailItem label="Base monthly rent">{formatExactKes(tenant.rent)}</DetailItem>
              )}
              <DetailItem label="Service charge">
                {tenant.serviceCharge?.type === 'FIXED' && formatExactKes(tenant.serviceCharge.fixedAmount ?? 0)}
                {tenant.serviceCharge?.type === 'PERCENTAGE' && `${tenant.serviceCharge.percentage ?? 0}%`}
                {tenant.serviceCharge?.type === 'PER_SQ_FT' && `${formatExactKes(tenant.serviceCharge.perSqFtRate ?? 0)} per sq ft`}
                {!tenant.serviceCharge && '—'}
              </DetailItem>
              <DetailItem label="VAT">{tenant.vatRate ? `${tenant.vatRate}% · ${tenant.vatType}` : tenant.vatType}</DetailItem>
              <DetailItem label="Security deposit">{formatExactKes(tenant.deposit ?? 0)}</DetailItem>
              {regularPaymentAmount !== position.amount && (
                <DetailItem label="Regular payment amount">{formatExactKes(regularPaymentAmount)}</DetailItem>
              )}
              <DetailItem label="Next payment amount">{position.amount === undefined ? '—' : formatExactKes(position.amount)}</DetailItem>
              <DetailItem label="Outstanding balance">{position.outstanding === undefined ? '—' : formatExactKes(position.outstanding)}</DetailItem>
              <DetailItem label="Next payment due date">{due}</DetailItem>
              <DetailItem label="Grace period duration">{formatGraceDuration(position.graceDuration)}</DetailItem>
              <DetailItem label="Grace period deadline">{graceDeadline}</DetailItem>
            </DetailList>
          </CardContent>
        </Card>

        {leaseInformation}
      </div>

      {children}

      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <CardTitle>Payment countdown</CardTitle>
            <CardDescription>{position.description}</CardDescription>
          </div>
          <Badge variant={position.variant} role="status" className="shrink-0">{position.label}</Badge>
        </CardHeader>
        <CardContent className="space-y-4 sm:space-y-5">
          {timing && (
            <div className="mx-auto w-full max-w-3xl text-center">
              <p id="tenant-payment-timer-label" className="text-sm font-medium text-muted-foreground">{timerLabels[timing.direction]}</p>
              <div role="timer" aria-labelledby="tenant-payment-timer-label" className="mt-2.5 grid grid-cols-4 gap-1.5 sm:gap-3">
                {Object.entries(paymentDurationParts(timing.duration, timing.direction === 'overdue')).map(([label, value]) => (
                  <div key={label} className="min-w-0 rounded-md bg-muted px-0.5 py-2 sm:py-3">
                    <span className={`block text-lg leading-tight font-semibold tabular-nums sm:text-3xl ${timerColours[timing.direction]}`}>{String(value).padStart(2, '0')}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted-foreground capitalize">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {graceRemaining !== undefined && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                <p className="text-muted-foreground">Grace period remaining</p>
                <span className="font-semibold text-warning tabular-nums">{graceRemaining}%</span>
              </div>
              <Progress label="Grace period remaining" value={graceRemaining} indicatorClassName="bg-warning" />
            </div>
          )}

          <Separator />

          <TooltipProvider>
            <DetailList className="grid grid-cols-3 gap-x-2 divide-y-0 sm:gap-x-6">
              <DetailItem className="grid-rows-[1fr_auto] py-0 sm:grid-cols-1 sm:gap-1" label="Payment due date">
                <DeadlineDate timestamp={position.dueAt} />
              </DetailItem>
              <DetailItem className="grid-rows-[1fr_auto] py-0 sm:grid-cols-1 sm:gap-1" label="Grace period duration">
                <span className="font-semibold">{formatGraceDuration(position.graceDuration)}</span>
              </DetailItem>
              <DetailItem className="grid-rows-[1fr_auto] py-0 sm:grid-cols-1 sm:gap-1" label="Grace period deadline">
                <DeadlineDate timestamp={position.graceAt} />
              </DetailItem>
            </DetailList>
          </TooltipProvider>
        </CardContent>
      </Card>
    </div>
  )
}
