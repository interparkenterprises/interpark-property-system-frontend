import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import { InterparkDocumentHeader, InterparkDocumentWatermark } from '@/documents/components/InterparkDocumentHeader'
import { PdfFooter, pdfLetterTypography, pdfTokens } from '@/documents/design-system'
import { agreementSlots, type AgreementData } from './data'
import template from './template.json'

// Transcription of the approved Word draft, including its original clause numbering.
const terms = template.terms as [string, string[]][]
const bank = template.bank as [string, string[]][]
const sectionNumbers = new Set(['2.', '4.', '5.'])
const clauseGroups = template.clauses.flatMap((clause, index, clauses) => {
  // Keep each section heading with its first paragraph when a page wraps.
  if (sectionNumbers.has(clauses[index - 1]?.number)) return []
  const next = clauses[index + 1]
  return [sectionNumbers.has(clause.number) && next ? [clause, next] : [clause]]
})

const headerInset = { top: 24, horizontal: pdfTokens.space.pageX }
const rule = pdfTokens.border.thin
const ruleColor = pdfTokens.color.softBorder

const styles = StyleSheet.create({
  page: {
    paddingHorizontal: pdfTokens.space.pageX,
    paddingTop: 95,
    paddingBottom: pdfTokens.space.pageBottom,
    fontFamily: pdfLetterTypography.family,
    fontSize: 10.5,
    color: pdfTokens.color.ink,
  },
  cover: { alignItems: 'center', marginTop: 50 },
  coverDate: { fontWeight: 700, marginBottom: 25 },
  coverTitle: { fontSize: 17, fontWeight: 700, marginBottom: 12, textAlign: 'center' },
  coverLine: { textAlign: 'center', marginBottom: 5 },
  partyLabel: { textAlign: 'center', marginBottom: 12 },
  party: { textAlign: 'center', fontWeight: 700, marginTop: 5 },
  coverRule: { width: 150, marginTop: 26, borderTopWidth: rule, borderTopColor: ruleColor },
  registry: { flexDirection: 'row', marginBottom: 12, borderBottomWidth: rule, borderBottomColor: ruleColor, paddingBottom: 6 },
  registryColumn: { flex: 1, fontSize: pdfLetterTypography.body },
  formHeading: { fontWeight: 700, textAlign: 'center', marginBottom: 2 },
  formNumber: { marginBottom: 9 },
  formTitle: { fontSize: 15, marginTop: 6, marginBottom: 12 },
  heading: { fontWeight: 700, marginTop: 8, marginBottom: 5 },
  paragraph: { marginBottom: 5 },
  row: { flexDirection: 'row', marginBottom: 5 },
  termRow: { borderBottomWidth: rule, borderBottomColor: ruleColor, paddingTop: 4 },
  termLabel: { width: 100, fontWeight: 700, paddingRight: 10 },
  clauseNumber: { width: 38, fontWeight: 700 },
  clauseHeading: { fontWeight: 700 },
  content: { flex: 1 },
  bank: { marginLeft: 38, marginVertical: 4, borderTopWidth: rule, borderTopColor: ruleColor, paddingTop: 6 },
  bankLabel: { width: 110, fontWeight: 700, paddingRight: 8 },
  signature: { marginTop: 10, marginBottom: 10 },
  signatureLine: { flexDirection: 'row', minHeight: 12 },
  signLabel: { width: '48%' },
  signBracket: { width: 15 },
  signDetails: { flex: 1 },
  certificate: { borderWidth: rule, borderColor: ruleColor, padding: 9, marginTop: 9 },
  certificateTitle: { fontWeight: 700, marginBottom: 6 },
  certificateSignature: { marginTop: 28 },
})

export function ResidentialTenancyAgreement({ data, reference }: { data: AgreementData; reference: string }) {
  const values = agreementSlots(data)
  const fill = (text: string) => text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const value = values[key]
    if (value === undefined) throw new Error(`The residential template has an unmapped field: ${key}.`)
    return value
  })

  return (
    <Document title="Residential Tenancy Agreement" author="Interpark Enterprises Limited">
      <Page size="A4" style={styles.page}>
        <InterparkDocumentWatermark />
        <InterparkDocumentHeader inset={headerInset} />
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
        <InterparkDocumentHeader inset={headerInset} />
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
        {clauseGroups.map((group) => (
          <View key={group[0].number || group[0].text} wrap={false}>
            {group.map(({ number, text, payment }) => (
              <View key={number || text}>
                <View style={styles.row}>
                  <Text style={styles.clauseNumber}>{number}</Text>
                  <Text style={sectionNumbers.has(number) ? [styles.content, styles.clauseHeading] : styles.content}>{text}</Text>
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
