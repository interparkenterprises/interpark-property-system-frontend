const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function invalidReport(): never {
  throw new Error('The server returned invalid prepared comprehensive report data. No report was generated.')
}

function record(value: unknown) {
  if (!isRecord(value)) invalidReport()
  return value
}

function text(value: unknown) {
  if (typeof value !== 'string') invalidReport()
  return value
}

function amount(value: unknown) {
  if (typeof value !== 'number' || !Number.isFinite(value)) invalidReport()
  return value
}

function optionalAmount(value: unknown) {
  return value === null ? null : amount(value)
}

function rentRow(value: unknown) {
  const row = record(value)
  return {
    period: text(row.period), invoiceNo: text(row.invoiceNo),
    issueDate: text(row.issueDate), datePaid: text(row.datePaid),
    rent: amount(row.rent), serviceCharge: optionalAmount(row.serviceCharge), vat: optionalAmount(row.vat),
    totalDue: amount(row.totalDue), amountPaid: amount(row.amountPaid), arrears: amount(row.arrears),
    status: text(row.status),
  }
}

function billRow(value: unknown) {
  const row = record(value)
  return {
    invoiceNo: text(row.invoiceNo), type: text(row.type), issueDate: text(row.issueDate), units: text(row.units),
    rate: amount(row.rate), subtotal: amount(row.subtotal), vat: amount(row.vat),
    totalDue: amount(row.totalDue), amountPaid: amount(row.amountPaid), balance: amount(row.balance),
    status: text(row.status),
  }
}

export function readPreparedComprehensiveTenantReport(response: unknown, tenantId: string, propertyId: string | undefined) {
  const envelope = record(response)
  const data = record(envelope.data)
  const tenant = record(data.tenant)
  if (envelope.success !== true || data.schemaVersion !== 1 || data.documentType !== 'comprehensive-tenant-payment-report' ||
      data.currency !== 'KES' || tenant.id !== tenantId || !propertyId || data.propertyId !== propertyId ||
      !Array.isArray(data.rentRows) || !Array.isArray(data.billRows) || !(data.rentRows.length || data.billRows.length)) {
    invalidReport()
  }

  const rent = record(data.rentTotals)
  const bills = record(data.billTotals)
  const overall = record(data.overall)
  return {
    tenant: {
      fullName: text(tenant.fullName), contact: text(tenant.contact), unitNumber: text(tenant.unitNumber),
      taxPin: text(tenant.taxPin), monthlyRent: amount(tenant.monthlyRent),
    },
    generatedOn: text(data.generatedOn),
    rentRows: data.rentRows.map(rentRow),
    billRows: data.billRows.map(billRow),
    rentTotals: { due: amount(rent.totalDue), paid: amount(rent.amountPaid), balance: amount(rent.arrears) },
    billTotals: { due: amount(bills.grandTotal), paid: amount(bills.amountPaid), balance: amount(bills.balance) },
    overallTotals: { due: amount(overall.totalDue), paid: amount(overall.amountPaid), balance: amount(overall.balance) },
  }
}

export type PreparedComprehensiveTenantReport = ReturnType<typeof readPreparedComprehensiveTenantReport>
