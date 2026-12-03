'use client'

import { useEffect, useMemo, useState } from 'react'
import { Download, Eye, FileText, Loader2 } from 'lucide-react'
import type { OfferLetter } from '@/types'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { createHeadTermsSnapshot, type DocumentSnapshot, type HeadTermsDocumentData } from '@/lib/headTermsPdf'

type FormData = HeadTermsDocumentData & {
  rentCalculationType: 'PER_SQFT' | 'PER_SQM' | 'FIXED'
  tenantLegalName: string
  tenantPOBox: string
  tenantAddress: string
  tenantTaxPIN: string
  premisesUse: string
  leaseStartDate: string
  rentCommencementDate: string
  leaseTermYears: string
  fitOutPeriodDays: string
  vacantPossessionDate: string
  rentRate: string
  fixedRent: string
  rentAmount: string
  rentEscalationRate: string
  serviceChargeAmount: string
  securityDepositAmount: string
  advanceRentAmount: string
  vatOnAdvanceRent: string
  legalFees: string
  bankName: string
  bankAccountName: string
  bankAccountNumber: string
  bankBranch: string
  landlordSignatoryName: string
  landlordSignatoryDesignation: string
  tenantSignatory1Name: string
  executionDate: string
}

const required = [
  'documentDate', 'tenantLegalName', 'tenantPOBox', 'tenantAddress', 'tenantTaxPIN', 'landlordLegalName', 'landlordPOBox', 'premisesName', 'propertyLRNumber', 'propertyFloor', 'areaSize', 'premisesUse', 'leaseStartDate',
  'rentCommencementDate', 'leaseTermYears', 'fitOutPeriodDays', 'vacantPossessionDate', 'rentAmount',
  'rentEscalationRate', 'serviceChargeAmount', 'securityDepositAmount', 'advanceRentAmount', 'vatOnAdvanceRent',
  'legalFees', 'rentEscalationIntervalMonths', 'interestRate', 'serviceChargeEscalationRate', 'serviceChargeEscalationIntervalMonths', 'depositPeriodCount', 'bankName', 'bankAccountName', 'bankAccountNumber', 'bankBranch', 'bankSwift', 'mpesaPaybill', 'mpesaAccount', 'landlordSignatoryName',
  'landlordSignatoryDesignation', 'tenantSignatory1Name', 'tenantSignatory2Name', 'witness1Name', 'witness2Name', 'certifyingPersonName', 'certifyingPersonId', 'executionDate',
] as const

function initialData(offer: OfferLetter): FormData {
  const property = offer.property
  const unit = offer.unit
  const landlord = offer.landlord
  const metadata = offer.metadata ?? {}
  return {
    currency: 'KES', measurementUnit: 'SQFT', rentCalculationType: unit?.rentType === 'PER_SQFT' ? 'PER_SQFT' : 'FIXED',
    paymentFrequency: 'MONTHLY', depositPeriodUnit: 'MONTH', acceptanceParty: 'WE',
    documentDate: new Date().toISOString().slice(0, 10), tenantLegalName: offer.lead?.companyName || offer.lead?.name || '', tenantPOBox: '', tenantAddress: offer.lead?.address || '', tenantTaxPIN: '', landlordLegalName: landlord?.name || '', landlordPOBox: '', premisesName: unit?.unitNo || property?.name || '', propertyLRNumber: property?.lrNumber || '', propertyFloor: unit?.floor || '', areaSize: unit?.sizeSqFt ? String(unit.sizeSqFt) : '',
    premisesUse: unit?.usage || offer.usageType || '', leaseStartDate: offer.leaseStartDate?.slice(0, 10) || '', rentCommencementDate: offer.rentStartDate?.slice(0, 10) || '',
    leaseTermYears: offer.leaseTerm || '', fitOutPeriodDays: String(metadata.fitOutPeriodDays ?? (metadata.fitOutPeriodMonths ? Number(metadata.fitOutPeriodMonths) * 30 : '')), vacantPossessionDate: '',
    rentRate: String(unit?.calculationInfo?.ratePerSqFt ?? metadata.rentPerSqFt ?? ''), fixedRent: unit?.rentType === 'FIXED' ? String(offer.rentAmount || '') : '', rentAmount: String(offer.rentAmount || ''),
    rentEscalationRate: String(offer.escalationRate ?? ''), rentEscalationIntervalMonths: '', interestRate: '', serviceChargeAmount: String(offer.serviceCharge ?? ''), serviceChargeEscalationRate: '', serviceChargeEscalationIntervalMonths: '', securityDepositAmount: String(offer.deposit ?? ''), depositPeriodCount: '', advanceRentAmount: '', vatOnAdvanceRent: '', legalFees: '',
    bankName: property?.bank || '', bankAccountName: property?.accountName || '', bankAccountNumber: property?.accountNo || '', bankBranch: property?.branch || '', bankSwift: '', mpesaPaybill: '', mpesaAccount: '',
    landlordSignatoryName: landlord?.name || '', landlordSignatoryDesignation: '', tenantSignatory1Name: offer.lead?.name || '', tenantSignatory2Name: '', witness1Name: '', witness2Name: '', certifyingPersonName: '', certifyingPersonId: '', executionDate: '',
  }
}

