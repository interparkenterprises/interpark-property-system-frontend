import { pdf } from '@react-pdf/renderer'
import { CommercialHeadTermsDocument } from '@/documents/head-terms/CommercialHeadTermsDocument'
import type { DocumentSnapshot, HeadTermsDocumentData, HeadTermsSelections } from '@/documents/head-terms/types'

export type { DocumentSnapshot, HeadTermsDocumentData, HeadTermsSelections }

const required = ['documentDate', 'tenantLegalName', 'tenantPOBox', 'tenantAddress', 'tenantTaxPIN', 'landlordLegalName', 'landlordPOBox', 'premisesName', 'propertyLRNumber', 'propertyFloor', 'areaSize', 'premisesUse', 'leaseStartDate', 'rentCommencementDate', 'leaseTermYears', 'fitOutPeriodDays', 'vacantPossessionDate', 'rentAmount', 'rentEscalationRate', 'rentEscalationIntervalMonths', 'interestRate', 'serviceChargeAmount', 'serviceChargeEscalationRate', 'serviceChargeEscalationIntervalMonths', 'securityDepositAmount', 'depositPeriodCount', 'advanceRentAmount', 'vatOnAdvanceRent', 'legalFees', 'bankName', 'bankAccountName', 'bankAccountNumber', 'bankBranch', 'bankSwift', 'mpesaPaybill', 'mpesaAccount', 'witness1Name', 'witness2Name', 'certifyingPersonName', 'certifyingPersonId', 'executionDate']
const financial = ['rentAmount', 'serviceChargeAmount', 'securityDepositAmount', 'advanceRentAmount', 'vatOnAdvanceRent', 'legalFees']

function validate(data: HeadTermsDocumentData) {
  const missing = required.filter((key) => !String(data[key] ?? '').trim())
  if (missing.length) throw new Error(`Complete all document fields: ${missing.join(', ')}.`)
  const invalid = financial.filter((key) => !Number.isFinite(Number(data[key].replaceAll(',', ''))))
  if (invalid.length) throw new Error(`Enter a valid amount for: ${invalid.join(', ')}.`)
  for (const key of ['documentDate', 'leaseStartDate', 'rentCommencementDate', 'vacantPossessionDate', 'executionDate']) {
    if (Number.isNaN(new Date(`${data[key]}T00:00:00`).getTime())) throw new Error(`Enter a valid date for: ${key}.`)
  }
}

/** Generates one immutable browser-side snapshot used by both preview and download. */
export async function createHeadTermsSnapshot(data: HeadTermsDocumentData): Promise<DocumentSnapshot> {
  validate(data)
  const blob = await pdf(<CommercialHeadTermsDocument data={data} />).toBlob()
  const bytes = new Uint8Array(await blob.arrayBuffer())
  return { bytes, blob, url: URL.createObjectURL(blob) }
}

export const headTermsFieldCoverage = { required: required.length, renderer: 'react-pdf', source: 'validated document data' }
