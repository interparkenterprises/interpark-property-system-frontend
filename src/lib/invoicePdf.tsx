import type { RentInvoiceData } from '@interpark/pdf'
import { renderRentInvoiceBlob } from '@interpark/pdf/browser'
import { financialDate as date } from '@/documents/format'
import type { Invoice } from '@/types'

const isBalance = (invoice: Invoice) => Boolean(invoice.paymentReportId && invoice.amountPaid > 0 && invoice.balance > 0)

function invoiceAmounts(invoice: Invoice) {
  const tenant = invoice.tenant
  const rent = Number(invoice.rent || 0)
  const serviceCharge = Number(invoice.serviceCharge || 0)
  const rentVatRate = Number(tenant?.vatRate || 0)
  const serviceChargeVatRate = Number(tenant?.serviceCharge?.vatRate || 0)
  const rentVat = tenant?.vatType === 'EXCLUSIVE' ? rent * rentVatRate / 100 : tenant?.vatType === 'INCLUSIVE' && rentVatRate > 0 ? rent - rent / (1 + rentVatRate / 100) : 0
  const serviceChargeVat = tenant?.serviceCharge?.vatType === 'EXCLUSIVE' ? serviceCharge * serviceChargeVatRate / 100 : tenant?.serviceCharge?.vatType === 'INCLUSIVE' && serviceChargeVatRate > 0 ? serviceCharge - serviceCharge / (1 + serviceChargeVatRate / 100) : 0
  const subtotal = (tenant?.vatType === 'INCLUSIVE' ? rent - rentVat : rent) + (tenant?.serviceCharge?.vatType === 'INCLUSIVE' ? serviceCharge - serviceChargeVat : serviceCharge)
  return { subtotal, vat: rentVat + serviceChargeVat }
}

export async function createInvoicePdf(invoice: Invoice) {
  const tenant = invoice.tenant
  const property = tenant?.unit?.property
  const data: RentInvoiceData = {
    variant: isBalance(invoice) ? 'balance' : 'pro-forma',
    invoiceNumber: invoice.invoiceNumber,
    period: invoice.paymentPeriod || 'Billing period not supplied',
    issued: date(invoice.issueDate),
    due: date(invoice.dueDate),
    paymentRecord: invoice.paymentReportId,
    tenantName: tenant?.fullName,
    propertyName: property?.name,
    unitNumber: tenant?.unit?.unitNo,
    taxPin: tenant?.KRAPin,
    paymentInstructions: { bank: property?.bank, accountName: property?.accountName, accountNo: property?.accountNo, branch: property?.branch },
    rent: Number(invoice.rent || 0),
    serviceCharge: Number(invoice.serviceCharge || 0),
    itemVat: Number(invoice.vat || 0),
    ...invoiceAmounts(invoice),
    totalDue: Number(invoice.totalDue || 0),
    amountPaid: Number(invoice.amountPaid || 0),
    balance: Number(invoice.balance || 0),
    status: invoice.status,
    notes: invoice.notes,
  }
  return renderRentInvoiceBlob(data)
}
