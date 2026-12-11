'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { matchesNotificationProperty, type PropertyScope, type WorkspaceEntity } from '@/lib/notifications/model'
import { releaseFeatures } from '@/lib/releaseFeatures'
import { notificationDemoEnabled } from '@/lib/notifications/mock'

type Registration = { pathname: string; property: PropertyScope }
const ActivePropertyContext = createContext<PropertyScope | null>(null)
const RegisterPropertyContext = createContext<((entry: Registration) => () => void) | null>(null)

export function ActivePropertyProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [registration, setRegistration] = useState<Registration | null>(null)
  // Keep registration stable across renders. Cleanup of an old publisher must never
  // remove a new publisher, including when returning to the same route.
  const [register] = useState(() => (entry: Registration) => {
    setRegistration(entry)
    return () => setRegistration((current) => current === entry ? null : current)
  })
  const property = registration?.pathname === pathname ? registration.property : null
  return (
    <RegisterPropertyContext.Provider value={register}>
      <ActivePropertyContext.Provider value={property}>{children}</ActivePropertyContext.Provider>
    </RegisterPropertyContext.Provider>
  )
}

export function useActiveProperty() {
  return useContext(ActivePropertyContext)
}

export function usePublishNotificationProperty(
  entity: WorkspaceEntity,
  recordId: string | undefined,
  property: PropertyScope | null | undefined,
  routeReady = true,
  relatedPropertyId?: string,
) {
  const pathname = usePathname()
  const register = useContext(RegisterPropertyContext)
  const { id, name, managerId } = property ?? {}
  useEffect(() => {
    if (!releaseFeatures.propertyNotifications || !notificationDemoEnabled || !register || !routeReady || !id || !name ||
        !matchesNotificationProperty(pathname, entity, recordId, id, relatedPropertyId)) return
    return register({ pathname, property: { id, name, managerId } })
  }, [entity, id, managerId, name, pathname, recordId, register, relatedPropertyId, routeReady])
}
