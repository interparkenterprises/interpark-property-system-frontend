import { Font } from '@react-pdf/renderer'
import { assets } from '#pdf-assets'

export const interFamily = 'Inter'
export const stixFamily = 'STIX Two Text'

Font.register({
  family: interFamily,
  fonts: [400, 500, 600, 700].map(fontWeight => ({ src: assets.inter, fontWeight })),
})

const src = assets.stix
Font.register({ family: stixFamily, fonts: [
  { src, fontWeight: 400 },
  { src, fontWeight: 700 },
  // The approved asset also supplies the formal-letter italic request.
  { src, fontWeight: 400, fontStyle: 'italic' },
] })
