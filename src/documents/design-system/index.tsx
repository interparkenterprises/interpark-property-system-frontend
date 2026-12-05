import { Document, Font, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import { InterparkDocumentHeader } from '@/documents/components/InterparkDocumentHeader'

if (typeof window !== 'undefined') {
  Font.register({ family: 'Inter', src: `${window.location.origin}/fonts/Inter-VariableFont_opsz,wght.ttf`, fontWeight: 400 })
  Font.register({ family: 'Inter', src: `${window.location.origin}/fonts/Inter-VariableFont_opsz,wght.ttf`, fontWeight: 500 })
  Font.register({ family: 'Inter', src: `${window.location.origin}/fonts/Inter-VariableFont_opsz,wght.ttf`, fontWeight: 600 })
  Font.register({ family: 'Inter', src: `${window.location.origin}/fonts/Inter-VariableFont_opsz,wght.ttf`, fontWeight: 700 })
}

/** Shared legal-document face used by Head Terms and formal correspondence. */
export const pdfLetterTypography = { family: 'STIX Two Text', body: 9, lineHeight: 1.45, caption: 8 } as const
Font.register({ family: pdfLetterTypography.family, src: '/head-terms/STIXTwoText.ttf', fontWeight: 400 })
Font.register({ family: pdfLetterTypography.family, src: '/head-terms/STIXTwoText.ttf', fontWeight: 700 })
// The approved source file has no separate italic asset in this checkout.
// Register the legal-document face for the italic request so React-PDF can
// render the formal notice without substituting or throwing at preview time.
Font.register({ family: pdfLetterTypography.family, src: '/head-terms/STIXTwoText.ttf', fontWeight: 400, fontStyle: 'italic' })

export const pdfTokens = {
  font: { family: 'Inter', body: 9, caption: 7.5, label: 8, heading: 12, title: 21 },
  color: { ink: '#333333', muted: '#62676d', brand: '#05628a', border: '#808080', softBorder: '#d3d7da', tableHeader: '#eef0f2', white: '#ffffff' },
  space: { component: 6, section: 20, pageX: 48, pageTop: 55, pageBottom: 48 },
  border: { thin: 0.5 },
} as const

/**
 * Document-family metadata is deliberately separate from document content.
 * Letter templates can share the approved Interpark shell without inheriting
 * financial-document sections or changing their controlled wording.
 */
export type PdfDocumentFamily = 'financial' | 'agreement' | 'letter'
export type PdfDocumentType = 'invoice' | 'report' | 'receipt' | 'head-terms' | 'demand-letter'

export type PdfDocumentDefinition = {
  family: PdfDocumentFamily
  classification: string
  layout: 'financial' | 'agreement' | 'formal-letter'
  usesWatermark: boolean
}

export const pdfDocumentDefinitions: Record<PdfDocumentType, PdfDocumentDefinition> = {
  invoice: { family: 'financial', classification: 'INVOICE', layout: 'financial', usesWatermark: false },
  report: { family: 'financial', classification: 'FINANCIAL REPORT', layout: 'financial', usesWatermark: false },
  receipt: { family: 'financial', classification: 'PAYMENT RECEIPT', layout: 'financial', usesWatermark: false },
  'head-terms': { family: 'agreement', classification: 'HEAD TERMS', layout: 'agreement', usesWatermark: true },
  'demand-letter': { family: 'letter', classification: 'DEMAND LETTER', layout: 'formal-letter', usesWatermark: false },
}

const s = StyleSheet.create({
  page: { paddingTop: pdfTokens.space.pageTop, paddingBottom: pdfTokens.space.pageBottom, paddingHorizontal: pdfTokens.space.pageX, fontFamily: 'Inter', fontSize: pdfTokens.font.body, color: pdfTokens.color.ink },
  footer: { position: 'absolute', bottom: 18, left: 48, right: 48, paddingTop: 5, borderTopWidth: 0.5, borderTopColor: pdfTokens.color.softBorder, flexDirection: 'row', justifyContent: 'space-between', fontSize: 7.5, color: pdfTokens.color.muted },
  section: { marginBottom: pdfTokens.space.section }, eyebrow: { fontSize: 8, fontFamily: 'Inter', fontWeight: 600, color: pdfTokens.color.brand, letterSpacing: 0.8, marginBottom: 6 },
  title: { fontSize: 21, fontFamily: 'Inter', fontWeight: 700, marginBottom: 3 }, subtitle: { color: pdfTokens.color.muted, marginBottom: 16 },
  sectionTitle: { fontSize: 10, fontFamily: 'Inter', fontWeight: 700, marginBottom: 7 }, name: { fontSize: 12, fontFamily: 'Inter', fontWeight: 700, marginBottom: 4 },
  columns: { flexDirection: 'row', gap: 24 }, column: { flex: 1 }, detail: { flexDirection: 'row', marginBottom: 4 }, label: { width: 88, color: pdfTokens.color.muted }, value: { flex: 1, fontFamily: 'Inter', fontWeight: 500 },
  summaries: { flexDirection: 'row', gap: 8 }, summary: { flex: 1, borderWidth: 0.5, borderColor: pdfTokens.color.border, padding: 9 }, summaryLabel: { fontSize: 7.5, color: pdfTokens.color.muted, marginBottom: 4 }, summaryValue: { fontSize: 13, fontFamily: 'Inter', fontWeight: 700 },
  table: { borderTopWidth: 0.5, borderTopColor: pdfTokens.color.softBorder }, row: { flexDirection: 'row', minHeight: 28, alignItems: 'center', borderBottomWidth: 0.5, borderBottomColor: pdfTokens.color.softBorder }, tableHeader: { backgroundColor: pdfTokens.color.tableHeader, minHeight: 25 }, cell: { paddingHorizontal: 7, paddingVertical: 6 }, headerText: { fontSize: 7.5, fontFamily: 'Inter', fontWeight: 700, color: '#50555a' }, totalRow: { borderTopWidth: 1, borderTopColor: pdfTokens.color.border, backgroundColor: '#ffffff', fontFamily: 'Inter', fontWeight: 700 },
  totals: { width: 250, marginLeft: 'auto', borderWidth: 0.5, borderColor: pdfTokens.color.border }, total: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 9, paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: pdfTokens.color.softBorder }, grand: { borderBottomWidth: 0, fontFamily: 'Inter', fontWeight: 700, paddingVertical: 9 },
  status: { alignSelf: 'flex-start', borderWidth: 0.5, borderColor: '#707070', paddingHorizontal: 7, paddingVertical: 3, fontSize: 7.5, fontFamily: 'Inter', fontWeight: 600 }, instructions: { borderWidth: 0.5, borderColor: pdfTokens.color.border, padding: 10 }, note: { color: pdfTokens.color.muted, lineHeight: 1.45 }, typeLine: { marginBottom: 5 }, typeName: { fontFamily: 'Inter', fontWeight: 700 }, typeBody: { marginBottom: 4 },
  letterAddressRow: { flexDirection: 'row', gap: 24, marginBottom: 4 }, letterAddressColumn: { flex: 1 }, letterAddress: { marginBottom: 16, lineHeight: 1.4, fontFamily: pdfLetterTypography.family, fontSize: pdfLetterTypography.body }, letterAddressName: { fontWeight: 700, marginBottom: 2, fontFamily: pdfLetterTypography.family }, letterSubject: { fontWeight: 700, textDecoration: 'underline', marginBottom: 15, lineHeight: 1.35, fontFamily: pdfLetterTypography.family, fontSize: pdfLetterTypography.body }, letterReference: { fontWeight: 700, marginBottom: 16, fontFamily: pdfLetterTypography.family, fontSize: pdfLetterTypography.body }, letterParagraph: { marginBottom: 11, textAlign: 'justify', lineHeight: pdfLetterTypography.lineHeight, fontFamily: pdfLetterTypography.family, fontSize: pdfLetterTypography.body }, letterList: { marginLeft: 18, marginBottom: 11, fontFamily: pdfLetterTypography.family, fontSize: pdfLetterTypography.body }, letterListItem: { marginBottom: 6, fontFamily: pdfLetterTypography.family }, letterPaymentDetails: { marginTop: 5, marginBottom: 14, paddingVertical: 10, paddingHorizontal: 12, borderLeftWidth: 3, borderLeftColor: '#101010', backgroundColor: '#f1f1f1', fontFamily: pdfLetterTypography.family, fontSize: pdfLetterTypography.body }, letterSignature: { marginTop: 26, minHeight: 58, fontFamily: pdfLetterTypography.family, fontSize: pdfLetterTypography.body }, letterSignatureLine: { borderTopWidth: 0.7, borderTopColor: '#101010', width: 145, marginBottom: 3 }, letterLegalNotice: { fontSize: pdfLetterTypography.caption, fontStyle: 'italic', marginTop: 8, marginBottom: 8, fontFamily: pdfLetterTypography.family }, letterMetadata: { fontSize: pdfLetterTypography.caption, fontStyle: 'italic', fontFamily: pdfLetterTypography.family },
})

