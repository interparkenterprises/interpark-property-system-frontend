'use client'

import { useEffect, useState } from 'react'
import { Download, ExternalLink, Eye, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, buttonStyles } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { createDocumentSnapshot, downloadBlob } from '@/lib/documentDownload'

export type SavedPropertyDocument = {
  filename: string
  originalUrl?: string | null
  render: () => Promise<Blob>
}

type DocumentProps = {
  recordId: string
  title: string
  loadDocument: (recordId: string) => Promise<SavedPropertyDocument>
}

function storedPdfUrl(value?: string | null) {
  if (!value) return null
  try {
    const url = new URL(value, window.location.href)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

function PropertyDocumentPreview({ recordId, title, loadDocument, onClose }: DocumentProps & { onClose: () => void }) {
  const [originalUrl, setOriginalUrl] = useState<string | null>(null)
  const [preview, setPreview] = useState<{
    filename: string
    snapshot: Awaited<ReturnType<typeof createDocumentSnapshot>>
  } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let dispose: (() => void) | undefined

    async function prepare() {
      try {
        const saved = await loadDocument(recordId)
        if (cancelled) return
        setOriginalUrl(storedPdfUrl(saved.originalUrl))
        const blob = await saved.render()
        if (cancelled) return
        const snapshot = await createDocumentSnapshot(blob)
        if (cancelled) {
          snapshot.dispose()
          return
        }
        dispose = snapshot.dispose
        setPreview({ filename: saved.filename, snapshot })
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'Unable to prepare the PDF preview.')
      }
    }

    // Allow cleanup of a preview that closes before the request starts.
    queueMicrotask(() => { if (!cancelled) void prepare() })
    return () => { cancelled = true; dispose?.() }
  }, [loadDocument, recordId])

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Standardized PDF generated from the saved record.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 px-5 py-4">
          {preview ? (
            <iframe title={`${title} PDF preview`} src={preview.snapshot.url} className="h-[62dvh] w-full rounded-md border border-border bg-white" />
          ) : error ? (
            <p role="alert" className="text-sm text-destructive">{error}</p>
          ) : (
            <p role="status" className="flex min-h-32 items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />Preparing PDF preview…
            </p>
          )}
        </div>
        <DialogFooter>
          {originalUrl && (
            <a className={buttonStyles({ variant: 'outline' })} href={originalUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="size-4" />Open original stored PDF
            </a>
          )}
          <Button disabled={!preview} onClick={() => { if (preview) downloadBlob(preview.snapshot.blob, preview.filename) }}>
            <Download className="size-4" />Download PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function PropertyDocumentActions(props: DocumentProps) {
  const [previewOpen, setPreviewOpen] = useState(false)
  const [downloading, setDownloading] = useState(false)

  async function handleDownload() {
    setDownloading(true)
    try {
      const saved = await props.loadDocument(props.recordId)
      downloadBlob(await saved.render(), saved.filename)
      toast.success('PDF download started.')
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to download the PDF.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setPreviewOpen(true)}><Eye className="size-4" />View</Button>
      <Button size="sm" variant="outline" loading={downloading} disabled={downloading} onClick={() => void handleDownload()}>
        {!downloading && <Download className="size-4" />}Download
      </Button>
      {previewOpen && <PropertyDocumentPreview {...props} onClose={() => setPreviewOpen(false)} />}
    </>
  )
}
