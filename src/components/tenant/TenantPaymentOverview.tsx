'use client'

import { useEffect, useState, type ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DetailItem, DetailList } from '@/components/ui/detail-list'
import { Progress } from '@/components/ui/progress'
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
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
          <div className="space-y-1.5">
            <CardTitle>Payment countdown</CardTitle>
            <CardDescription>{position.description}</CardDescription>
          </div>
          <Badge variant={position.variant} role="status">{position.label}</Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <DetailList className="grid gap-x-6 divide-y-0 sm:grid-cols-2">
            <DetailItem className="py-1 sm:grid-cols-1 sm:gap-1" label="Payment due date">{due}</DetailItem>
            <DetailItem className="py-1 sm:grid-cols-1 sm:gap-1" label="Grace period deadline">{graceDeadline}</DetailItem>
          </DetailList>
          {timing && (
            <div>
              <p id="tenant-payment-timer-label" className="text-sm font-medium text-muted-foreground">{timerLabels[timing.direction]}</p>
              <p role="timer" aria-labelledby="tenant-payment-timer-label" className={`mt-1 flex flex-wrap gap-x-3 text-sm font-semibold tabular-nums ${timerColours[timing.direction]}`}>
                {Object.entries(paymentDurationParts(timing.duration, timing.direction === 'overdue')).map(([label, value]) => (
                  <span key={label}>{String(value).padStart(2, '0')} {label}</span>
                ))}
              </p>
            </div>
          )}
          {timing?.progress !== undefined && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">Grace period remaining</p>
              <Progress label="Grace period remaining" value={Math.ceil(timing.progress)} indicatorClassName="bg-warning" />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
