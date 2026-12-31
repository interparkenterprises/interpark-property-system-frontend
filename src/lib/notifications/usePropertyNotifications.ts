'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { fetchPropertyNotifications, markNotificationsRead } from './api'
import {
  updateReadState,
  type NotificationCategory,
  type NotificationEvent,
  type NotificationReadState,
} from './model'

type Phase = 'idle' | 'loading' | 'ready' | 'error'

type FeedState = {
  propertyId: string | null
  phase: Phase
  categories: NotificationCategory[]
  events: NotificationEvent[]
  readState: NotificationReadState
}

const emptyFeed: FeedState = {
  propertyId: null,
  phase: 'idle',
  categories: [],
  events: [],
  readState: {},
}

/**
 * Server-driven notification feed for one property.
 * The backend decides eligibility and builds the events, so this hook never
 * filters — it only loads, and writes read flags back.
 */
export function usePropertyNotifications(propertyId?: string | null) {
  const [feed, setFeed] = useState<FeedState>(emptyFeed)
  const requestId = useRef(0)

  const load = useCallback(async () => {
    const id = propertyId ?? null
    if (!id) {
      requestId.current += 1
      setFeed(emptyFeed)
      return
    }

    const ticket = ++requestId.current
    setFeed((current) =>
      current.propertyId === id
        ? { ...current, phase: current.phase === 'ready' ? 'ready' : 'loading' }
        : { propertyId: id, phase: 'loading', categories: [], events: [], readState: {} },
    )

    try {
      const data = await fetchPropertyNotifications(id, { limit: 50 })
      if (ticket !== requestId.current) return
      setFeed({
        propertyId: id,
        phase: 'ready',
        categories: data.categories,
        events: data.events,
        readState: data.readState,
      })
    } catch {
      if (ticket !== requestId.current) return
      setFeed((current) =>
        current.propertyId === id
          ? { ...current, phase: 'error' }
          : { propertyId: id, phase: 'error', categories: [], events: [], readState: {} },
      )
    }
  }, [propertyId])

  useEffect(() => {
    void load()
  }, [load])

  const markRead = useCallback(
    async (ids: readonly string[], isRead: boolean) => {
      const id = propertyId ?? null
      if (!id || !ids.length) return

      const readAt = isRead ? new Date().toISOString() : null
      setFeed((current) =>
        current.propertyId === id
          ? { ...current, readState: updateReadState(current.readState, ids, readAt) }
          : current,
      )

      try {
        const result = await markNotificationsRead(id, [...ids], readAt)
        setFeed((current) =>
          current.propertyId === id
            ? { ...current, readState: { ...current.readState, ...result.readState } }
            : current,
        )
      } catch {
        toast.error('Could not save that change. Refreshing notifications.')
        void load()
      }
    },
    [propertyId, load],
  )

  const unreadCount = useMemo(
    () => feed.events.reduce((total, event) => total + (feed.readState[event.id] ? 0 : 1), 0),
    [feed.events, feed.readState],
  )

  return {
    phase: feed.phase,
    categories: feed.categories,
    events: feed.events,
    readState: feed.readState,
    unreadCount,
    refresh: load,
    markRead,
  }
}