export const money = (value: number, currency = 'KES') => `${currency} ${new Intl.NumberFormat('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)}`
export type PdfStatus = 'PAID' | 'UNPAID' | 'PARTIAL' | 'OVERDUE' | 'PREPAID' | 'CREDIT' | 'CANCELLED'

export function PdfFooter({ reference = 'DS-2026-001' }: { reference?: string }) {
  return <View fixed style={s.footer}><Text>Interpark Enterprises Limited · www.interpark.co.ke · {reference}</Text><Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} /></View>
}
export function PdfTitleBlock({ classification, title, subtitle, status }: { classification: string; title: string; subtitle?: string; status?: PdfStatus }) {
  return <View style={s.section}><Text style={s.eyebrow}>{classification}</Text><View style={s.columns}><View style={s.column}><Text style={s.title}>{title}</Text>{subtitle && <Text style={s.subtitle}>{subtitle}</Text>}</View>{status && <PdfStatusIndicator status={status} />}</View></View>
}
export function PdfInformationBlock({ heading, primary, details }: { heading: string; primary?: string; details: Array<[string, string]> }) {
  return <View style={s.column}><Text style={s.sectionTitle}>{heading}</Text>{primary && <Text style={s.name}>{primary}</Text>}{details.map(([label, value]) => <View key={label} style={s.detail}><Text style={s.label}>{label}</Text><Text style={s.value}>{value}</Text></View>)}</View>
}
export function PdfSummary({ items }: { items: Array<[string, number]> }) { return <View style={s.summaries}>{items.map(([label, value]) => <View key={label} style={s.summary}><Text style={s.summaryLabel}>{label}</Text><Text style={s.summaryValue}>{money(value)}</Text></View>)}</View> }
export function PdfStatusIndicator({ status }: { status: PdfStatus }) { return <Text style={s.status}>{status.replace('_', ' ')}</Text> }
export function PdfTotals({ items, currency }: { items: Array<[string, number]>; currency?: string }) { return <View style={s.totals}>{items.map(([label, value], index) => <View key={label} style={[s.total, index === items.length - 1 ? s.grand : {}]}><Text>{label}</Text><Text>{money(value, currency)}</Text></View>)}</View> }
export function PdfPaymentInstructions() { return <View style={s.instructions}><Text style={s.sectionTitle}>Payment instructions</Text>{[['Bank', 'KCB Bank'], ['Account name', 'Interpark Enterprises Limited'], ['Account number', '0123456789'], ['Branch', 'Westlands']].map(([label, value]) => <View key={label} style={s.detail}><Text style={s.label}>{label}</Text><Text style={s.value}>{value}</Text></View>)}</View> }

