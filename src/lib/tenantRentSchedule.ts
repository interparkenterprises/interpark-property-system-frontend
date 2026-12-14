import { toNairobiDateKey } from '@/lib/calendarDate'
import type { Tenant } from '@/types'

export function getTenantRentSchedule(tenant: Tenant) {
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

  return { today, escalationRate, hasEscalation, schedule, currentEntry, currentRent, nextEntry }
}
