import { Font } from '@react-pdf/renderer'

export const interFamily = 'Inter'
export const stixFamily = 'STIX Two Text'

if (typeof window !== 'undefined') {
  const src = `${window.location.origin}/fonts/Inter-VariableFont_opsz,wght.ttf`
  Font.register({ family: interFamily, fonts: [400, 500, 600, 700].map(fontWeight => ({ src, fontWeight })) })
}

const src = '/head-terms/STIXTwoText.ttf'
Font.register({ family: stixFamily, fonts: [
  { src, fontWeight: 400 },
  { src, fontWeight: 700 },
  // The approved asset also supplies the formal-letter italic request.
  { src, fontWeight: 400, fontStyle: 'italic' },
] })