/** Components for formal correspondence. They inherit the document's selected font. */
export function PdfLetterAddressBlock({ heading, name, lines }: { heading?: string; name?: string; lines: Array<string | undefined | null> }) {
  return <View style={s.letterAddress}>{heading && <Text style={s.letterAddressName}>{heading}</Text>}{name && <Text style={s.letterAddressName}>{name}</Text>}{lines.filter(Boolean).map((line, index) => <Text key={`${line}-${index}`}>{line}</Text>)}</View>
}
export function PdfLetterAddressRow({ left, right }: { left: React.ReactNode; right: React.ReactNode }) { return <View style={s.letterAddressRow}><View style={s.letterAddressColumn}>{left}</View><View style={s.letterAddressColumn}>{right}</View></View> }
export function PdfLetterSubject({ children }: { children: React.ReactNode }) { return <Text style={s.letterSubject}>{children}</Text> }
export function PdfLetterReference({ children }: { children: React.ReactNode }) { return <Text style={s.letterReference}>{children}</Text> }
export function PdfLetterParagraph({ children }: { children: React.ReactNode }) { return <Text style={s.letterParagraph}>{children}</Text> }
export function PdfLetterRemedies({ items }: { items: string[] }) { return <View style={s.letterList}>{items.map((item) => <Text key={item} style={s.letterListItem}>• {item}</Text>)}</View> }
export function PdfLetterPaymentDetails({ details }: { details: Array<{ label: string; value: React.ReactNode }> }) { return <View style={s.letterPaymentDetails}><Text style={{ fontWeight: 700, marginBottom: 3 }}>PAYMENT DETAILS:</Text>{details.map(({ label, value }) => <Text key={label}>{label}: {value}</Text>)}</View> }
export function PdfLetterSignatureBlock({ name, role }: { name: string; role: string }) { return <View style={s.letterSignature}><View style={s.letterSignatureLine} /><Text style={{ fontWeight: 700 }}>{name}</Text><Text>{role}</Text></View> }
export function PdfLetterLegalNotice({ children }: { children: React.ReactNode }) { return <Text style={s.letterLegalNotice}>{children}</Text> }
export function PdfLetterMetadata({ children }: { children: React.ReactNode }) { return <Text style={s.letterMetadata}>{children}</Text> }

