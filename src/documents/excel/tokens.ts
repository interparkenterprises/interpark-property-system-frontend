export const excelBrand = {
  name: 'Interpark Enterprises Limited',
  website: 'www.interpark.co.ke',
  logo: '/head-terms/interpark-header-wordmark.png',
  logoWidth: 155,
  logoHeight: 41,
} as const

export const excelTokens = {
  font: { family: 'Calibri', title: 20, section: 12, body: 11, small: 10, regular: false, bold: true },
  color: {
    text: 'FF333333',
    muted: 'FF595959',
    background: 'FFFFFFFF',
    header: 'FFF2F2F2',
    border: 'FF808080',
    brand: 'FF24526C',
    positive: 'FF285B42',
    positiveFill: 'FFEBF3EE',
    warning: 'FF795412',
    warningFill: 'FFF9F2E4',
    negative: 'FF8C3838',
    negativeFill: 'FFF9EDED',
  },
  border: { style: 'thin' },
  row: { title: 34, section: 23, header: 23, body: 18, extraLine: 15, gap: 8, max: 409 },
  width: { identifier: 14, details: 22, description: 32, amount: 16 },
  align: { body: 'left', numeric: 'right', header: 'center', vertical: 'middle' },
  format: {
    currency: '"KES "#,##0.00;("KES "#,##0.00)',
    amount: '#,##0.00;(#,##0.00)',
    quantity: '#,##0.00',
    date: 'dd mmm yyyy',
    percent: '0.00%',
    text: '@',
  },
  wholeQuantityFormat: '#,##0',
  print: {
    a4: 9,
    a3: 8,
    margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.5, header: 0.2, footer: 0.2 },
  },
} as const
