import { pdf } from '@react-pdf/renderer'
import { DemandLetterDocument } from '@/documents/letters/DemandLetterDocument'
import type { DemandLetterDocumentData, DemandLetterSnapshot } from '@/documents/letters/types'

const required: Array<keyof DemandLetterDocumentData> = ['propertyName', 'propertyAddress', 'landlordName', 'landlordPOBox', 'issueDate', 'tenantName', 'outstandingAmount', 'rentalPeriod', 'rentAmount', 'paymentPolicy', 'dueDate', 'demandPeriod', 'referenceNumber', 'letterNumber']

function validate(data: DemandLetterDocumentData) {
  const missing = required.filter((field) => data[field] === undefined || data[field] === null || String(data[field]).trim() === '')
  if (missing.length) throw new Error(`Complete the required demand-letter fields: ${missing.join(', ')}.`)
  for (const field of ['outstandingAmount', 'rentAmount'] as const) if (!Number.isFinite(data[field]) || data[field] < 0) throw new Error(`Enter a valid amount for: ${field}.`)
  for (const field of ['issueDate', 'dueDate'] as const) if (Number.isNaN(new Date(`${data[field].slice(0, 10)}T00:00:00`).getTime())) throw new Error(`Enter a valid date for: ${field}.`)
}

/** Generates one immutable browser-side snapshot used by the letter preview and download. */
export async function createDemandLetterSnapshot(data: DemandLetterDocumentData): Promise<DemandLetterSnapshot> {
  validate(data)
  const blob = await pdf(<DemandLetterDocument data={data} />).toBlob()
  return { bytes: new Uint8Array(await blob.arrayBuffer()), blob, url: URL.createObjectURL(blob) }
}