/** The invoice rollout exposed that the showcase lacked a composable page shell and configurable table. */
export function PdfPageLayout({ children, reference, landscape = false }: { children: React.ReactNode; reference: string; landscape?: boolean }) {
  return <Page size="A4" orientation={landscape ? 'landscape' : 'portrait'} style={s.page}><InterparkDocumentHeader fixed={false} />{children}<PdfFooter reference={reference} /></Page>
}
export function PdfSection({ heading, children }: { heading?: string; children: React.ReactNode }) { return <View style={s.section}>{heading && <Text style={s.sectionTitle}>{heading}</Text>}{children}</View> }
export function PdfTwoColumn({ children }: { children: React.ReactNode }) { return <View style={[s.section, s.columns]}>{children}</View> }
export function PdfPaymentInstructionsBlock({ details }: { details: Array<[string, string | undefined | null]> }) { return <View style={s.instructions}><Text style={s.sectionTitle}>Payment instructions</Text>{details.map(([label, value]) => <View key={label} style={s.detail}><Text style={s.label}>{label}</Text><Text style={s.value}>{value || ''}</Text></View>)}</View> }
export type PdfTableColumn = { label: string; width?: number; align?: 'left' | 'right' | 'center' }
export type PdfTableRow = Array<string | number | null | undefined>
export function PdfTable({ columns, rows, footerRow }: { columns: PdfTableColumn[]; rows: PdfTableRow[]; footerRow?: PdfTableRow }) {
  return <View style={s.table}><View style={[s.row, s.tableHeader]} wrap={false}>{columns.map((column) => <Text key={column.label} style={[s.cell, s.headerText, { flex: column.width ?? 1, textAlign: column.align ?? 'left' }]}>{column.label}</Text>)}</View>{rows.map((row, rowIndex) => <View key={rowIndex} wrap={false} style={s.row}>{columns.map((column, columnIndex) => <View key={column.label} style={[s.cell, { flex: column.width ?? 1 }]}><Text style={{ textAlign: column.align ?? 'left' }}>{row[columnIndex] ?? ''}</Text></View>)}</View>)}{footerRow && <View wrap={false} style={[s.row, s.totalRow]}>{columns.map((column, columnIndex) => <Text key={column.label} style={[s.cell, { flex: column.width ?? 1, textAlign: column.align ?? 'left' }]}>{footerRow[columnIndex] ?? ''}</Text>)}</View>}</View>
}

