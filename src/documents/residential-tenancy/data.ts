import type { OfferLetter } from '@/types'
import { isISOCalendarDate } from '@/components/ui/calendar'
import { pdfDecimal } from '@/documents/format'

export const agreementFields = [
  [
    { key: 'landlordName', label: 'Landlord legal name' },
    { key: 'landlordBox', label: 'Landlord P.O. box' },
    { key: 'tenantName', label: 'Tenant legal name' },
    { key: 'tenantBox', label: 'Tenant P.O. box' },
    { key: 'propertyName', label: 'Building name' },
    { key: 'unitReference', label: 'House or apartment number' },
    { key: 'floor', label: 'Floor' },
    { key: 'agreementDate', label: 'Agreement date', type: 'date' },
  ],
  [
    { key: 'termStart', label: 'Tenancy start date', type: 'date' },
    { key: 'rent', label: 'Monthly rent (KES)', type: 'amount' },
    { key: 'waterRate', label: 'Water per cubic metre (KES)', type: 'amount' },
    { key: 'bank', label: 'Bank' },
    { key: 'accountName', label: 'Account name' },
    { key: 'accountNumber', label: 'Account number' },
    { key: 'branch', label: 'Branch' },
    { key: 'swiftCode', label: 'SWIFT code', optional: true },
    { key: 'paybill', label: 'M-Pesa paybill number', optional: true },
    { key: 'paybillAccount', label: 'M-Pesa account', optional: true },
  ],
  [
    { key: 'tenantId', label: 'Tenant ID number', optional: true },
    { key: 'tenantPin', label: 'Tenant KRA PIN', optional: true },
  ],
] as const satisfies ReadonlyArray<ReadonlyArray<{ key: string; label: string; type?: 'date' | 'amount'; optional?: true }>>

export type AgreementField = (typeof agreementFields)[number][number]['key']
export type AgreementData = Record<AgreementField, string>
export type AgreementErrors = Partial<Record<AgreementField, string>>
const decimal = /^\d{1,9}(?:\.\d{1,2})?$/

export function newAgreementData(offer: OfferLetter) {
  const property = offer.property ?? offer.unit?.property
  const data: AgreementData = {
    landlordName: offer.landlord?.name ?? property?.landlord?.name ?? '',
    landlordBox: '',
    tenantName: offer.lead?.companyName || offer.lead?.name || '',
    tenantBox: '',
    propertyName: property?.name ?? '',
    unitReference: offer.unit?.unitNo ?? '',
    floor: offer.unit?.floor ?? '',
    agreementDate: '',
    termStart: offer.leaseStartDate?.slice(0, 10) ?? '',
    rent: Number.isFinite(offer.rentAmount) ? String(offer.rentAmount) : '',
    waterRate: '',
    bank: property?.bank ?? '',
    accountName: property?.accountName ?? '',
    accountNumber: property?.accountNo ?? '',
    branch: property?.branch ?? '',
    swiftCode: '',
    paybill: '',
    paybillAccount: '',
    tenantId: '',
    tenantPin: '',
  }
  return { data, locked: new Set((Object.keys(data) as AgreementField[]).filter((key) => data[key].trim())) }
}

export function agreementOfferConflict(offer: OfferLetter) {
  const term = offer.leaseTerm?.trim().toLowerCase().replace(/[()]/g, '').replace(/\s+/g, ' ')
  if (term && !/^(?:(?:one(?: 1)?|1)\s*(?:years?|yrs?)?|(?:twelve|12)\s*(?:months?|mos?))$/.test(term)) {
    return 'The saved lease term needs to match the approved one-year agreement before a PDF can be generated.'
  }
  if (Number.isFinite(offer.deposit) && Number.isFinite(offer.rentAmount) && offer.deposit !== offer.rentAmount) {
    return 'The saved deposit must equal one month’s saved rent for this agreement.'
  }
  const frequency = offer.metadata?.paymentFrequency ?? offer.metadata?.paymentPolicy
  if (typeof frequency === 'string' && frequency.trim() && frequency.trim().toUpperCase() !== 'MONTHLY') {
    return 'The saved payment frequency must be monthly for this agreement.'
  }
  const currency = offer.metadata?.currency
  if (typeof currency === 'string' && currency.trim() && currency.trim().toUpperCase() !== 'KES') {
    return 'The saved currency must be KES for this agreement.'
  }
  if (offer.leaseStartDate && offer.rentStartDate && offer.leaseStartDate.slice(0, 10) !== offer.rentStartDate.slice(0, 10)) {
    return 'The saved tenancy and rent start dates differ. This agreement does not have a separate rent commencement date.'
  }
  return null
}

