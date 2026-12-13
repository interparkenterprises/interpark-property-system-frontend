import { notFound } from 'next/navigation'
import { releaseFeatures } from '@/lib/releaseFeatures'

export default function ReleaseLayout({ children }: { children: React.ReactNode }) {
  if (!releaseFeatures.serviceProviderPortal) notFound()
  return children
}
