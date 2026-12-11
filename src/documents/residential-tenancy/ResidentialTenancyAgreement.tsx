import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import { InterparkDocumentHeader, InterparkDocumentWatermark } from '@/documents/components/InterparkDocumentHeader'
import { PdfFooter, pdfLetterTypography, pdfTokens } from '@/documents/design-system'
import { agreementSlots, type AgreementData } from './data'
import template from './template.json'

// Transcription of the approved Word draft, including its original clause numbering.
const terms = template.terms as [string, string[]][]
const bank = template.bank as [string, string[]][]

const styles = StyleSheet.create({
  page: {
    paddingHorizontal: pdfTokens.space.pageX,
    paddingTop: pdfTokens.space.pageTop,
    paddingBottom: pdfTokens.space.pageBottom,
    fontFamily: pdfLetterTypography.family,
    fontSize: 10,
    color: pdfTokens.color.ink,
  },
  cover: { alignItems: 'center', marginTop: 62 },
  coverDate: { fontWeight: 700, marginBottom: 48 },
  coverTitle: { fontSize: 19, fontWeight: 700, marginBottom: 16, textAlign: 'center' },
  coverLine: { textAlign: 'center', marginBottom: 5 },
  partyLabel: { textAlign: 'center', marginBottom: 16 },
  party: { textAlign: 'center', fontWeight: 700, marginTop: 5 },
  coverRule: { width: 170, marginTop: 26, borderTop: '0.5pt solid #808080' },
  registry: { flexDirection: 'row', marginBottom: 14, borderBottom: '0.5pt solid #808080', paddingBottom: 6 },
  registryColumn: { flex: 1 },
  formHeading: { fontWeight: 700, textAlign: 'center', marginBottom: 2 },
  formNumber: { marginBottom: 9 },
  formTitle: { fontSize: 15, marginTop: 6, marginBottom: 12 },
  heading: { fontWeight: 700, marginTop: 8, marginBottom: 6 },
  paragraph: { marginBottom: 5 },
  row: { flexDirection: 'row', marginBottom: 5 },
  termRow: { borderBottom: '0.5pt solid #d3d7da', paddingTop: 4 },
  termLabel: { width: 105, fontWeight: 700, paddingRight: 10 },
  clauseNumber: { width: 38, fontWeight: 700 },
  content: { flex: 1 },
  numberedText: { textAlign: 'justify' },
  bank: { marginLeft: 38, marginBottom: 7, borderLeft: '0.5pt solid #808080', paddingLeft: 9 },
  bankLabel: { width: 92, fontWeight: 700 },
  signature: { marginTop: 13, marginBottom: 11 },
  signatureLine: { flexDirection: 'row', minHeight: 12 },
  signLabel: { width: '44%' },
  signBracket: { width: 15 },
  signDetails: { flex: 1 },
  certificate: { border: '0.5pt solid #808080', padding: 9, marginTop: 9 },
  certificateTitle: { fontWeight: 700, marginBottom: 6 },
  certificateSignature: { marginTop: 16 },
})

export function ResidentialTenancyAgreement({ data, reference }: { data: AgreementData; reference: string }) {
  const values = agreementSlots(data)
  const fill = (text: string) => text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const value = values[key]
    if (value === undefined) throw new Error(`The residential template has an unmapped field: ${key}.`)
    return value
  })
  const headings = new Set(['2.', '4.', '5.'])

  return (
    <Document title="Residential Tenancy Agreement" author="Interpark Enterprises Limited">
      <Page size="A4" style={styles.page}>
        <InterparkDocumentWatermark />
        <InterparkDocumentHeader />
        <PdfFooter reference={reference} />
        <View style={styles.cover} wrap={false}>
          {template.cover.map((text, index) => (
            <Text key={index} style={index === 0 ? styles.coverDate : index === 1 ? styles.coverTitle :
              index === 5 || index === 8 ? styles.party : index === 6 || index === 9 ? styles.partyLabel : styles.coverLine}>
              {fill(text)}
            </Text>
          ))}
          <View style={styles.coverRule} />
        </View>
      </Page>
      <Page size="A4" style={styles.page}>
        <InterparkDocumentWatermark />
        <InterparkDocumentHeader />
        <PdfFooter reference={reference} />
        <View style={styles.registry} wrap={false}>
          {template.form.registryLabels.map((label, index) => (
            <View key={label} style={styles.registryColumn}>
              <Text>{label.trim()}</Text>
              <Text>{template.form.registryBlanks[index].trim()}</Text>
            </View>
          ))}
        </View>
        {template.form.heading.map((text, index) => (
          <Text key={text} minPresenceAhead={12} style={index === 0 ? styles.formNumber :
            index === 4 ? [styles.formHeading, styles.formTitle] : styles.formHeading}>{text}</Text>
        ))}
        <Text style={styles.paragraph}>{fill(template.form.intro)}</Text>
        {terms.map(([label, paragraphs]) => (
          <View key={label} style={[styles.row, styles.termRow]} wrap={false}>
            <Text style={styles.termLabel}>{label}</Text>
            <View style={styles.content}>
              {paragraphs.map((text) => <Text key={text} style={styles.paragraph}>{fill(text)}</Text>)}
            </View>
          </View>
        ))}
        <Text style={styles.heading} minPresenceAhead={24}>{template.intro[0]}</Text>
        <Text style={styles.paragraph}>{template.intro[1]}</Text>
        <Text style={styles.heading} minPresenceAhead={24}>{template.intro[2]}</Text>
        {template.clauses.map(({ number, text, payment }) => (
          <View key={number || text} minPresenceAhead={headings.has(number) ? 24 : 0} wrap={false}>
            <View style={styles.row}>
              <Text style={styles.clauseNumber}>{number}</Text>
              <Text style={[styles.content, styles.numberedText]}>{text}</Text>
            </View>
            {payment && (
              <View style={styles.bank}>
                {bank.map(([label, [value]]) => (
                  <View key={label} style={styles.row}>
                    <Text style={styles.bankLabel}>{label}</Text>
                    <Text style={styles.content}>{fill(value)}</Text>
                  </View>
                ))}
                {template.mpesa.map((line) => <Text key={line} style={styles.paragraph}>{fill(line)}</Text>)}
              </View>
            )}
          </View>
        ))}
        <Text style={styles.heading} minPresenceAhead={110}>{template.execution}</Text>
        {template.signatures.map(({ lines, certificate: [title, text, line, label] }, index) => (
          <View key={index} style={styles.signature} wrap={false}>
            {lines.map((entry, lineIndex) => {
              const [left, bracket, right] = fill(entry).split(/(\)\*?)/, 3)
              return (
                <View key={lineIndex} style={styles.signatureLine}>
                  <Text style={styles.signLabel}>{left.trim()}</Text>
                  <Text style={styles.signBracket}>{bracket}</Text>
                  <Text style={styles.signDetails}>{right?.trim()}</Text>
                </View>
              )
            })}
            <View style={styles.certificate}>
              <Text style={styles.certificateTitle}>{title}</Text>
              <Text>{fill(text)}</Text>
              <Text style={styles.certificateSignature}>{line}</Text>
              <Text>{label}</Text>
            </View>
          </View>
        ))}
      </Page>
    </Document>
  )
}
