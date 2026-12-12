'use client'

import { useEffect, useMemo, useReducer, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { eligibleCategories, eligibleEvents, updateReadState, type NotificationReadState } from '@/lib/notifications/model'
import { demoGrants, mockNotifications, notificationDemoEnabled } from '@/lib/notifications/mock'
import { useActiveProperty } from './ActivePropertyContext'
import { NotificationInbox } from './NotificationInbox'

const noReads: NotificationReadState = {}

export function PropertyNotificationBell() {
  const property = useActiveProperty()
  const pathname = usePathname()
  const { user, accessibleProperties, isLoading, isEnabled, requiresPasswordChange, hasPermission } = useAuth()
  const [readsByUser, setReadsByUser] = useState<Record<string, NotificationReadState>>({})
  const [sessionStartedAt] = useState(() => new Date())
  const propertyId = property?.id
  const propertyName = property?.name
  const events = useMemo(
    () => notificationDemoEnabled && propertyId && propertyName
      ? mockNotifications({ id: propertyId, name: propertyName }, { now: sessionStartedAt })
      : [],
    [propertyId, propertyName, sessionStartedAt],
  )

  const [expiryRevision, recheckExpiry] = useReducer((revision: number) => revision + 1, 0)
  useEffect(() => {
    if (!propertyId || user?.role !== 'USER') return

    const now = Date.now()
    const nextExpiry = accessibleProperties
      .filter((assignment) => assignment.id === propertyId && assignment.isActive && assignment.canView && assignment.expiresAt)
      .map((assignment) => Date.parse(assignment.expiresAt!))
      .filter((expiresAt) => expiresAt > now)
      .sort((left, right) => left - right)[0]

    if (nextExpiry === undefined) return
    const timer = window.setTimeout(recheckExpiry, Math.min(nextExpiry - now, 2_147_483_647))
    return () => window.clearTimeout(timer)
  }, [accessibleProperties, expiryRevision, propertyId, user?.role])

  if (!property || !user || isLoading || !isEnabled || requiresPasswordChange) return null
  if (user.role !== 'ADMIN' && user.role !== 'MANAGER' && user.role !== 'USER') return null
  const categories = eligibleCategories({ userId: user.id, role: user.role, property,
    assignments: accessibleProperties, hasPermission, demoGrants: notificationDemoEnabled ? demoGrants : undefined })
  if (!categories.length) return null
  const visible = eligibleEvents(events, property.id, categories)
  const allowedIds = new Set(visible.map((event) => event.id))

  return <NotificationInbox
    key={JSON.stringify([user.id, property.id, pathname, categories])}
    property={property}
    demo={notificationDemoEnabled}
    events={visible}
    read={readsByUser[user.id] ?? noReads}
    onRead={(ids, isRead) => {
      const eligibleIds = ids.filter((id) => allowedIds.has(id))
      if (!eligibleIds.length) return
      const readAt = isRead ? new Date().toISOString() : null
      setReadsByUser((current) => ({
        ...current,
        [user.id]: updateReadState(current[user.id] ?? noReads, eligibleIds, readAt),
      }))
    }}
  />
}
