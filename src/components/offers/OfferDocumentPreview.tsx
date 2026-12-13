import type { createDocumentSnapshot } from '@/lib/documentDownload'

export type OfferDocumentSnapshot = Awaited<ReturnType<typeof createDocumentSnapshot>>

export function OfferDocumentPreview({ title, snapshot }: { title: string; snapshot: OfferDocumentSnapshot | null }) {
  return (
    <div className="space-y-3">
      {snapshot ? (
        <iframe className="h-[55vh] w-full rounded-md border border-border" title={title} src={snapshot.url} />
      ) : (
        <p className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Create a preview to inspect the PDF before downloading it.
        </p>
      )}
    </div>
  )
}
