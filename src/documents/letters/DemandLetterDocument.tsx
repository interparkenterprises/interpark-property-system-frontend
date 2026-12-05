import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import { InterparkDocumentHeader } from '@/documents/components/InterparkDocumentHeader'
import { PdfFooter, PdfLetterAddressBlock, PdfLetterAddressRow, PdfLetterLegalNotice, PdfLetterMetadata, PdfLetterParagraph, PdfLetterPaymentDetails, PdfLetterReference, PdfLetterRemedies, PdfLetterSignatureBlock, PdfLetterSubject, pdfLetterTypography } from '@/documents/design-system'
import type { DemandLetterDocumentData } from './types'

const s = StyleSheet.create({
  page: { paddingTop: 55, paddingBottom: 48, paddingHorizontal: 48, fontFamily: pdfLetterTypography.family, fontSize: pdfLetterTypography.body, lineHeight: pdfLetterTypography.lineHeight, color: '#101010' },
  date: { fontWeight: 700, marginBottom: 16 },
  closing: { marginTop: 4, marginBottom: 12 },
})

const number = new Intl.NumberFormat('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const money = (value: number) => number.format(value)
const date = (value: string) => {
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00`)
  return Number.isNaN(parsed.getTime()) ? value : dateFormat.format(parsed)
}
const isPositiveAmount = (value?: number | null) => typeof value === 'number' && value > 0

function Sender({ data }: { data: DemandLetterDocumentData }) {
  return <PdfLetterAddressBlock name={data.landlordName} lines={[`P.O. Box ${data.landlordPOBox}`, data.landlordPhone ? `Tel: ${data.landlordPhone}` : '', data.landlordEmail ? `Email: ${data.landlordEmail}` : '']} />
}

function Recipient({ data }: { data: DemandLetterDocumentData }) {
  return <PdfLetterAddressBlock heading="TO:" lines={[data.tenantName, data.tenantPOBox ? `P.O. Box ${data.tenantPOBox}` : '', data.tenantContact ? `Tel: ${data.tenantContact}` : '', data.tenantEmail ? `Email: ${data.tenantEmail}` : '']} />
}

function MainLetter({ data }: { data: DemandLetterDocumentData }) {
  const period = data.rentalPeriod.toUpperCase()
  const policy = data.paymentPolicy.toLowerCase()
  return <>
    <PdfLetterSubject>RE: DEMAND FOR OUTSTANDING RENT BALANCE - KSH. {money(data.outstandingAmount)}/= FOR THE {period}</PdfLetterSubject>
    <PdfLetterReference>Our Ref: {data.referenceNumber}</PdfLetterReference>
    <PdfLetterParagraph>Dear Sir/Madam,</PdfLetterParagraph>
    <PdfLetterParagraph>The Landlord, <Text style={{ fontWeight: 700 }}>{data.landlordName}</Text>, the lawful landlord and owner of the premises you currently occupy, writes to formally demand payment of the outstanding rent balance of <Text style={{ fontWeight: 700, textDecoration: 'underline' }}>Ksh. {money(data.outstandingAmount)}/=</Text> for the rental period <Text style={{ fontWeight: 700 }}>({data.rentalPeriod})</Text>, pursuant to the tenancy agreement executed between us.</PdfLetterParagraph>
    <PdfLetterParagraph>As per the terms of the said agreement, you are required to pay rent equivalent to <Text style={{ fontWeight: 700 }}>Ksh. {money(data.rentAmount)}/=</Text> every <Text style={{ fontWeight: 700 }}>{data.paymentPolicy}</Text> (i.e., Ksh. {money(data.rentAmount)}/= per {policy}), payable in advance on or before the <Text style={{ fontWeight: 700 }}>due date</Text> of each payment period.</PdfLetterParagraph>
    <PdfLetterParagraph>However, our records indicate that you have failed to remit the full rent payment for <Text style={{ fontWeight: 700 }}>{data.rentalPeriod}</Text>, which was due on <Text style={{ fontWeight: 700 }}>{date(data.dueDate)}</Text>. {isPositiveAmount(data.partialPayment) ? <>While we acknowledge your partial payment of <Text style={{ fontWeight: 700, textDecoration: 'underline' }}>Ksh. {money(data.partialPayment!)}/=</Text> made on <Text style={{ fontWeight: 700 }}>{data.partialPaymentDate ? date(data.partialPaymentDate) : ''}</Text>, </> : null}This has resulted in an outstanding balance of <Text style={{ fontWeight: 700, textDecoration: 'underline' }}>Ksh. {money(data.outstandingAmount)}/=</Text>, which remains unpaid to date.</PdfLetterParagraph>
    <PdfLetterParagraph>We hereby demand that you settle the aforementioned outstanding balance in full within <Text style={{ fontWeight: 700 }}>{data.demandPeriod}</Text> from the date of this letter. Failure to comply with this demand shall leave the Landlord with no option but to take further legal action to recover the arrears, which may include but is not limited to:</PdfLetterParagraph>
  </>
}

function SecondPage({ data }: { data: DemandLetterDocumentData }) {
  return <Page size="A4" style={s.page}>
    <InterparkDocumentHeader />
    <PdfLetterRemedies items={['Filing a civil suit for recovery of the outstanding amount plus interest and legal costs;', 'Reporting the matter to relevant authorities including credit reference bureaus.']} />
    <PdfLetterParagraph>Kindly note that the Landlord reserves the right to charge interest on the outstanding balance at the prevailing market rate and to recover all legal costs incurred in pursuing this matter.</PdfLetterParagraph>
    {data.notes ? <PdfLetterParagraph><Text style={{ fontWeight: 700 }}>Additional Notes:</Text>{'\n'}{data.notes}</PdfLetterParagraph> : null}
    <PdfLetterPaymentDetails details={[{ label: 'Outstanding Amount', value: <Text style={{ fontWeight: 700 }}>KSH. {money(data.outstandingAmount)}/=</Text> }, { label: 'Rental Period', value: <Text style={{ fontWeight: 700 }}>{data.rentalPeriod}</Text> }, { label: 'Due Date', value: <Text style={{ fontWeight: 700 }}>{date(data.dueDate)}</Text> }, { label: 'Payment Deadline', value: <Text style={{ fontWeight: 700 }}>{data.demandPeriod} from date of this letter</Text> }]} />
    <View style={s.closing}><Text>We trust that you will treat this matter with the urgency it deserves.</Text><Text style={{ marginTop: 11 }}>Yours faithfully,</Text></View>
    <PdfLetterSignatureBlock name={data.landlordName} role="Landlord" />
    <PdfLetterLegalNotice><Text style={{ fontWeight: 700 }}>IMPORTANT:</Text> This is a formal demand for payment. Failure to respond may result in legal action without further notice.</PdfLetterLegalNotice>
    <PdfLetterMetadata><Text style={{ fontWeight: 700 }}>Letter Number:</Text> {data.letterNumber} | <Text style={{ fontWeight: 700 }}>Generated on:</Text> {date(data.issueDate)}</PdfLetterMetadata>
    <PdfFooter reference={data.letterNumber} />
  </Page>
}

/** Approved Demand Letter language, with only the record-derived fields interpolated. */
export function DemandLetterDocument({ data }: { data: DemandLetterDocumentData }) {
  return <Document title={`Demand Letter - ${data.letterNumber}`} author="Interpark Enterprises Limited">
    <Page size="A4" style={s.page}>
      <InterparkDocumentHeader />
      <Text style={s.date}>Date: {date(data.issueDate)}</Text>
      <PdfLetterAddressRow left={<Sender data={data} />} right={<Recipient data={data} />} />
      <MainLetter data={data} />
      <PdfLetterRemedies items={['Initiating eviction proceedings in accordance with the law;']} />
      <PdfFooter reference={data.letterNumber} />
    </Page>
    <SecondPage data={data} />
  </Document>
}
