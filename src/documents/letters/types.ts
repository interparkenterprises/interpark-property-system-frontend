import type { DocumentSnapshot } from '@/documents/head-terms/types'

/**
 * Values interpolated into the approved Demand Letter only. The wording and
 * document sequence belong to the template, not to record data or free text.
 */
export type DemandLetterDocumentData = {
  propertyName: string
  propertyLRNumber: string
  propertyAddress: string
  landlordName: string
  landlordPOBox: string
  landlordPhone: string
  landlordEmail: string
  issueDate: string
  tenantName: string
  tenantPOBox: string
  tenantContact: string
  tenantEmail: string
  outstandingAmount: number
  rentalPeriod: string
  rentAmount: number
  paymentPolicy: string
  dueDate: string
  demandPeriod: string
  referenceNumber: string
  letterNumber: string
  partialPayment?: number | null
  partialPaymentDate?: string | null
  notes?: string | null
}

export type DemandLetterSnapshot = DocumentSnapshot
