import { Document, StyleSheet, Text, View } from '@react-pdf/renderer'
import type { ActivationRequest } from '@/types'
import { PdfPageLayout, PdfSection, PdfTable, PdfTitleBlock, money } from '@/documents/design-system'
import { financialDate } from '@/documents/financial/FinancialDocument'

const styles = StyleSheet.create({
  field: { flexDirection: 'row', marginBottom: 4, fontSize: 8.5 },
  label: { width: 105, color: '#425466' },
  value: { flex: 1, borderBottomWidth: 0.5, borderBottomColor: '#aeb8c2', paddingBottom: 1 },
  typeList: { marginTop: 4, marginLeft: 8, fontSize: 8.5, lineHeight: 1.45 },
  rules: { fontSize: 7.7, lineHeight: 1.45, marginBottom: 5 },
  acceptance: { marginTop: 9, fontSize: 8.5, lineHeight: 1.4 },
  signatureGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10, gap: 5 },
  signatureItem: { width: '48%', flexDirection: 'row', fontSize: 8.5 },
  signatureLabel: { color: '#425466', marginRight: 4 },
  management: { marginTop: 18, borderTopWidth: 0.5, borderTopColor: '#aeb8c2', paddingTop: 10 },
})

const value = (input?: string | number | null) => input === undefined || input === null || input === '' ? '—' : String(input)
const time = (input?: string | null) => {
  if (!input) return '—'
  if (/am|pm/i.test(input)) return input.toUpperCase()
  const match = input.match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return input
  const hour = Number(match[1])
  return `${hour % 12 || 12}:${match[2]} ${hour >= 12 ? 'PM' : 'AM'}`
}

function costs(activation: ActivationRequest) {
  const licenseFeePerDay = Number(activation.licenseFeePerDay ?? activation.proposedBudget ?? 0)
  const originalDays = Number(activation.numberOfDays ?? 0)
  const billingDays = originalDays === 0 ? 1 : originalDays + 1
  const vatRate = Number(activation.vat ?? 16)
  const base = licenseFeePerDay * billingDays
  if (activation.vatType === 'INCLUSIVE') return { licenseFeePerDay, billingDays, subtotal: base / (1 + vatRate / 100), vat: base - base / (1 + vatRate / 100), total: base, vatLabel: `VAT (${vatRate}%) - Inclusive` }
  if (activation.vatType === 'EXCLUSIVE') return { licenseFeePerDay, billingDays, subtotal: base, vat: base * vatRate / 100, total: base * (1 + vatRate / 100), vatLabel: `VAT (${vatRate}%)` }
  return { licenseFeePerDay, billingDays, subtotal: base, vat: 0, total: base, vatLabel: 'VAT' }
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{children}</Text></View>
}

