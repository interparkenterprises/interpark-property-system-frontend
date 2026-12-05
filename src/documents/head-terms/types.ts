export type HeadTermsSelections = {
  currency: 'KES' | 'USD'
  measurementUnit: 'SQFT' | 'SQM'
  paymentFrequency: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL'
  depositPeriodUnit: 'MONTH' | 'QUARTER' | 'YEAR'
  acceptanceParty: 'WE' | 'I'
}

/** Values in this object exist only while preparing one document snapshot. */
export type HeadTermsDocumentData = HeadTermsSelections & Record<string, string>

export type DocumentSnapshot = Awaited<ReturnType<typeof import('@/lib/documentDownload').createDocumentSnapshot>>
