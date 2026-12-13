'use client'

import { useCallback, useEffect, useState } from 'react'
import { authAPI } from '@/lib/api'
import { isPortalReleased, canAcceptPortalInvitations } from '@/lib/releaseFeatures'
import { Button } from '@/components/ui/button'
import type { User } from '@/types'

type InviteResult = Awaited<ReturnType<typeof authAPI.invitePortalUser>>;
type ResendResult = Awaited<ReturnType<typeof authAPI.resendInvitation>>;

type PortalState =
  | 'NOT_INVITED'
  | 'PENDING_INVITATION'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'DISABLED'
  | 'UNKNOWN';

function derivePortalState(user: User | null): PortalState {
  if (!user) return 'NOT_INVITED';
  switch (user.accountStatus) {
    case 'PENDING_INVITATION':
      return 'PENDING_INVITATION';
    case 'ACTIVE':
      return 'ACTIVE';
    case 'SUSPENDED':
      return 'SUSPENDED';
    case 'DISABLED':
      return 'DISABLED';
    default:
      return 'UNKNOWN';
  }
}

const PORTAL_STATUS_BADGE: Record<PortalState, { label: string; className: string }> = {
  NOT_INVITED: {
    label: 'Not Invited',
    className: 'bg-gray-100 text-gray-700',
  },
  PENDING_INVITATION: {
    label: 'Pending Invite',
    className: 'bg-amber-100 text-amber-800',
  },
  ACTIVE: {
    label: 'Invited',
    className: 'bg-green-100 text-green-800',
  },
  SUSPENDED: {
    label: 'Suspended',
    className: 'bg-red-100 text-red-800',
  },
  DISABLED: {
    label: 'Disabled',
    className: 'bg-gray-200 text-gray-800',
  },
  UNKNOWN: {
    label: 'Unknown',
    className: 'bg-gray-100 text-gray-700',
  },
};

