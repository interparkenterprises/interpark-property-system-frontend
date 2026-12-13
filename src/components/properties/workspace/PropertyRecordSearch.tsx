'use client'

import { useId, useState } from 'react'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'

export function usePropertyRecordSearch<T>(records: readonly T[], fields: (record: T) => (string | number | null | undefined)[]) {
  const [query, setQuery] = useState('')
  const normalized = query.trim().toLowerCase()
  const matches = normalized ? records.filter((record) => fields(record).filter((value) => value != null).join(' ').toLowerCase().includes(normalized)) : records
  return { query, setQuery, matches }
}

export function PropertyRecordSearch({ label, query, setQuery, matched, total }: {
  label: string
  query: string
  setQuery: (value: string) => void
  matched: number
  total: number
}) {
  const countId = useId()
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Input type="search" className="w-full sm:max-w-xs" aria-label={`Search ${label}`} aria-describedby={countId} placeholder={`Search ${label}`} value={query} onChange={(event) => setQuery(event.target.value)} />
      {query && <Button variant="outline" size="sm" onClick={() => setQuery('')}>Clear search</Button>}
      <span id={countId} role="status" className="text-sm text-muted-foreground">Showing {matched} of {total}</span>
    </div>
  )
}

export function PropertySearchEmpty({ label, clear }: { label: string; clear: () => void }) {
  return <EmptyState icon={Search} title={`No ${label} match your search`} description="Try a different search or clear the filter." action={<Button variant="outline" onClick={clear}>Clear search</Button>} />
}
