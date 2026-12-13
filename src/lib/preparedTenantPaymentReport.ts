const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isText = (value: unknown): value is string => typeof value === 'string'
const isAmount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isDate = (value: unknown): value is string =>
  isText(value) && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value

const nullable = <T,>(check: (value: unknown) => value is T) =>
  (value: unknown): value is T | null => value === null || check(value)

const isNullableText = nullable(isText)
const isNullableAmount = nullable(isAmount)
const isNullableDate = nullable(isDate)

function invalidReport(): never {
  throw new Error('The server returned invalid prepared payment report data. No report was generated.')
}

function readRow(value: unknown) {
  if (!isRecord(value)) invalidReport()
  const { periodLabel, datePaid, invoiceReference, invoiceDate, rent, serviceCharge, vat,
    totalDue, actualAmountPaid, displayPaid, arrears, status } = value
  if (!isText(periodLabel) || !isNullableDate(datePaid) || !isNullableText(invoiceReference) ||
      !isNullableDate(invoiceDate) || !isAmount(rent) || !isNullableAmount(serviceCharge) ||
      !isNullableAmount(vat) || !isAmount(totalDue) || !isNullableAmount(actualAmountPaid) ||
      !isAmount(displayPaid) || !isAmount(arrears) || !isNullableText(status)) invalidReport()
  return { periodLabel, datePaid, invoiceReference, invoiceDate, rent, serviceCharge, vat,
    totalDue, actualAmountPaid, displayPaid, arrears, status }
}

export function readPreparedTenantPaymentReport(response: unknown, tenantId: string) {
  if (!isRecord(response) || response.success !== true || !isRecord(response.data)) invalidReport()
  const { schemaVersion, documentType, currency, tenant, property, generatedAt, rows, totals } = response.data
  if (schemaVersion !== 1 || documentType !== 'tenant-payment-report' || currency !== 'KES' ||
      !isRecord(tenant) || !isRecord(property) || !isRecord(totals) ||
      !isDate(generatedAt) || !Array.isArray(rows) || !rows.length) invalidReport()

  const { id, fullName, contact, unitNumber, rent, kraPin } = tenant
  const { id: propertyId, name: propertyName } = property
  if (id !== tenantId || !isText(propertyId) || !propertyId || !isNullableText(propertyName) ||
      !isNullableText(fullName) || !isNullableText(contact) || !isNullableText(unitNumber) ||
      !isAmount(rent) || !isNullableText(kraPin)) invalidReport()

  const { rent: totalRent, serviceCharge, vat, totalDue, amountPaid, arrears } = totals
  if (!isAmount(totalRent) || !isAmount(serviceCharge) || !isAmount(vat) ||
      !isAmount(totalDue) || !isAmount(amountPaid) || !isAmount(arrears)) invalidReport()

  return {
    tenant: { id, fullName, contact, unitNumber, rent, kraPin },
    property: { id: propertyId, name: propertyName },
    generatedAt,
    rows: rows.map(readRow),
    totals: { rent: totalRent, serviceCharge, vat, totalDue, amountPaid, arrears },
  }
}

export type PreparedTenantPaymentReport = ReturnType<typeof readPreparedTenantPaymentReport>