function Field({ label, name, value, type = 'text', onChange }: { label: string; name: keyof FormData; value: string; type?: string; onChange: (name: keyof FormData, value: string) => void }) {
  const update = (value: string) => onChange(name, value)
  return <div className="space-y-1.5"><Label htmlFor={name}>{label}</Label><Input id={name} type={type} value={value} onInput={(event) => update(event.currentTarget.value)} onChange={(event) => update(event.currentTarget.value)} /></div>
}

export function HeadTermsWizard({ offer, open, onOpenChange }: { offer: OfferLetter; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [step, setStep] = useState(0)
  const [data, setData] = useState<FormData>(() => initialData(offer))
  const [snapshot, setSnapshot] = useState<DocumentSnapshot | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => () => { if (snapshot) URL.revokeObjectURL(snapshot.url) }, [snapshot])
  const missing = useMemo(() => required.filter((key) => !data[key].trim()), [data])
  const update = (name: keyof FormData, value: string) => { setData((current) => ({ ...current, [name]: value })); setError('') }
  const createPreview = async () => {
    if (missing.length) { setError(`Complete the required document fields: ${missing.join(', ')}.`); return }
    if (data.rentCalculationType === 'FIXED' && !data.fixedRent) { setError('Enter the fixed rent amount.'); return }
    if (data.rentCalculationType === 'PER_SQM' && !data.rentAmount) { setError('Per SQM requires a manually confirmed amount; automatic conversion is intentionally unavailable.'); return }
    setBusy(true)
    try { const next = await createHeadTermsSnapshot(data); if (snapshot) URL.revokeObjectURL(snapshot.url); setSnapshot(next); setStep(3) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to create the approved document preview.') } finally { setBusy(false) }
  }
  const download = () => {
    if (!snapshot) return
    const link = document.createElement('a')
    link.href = snapshot.url
    // A timestamp makes each browser download auditable and prevents Chrome from
    // presenting an earlier PDF with the same offer-number filename.
    link.download = `Commercial-Head-Terms-${offer.offerNumber}-${new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-')}.pdf`
    link.click()
    onOpenChange(false)
  }
  const select = (label: string, name: keyof FormData, values: readonly { value: string; label: string }[]) => <div className="space-y-1.5"><Label>{label}</Label><Select value={data[name]} onValueChange={(value) => update(name, value)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{values.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent></Select></div>

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto"><DialogHeader><DialogTitle>Commercial Head Terms</DialogTitle><DialogDescription>Document-only values are never saved back to the offer, unit, tenant, or property records.</DialogDescription></DialogHeader><div className="space-y-5 px-5 py-5 sm:px-6">
    <div className="flex items-center gap-2 text-sm text-muted-foreground"><span className="font-medium text-foreground">Step {step + 1} of 4</span><span>•</span><span>{['Selections', 'Parties and premises', 'Commercial terms', 'Preview and download'][step]}</span></div>
    {step === 0 && <div className="grid gap-4 sm:grid-cols-2">{select('Currency', 'currency', [{ value: 'KES', label: 'KES' }, { value: 'USD', label: 'USD' }])}{select('Area display', 'measurementUnit', [{ value: 'SQFT', label: 'Square feet' }, { value: 'SQM', label: 'Square metres' }])}{select('Rent calculation', 'rentCalculationType', [{ value: 'PER_SQFT', label: 'Per SQFT' }, { value: 'PER_SQM', label: 'Per SQM (manual confirmation)' }, { value: 'FIXED', label: 'Fixed amount' }])}{select('Payment frequency', 'paymentFrequency', [{ value: 'MONTHLY', label: 'Monthly' }, { value: 'QUARTERLY', label: 'Quarterly' }, { value: 'ANNUAL', label: 'Annual' }])}{select('Deposit period', 'depositPeriodUnit', [{ value: 'MONTH', label: 'Month' }, { value: 'QUARTER', label: 'Quarter' }, { value: 'YEAR', label: 'Year' }])}{select('Acceptance party', 'acceptanceParty', [{ value: 'WE', label: 'We' }, { value: 'I', label: 'I' }])}<p className="sm:col-span-2 text-sm text-muted-foreground">USD values must be independently confirmed. Changing SQFT/SQM never converts a rent rate.</p></div>}
    {step === 1 && <div className="grid gap-4 sm:grid-cols-2"><Field label="Tenant legal name" name="tenantLegalName" value={data.tenantLegalName} onChange={update}/><Field label="Tenant P.O. Box" name="tenantPOBox" value={data.tenantPOBox} onChange={update}/><Field label="Tenant address" name="tenantAddress" value={data.tenantAddress} onChange={update}/><Field label="Tenant tax PIN" name="tenantTaxPIN" value={data.tenantTaxPIN} onChange={update}/><Field label="Permitted premises use" name="premisesUse" value={data.premisesUse} onChange={update}/><Field label="Tenant signatory" name="tenantSignatory1Name" value={data.tenantSignatory1Name} onChange={update}/><Field label="Landlord signatory" name="landlordSignatoryName" value={data.landlordSignatoryName} onChange={update}/><Field label="Landlord signatory designation" name="landlordSignatoryDesignation" value={data.landlordSignatoryDesignation} onChange={update}/></div>}
    {step === 1 && <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2"><Field label="Document date" name="documentDate" type="date" value={data.documentDate} onChange={update}/><Field label="Landlord legal name" name="landlordLegalName" value={data.landlordLegalName} onChange={update}/><Field label="Landlord P.O. Box" name="landlordPOBox" value={data.landlordPOBox} onChange={update}/><Field label="Premises name" name="premisesName" value={data.premisesName} onChange={update}/><Field label="Property L.R. number" name="propertyLRNumber" value={data.propertyLRNumber} onChange={update}/><Field label="Property floor" name="propertyFloor" value={data.propertyFloor} onChange={update}/><Field label="Area size" name="areaSize" type="number" value={data.areaSize} onChange={update}/><Field label="Second tenant signatory" name="tenantSignatory2Name" value={data.tenantSignatory2Name} onChange={update}/></div>}
    {step === 2 && <div className="grid gap-4 sm:grid-cols-2"><Field label="Lease start" name="leaseStartDate" type="date" value={data.leaseStartDate} onChange={update}/><Field label="Rent commencement" name="rentCommencementDate" type="date" value={data.rentCommencementDate} onChange={update}/><Field label="Lease term (years)" name="leaseTermYears" type="number" value={data.leaseTermYears} onChange={update}/><Field label="Fit-out period (days)" name="fitOutPeriodDays" type="number" value={data.fitOutPeriodDays} onChange={update}/><Field label="Vacant possession" name="vacantPossessionDate" type="date" value={data.vacantPossessionDate} onChange={update}/><Field label="Rent rate" name="rentRate" type="number" value={data.rentRate} onChange={update}/><Field label="Fixed rent" name="fixedRent" type="number" value={data.fixedRent} onChange={update}/><Field label="Confirmed rent amount" name="rentAmount" type="number" value={data.rentAmount} onChange={update}/><Field label="Rent escalation (%)" name="rentEscalationRate" type="number" value={data.rentEscalationRate} onChange={update}/><Field label="Service charge" name="serviceChargeAmount" type="number" value={data.serviceChargeAmount} onChange={update}/><Field label="Security deposit" name="securityDepositAmount" type="number" value={data.securityDepositAmount} onChange={update}/><Field label="Advance rent" name="advanceRentAmount" type="number" value={data.advanceRentAmount} onChange={update}/><Field label="VAT on advance rent" name="vatOnAdvanceRent" type="number" value={data.vatOnAdvanceRent} onChange={update}/><Field label="Legal fees" name="legalFees" type="number" value={data.legalFees} onChange={update}/><Field label="Bank name" name="bankName" value={data.bankName} onChange={update}/><Field label="Account name" name="bankAccountName" value={data.bankAccountName} onChange={update}/><Field label="Account number" name="bankAccountNumber" value={data.bankAccountNumber} onChange={update}/><Field label="Branch" name="bankBranch" value={data.bankBranch} onChange={update}/><Field label="Execution date" name="executionDate" type="date" value={data.executionDate} onChange={update}/></div>}
    {step === 2 && <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2"><Field label="Rent escalation interval (months)" name="rentEscalationIntervalMonths" type="number" value={data.rentEscalationIntervalMonths} onChange={update}/><Field label="Interest rate (%)" name="interestRate" type="number" value={data.interestRate} onChange={update}/><Field label="Service escalation (%)" name="serviceChargeEscalationRate" type="number" value={data.serviceChargeEscalationRate} onChange={update}/><Field label="Service escalation interval (months)" name="serviceChargeEscalationIntervalMonths" type="number" value={data.serviceChargeEscalationIntervalMonths} onChange={update}/><Field label="Deposit periods" name="depositPeriodCount" type="number" value={data.depositPeriodCount} onChange={update}/><Field label="Bank SWIFT" name="bankSwift" value={data.bankSwift} onChange={update}/><Field label="M-Pesa paybill" name="mpesaPaybill" value={data.mpesaPaybill} onChange={update}/><Field label="M-Pesa account" name="mpesaAccount" value={data.mpesaAccount} onChange={update}/><Field label="Witness one" name="witness1Name" value={data.witness1Name} onChange={update}/><Field label="Witness two" name="witness2Name" value={data.witness2Name} onChange={update}/><Field label="Certifying person" name="certifyingPersonName" value={data.certifyingPersonName} onChange={update}/><Field label="Certifying ID" name="certifyingPersonId" value={data.certifyingPersonId} onChange={update}/></div>}
    {step === 3 && <div className="space-y-3">{snapshot ? <iframe className="h-[55vh] w-full rounded border" title="Head Terms PDF preview" src={snapshot.url} /> : <p className="rounded border border-dashed p-8 text-center text-sm text-muted-foreground">Create a preview to inspect the exact bytes that Download will return.</p>}<p className="text-xs text-muted-foreground">The preview and download share one immutable in-browser snapshot. Nothing is sent to the backend.</p></div>}
    {error && <p className="text-sm text-destructive">{error}</p>}
    </div><DialogFooter className="gap-2 sm:justify-between"><Button variant="outline" onClick={() => step === 0 ? onOpenChange(false) : setStep((value) => value - 1)}>{step === 0 ? 'Cancel' : step === 3 ? 'Back to edit' : 'Previous'}</Button><div className="flex gap-2">{step < 2 && <Button onClick={() => setStep((value) => value + 1)}>Next</Button>}{step === 2 && <Button onClick={() => void createPreview()} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin"/> : <Eye className="h-4 w-4"/>}Preview document</Button>}{step === 3 && <><Button variant="outline" onClick={() => void createPreview()} disabled={busy}><FileText className="h-4 w-4"/>Refresh preview</Button><Button onClick={download} disabled={!snapshot}><Download className="h-4 w-4"/>Generate & finish</Button></>}</div></DialogFooter>
  </DialogContent></Dialog>
}
