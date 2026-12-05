import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import { InterparkDocumentHeader } from '../components/InterparkDocumentHeader'

export type FinancialLine = { description: string; amount?: number | null; detail?: string | null }
export type FinancialTableColumn = { label: string; width?: number; align?: 'left' | 'right' | 'center' }
export type FinancialTableRow = Array<string | number | null | undefined>
export type FinancialDocumentData = {
  title: string
  subtitle?: string
  landscape?: boolean
  recipient?: string[]
  metadata?: Array<[string, string | undefined | null]>
  summary?: Array<[string, number | undefined | null]>
  lines?: FinancialLine[]
  table?: { heading?: string; columns: FinancialTableColumn[]; rows: FinancialTableRow[]; footerRow?: FinancialTableRow }
  note?: string
}

const s = StyleSheet.create({
  page: { paddingTop: 55, paddingBottom: 48, paddingHorizontal: 48, fontFamily: 'Helvetica', fontSize: 9, color: '#333333' },
  footer: { position: 'absolute', bottom: 20, left: 48, right: 48, textAlign: 'center', fontSize: 7, color: '#666666' },
  title: { fontSize: 18, fontFamily: 'Helvetica-Bold', marginBottom: 3 },
  subtitle: { color: '#555555', marginBottom: 20 },
  section: { marginBottom: 20 }, sectionTitle: { fontFamily: 'Helvetica-Bold', fontSize: 8, color: '#555555', marginBottom: 6, textTransform: 'uppercase' },
  columns: { flexDirection: 'row', gap: 20 }, column: { flex: 1 }, label: { color: '#666666', marginBottom: 2 }, value: { marginBottom: 2 },
  table: { borderWidth: 0.5, borderColor: '#808080' }, row: { flexDirection: 'row', minHeight: 28, borderBottomWidth: 0.5, borderColor: '#808080', alignItems: 'center' }, header: { backgroundColor: '#ffffff', fontFamily: 'Helvetica-Bold' }, footerRow: { backgroundColor: '#f1f5f7', borderTopWidth: 1, borderBottomWidth: 0, borderColor: '#05628a' }, footerCell: { fontFamily: 'Helvetica-Bold', color: '#05628a' }, description: { flex: 1, padding: 7 }, amount: { width: 105, padding: 7, textAlign: 'right' },
  summary: { flexDirection: 'row', gap: 10, marginTop: 2 }, summaryCard: { flex: 1, borderWidth: 0.5, borderColor: '#808080', padding: 9 }, summaryLabel: { color: '#666666', fontSize: 8, marginBottom: 4 }, summaryValue: { fontFamily: 'Helvetica-Bold', fontSize: 13 },
})

export const financialMoney = (amount?: number | null) => `KES ${new Intl.NumberFormat('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(amount || 0))}`
export const financialDate = (value?: string | null) => value ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value)) : '—'

export function FinancialDocument({ data }: { data: FinancialDocumentData }) {
  const summary = data.summary?.filter(([, amount]) => amount !== undefined && amount !== null) ?? []
  return <Document title={data.title} author="Interpark Enterprises Limited"><Page size="A4" orientation={data.landscape ? 'landscape' : 'portrait'} style={s.page}>
    <InterparkDocumentHeader />
    <Text style={s.title}>{data.title}</Text>
    {data.subtitle && <Text style={s.subtitle}>{data.subtitle}</Text>}
    {(data.recipient?.length || data.metadata?.length) ? <View style={[s.section, s.columns]}>
      <View style={s.column}><Text style={s.sectionTitle}>Billed to</Text>{data.recipient?.map((value, index) => <Text style={s.value} key={`${value}-${index}`}>{value}</Text>) || <Text>—</Text>}</View>
      <View style={s.column}><Text style={s.sectionTitle}>Document details</Text>{data.metadata?.map(([label, value]) => <Text style={s.value} key={label}><Text style={s.label}>{label} </Text>{value || '—'}</Text>)}</View>
    </View> : null}
    {summary.length ? <View style={[s.section, s.summary]}>{summary.map(([label, amount]) => <View style={s.summaryCard} key={label}><Text style={s.summaryLabel}>{label}</Text><Text style={s.summaryValue}>{financialMoney(amount)}</Text></View>)}</View> : null}
    {data.table ? <View style={s.section}><Text style={s.sectionTitle}>{data.table.heading || 'Details'}</Text><View style={s.table}>
      <View style={[s.row, s.header]}>{data.table.columns.map((column) => <Text key={column.label} style={{ flex: column.width ?? 1, padding: 6, textAlign: column.align ?? 'left' }}>{column.label}</Text>)}</View>
      {data.table.rows.map((row, rowIndex) => <View style={s.row} key={rowIndex}>{data.table!.columns.map((column, columnIndex) => <Text key={column.label} style={{ flex: column.width ?? 1, padding: 6, textAlign: column.align ?? 'left' }}>{row[columnIndex] ?? '—'}</Text>)}</View>)}
      {data.table.footerRow && <View style={[s.row, s.footerRow]}>{data.table.columns.map((column, columnIndex) => <Text key={column.label} style={[s.footerCell, { flex: column.width ?? 1, padding: 6, textAlign: column.align ?? 'left' }]}>{data.table!.footerRow![columnIndex] ?? ''}</Text>)}</View>}
    </View></View> : null}
    {data.lines?.length ? <View style={s.section}><Text style={s.sectionTitle}>Details</Text><View style={s.table}>
      <View style={[s.row, s.header]}><Text style={s.description}>Description</Text><Text style={s.amount}>Amount</Text></View>
      {data.lines.map((line, index) => <View style={s.row} key={`${line.description}-${index}`}><Text style={s.description}>{line.description}{line.detail ? `\n${line.detail}` : ''}</Text><Text style={s.amount}>{line.amount === undefined || line.amount === null ? '—' : financialMoney(line.amount)}</Text></View>)}
    </View></View> : null}
    {data.note ? <View style={[s.section, { marginTop: 20 }]}><Text style={s.sectionTitle}>Notes</Text><Text>{data.note}</Text></View> : null}
    <Text fixed style={s.footer}>Interpark Enterprises Limited | www.interpark.co.ke</Text>
  </Page></Document>
}
