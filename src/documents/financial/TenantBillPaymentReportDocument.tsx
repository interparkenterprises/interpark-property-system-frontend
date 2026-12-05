import { TenantHistoryDocument } from './TenantPaymentReportDocument'
import type { FinancialDocumentData } from './FinancialDocument'

export function TenantBillPaymentReportDocument({ data }: { data: FinancialDocumentData }) {
  return <TenantHistoryDocument data={data} bills />
}
