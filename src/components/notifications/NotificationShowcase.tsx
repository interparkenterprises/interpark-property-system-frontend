'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { mockNotifications } from '@/lib/notifications/mock'
import { updateReadState, type NotificationReadState } from '@/lib/notifications/model'
import { NotificationInbox } from './NotificationInbox'

const property = { id: 'catalogue-notification-fixture', name: 'Demo Westlands Business Centre and International Commercial Offices' }
const empty = { id: 'catalogue-empty-notifications', name: 'Demo Riverside Apartments' }

export function NotificationShowcase() {
  const [events] = useState(() => mockNotifications(property, { count: 28 }))
  const [read, setRead] = useState<NotificationReadState>(() => events[1] ? { [events[1].id]: events[1].createdAt } : {})

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Card>
        <CardHeader><CardTitle>Notification history</CardTitle><CardDescription>Rent, water and electricity examples with mixed read states.</CardDescription></CardHeader>
        <CardContent>
          <NotificationInbox demo property={property} events={events} read={read} onRead={(ids, isRead) => {
            const readAt = isRead ? new Date().toISOString() : null
            setRead((current) => updateReadState(current, ids, readAt))
          }} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Empty property</CardTitle><CardDescription>Eligible users can open the bell with no notifications.</CardDescription></CardHeader>
        <CardContent><NotificationInbox demo property={empty} events={[]} read={{}} onRead={() => {}} /></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Loading</CardTitle><CardDescription>Previous property content stays hidden while loading.</CardDescription></CardHeader>
        <CardContent><NotificationInbox demo property={empty} events={[]} read={{}} onRead={() => {}} status="loading" /></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Loading error</CardTitle><CardDescription>Shows an error without displaying stale rows.</CardDescription></CardHeader>
        <CardContent><NotificationInbox demo property={empty} events={[]} read={{}} onRead={() => {}} status="error" /></CardContent>
      </Card>
    </div>
  )
}
