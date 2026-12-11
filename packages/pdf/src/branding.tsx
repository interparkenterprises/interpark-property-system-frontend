/* eslint-disable jsx-a11y/alt-text -- React PDF Image is not a DOM image. */
import { Image, StyleSheet, View } from '@react-pdf/renderer'

import { assets } from '#pdf-assets'

export const documentHeaderHeight = 70

const styles = StyleSheet.create({
  header: { height: documentHeaderHeight - 14, marginBottom: 14, position: 'relative', borderBottomWidth: 0.75, borderBottomColor: '#05628a' },
  wordmark: { position: 'absolute', left: 0, top: 0, width: 155, height: 41 },
  ribbon: { position: 'absolute', right: 0, top: 0, width: 31, height: 42 },
  watermark: { position: 'absolute', top: 335, left: 115, width: 365, height: 96, opacity: 0.2 },
})

/** The approved Interpark document masthead, shared by all React PDF documents. */
export function InterparkDocumentHeader({ fixed = true, inset }: {
  fixed?: boolean
  inset?: { top: number; horizontal: number }
}) {
  // The PNGs are lossless rasterisations of the approved SVG artwork. React PDF
  // reliably embeds PNGs, while retaining the SVG originals as source assets.
  return <View style={[styles.header, inset ? {
    position: 'absolute', top: inset.top, left: inset.horizontal, right: inset.horizontal,
  } : {}]} fixed={fixed}>
    <Image cache={false} src={assets.wordmark} style={styles.wordmark} />
    <Image cache={false} src={assets.ribbon} style={styles.ribbon} />
  </View>
}

/** A non-interfering, page-centred 20% Interpark watermark for legal PDFs. */
export function InterparkDocumentWatermark() {
  return <Image fixed src={assets.wordmark} style={styles.watermark} />
}
