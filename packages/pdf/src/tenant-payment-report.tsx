import { TenantHistoryDocument, type TenantHistoryData } from './tenant-history.js'

type TenantPaymentTable = NonNullable<TenantHistoryData['table']>

export type TenantPaymentReportData = Omit<TenantHistoryData, 'table'> & {
  landscape?: boolean
  table: Omit<TenantPaymentTable, 'columns'>
}

const columns: TenantPaymentTable['columns'] = [
        { label: 'Period', width: 0.72 }, { label: 'Invoice reference', width: 1.45 }, { label: 'Invoice date', width: 0.85 }, { label: 'Rent', width: 0.68, align: 'right' }, { label: 'Svc charge', width: 0.76, align: 'right' }, { label: 'VAT', width: 0.55, align: 'right' }, { label: 'Total due', width: 0.8, align: 'right' }, { label: 'Paid', width: 0.75, align: 'right' }, { label: 'Date paid', width: 0.82 }, { label: 'Arrears', width: 0.76, align: 'right' }, { label: 'Status', width: 0.68 },
      ]

export function TenantPaymentReportDocument({ data }: { data: TenantPaymentReportData }) {
  return <TenantHistoryDocument data={{ ...data, table: { ...data.table, columns } }} />
}
