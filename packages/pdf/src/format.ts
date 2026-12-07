export const missingPdfValue = '—'
const decimal = new Intl.NumberFormat('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
export const pdfLongDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format
const months = {
  short: new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
  long: new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
}

export const pdfDecimal = decimal.format
export const financialNumber = (value?: number | null) => pdfDecimal(Number(value || 0))
export const money = (value: number, currency = 'KES') => `${currency} ${pdfDecimal(value)}`
export const financialMoney = (value?: number | null) => money(Number(value || 0))
export const financialDate = (value?: string | Date | null) => value ? shortDate.format(new Date(value)) : missingPdfValue
export const pdfMonth = (value?: string | Date | null, month: keyof typeof months = 'long') => value ? months[month].format(new Date(value)) : missingPdfValue
