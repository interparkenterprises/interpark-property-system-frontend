import { toNairobiDateKey } from '@/lib/calendarDate'
import { getEffectiveFreeze } from '@/lib/tenantFreeze'
import type { Tenant } from '@/types'

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Africa/Nairobi' })
const deadlineFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Africa/Nairobi',
})
const dayPattern = /^\d{4}-\d{2}-\d{2}$/
const instantPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/

function parsePaymentDate(value: string | null | undefined, endOfDay = false) {
  if (!value || (!dayPattern.test(value) && !instantPattern.test(value))) return null
  const day = value.slice(0, 10)
  const calendarDate = new Date(`${day}T00:00:00Z`)
  if (!Number.isFinite(calendarDate.getTime()) || calendarDate.toISOString().slice(0, 10) !== day) return null
  // Date-only schedules are inclusive in Nairobi. Full timestamps already encode the backend deadline.
  const date = Date.parse(dayPattern.test(value) ? `${day}T${endOfDay ? '23:59:59.999' : '00:00:00'}+03:00` : value)
  return Number.isFinite(date) ? date : null
}

export function formatPaymentDate(value: string | null | undefined) {
  const date = parsePaymentDate(value)
  return date === null ? null : dateFormat.format(date)
}

export function formatPaymentDeadline(value: number | null) {
  return value === null ? '—' : `${deadlineFormat.format(value)} EAT`
}

export function paymentDurationParts(ms: number, elapsed = false) {
  const totalSeconds = (elapsed ? Math.floor : Math.ceil)(Math.max(0, ms) / 1000)
  return {
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor(totalSeconds / 3_600) % 24,
    minutes: Math.floor(totalSeconds / 60) % 60,
    seconds: totalSeconds % 60,
  }
}

export function formatGraceDuration(ms: number | null) {
  if (ms === null) return '—'
  if (ms === 0) return 'No grace period'
  const parts = paymentDurationParts(ms)
  return Object.entries(parts).filter(([, value]) => value > 0)
    .map(([unit, value]) => `${value} ${value === 1 ? unit.slice(0, -1) : unit}`).join(', ')
}

const statuses = {
  upcoming: { label: 'Upcoming', variant: 'neutral' },
  partial: { label: 'Partially paid', variant: 'warning' },
  grace: { label: 'Within grace period', variant: 'warning' },
  overdue: { label: 'Overdue', variant: 'destructive' },
  current: { label: 'Up to date', variant: 'success' },
  unpaid: { label: 'Unpaid', variant: 'neutral' },
  frozen: { label: 'Frozen', variant: 'neutral' },
  pending: { label: 'Not started', variant: 'info' },
  closed: { label: 'Tenancy ended', variant: 'neutral' },
  noPayment: { label: 'No payments due', variant: 'success' },
  unknown: { label: 'Unavailable', variant: 'neutral' },
} as const

type Timing = { direction: 'due' | 'grace' | 'overdue'; duration: number; progress?: number }

export function getTenantPaymentPosition(tenant: Tenant, now: number) {
  const summary = tenant.paymentSummary
  const next = summary?.nextPayment
  const outstanding = summary?.paymentHistory?.outstandingBalance
  const dueAt = parsePaymentDate(next?.dueDate, true)
  const deadline = parsePaymentDate(next?.gracePeriodEnd, true)
  const graceAt = dueAt !== null && deadline !== null && deadline >= dueAt ? deadline : null
  const details = (state: keyof typeof statuses, description: string, timing?: Timing, showDates = true) => ({
    ...statuses[state],
    description,
    timing,
    dueAt: showDates ? dueAt : null,
    graceAt: showDates ? graceAt : null,
    graceDuration: showDates && dueAt !== null && graceAt !== null ? graceAt - dueAt : null,
    amount: showDates && Number.isFinite(next?.amount) ? next?.amount : undefined,
    outstanding: Number.isFinite(outstanding) ? outstanding : undefined,
  })

  if (tenant.status === 'LEFT' || tenant.lifecycle?.isActive === false) {
    return details('closed', 'This tenancy has ended. Any outstanding balance is shown in Payment position.', undefined, false)
  }
  if (summary?.isFrozen || summary?.status === 'FROZEN' || getEffectiveFreeze(tenant, new Date(now)).isFrozen) {
    return details('frozen', 'Payment timing is paused while the tenancy is frozen.', undefined, false)
  }

  const rentStart = parsePaymentDate(summary?.rentStartDate) ?? parsePaymentDate(tenant.rentStart)
  const startsLater = rentStart !== null && toNairobiDateKey(new Date(rentStart)) > toNairobiDateKey(new Date(now))
  if (summary?.status === 'NOT_STARTED' || summary?.isRentStarted === false || startsLater) {
    const start = rentStart === null ? null : dateFormat.format(rentStart)
    return details('pending', start ? `Rent starts on ${start}.` : 'Rent has not started yet.')
  }
  if (summary?.status === 'NO_PAYMENTS_DUE') {
    return details('noPayment', 'There is no scheduled payment due.', undefined, false)
  }

  const partial = summary?.status === 'PARTIALLY_PAID'
  const pendingPayment = (outstanding ?? 0) > 0 || (next?.remainingBalanceForNextPeriod ?? 0) > 0 ||
    partial || summary?.status === 'UNPAID' || summary?.status === 'OVERDUE'
  const settled = !pendingPayment && (summary?.status === 'PAID' || summary?.status === 'OVERPAID' || summary?.status === 'UP_TO_DATE')
  const balanceDescription = partial ? 'A balance remains after a partial payment.' : 'A payment balance remains outstanding.'

  if (dueAt !== null && now <= dueAt) {
    return details(partial ? 'partial' : settled ? 'current' : 'upcoming',
      partial ? balanceDescription : settled ? 'Payments are up to date. The timer shows the next scheduled due date.' : 'Time remaining until the next payment is due.',
      { direction: 'due', duration: dueAt - now })
  }
  if (dueAt !== null && graceAt !== null && pendingPayment) {
    if (now <= graceAt) {
      return details('grace', `${balanceDescription} The grace period is open.`, {
        direction: 'grace', duration: graceAt - now, progress: ((graceAt - now) / (graceAt - dueAt)) * 100,
      })
    }
    return details('overdue', `${balanceDescription} The grace period has expired.`,
      { direction: 'overdue', duration: now - graceAt })
  }
  if (pendingPayment) {
    // These are server snapshots. They cannot supply a reliable live deadline.
    const serverOverdue = next?.isOverdue ?? next?.timeRemaining?.isOverdue
    const serverGrace = next?.isInGracePeriod ?? next?.timeRemaining?.isInGracePeriod
    const state = serverOverdue ? 'overdue' : serverGrace ? 'grace' : partial ? 'partial' : 'unpaid'
    return details(state, `${balanceDescription} A valid countdown deadline is unavailable.`)
  }
  if (settled) return details('current', 'Payments are up to date. A future due date is unavailable.', undefined, false)
  return details('unknown', 'Payment timing is unavailable.')
}
