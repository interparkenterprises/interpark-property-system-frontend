import { pdf } from '@react-pdf/renderer'
import type { ActivationRequest } from '@/types'
import { ActivationRequestDocument } from '@/documents/activation/ActivationRequestDocument'

export async function createActivationRequestPdf(activation: ActivationRequest) {
  return pdf(<ActivationRequestDocument activation={activation} />).toBlob()
}
