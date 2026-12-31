'use client'

import { useEffect, useReducer } from 'react'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { usePropertyNotifications } from '@/lib/notifications/usePropertyNotifications'
import { useActiveProperty } from './ActivePropertyContext'
import { NotificationInbox } from './NotificationInbox'

const NOTIFIABLE_ROLES = new Set(['ADMIN', 'MANAGER', 'USER'])

export function PropertyNotificationBell() {
  const property = useActiveProperty()
  const pathname = usePathname()
  const { user, accessibleProperties, isLoading, isEnabled, requiresPasswordChange } = useAuth()

  const canUseBell = Boolean(user && NOTIFIABLE_ROLES.has(user.role))
  const { phase, categories, events, readState, refresh, markRead } = usePropertyNotifications(
    canUseBell && property ? property.id : null,
  )

  // A USER's property access can expire while the tab is open; re-check then.
  const [expiryRevision, recheckExpiry] = useReducer((revision: number) => revision + 1, 0)
  useEffect(() => {
    if (!property || user?.role !== 'USER') return

    const now = Date.now()
    const nextExpiry = accessibleProperties
      .filter((assignment) => assignment.id === property.id && assignment.isActive && assignment.canView && assignment.expiresAt)
      .map((assignment) => Date.parse(assignment.expiresAt!))
      .filter((expiresAt) => expiresAt > now)
      .sort((left, right) => left - right)[0]

    if (nextExpiry === undefined) return
    const timer = window.setTimeout(recheckExpiry, Math.min(nextExpiry - now, 2_147_483_647))
    return () => window.clearTimeout(timer)
  }, [accessibleProperties, expiryRevision, property, user?.role])

  // Access expired -> re-ask the server; it answers with an empty category list
  // and the bell unmounts itself.
  useEffect(() => {
    if (expiryRevision > 0) void refresh()
  }, [expiryRevision, refresh])

  if (!property || !user || isLoading || !isEnabled || requiresPasswordChange) return null
  if (!NOTIFIABLE_ROLES.has(user.role)) return null
  // categories come from the server: empty means "this user sees nothing here".
  if (!categories.length) return null

  return (
    <NotificationInbox
      key={JSON.stringify([user.id, property.id, pathname, categories])}
      property={property}
      events={events}
      read={readState}
      status={phase === 'error' ? 'error' : 'ready'}
      onRead={markRead}
      onRefresh={refresh}
    />
  )
}
