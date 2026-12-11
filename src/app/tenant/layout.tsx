import { notFound } from 'next/navigation'
import { releaseFeatures } from '@/lib/releaseFeatures'
import PortalLayout from './PortalLayout'

export default function ReleaseLayout({ children }: { children: React.ReactNode }) {
  if (!releaseFeatures.tenantPortal) notFound()
  return <PortalLayout>{children}</PortalLayout>
}