export default function LinkedPortalAccount({ role, tenant }: {
  role: 'LANDLORD' | 'TENANT'
  tenant: { id: string; name: string; email?: string | null }
}) {
  const label = role === 'LANDLORD' ? 'Landlord' : 'Tenant'
  // Linked portal user (source of truth for the account buttons)
  const [portalUser, setPortalUser] = useState<User | null>(null);

  // Action state
  const [portalActing, setPortalActing] = useState<
    null | 'invite' | 'resend' | 'suspend' | 'reactivate'
  >(null);
  const [inviteResult, setInviteResult] = useState<InviteResult | null>(null);
  const [portalActionError, setPortalActionError] = useState<string | null>(null);

  const portalState = derivePortalState(portalUser);
  const portalBadge = PORTAL_STATUS_BADGE[portalState];

  const loadPortalUser = useCallback(async (tenantRecordId: string) => {
    try {
      // Uses the scoped endpoint so MANAGERs can read it too.
      const { user } = await authAPI.getPortalUserByProfile(
        role,
        tenantRecordId
      );
      setPortalUser(user ?? null);
    } catch (err) {
      // Non-fatal: page still works, just no portal buttons state
      console.error('Failed to resolve tenant portal user:', err);
      setPortalUser(null);
    }
  }, [role]);

  const clearPortalFeedback = () => {
    setPortalActionError(null);
    setInviteResult(null);
  };

  const surfacePortalError = (error: unknown, fallback: string) => {
    setPortalActionError(error instanceof Error ? error.message : fallback);
  };

  const handleInvite = async () => {
    if (!isPortalReleased(role) || !canAcceptPortalInvitations) return;
    if (!tenant.email) {
      setPortalActionError(
        'This tenant has no email address on file. Add one first.'
      );
      return;
    }
    if (!confirm(`Send a portal invitation to ${tenant.email}?`)) return;
    setPortalActing('invite');
    clearPortalFeedback();
    try {
      const result = await authAPI.invitePortalUser({
        role,
        profileId: tenant.id,
        email: tenant.email,
        name: tenant.name,
      });
      setInviteResult(result);
      setPortalUser(result.user); // immediately reflect PENDING_INVITATION
    } catch (err) {
      surfacePortalError(err, 'Failed to send invitation.');
    } finally {
      setPortalActing(null);
    }
  };

  const handleResend = async () => {
    if (!isPortalReleased(role) || !canAcceptPortalInvitations) return;
    if (!portalUser) return;
    if (!confirm(`Resend invitation to ${portalUser.email}?`)) return;
    setPortalActing('resend');
    clearPortalFeedback();
    try {
      // Backend returns { success, message, emailSent, invitation } — no user.
      // Synthesise the banner shape from what we already hold.
      const result: ResendResult = await authAPI.resendInvitation(portalUser.id);
      setInviteResult({
        success: true,
        message: result.message,
        user: portalUser,
        emailSent: result.emailSent,
        invitation: result.invitation,
      } as InviteResult);
    } catch (err) {
      surfacePortalError(err, 'Failed to resend invitation.');
    } finally {
      setPortalActing(null);
    }
  };

  const handleSuspend = async () => {
    if (!isPortalReleased(role)) return;
    if (!portalUser) return;
    if (!confirm(`Suspend ${portalUser.name}'s portal access?`)) return;
    setPortalActing('suspend');
    clearPortalFeedback();
    try {
      const result = await authAPI.suspendPortalUser(portalUser.id);
      // Backend returns { success, message, user } — user has accountStatus.
      setPortalUser({
        ...portalUser,
        ...result.user,
      } as User);
    } catch (err) {
      surfacePortalError(err, 'Failed to suspend portal user.');
    } finally {
      setPortalActing(null);
    }
  };

  const handleReactivate = async () => {
    if (!isPortalReleased(role)) return;
    if (!portalUser) return;
    if (!confirm(`Reactivate ${portalUser.name}'s portal access?`)) return;
    setPortalActing('reactivate');
    clearPortalFeedback();
    try {
      const result = await authAPI.reactivatePortalUser(portalUser.id);
      setPortalUser({
        ...portalUser,
        ...result.user,
      } as User);
    } catch (err) {
      surfacePortalError(err, 'Failed to reactivate portal user.');
    } finally {
      setPortalActing(null);
    }
  };


  useEffect(() => {
    if (!isPortalReleased(role)) return
    const timer = window.setTimeout(() => void loadPortalUser(tenant.id), 0)
    return () => window.clearTimeout(timer)
  }, [loadPortalUser, role, tenant.id])

  const showPortalInvite = canAcceptPortalInvitations && portalState === 'NOT_INVITED';
  const showPortalResend = canAcceptPortalInvitations && portalState === 'PENDING_INVITATION';
  const showPortalSuspend = portalState === 'ACTIVE';
  const showPortalReactivate = portalState === 'SUSPENDED';
  if (!isPortalReleased(role)) return null

  return (
        <section
          className="bg-white rounded-2xl p-8 shadow-lg border border-gray-200"
        >
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-emerald-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-heading-color">{label} Portal Account</h2>
            {portalUser && (
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${portalBadge.className}`}
              >
                {portalBadge.label}
              </span>
            )}
          </div>

          {portalActionError && (
            <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {portalActionError}
            </div>
          )}

          {inviteResult && (
            <div className="mb-4 rounded-md border border-green-200 bg-green-50 p-4 text-sm text-green-800">
              <p className="font-medium">{inviteResult.message}</p>
              <p className="mt-1">
                {inviteResult.emailSent
                  ? `Invitation email sent to ${inviteResult.user.email}.`
                  : 'Email could not be sent — share the link below manually.'}
              </p>
              <p className="mt-2 break-all text-xs">
                <span className="font-medium">Invite link: </span>
                <a href={inviteResult.invitation.link} className="underline">
                  {inviteResult.invitation.link}
                </a>
              </p>
              <p className="mt-1 text-xs">
                Expires:{' '}
                {new Date(inviteResult.invitation.expiresAt).toLocaleString()}
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {showPortalInvite && (
              <Button
                variant="secondary"
                onClick={handleInvite}
                disabled={portalActing === 'invite' || !tenant.email}
                title={!tenant.email ? 'Add an email address first' : undefined}
              >
                {portalActing === 'invite' ? 'Sending…' : 'Invite ' + label}
              </Button>
            )}
            {showPortalResend && (
              <Button
                variant="secondary"
                onClick={handleResend}
                disabled={portalActing === 'resend'}
              >
                {portalActing === 'resend' ? 'Resending…' : 'Resend Invite'}
              </Button>
            )}
            {showPortalSuspend && (
              <Button
                variant="destructive"
                onClick={handleSuspend}
                disabled={portalActing === 'suspend'}
              >
                {portalActing === 'suspend' ? 'Suspending…' : 'Suspend'}
              </Button>
            )}
            {showPortalReactivate && (
              <Button
                variant="secondary"
                onClick={handleReactivate}
                disabled={portalActing === 'reactivate'}
              >
                {portalActing === 'reactivate' ? 'Reactivating…' : 'Re-Activate'}
              </Button>
            )}
          </div>

          {portalUser ? (
            <dl className="mt-6 space-y-3">
              <div>
                <dt className="text-sm font-medium text-gray-500">Portal Account</dt>
                <dd className="text-sm text-gray-900">{portalUser.email}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Last Login</dt>
                <dd className="text-sm text-gray-900">
                  {portalUser.lastLoginAt
                    ? new Date(portalUser.lastLoginAt).toLocaleString()
                    : 'Never'}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="mt-4 text-sm text-gray-500">
              No portal account yet.{' '}
              {tenant.email
                ? 'Send an invitation to grant portal access.'
                : 'Add an email address first, then send an invitation.'}
            </p>
          )}
        </section>
  )
}
