'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { PaymentPolicy } from '@/types'
import { updateReadState, type NotificationEvent, type NotificationReadState } from '@/lib/notifications/model'
import { NotificationInbox } from './NotificationInbox'

const property = { id: 'catalogue-notification-fixture', name: 'Demo Westlands Business Centre and International Commercial Offices' }
const empty = { id: 'catalogue-empty-notifications', name: 'Demo Riverside Apartments' }

/* Catalogue-only fixtures: this page renders the inbox in isolation and never talks to the API. */

const tenants = [
  'Demo Acme Legal LLP',
  'Demo Summit Enterprises',
  'Demo Meridian Consulting and International Property Advisory Partnership',
]
const variants = ['rent', 'water', 'rent', 'electricity', 'rent'] as const

function catalogueEvents(count = 28): NotificationEvent[] {
  const now = Date.now()
  const today = new Date(now)

  return Array.from({ length: count }, (_, index) => {
    const number = index + 1
    const type = variants[index % variants.length]
    const tenantIndex = index % tenants.length
    const frequency: PaymentPolicy = index % 3 === 1 ? 'QUARTERLY' : 'MONTHLY'
    const months = type === 'rent' && frequency === 'QUARTERLY' ? 3 : 1
    const periodStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - Math.floor(index / variants.length), 1))
    const periodEnd = new Date(Date.UTC(periodStart.getUTCFullYear(), periodStart.getUTCMonth() + months, 0))

    const common = {
      id: `catalogue:${number}`,
      propertyId: property.id,
      propertyName: property.name,
      tenantId: `catalogue:tenant:${tenantIndex}`,
      tenantName: tenants[tenantIndex],
      unitId: `catalogue:unit:${tenantIndex}`,
      unitReference: `DEMO-${101 + tenantIndex}`,
      documentId: `catalogue:document:${number}`,
      documentReference: `DEMO-${type.toUpperCase()}-${String(number).padStart(3, '0')}`,
      billingPeriodStart: periodStart.toISOString(),
      billingPeriodEnd: periodEnd.toISOString(),
      createdAt: new Date(now - number * 60 * 60_000).toISOString(),
    }

    return type === 'rent'
      ? { ...common, type, documentType: 'rent-invoice', billingFrequency: frequency }
      : { ...common, type, documentType: 'utility-bill-invoice' }
  })
}

export function NotificationShowcase() {
  const [events] = useState(() => catalogueEvents(28))
  const [read, setRead] = useState<NotificationReadState>(() => events[1] ? { [events[1].id]: events[1].createdAt } : {})

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Card>
        <CardHeader><CardTitle>Notification history</CardTitle><CardDescription>Rent, water and electricity examples with mixed read states.</CardDescription></CardHeader>
        <CardContent>
          <NotificationInbox property={property} events={events} read={read}
            onView={(event) => toast.info('Catalogue preview only', { description: event.documentReference })}
            onRead={(ids, isRead) => {
              const readAt = isRead ? new Date().toISOString() : null
              setRead((current) => updateReadState(current, ids, readAt))
            }} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Empty property</CardTitle><CardDescription>Eligible users can open the bell with no notifications.</CardDescription></CardHeader>
        <CardContent><NotificationInbox property={empty} events={[]} read={{}} onRead={() => {}} /></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Loading</CardTitle><CardDescription>Previous property content stays hidden while loading.</CardDescription></CardHeader>
        <CardContent><NotificationInbox property={empty} events={[]} read={{}} onRead={() => {}} status="loading" /></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Loading error</CardTitle><CardDescription>Shows an error without displaying stale rows.</CardDescription></CardHeader>
        <CardContent><NotificationInbox property={empty} events={[]} read={{}} onRead={() => {}} status="error" /></CardContent>
      </Card>
    </div>
  )
}
