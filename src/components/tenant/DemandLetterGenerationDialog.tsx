'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { useGlobalPermissions } from '@/app/providers/PermissionsProvider'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { demandLettersAPI } from '@/lib/api'
import { downloadBlob } from '@/lib/documentDownload'
import { type DemandLetter, PermissionCode, type Tenant } from '@/types'

const demandPeriodOptions = ['7 days', '14 days', '21 days']

export function useCanGenerateDemandLetter(tenant: Tenant | null) {
  const { permissions, isAdmin, isManager } = useGlobalPermissions()
  const { userId } = useAuth()
  if (!tenant?.unit?.propertyId) return false
  if (isAdmin) return true
  if (isManager) return Boolean(userId && tenant.unit.property?.managerId === userId)
  // The tenant details endpoint already verifies access to the tenant's property.
  return permissions.demandLetters.canCreate
}

async function downloadIssuedDemandLetter({ id, letterNumber }: Pick<DemandLetter, 'id' | 'letterNumber'>) {
  const downloadToast = toast.loading(`Downloading demand letter ${letterNumber}…`)

  try {
    downloadBlob(await demandLettersAPI.downloadPDF(id), `${letterNumber}.pdf`)
    toast.success(`Demand letter ${letterNumber} generated. Download started.`, { id: downloadToast })
  } catch (error) {
    toast.error(`Demand letter ${letterNumber} was generated, but the PDF could not be downloaded.`, {
      id: downloadToast,
      description: error instanceof Error ? error.message : 'The official PDF is available through Demand Letters.',
      duration: Infinity,
      action: {
        label: 'Retry download',
        onClick: () => void downloadIssuedDemandLetter({ id, letterNumber }),
      },
    })
  }
}

export function DemandLetterGenerationDialog({ tenant, canGenerate, onClose, onGenerated }: {
  tenant: Tenant
  canGenerate: boolean
  onClose: () => void
  onGenerated: () => void
}) {
  const router = useRouter()
  const { permissions, isAdmin, isManager, hasPermission } = useGlobalPermissions()
  const canViewOverdueInvoices = isAdmin || isManager ||
    (permissions.demandLetters.canView && hasPermission(PermissionCode.VIEW_OVERDUE_INVOICES))
  const [demandLetterForm, setDemandLetterForm] = useState({ demandPeriod: demandPeriodOptions[0], notes: '' })
  const [generatingDemandLetter, setGeneratingDemandLetter] = useState(false)
  const generationInProgress = useRef(false)

  async function handleGenerateDemandLetter() {
    if (!canGenerate || generationInProgress.current) return

    generationInProgress.current = true
    setGeneratingDemandLetter(true)
    const generationToast = toast.loading('Generating demand letter…')

    let letter: DemandLetter
    try {
      letter = await demandLettersAPI.autoGenerate(tenant.id, {
        demandPeriod: demandLetterForm.demandPeriod,
        notes: demandLetterForm.notes.trim() || undefined,
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to generate demand letter', { id: generationToast })
      return
    } finally {
      generationInProgress.current = false
      setGeneratingDemandLetter(false)
    }

    toast.dismiss(generationToast)
    onClose()
    onGenerated()
    void downloadIssuedDemandLetter(letter)
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !generationInProgress.current) onClose() }}>
      <DialogContent className="flex max-h-[90dvh] w-[calc(100vw-2rem)] max-w-4xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 px-5 py-4 sm:px-6">
          <DialogTitle>Generate Demand Letter</DialogTitle>
          <DialogDescription>
            Create a demand letter for {tenant.fullName}
            {tenant.unit?.unitNo ? ` · Unit ${tenant.unit.unitNo}` : ''}.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start">
            <div className="min-w-0 space-y-4">
              <section className="rounded-lg border border-border bg-muted/20 p-4" aria-labelledby="demand-generation-heading">
                <div className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-warning/10 text-warning" aria-hidden="true">
                    <svg className="size-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  </span>
                  <div className="min-w-0">
                    <h3 id="demand-generation-heading" className="text-sm font-semibold text-foreground">Automatic generation</h3>
                    <p className="mt-1 text-sm leading-5 text-muted-foreground">
                      The server determines the outstanding rent and bill balances when it issues the letter. The overdue invoices page shows rent invoices only.
                    </p>
                    {canViewOverdueInvoices && (
                      <Button
                        onClick={() => router.push(`/properties/${tenant.id}/tenant-details/overdue-invoices`)}
                        variant="link"
                        size="sm"
                        disabled={generatingDemandLetter}
                        className="mt-3"
                      >
                        View overdue invoices
                      </Button>
                    )}
                  </div>
                </div>
              </section>

              <section className="rounded-lg border border-border p-4" aria-labelledby="demand-contents-heading">
                <h3 id="demand-contents-heading" className="text-sm font-semibold text-foreground">Letter contents</h3>
                <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                  {[
                    'Total outstanding balance',
                    'Tenant and property information',
                    'Payment instructions and deadline',
                    'Legal notice and consequences',
                  ].map((item) => (
                    <li key={item} className="flex gap-2">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <div className="min-w-0 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="demand-payment-deadline">Payment deadline</Label>
                <Select
                  value={demandLetterForm.demandPeriod}
                  onValueChange={(demandPeriod) => setDemandLetterForm((form) => ({ ...form, demandPeriod }))}
                  disabled={generatingDemandLetter}
                >
                  <SelectTrigger id="demand-payment-deadline" aria-describedby="demand-payment-deadline-preview">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {demandPeriodOptions.map((period) => <SelectItem key={period} value={period}>{period}</SelectItem>)}
                  </SelectContent>
                </Select>
                <p id="demand-payment-deadline-preview" className="text-xs text-muted-foreground">
                  The letter will request payment within {demandLetterForm.demandPeriod} from the date of issue.
                </p>
              </div>

              <section className="space-y-2" aria-labelledby="demand-notes-heading">
                <div>
                  <h3 id="demand-notes-heading" className="text-sm font-semibold text-foreground">Additional notes</h3>
                  <p className="mt-1 text-xs text-muted-foreground">Add optional instructions or details to incorporate into the letter.</p>
                </div>
                <Label htmlFor="demand-notes" className="sr-only">Additional notes</Label>
                <Textarea
                  id="demand-notes"
                  placeholder="For example: Mention a previous payment arrangement."
                  value={demandLetterForm.notes}
                  onChange={(event) => setDemandLetterForm({ ...demandLetterForm, notes: event.target.value })}
                  disabled={generatingDemandLetter}
                  className="min-h-40 resize-y"
                />
                <p className="text-xs text-muted-foreground">These notes will be incorporated into the demand letter content.</p>
              </section>

              <section className="rounded-lg border border-border bg-muted/20 p-4" aria-labelledby="demand-reminders-heading">
                <h3 id="demand-reminders-heading" className="text-sm font-semibold text-foreground">Before you generate</h3>
                <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                  <li>The demand letter will be saved to the tenant documents.</li>
                  <li>The generated letter will be available under Demand Letters.</li>
                  <li>The letter will use the current date.</li>
                </ul>
              </section>
            </div>
          </div>
        </div>

        <DialogFooter className="shrink-0 px-5 py-4 sm:px-6">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={generatingDemandLetter}
          >
            Cancel
          </Button>
          {canGenerate && (
            <Button
              onClick={handleGenerateDemandLetter}
              disabled={generatingDemandLetter}
              variant="destructive"
              loading={generatingDemandLetter}
            >
              {generatingDemandLetter ? 'Generating…' : 'Generate Demand Letter'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
