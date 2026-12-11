import { notFound } from 'next/navigation'
import { canAcceptPortalInvitations } from '@/lib/releaseFeatures'

export default function ReleaseLayout({ children }: { children: React.ReactNode }) {
  if (!canAcceptPortalInvitations) notFound()
  return children
}
