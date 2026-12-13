'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Download, Eye } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FormDatePicker } from '@/components/ui/form-date-picker'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import {
  agreementFields, agreementOfferConflict, newAgreementData, validateAgreement,
  type AgreementErrors, type AgreementField,
} from '@/documents/residential-tenancy/data'
import { createDocumentSnapshot, downloadBlob } from '@/lib/documentDownload'
import { financialFilename } from '@/lib/financialFilename'
import type { OfferLetter } from '@/types'
import { OfferDocumentPreview, type OfferDocumentSnapshot } from './OfferDocumentPreview'

const steps = ['Parties and premises', 'Rent and payment details', 'Signing details', 'Preview and download'] as const
const previewStep = steps.length - 1

export function ResidentialTenancyWizard({ offer, onClose }: { offer: OfferLetter; onClose: () => void }) {
  const id = useId()
  const [initial] = useState(() => newAgreementData(offer))
  const [data, setData] = useState(initial.data)
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState<AgreementErrors>({})
  const [snapshot, setSnapshot] = useState<OfferDocumentSnapshot | null>(null)
  const [busy, setBusy] = useState(false)
  const [renderError, setRenderError] = useState('')
  const mounted = useRef(false)
  const conflict = agreementOfferConflict(offer)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  useEffect(() => snapshot?.dispose, [snapshot])

  const update = (key: AgreementField, value: string) => {
    setData((previous) => ({ ...previous, [key]: value }))
    setErrors((previous) => ({ ...previous, [key]: undefined }))
    setRenderError('')
  }

  async function next() {
    if (busy || conflict) return
    const validation = validateAgreement(data)
    setErrors(validation)
    if (agreementFields[step].some(({ key }) => validation[key])) return
    if (step < previewStep - 1) {
      setStep(step + 1)
      return
    }
    const invalidStep = agreementFields.findIndex((fields) => fields.some(({ key }) => validation[key]))
    if (invalidStep !== -1) {
      setStep(invalidStep)
      return
    }

    setBusy(true)
    setRenderError('')
    try {
      const [{ pdf }, { ResidentialTenancyAgreement }] = await Promise.all([
        import('@react-pdf/renderer'),
        import('@/documents/residential-tenancy/ResidentialTenancyAgreement'),
      ])
      const doc = <ResidentialTenancyAgreement data={data} reference={offer.offerNumber} />
      const nextSnapshot = await createDocumentSnapshot(await pdf(doc).toBlob())
      if (!mounted.current) {
        nextSnapshot.dispose()
        return
      }
      setSnapshot(nextSnapshot)
      setStep(previewStep)
    } catch {
      if (mounted.current) setRenderError('Unable to render the Residential Tenancy Agreement. Please try the preview again.')
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  function back() {
    if (step === previewStep) setSnapshot(null)
    setRenderError('')
    setStep(step - 1)
  }

  function download() {
    if (!snapshot) return
    const filename = financialFilename({
      property: data.propertyName,
      tenant: data.tenantName,
      documentType: 'Residential-Tenancy-Agreement',
      period: data.termStart,
    })
    downloadBlob(snapshot.blob, filename)
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Residential Tenancy Agreement</DialogTitle>
          <DialogDescription>Offer {offer.offerNumber}. Review the agreement before downloading the PDF.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 px-5 py-4">
          <p className="text-sm text-muted-foreground">Step {step + 1} of {steps.length} · {steps[step]}</p>
          {conflict && <Alert variant="destructive"><AlertDescription>{conflict}</AlertDescription></Alert>}
          {step === 1 && (
            <p className="text-sm text-muted-foreground">
              The agreement specifies a one-year term beginning on the first day of a month and a rent deposit of one month’s rent.
            </p>
          )}
          {step === 2 && (
            <p className="text-sm text-muted-foreground">
              Signatures, witness details and verification dates are completed when the agreement is signed.
            </p>
          )}
          {step < previewStep ? (
            <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
              {agreementFields[step].map((field) => {
                const inputId = `${id}-${field.key}`
                const readOnly = initial.locked.has(field.key)
                const description = readOnly ? 'From the saved offer or its linked record.' : undefined
                const error = errors[field.key]
                if ('type' in field && field.type === 'date' && !readOnly) {
                  return <FormDatePicker key={field.key} id={inputId} label={field.label} required value={data[field.key]}
                    onChange={(value) => update(field.key, value)} error={error} />
                }
                return (
                  <FormField key={field.key} htmlFor={inputId} label={field.label} error={error}
                    optional={'optional' in field} required={!('optional' in field)} description={description}>
                    <Input id={inputId} value={data[field.key]} readOnly={readOnly}
                      className={readOnly ? 'bg-muted' : undefined}
                      inputMode={'type' in field && field.type === 'amount' ? 'decimal' : undefined}
                      aria-invalid={Boolean(error)} aria-describedby={error || description ? `${inputId}-field-message` : undefined}
                      maxLength={160} onChange={(event) => update(field.key, event.target.value)} />
                  </FormField>
                )
              })}
            </div>
          ) : <OfferDocumentPreview title="Residential Tenancy Agreement PDF preview" snapshot={snapshot} />}
          {renderError && <Alert variant="destructive"><AlertDescription>{renderError}</AlertDescription></Alert>}
        </div>
        <DialogFooter className="sm:justify-between">
          <Button type="button" variant="outline" disabled={busy} onClick={step === 0 ? onClose : back}>
            {step === 0 ? 'Cancel' : step === previewStep ? 'Back to edit' : 'Previous'}
          </Button>
          {step === previewStep ? (
            <Button type="button" onClick={download} disabled={!snapshot || Boolean(conflict)}>
              <Download className="size-4" aria-hidden="true" />Generate &amp; finish
            </Button>
          ) : (
            <Button type="button" onClick={() => void next()} loading={busy} disabled={Boolean(conflict)}>
              {step === previewStep - 1 ? <><Eye className="size-4" aria-hidden="true" />Preview document</> : 'Next'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
