import { fileURLToPath } from 'node:url'

export const assets = {
  inter: fileURLToPath(new URL('../assets/Inter.ttf', import.meta.url)),
  stix: fileURLToPath(new URL('../assets/STIXTwoText.ttf', import.meta.url)),
  wordmark: fileURLToPath(new URL('../assets/interpark-header-wordmark.png', import.meta.url)),
  ribbon: fileURLToPath(new URL('../assets/interpark-header-ribbon.png', import.meta.url)),
}
