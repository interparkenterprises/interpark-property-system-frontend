import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DetailItem, DetailList } from '@/components/ui/detail-list'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { toNairobiDateKey } from '@/lib/calendarDate'
import { formatDateToOrdinal } from '@/lib/dateUtils'
import { formatExactKes } from '@/lib/numberFormat'
import type { EscalationFrequency, Tenant } from '@/types'

const frequencyLabels: Record<EscalationFrequency, string> = {
  BI_ANNUALLY: 'Every six months',
  ANNUALLY: 'Annually',
  BI_ENNIAL: 'Every two years',
}

const statusVariants = { Previous: 'neutral', Current: 'success', Upcoming: 'info' } as const

export function TenantLeaseInformation({ tenant }: { tenant: Tenant }) {
  const today = toNairobiDateKey()
  const escalationRate = tenant.escalationRate ?? 0
  const hasEscalation = escalationRate > 0
  const schedule = (tenant.rentSchedule ?? []).flatMap((entry) => {
    const date = new Date(entry.date)
    if (!entry.date || !Number.isFinite(date.getTime()) || !Number.isFinite(entry.monthlyRent)) return []
    return [{ ...entry, effectiveDate: toNairobiDateKey(date) }]
  }).sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate) || a.period - b.period)

  const latestEffective = schedule.filter(({ effectiveDate }) => effectiveDate <= today).at(-1)
  // The API returns a finite schedule. Its current rent can be from a later period than the final row.
  const scheduleEnded = latestEffective && latestEffective === schedule.at(-1) &&
    (tenant.rentInfo?.escalationsApplied ?? 0) > latestEffective.period
  const currentEntry = scheduleEnded ? undefined : latestEffective
  const currentRent = currentEntry?.monthlyRent ?? tenant.rentInfo?.monthlyRent ?? tenant.rentInfo?.currentRent ?? tenant.rent
  const nextEntry = hasEscalation
    ? schedule.find(({ period, effectiveDate }) => period > 0 && effectiveDate > today)
    : undefined

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Lease information</CardTitle>
        <CardDescription>Lease dates, escalation and billing terms.</CardDescription>
      </CardHeader>
      <CardContent>
        <DetailList>
          <DetailItem label="Lease term">{tenant.leaseTerm || '—'}</DetailItem>
          <DetailItem label="Term start">{tenant.termStart ? new Date(tenant.termStart).toLocaleDateString() : '—'}</DetailItem>
          <DetailItem label="Rent start">{tenant.rentStart ? new Date(tenant.rentStart).toLocaleDateString() : '—'}</DetailItem>
          <DetailItem label="Current monthly rent">{formatExactKes(currentRent)}</DetailItem>
          <DetailItem label="Escalation percentage">{hasEscalation ? `${escalationRate}%` : 'None'}</DetailItem>
          {hasEscalation && (
            <>
              <DetailItem label="Escalation frequency">{tenant.escalationFrequency ? frequencyLabels[tenant.escalationFrequency] ?? '—' : '—'}</DetailItem>
              <DetailItem label="Next monthly rent">{nextEntry ? formatExactKes(nextEntry.monthlyRent) : '—'}</DetailItem>
              <DetailItem label="Next escalation date">{nextEntry ? formatDateToOrdinal(nextEntry.effectiveDate) : 'No upcoming escalation in the available schedule'}</DetailItem>
              <DetailItem label="Monthly rent increase">{nextEntry ? formatExactKes(nextEntry.monthlyRent - currentRent) : '—'}</DetailItem>
            </>
          )}
          <DetailItem label="Service charge">
            {tenant.serviceCharge?.type === 'FIXED' && formatExactKes(tenant.serviceCharge.fixedAmount ?? 0)}
            {tenant.serviceCharge?.type === 'PERCENTAGE' && `${tenant.serviceCharge.percentage ?? 0}%`}
            {tenant.serviceCharge?.type === 'PER_SQ_FT' && `${formatExactKes(tenant.serviceCharge.perSqFtRate ?? 0)} per sq ft`}
            {!tenant.serviceCharge && '—'}
          </DetailItem>
          <DetailItem label="VAT">{tenant.vatRate ? `${tenant.vatRate}% · ${tenant.vatType}` : tenant.vatType}</DetailItem>
        </DetailList>
        {hasEscalation && schedule.length > 0 && (
          <Accordion className="border-t border-border">
            <AccordionItem value="rent-escalation">
              <AccordionTrigger>Rent escalation schedule</AccordionTrigger>
              <AccordionContent className="pb-0">
                <Table aria-label="Rent escalation schedule" className="min-w-0 text-xs sm:text-sm">
                  <TableHead>
                    <TableHeader scope="col" className="px-1 tracking-normal sm:px-3 sm:tracking-wide">Effective date</TableHeader>
                    <TableHeader scope="col" className="px-1 text-right tracking-normal sm:px-3 sm:tracking-wide">Monthly rent</TableHeader>
                    <TableHeader scope="col" className="px-1 tracking-normal sm:px-3 sm:tracking-wide">Status</TableHeader>
                  </TableHead>
                  <TableBody>
                    {schedule.map((entry) => {
                      const status = entry === currentEntry ? 'Current' : entry.effectiveDate > today ? 'Upcoming' : 'Previous'

                      return (
                        <TableRow key={entry.period}>
                          <TableCell className="whitespace-normal px-1 sm:px-3">{formatDateToOrdinal(entry.effectiveDate)}</TableCell>
                          <TableCell className="wrap-anywhere whitespace-normal px-1 text-right tabular-nums sm:whitespace-nowrap sm:px-3">{formatExactKes(entry.monthlyRent)}</TableCell>
                          <TableCell className="px-1 sm:px-3"><Badge variant={statusVariants[status]}>{status}</Badge></TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}
      </CardContent>
    </Card>
  )
}
