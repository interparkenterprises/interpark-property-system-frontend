import { useCallback, useEffect, useRef, useState } from 'react'

type ReportState<Data, Filters> =
  | { propertyId: string; status: 'loading' }
  | { propertyId: string; status: 'error'; message: string }
  | { propertyId: string; status: 'ready'; data: Data; filters: Filters }

export function useAppliedReport<Data, Filters extends object>(
  propertyId: string,
  enabled: boolean,
  initialFilters: Filters,
  fetchReport: (propertyId: string, filters: Filters) => Promise<{ data: Data }>,
) {
  const [filters, setFilters] = useState(initialFilters)
  const [state, setState] = useState<ReportState<Data, Filters>>()
  const latestRequest = useRef({ propertyId: '', id: 0 })

  const load = useCallback(async (requestedFilters: Filters) => {
    const request = { propertyId, id: latestRequest.current.id + 1 }
    latestRequest.current = request
    const appliedFilters = { ...requestedFilters }
    setState({ propertyId, status: 'loading' })
    try {
      const { data } = await fetchReport(propertyId, appliedFilters)
      if (latestRequest.current === request) {
        setState({ propertyId, status: 'ready', data, filters: appliedFilters })
      }
    } catch (error) {
      if (latestRequest.current === request) {
        setState({
          propertyId,
          status: 'error',
          message: error instanceof Error ? error.message : 'The report could not be loaded.',
        })
      }
    }
  }, [fetchReport, propertyId])

  const current = state?.propertyId === propertyId ? state : undefined
  useEffect(() => {
    if (enabled && propertyId && !current) {
      void Promise.resolve().then(() => {
        if (latestRequest.current.propertyId !== propertyId) return load(initialFilters)
      })
    }
  }, [current, enabled, initialFilters, load, propertyId])

  const snapshot = current?.status === 'ready' ? current : undefined
  const pending = !!snapshot && (Object.keys(filters) as (keyof Filters)[])
    .some((key) => filters[key] !== snapshot.filters[key])

  return {
    filters,
    setFilters,
    apply: () => load(filters),
    snapshot,
    exportSnapshot: pending ? undefined : snapshot,
    loading: !!enabled && (!current || current.status === 'loading'),
    notice: current?.status === 'error'
      ? `${current.message} Select Apply filters to retry.`
      : pending ? 'Changes pending. Apply filters to update the report and enable export.' : undefined,
    failed: current?.status === 'error',
  }
}
