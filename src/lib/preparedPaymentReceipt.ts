type ReceiptInvoice = {
  reference: string
  paymentPeriod: string | null
  monthlyAmount: number
  amountPaid: number
  remainingBalance: number
  status: string
  fullInvoiceAmount: number
}

export type PreparedPaymentReceipt = {
  schemaVersion: 1
  documentType: 'payment-receipt'
  currency: 'KES'
  paymentReportId: string
  tenantId: string
  propertyId: string
  issuedAt: string
  receiptNumber: string
  paymentDate: string
  paymentPeriod: string | null
  filenamePeriod: string
  status: string
  tenantName: string
  tenantContact: string | null
  propertyName: string
  unitType: string
  unitNo: string
  paymentPolicy: string
  paymentMethod: string
  monthlyEquivalent: number
  billedRent: number
  billedServiceCharge: number
  billedVat: number
  billedTotalDue: number
  totalDue: number
  outstandingBalance: number
  amountReceived: number
  creditUsed: number
  overpaymentAmount: number
  totalAllocated: number
  invoices: ReceiptInvoice[]
  notes: string | null
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string'
const isNullableText = (value: unknown) => value === null || isText(value)
const isAmount = (value: unknown) => typeof value === 'number' && Number.isFinite(value)
const isDate = (value: unknown) =>
  isText(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value

function isInvoice(value: unknown): value is ReceiptInvoice {
  return isRecord(value) && isText(value.reference) && isNullableText(value.paymentPeriod) &&
    isAmount(value.monthlyAmount) && isAmount(value.amountPaid) && isAmount(value.remainingBalance) &&
    isText(value.status) && isAmount(value.fullInvoiceAmount)
}

function isPreparedReceipt(value: unknown): value is PreparedPaymentReceipt {
  return isRecord(value) && value.schemaVersion === 1 && value.documentType === 'payment-receipt' &&
    value.currency === 'KES' &&
    [value.paymentReportId, value.tenantId, value.propertyId, value.receiptNumber, value.filenamePeriod,
      value.status, value.tenantName, value.propertyName, value.unitType, value.unitNo, value.paymentPolicy, value.paymentMethod].every(isText) &&
    [value.issuedAt, value.paymentDate].every(isDate) &&
    [value.paymentPeriod, value.tenantContact, value.notes].every(isNullableText) &&
    [value.monthlyEquivalent, value.billedRent, value.billedServiceCharge, value.billedVat, value.billedTotalDue,
      value.totalDue, value.outstandingBalance, value.amountReceived, value.creditUsed, value.overpaymentAmount,
      value.totalAllocated].every(isAmount) &&
    Array.isArray(value.invoices) && value.invoices.every(isInvoice)
}

export function readPreparedPaymentReceipt(response: unknown, paymentId: string, tenantId: string, propertyId?: string): PreparedPaymentReceipt {
  if (!isRecord(response) || response.success !== true || !isPreparedReceipt(response.data) ||
      response.data.paymentReportId !== paymentId || response.data.tenantId !== tenantId ||
      !propertyId || response.data.propertyId !== propertyId) {
    throw new Error('The server returned invalid prepared receipt data. No receipt was generated.')
  }
  return response.data
}

export function isReceiptSnapshotUnavailable(response: unknown) {
  return isRecord(response) && response.success === false && response.code === 'RECEIPT_SNAPSHOT_UNAVAILABLE'
}
