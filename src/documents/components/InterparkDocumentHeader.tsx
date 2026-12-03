/* eslint-disable jsx-a11y/alt-text -- React PDF Image is not a DOM image. */
import { Image, StyleSheet, View } from '@react-pdf/renderer'

const styles = StyleSheet.create({
  header: { height: 56, marginBottom: 14, position: 'relative', borderBottomWidth: 0.75, borderBottomColor: '#05628a' },
  wordmark: { position: 'absolute', left: 0, top: 0, width: 155, height: 41 },
  ribbon: { position: 'absolute', right: 0, top: 0, width: 31, height: 42 },
  watermark: { position: 'absolute', top: 335, left: 115, width: 365, height: 96, opacity: 0.2 },
})

/** The approved Interpark document masthead, shared by all React PDF documents. */
export function InterparkDocumentHeader() {
  // The PNGs are lossless rasterisations of the approved SVG artwork. React PDF
  // reliably embeds PNGs, while retaining the SVG originals as source assets.
  const baseUrl = typeof window === 'undefined' ? '' : window.location.origin
  return <View style={styles.header} fixed>
    <Image src={`${baseUrl}/head-terms/interpark-header-wordmark.png`} style={styles.wordmark} />
    <Image src={`${baseUrl}/head-terms/interpark-header-ribbon.png`} style={styles.ribbon} />
    <Image src={`${baseUrl}/head-terms/interpark-header-wordmark.png`} style={styles.watermark} />
  </View>
}

/** A non-interfering, page-centred 20% Interpark watermark for legal PDFs. */
export function InterparkDocumentWatermark() {
  const baseUrl = typeof window === 'undefined' ? '' : window.location.origin
  return <Image fixed src={`${baseUrl}/head-terms/interpark-header-wordmark.png`} style={styles.watermark} />
}