export function validateAgreement(data: AgreementData): AgreementErrors {
  const errors: AgreementErrors = {}
  for (const field of agreementFields.flat()) {
    const value = data[field.key].trim()
    if (!value && !('optional' in field)) errors[field.key] = 'Enter a value.'
    else if (value.length > 160) errors[field.key] = 'Use 160 characters or fewer.'
    else if ('type' in field && field.type === 'date' && !isISOCalendarDate(value)) errors[field.key] = 'Enter a valid date.'
    else if ('type' in field && field.type === 'amount' &&
      (!decimal.test(value) || (field.key === 'rent' && Number(value) <= 0))) {
      errors[field.key] = field.key === 'rent'
        ? 'Enter a positive amount with up to two decimal places.'
        : 'Enter a non-negative amount with up to two decimal places.'
    }
  }
  if (!errors.termStart && data.termStart.slice(-2) !== '01') {
    errors.termStart = 'The draft specifies the first day of the month. Choose a date on the 1st.'
  }
  if (Boolean(data.paybill.trim()) !== Boolean(data.paybillAccount.trim())) {
    errors[data.paybill.trim() ? 'paybillAccount' : 'paybill'] = 'Enter both M-Pesa fields, or leave both blank.'
  }
  return errors
}

const units = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']

function integerWords(value: number): string {
  if (value < 20) return units[value]
  if (value < 100) return tens[Math.floor(value / 10)] + (value % 10 ? '-' + units[value % 10] : '')
  const [scale, label] = value >= 1_000_000 ? [1_000_000, 'million'] : value >= 1_000 ? [1_000, 'thousand'] : [100, 'hundred']
  const remainder = value % scale
  return `${integerWords(Math.floor(value / scale))} ${label}${remainder ? `${remainder < 100 ? ' and ' : ' '}${integerWords(remainder)}` : ''}`
}

const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' })
function amountWords(value: string) {
  const [integer, fraction = ''] = value.trim().split('.')
  const cents = Number(fraction.padEnd(2, '0'))
  const words = integerWords(Number(integer)) + (cents ? ` and ${integerWords(cents)} ${cents === 1 ? 'cent' : 'cents'}` : '')
  return words[0].toUpperCase() + words.slice(1)
}

export function agreementSlots(data: AgreementData): Readonly<Record<string, string>> {
  const agreement = new Date(`${data.agreementDate}T00:00:00Z`)
  const term = new Date(`${data.termStart}T00:00:00Z`)
  const optional = (value: string) => value.trim() || '……………………'
  return {
    ...Object.fromEntries(Object.entries(data).map(([key, value]) => [key, value.trim()])),
    agreementDay: String(agreement.getUTCDate()),
    agreementMonth: monthName.format(agreement),
    agreementYear: String(agreement.getUTCFullYear()),
    termMonthYear: `${monthName.format(term)} ${term.getUTCFullYear()}`,
    rent: pdfDecimal(Number(data.rent)),
    rentWords: amountWords(data.rent),
    depositWords: amountWords(data.rent),
    waterRate: pdfDecimal(Number(data.waterRate)),
    waterRateWords: amountWords(data.waterRate),
    swiftCode: optional(data.swiftCode),
    paybill: optional(data.paybill),
    paybillAccount: optional(data.paybillAccount),
    tenantId: optional(data.tenantId),
    tenantPin: optional(data.tenantPin),
    landlordCertificationDate: '……………………',
    tenantCertificationDate: '……………………',
    tenantIdentifiedBy: '……………………',
    tenantIdentifierAddress: '……………………',
  }
}
