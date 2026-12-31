'use client'

import { useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, Check, Droplet, Eye, FileText, Mail, MailOpen, Zap } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import {
  notificationCategories,
  notificationDocumentHref,
  type NotificationEvent,
  type NotificationReadState,
  type PropertyScope,
} from '@/lib/notifications/model'

const icons = { rent: FileText, water: Droplet, electricity: Zap }
const frequencies = { MONTHLY: 'Monthly', QUARTERLY: 'Quarterly', ANNUAL: 'Annual' }
const month = new Intl.DateTimeFormat('en-KE', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const date = new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeZone: 'Africa/Nairobi' })

function notificationTitle(event: NotificationEvent) {
  if (event.type === 'rent') return `${frequencies[event.billingFrequency]} rent invoice generated`
  return event.type === 'water' ? 'Water bill invoice generated' : 'Electricity bill invoice generated'
}

function billingPeriod(event: NotificationEvent) {
  const start = month.format(new Date(event.billingPeriodStart))
  const end = month.format(new Date(event.billingPeriodEnd))
  return start === end ? start : `${start} – ${end}`
}

/**
 * The document's real destination. The tenant financial routes are keyed by the
 * TENANT id (/properties/{tenantId}/tenant-details/{section}) — never the
 * property id, and never a second id segment.
 */
function documentHref(event: NotificationEvent) {
  return notificationDocumentHref(event)
}

function NotificationItem({ event, isRead, onReadChange, onView }: {
  event: NotificationEvent
  isRead: boolean
  onReadChange: () => void
  onView: () => void
}) {
  const Icon = icons[event.type]
  const ReadIcon = isRead ? Mail : MailOpen
  const readAction = isRead ? 'Mark as unread' : 'Mark as read'

  return (
    <li className={cn('grid grid-cols-[auto_minmax(0,1fr)] gap-2.5 px-3 py-3 sm:px-4', isRead ? 'bg-muted/20 text-muted-foreground' : 'bg-card text-foreground')}>
      <span className={cn('flex size-8 items-center justify-center rounded-md', isRead ? 'bg-muted' : 'bg-primary/10 text-primary')}>
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 space-y-1">
        <div className="flex items-start gap-2">
          {!isRead && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />}
          <p className={cn('min-w-0 flex-1 wrap-break-word text-sm leading-snug', isRead ? 'font-medium' : 'font-semibold')}>
            {notificationTitle(event)}<span className="sr-only">, {isRead ? 'read' : 'unread'}</span>
          </p>
        </div>
        <p className="wrap-break-word text-xs leading-relaxed text-muted-foreground">{event.tenantName} · {event.unitReference}</p>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <span>{billingPeriod(event)}</span>
          <time dateTime={event.createdAt} title={date.format(new Date(event.createdAt))}>
            {formatDistanceToNow(new Date(event.createdAt), { addSuffix: true })}
          </time>
        </div>
        <div className="flex items-center gap-1 pt-0.5">
          <Button type="button" variant="outline" size="sm" onClick={onView} aria-label={`View ${event.documentReference}`}>
            <Eye className="size-4" aria-hidden="true" />View
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="size-8" onClick={onReadChange}
                aria-label={`${readAction} · ${event.documentReference}`}>
                <ReadIcon className="size-4" aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{readAction}</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </li>
  )
}

export type NotificationInboxProps = {
  property: PropertyScope
  events: readonly NotificationEvent[]
  read: NotificationReadState
  onRead: (ids: readonly string[], isRead: boolean) => void
  status?: 'ready' | 'loading' | 'error'
  /** Called when the panel opens, and from the error state's Try again. */
  onRefresh?: () => void
  /** Override the default navigation (used by the catalogue showcase). */
  onView?: (event: NotificationEvent) => void
}

export function NotificationBellButton({ unreadCount, ...props }: React.ComponentProps<typeof Button> & { unreadCount: number }) {
  return (
    <Button {...props} type="button" variant="ghost" size="icon" className={cn('relative', props.className)}
      aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications, no unread'}>
      <Bell className="size-5" aria-hidden="true" />
      {unreadCount > 0 && (
        <Badge aria-hidden="true" className="pointer-events-none absolute -right-0.5 -top-0.5 h-4 min-w-4 justify-center px-0.5 py-0 text-[10px] leading-none tabular-nums">
          {unreadCount > 99 ? '99+' : unreadCount}
        </Badge>
      )}
    </Button>
  )
}