const columns = [['Description', 2.2, 'left'], ['Reference', 1.25, 'left'], ['Due', 0.8, 'right'], ['Paid', 0.8, 'right'], ['Status', 0.8, 'center']] as const
export function PdfFinancialTable({ dense = false, long = false }: { dense?: boolean; long?: boolean }) {
  const rows = Array.from({ length: long ? 34 : 4 }, (_, index) => [`${index === 0 ? 'Monthly rent with an intentionally long supporting description' : 'Service charge and operating costs'}`, `INV-2026-${String(index + 1).padStart(3, '0')}`, money(49400), money(index === 0 ? 32110 : 49400), index === 0 ? 'PARTIAL' : 'PAID'])
  return <View style={s.table}>{[...rows].map((row, index) => <View key={`row-${index}`} wrap={false} style={[s.row, index === 0 ? s.tableHeader : {}, dense ? { minHeight: 25 } : {}]}>{columns.map(([label, width, align], cell) => <Text key={label} style={[s.cell, index === 0 ? s.headerText : {}, { flex: width, textAlign: align }]}>{index === 0 ? label : row[cell]}</Text>)}</View>)}</View>
}

export type PdfShowcaseSection = 'foundations' | 'layouts' | 'branding' | 'typography' | 'title' | 'information' | 'section' | 'summaries' | 'tables' | 'totals' | 'status' | 'instructions' | 'letter' | 'notes' | 'pagination' | 'catalogue'
function PdfFormalLetterComponents() {
  return <View style={s.section}>
    <Text style={s.sectionTitle}>Formal letter components</Text>
    <PdfLetterAddressRow left={<PdfLetterAddressBlock name="Geofrey Meyers" lines={['P.O. Box 11086-00100', 'Tel: 0722334455', 'Email: geofreymeyers@gmail.com']} />} right={<PdfLetterAddressBlock heading="TO:" lines={['John Doe', 'P.O. Box 5739-0100', 'Email: johndoe@gmail.com']} />} />
    <PdfLetterSubject>RE: DEMAND FOR OUTSTANDING RENT BALANCE - KSH. 372,400.00/= FOR Q1 2026</PdfLetterSubject>
    <PdfLetterReference>Our Ref: INV-202601-000007</PdfLetterReference>
    <PdfLetterParagraph>Dear Sir/Madam,</PdfLetterParagraph>
    <PdfLetterParagraph>The formal-letter set preserves a clear address hierarchy, restrained legal-copy spacing, and an approved payment-details callout without borrowing the financial document layout.</PdfLetterParagraph>
    <PdfLetterRemedies items={['Initiating eviction proceedings in accordance with the law;', 'Filing a civil suit for recovery of the outstanding amount plus interest and legal costs;']} />
    <PdfLetterPaymentDetails details={[{ label: 'Outstanding Amount', value: <Text style={{ fontWeight: 700 }}>KSH. 372,400.00/=</Text> }, { label: 'Payment Deadline', value: <Text style={{ fontWeight: 700 }}>14 days from date of this letter</Text> }]} />
    <PdfLetterSignatureBlock name="Geofrey Meyers" role="Landlord" />
    <PdfLetterLegalNotice><Text style={{ fontWeight: 700 }}>IMPORTANT:</Text> This is a formal demand for payment.</PdfLetterLegalNotice>
    <PdfLetterMetadata>Letter Number: DL-2026-0003 | Generated on: 24 January 2026</PdfLetterMetadata>
  </View>
}
function SectionDemo({ section }: { section: PdfShowcaseSection }) {
  const table = section === 'tables' || section === 'pagination'
  return <>
    <PdfTitleBlock classification={section === 'typography' ? 'DESIGN FOUNDATION' : section === 'letter' ? 'FORMAL CORRESPONDENCE' : 'COMPONENT DEMONSTRATION'} title={section === 'layouts' ? 'A4 page layout' : section === 'pagination' ? 'Multi-page payment history' : section === 'letter' ? 'Formal letter components' : 'Financial document component'} subtitle={section === 'letter' ? 'Address, subject, legal-copy, payment and signature primitives' : 'Inter-based React-PDF demonstration · static sample data'} status={section === 'status' ? 'PARTIAL' : undefined} />
    {(section === 'information' || section === 'catalogue' || section === 'layouts') && <View style={[s.section, s.columns]}><PdfInformationBlock heading="Billed to" primary="Acme Legal LLP" details={[["Property", 'Riverside Apartments'], ['Unit', '4B'], ['KRA PIN', 'P051234567A']]} /><PdfInformationBlock heading="Document details" details={[["Reference", 'INV-2026-0042'], ['Issued', '3 Dec 2026'], ['Period', 'November 2026']]} /></View>}
    {(section === 'summaries' || section === 'catalogue') && <View style={s.section}><Text style={s.sectionTitle}>Financial summary · one to four columns</Text><PdfSummary items={[["Total billed", 49400], ['Amount paid', 32110], ['Balance due', 17290], ['Credit', 0]]} /></View>}
    {(section === 'typography' || section === 'catalogue') && <View style={s.section}><Text style={s.sectionTitle}>Typography hierarchy</Text>{[['Classification', '8 pt · semi-bold · brand'], ['Document title', '21 pt · bold · ink'], ['Section heading', '10 pt · bold · ink'], ['Body and captions', '9 / 7.5 pt · regular · muted']].map(([name, spec]) => <View key={name} style={s.typeLine}><Text style={s.typeName}>{name}</Text><Text style={s.typeBody}>{spec}</Text></View>)}</View>}
    {table && <View style={s.section}><Text style={s.sectionTitle}>{section === 'pagination' ? 'Continuation rows — headings repeat on each page' : 'Financial table · numeric and status variants'}</Text><PdfFinancialTable dense={section === 'tables'} long={section === 'pagination'} /></View>}
    {(section === 'totals' || section === 'catalogue') && <View style={s.section}><PdfTotals items={[["Subtotal", 42586], ['VAT', 6814], ['Grand total', 49400], ['Amount paid', 32110], ['Outstanding balance', 17290]]} /></View>}
    {(section === 'status' || section === 'catalogue') && <View style={[s.section, s.summaries]}>{(['PAID', 'UNPAID', 'PARTIAL', 'OVERDUE', 'PREPAID', 'CREDIT', 'CANCELLED'] as PdfStatus[]).map(status => <PdfStatusIndicator key={status} status={status} />)}</View>}
    {(section === 'instructions' || section === 'catalogue') && <View style={s.section}><PdfPaymentInstructions /></View>}
    {(section === 'letter' || section === 'catalogue') && <PdfFormalLetterComponents />}
    {(section === 'notes' || section === 'section' || section === 'catalogue') && <View style={s.section}><Text style={s.sectionTitle}>Notes</Text><Text style={s.note}>Major sections use 20 pt separation. Internal fields retain compact spacing, while long supporting content wraps naturally inside its allotted document column without clipping.</Text></View>}
  </>
}
export function PdfComponentCatalogue({ section = 'catalogue', landscape = false }: { section?: PdfShowcaseSection; landscape?: boolean }) {
  const sections = section === 'catalogue' ? (['foundations', 'layouts', 'branding', 'typography', 'title', 'information', 'section', 'summaries', 'tables', 'totals', 'status', 'instructions', 'letter', 'notes', 'pagination'] as PdfShowcaseSection[]) : [section]
  return <Document title="Interpark PDF component catalogue" author="Interpark Enterprises Limited">{sections.map((item, index) => <Page key={item} size="A4" orientation={item === 'tables' || item === 'pagination' || landscape ? 'landscape' : 'portrait'} style={s.page}><InterparkDocumentHeader /><SectionDemo section={item} />{item === 'branding' && <Text style={s.note}>The approved Interpark SVG-derived masthead is retained unchanged in both portrait and landscape layouts.</Text>}<PdfFooter reference={`PDF-DS-${String(index + 1).padStart(3, '0')}`} /></Page>)}</Document>
}