/** Frontend-only presentation of an existing activation request. It does not alter its legacy stored PDF. */
export function ActivationRequestDocument({ activation }: { activation: ActivationRequest }) {
  const amounts = costs(activation)
  const rules = [
    'You shall be required to obtain the requisite permits, licenses or approvals from the competent authorities.',
    'You shall be required to declare any third parties and / or co-sponsors participating in a promotion at the time of the application hereof and/or prior to the date of the scheduled activation.',
    'You shall be required to procure and secure your own exhibition materials at your own cost, and the Licensor shall not be liable for any loss or damage of such material howsoever caused.',
    'Any brochures and promotional material will be distributed from the stand in the designated area only.',
    'You shall not obstruct the entrance of the Mall or any of the shops within the Mall to ensure smooth flow of traffic.',
    'You shall not obstruct the entrances and/or windows shops within the Mall.',
    'The Management reserves the right to inspect the exhibition area at any time without any prior notice.',
    'You shall not sound any sound system in the exhibition area without prior approval of the Management of the Mall.',
    'You shall be required to assemble your exhibition area not earlier than 9am and disassemble it by 6pm on the last day of the exhibition.',
    'You shall not undertake any political activities during the exhibition in default of which the Licensor may withdraw the License and no License Fee paid but not accrued shall be refundable.',
    'You shall assume full responsibility for any loss or damage to the property of the Licensor or any third party or injury of any person howsoever caused during the exhibition, and shall on a full and unqualified basis indemnify the Licensor for any loss, damage, claim, suit judgment, decree or order howsoever arising from such loss, damage or injury.',
  ]
  const payment = [["Bank name", activation.bankName], ["Branch", activation.bankBranch], ["A/c name", activation.accountName], ["A/c no.", activation.accountNumber], ["Swift Code", activation.swiftCode], ["Paybill Number", activation.paybillNumber], ["Account", activation.mpesaAccount]] as const
  return <Document title={`Activation request ${activation.requestNumber}`} author="Interpark Enterprises Limited">
    <PdfPageLayout reference={activation.requestNumber}>
      <PdfTitleBlock classification="ACTIVATION REQUEST" title="Application for activation/exhibition space" subtitle={activation.property?.name} />
      <PdfSection heading="Part 1 - Client information">
        <Field label="Company name">{value(activation.companyName)}</Field><Field label="Postal address">{value(activation.postalAddress)}</Field><Field label="Telephone">{value(activation.telephone)}</Field><Field label="Contact person">{value(activation.contactPerson)}</Field><Field label="Designation/title">{value(activation.designation)}</Field><Field label="Email">{value(activation.email)}</Field><Field label="Mobile no.">{value(activation.mobileNo)}</Field>
      </PdfSection>
      <PdfSection heading="Part 2 - Description of the activation/exhibition">
        <Text style={{ fontSize: 8.5, marginBottom: 5 }}>Intended dates and time of the activation</Text>
        <PdfTable columns={[{ label: 'Detail', width: 1.6 }, { label: 'Value', width: 1 }]} rows={[["Activation/exhibition start date", financialDate(activation.startDate)], ["Set up time", time(activation.setupTime)], ["Activation/exhibition end date", financialDate(activation.endDate)], ["Tear down time", time(activation.tearDownTime)]]} />
        <Text style={{ fontSize: 8.5, fontWeight: 700, marginTop: 9 }}>Nature of the activation:</Text>
        <View style={styles.typeList}><Text>1. {value(activation.activationType).replaceAll('_', ' ')}</Text><Text>2. {value(activation.description)}</Text><Text>3. {activation.soundSystem ? 'With PA system' : 'No PA system'}</Text></View>
      </PdfSection>
      <PdfSection heading="Part 3 - Cost of activation/exhibition">
        <PdfTable columns={[{ label: 'Detail', width: 1.6 }, { label: 'Amount', width: 1, align: 'right' }]} rows={[["License fee per day", money(amounts.licenseFeePerDay)], ["No. of billing days", String(amounts.billingDays)], ["Sub total", money(amounts.subtotal)], [amounts.vatLabel, activation.vatType === 'NOT_APPLICABLE' ? 'Not applicable' : money(amounts.vat)], ["Total", money(amounts.total)]]} />
      </PdfSection>
      <PdfSection heading="Payment details">{payment.map(([label, detail]) => <Field key={label} label={label}>{value(detail)}</Field>)}</PdfSection>
      <Text style={{ fontSize: 7.5, lineHeight: 1.4 }}>NB: FULL PAYMENT should be made prior to the activation/exhibition space being reserved. Payments once made are NOT refundable.</Text>
    </PdfPageLayout>
    <PdfPageLayout reference={activation.requestNumber}>
      <PdfSection heading="Part 4 - Exhibition / activation rules & regulations">{rules.map((rule, index) => <Text key={rule} style={styles.rules}>{index + 1}. {rule}</Text>)}</PdfSection>
      <Text style={styles.acceptance}>We/I accept and undertake to fully comply with the above terms.</Text>
      <View style={styles.signatureGrid}><View style={styles.signatureItem}><Text style={styles.signatureLabel}>Name:</Text><Text>{value(activation.contactPerson)}</Text></View><View style={styles.signatureItem}><Text style={styles.signatureLabel}>Company name:</Text><Text>{value(activation.companyName)}</Text></View><View style={styles.signatureItem}><Text style={styles.signatureLabel}>Your title / post:</Text><Text>{value(activation.designation)}</Text></View><View style={styles.signatureItem}><Text style={styles.signatureLabel}>Mobile no:</Text><Text>{value(activation.mobileNo)}</Text></View><View style={styles.signatureItem}><Text style={styles.signatureLabel}>E-mail address:</Text><Text>{value(activation.email)}</Text></View><View style={styles.signatureItem}><Text style={styles.signatureLabel}>Date:</Text><Text>{financialDate(activation.signatureDate || activation.submittedAt || activation.createdAt)}</Text></View></View>
      <View style={styles.management}><Text style={{ fontSize: 8.5, fontWeight: 700, marginBottom: 8 }}>FOR MANAGEMENT USE ONLY:</Text><Field label="Name">{value(activation.managerName)}</Field><Field label="Designation/title">{value(activation.managerDesignation)}</Field><Field label="Signature"> </Field><Field label="Date">{financialDate(activation.approvedAt)}</Field></View>
    </PdfPageLayout>
  </Document>
}