export function NotificationInbox({
  property, events, read, onRead, status = 'ready', onRefresh, onView,
}: NotificationInboxProps) {
  const titleId = useId()
  const router = useRouter()
  const trigger = useRef<HTMLButtonElement>(null)
  const unreadTab = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState('all')
  const unread = status === 'ready' ? events.filter((event) => !read[event.id]) : []

  const view = (event: NotificationEvent) => {
    setOpen(false)
    onRead([event.id], true)
    if (onView) onView(event)
    else router.push(documentHref(event))
  }

  const renderList = (list: readonly NotificationEvent[], unreadOnly = false) => {
    if (!list.length) {
      return <EmptyState className="m-3 min-h-32 py-6" icon={Bell}
        title={unreadOnly ? "You're all caught up." : 'No notifications yet.'}
        description={unreadOnly ? 'There are no unread notifications for this property.' : 'There are no notifications for this property.'}
      />
    }
    return (
      <ol className="divide-y divide-border">
        {list.map((event) => <NotificationItem key={event.id} event={event} isRead={Boolean(read[event.id])}
          onView={() => view(event)} onReadChange={() => {
            if (unreadOnly) unreadTab.current?.focus()
            onRead([event.id], !read[event.id])
          }} />)}
      </ol>
    )
  }

  return (
    <TooltipProvider>
      <Popover open={open} onOpenChange={(next) => { setOpen(next); if (next) onRefresh?.() }}>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild><NotificationBellButton ref={trigger} unreadCount={unread.length} /></PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent>Property notifications</TooltipContent>
        </Tooltip>
        <PopoverContent align="end" collisionPadding={12} aria-labelledby={titleId}
          className="flex max-h-(--radix-popover-content-available-height) w-[min(25rem,calc(100vw-1.5rem))] flex-col p-0">
          <div className="flex flex-wrap items-start justify-between gap-2 px-4 pb-3 pt-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id={titleId} className="text-base font-semibold">Notifications</h2>
              </div>
              <p className="mt-1 wrap-break-word text-sm text-muted-foreground">{property.name}</p>
            </div>
            <Button type="button" variant="ghost" size="sm" disabled={!unread.length} onClick={() => {
              if (tab === 'unread') unreadTab.current?.focus()
              onRead(unread.map((event) => event.id), true)
            }}><Check className="size-4" aria-hidden="true" />Mark all as read</Button>
          </div>
          <Separator />
          {status === 'loading' ? (
            <div className="space-y-3 p-4" role="status" aria-label="Loading notifications">
              <Skeleton className="h-7 w-36" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : status === 'error' ? (
            <div className="space-y-3 p-4">
              <EmptyState className="min-h-32 py-6" title="Unable to load notifications."
                description="Check your connection, then try again." />
              <Button type="button" variant="outline" size="sm" className="w-full"
                onClick={() => onRefresh?.()}>Try again</Button>
            </div>
          ) : (
            <Tabs value={tab} onValueChange={setTab} className="min-h-0 gap-0">
              <TabsList className="mx-3 my-2 self-start" aria-label="Notification filters">
                <TabsTrigger value="all">All ({events.length})</TabsTrigger>
                <TabsTrigger value="unread" ref={unreadTab}>Unread ({unread.length})</TabsTrigger>
              </TabsList>
              <Separator />
              <TabsContent value="all" className="mt-0 min-h-0 max-h-[min(25rem,54dvh)] overflow-y-auto overscroll-contain">
                {renderList(events)}
              </TabsContent>
              <TabsContent value="unread" className="mt-0 min-h-0 max-h-[min(25rem,54dvh)] overflow-y-auto overscroll-contain">
                {renderList(unread, true)}
              </TabsContent>
            </Tabs>
          )}
        </PopoverContent>
      </Popover>
    </TooltipProvider>
  )
}
