import type {
  NotificationCategory,
  NotificationEvent,
  NotificationReadState,
} from './model'

export type NotificationsFeed = {
  property: { id: string; name: string }
  categories: NotificationCategory[]
  events: NotificationEvent[]
  readState: NotificationReadState
  unreadCount: number
  generatedAt: string
}

export type ReadStateResult = {
  readState: NotificationReadState
  updated: number
  cleared: number
  ignored: string[]
  ids: string[]
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL 

/**
 * Same auth your other API calls use. If AuthContext holds the JWT in memory
 * rather than storage, swap this for your existing authorized-fetch helper —
 * this is the only place the token is read.
 */
function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  const token =
    window.localStorage.getItem('token') ??
    window.localStorage.getItem('accessToken') ??
    window.sessionStorage.getItem('token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
      ...(init?.headers ?? {}),
    },
    credentials: 'include',
  })

  const payload = await response.json().catch(() => null)
  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message ?? `Request failed (${response.status})`)
  }
  return payload.data as T
}

export function fetchPropertyNotifications(
  propertyId: string,
  options: { limit?: number; scope?: 'all' | 'open' } = {},
): Promise<NotificationsFeed> {
  const params = new URLSearchParams({ propertyId })
  if (options.limit) params.set('limit', String(options.limit))
  if (options.scope) params.set('scope', options.scope)
  return request<NotificationsFeed>(`/notifications?${params.toString()}`)
}

/** readAt: ISO string = mark read (first timestamp wins), null = mark unread. */
export function markNotificationsRead(
  propertyId: string,
  ids: string[],
  readAt: string | null = new Date().toISOString(),
): Promise<ReadStateResult> {
  return request<ReadStateResult>('/notifications/read', {
    method: 'POST',
    body: JSON.stringify({ propertyId, ids, readAt }),
  })
}
