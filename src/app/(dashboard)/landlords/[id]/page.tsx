'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Landlord, User } from '@/types';
import { landlordsAPI, authAPI } from '@/lib/api';
import { Button } from '@/components/ui/button';
import LandlordForm from '@/components/forms/LandlordForm';
import { useAuth } from '@/context/AuthContext';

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

const STATUS_BADGE: Record<PortalState, { label: string; className: string }> = {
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

export default function LandlordDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { isAdmin, isManager } = useAuth();
  const canInvite = isAdmin || isManager;

  const [landlord, setLandlord] = useState<Landlord | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  // Linked portal user (source of truth for the account buttons)
  const [portalUser, setPortalUser] = useState<User | null>(null);

  // Action state
  const [acting, setActing] = useState<
    null | 'invite' | 'resend' | 'suspend' | 'reactivate'
  >(null);
  const [inviteResult, setInviteResult] = useState<InviteResult | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const landlordId = params.id as string;
  const portalState = derivePortalState(portalUser);
  const badge = STATUS_BADGE[portalState];

  const loadPortalUser = useCallback(async (landlordRecordId: string) => {
    try {
      // Uses the new scoped endpoint so MANAGERs can read it too.
      const { user } = await authAPI.getPortalUserByProfile(
        'LANDLORD',
        landlordRecordId
      );
      setPortalUser(user ?? null);
    } catch (err) {
      // Non-fatal: page still works, just no portal buttons state
      console.error('Failed to resolve portal user:', err);
      setPortalUser(null);
    }
  }, []);

  const fetchLandlord = useCallback(async () => {
    try {
      const data = await landlordsAPI.getById(landlordId);
      setLandlord(data);
      await loadPortalUser(data.id);
    } catch (error) {
      console.error('Error fetching landlord:', error);
    } finally {
      setLoading(false);
    }
  }, [landlordId, loadPortalUser]);

  useEffect(() => {
    fetchLandlord();
  }, [fetchLandlord]);

  const handleDelete = async () => {
    if (confirm('Are you sure you want to delete this landlord?')) {
      try {
        await landlordsAPI.delete(landlordId);
        router.push('/dashboard/landlords');
      } catch (error) {
        console.error('Error deleting landlord:', error);
      }
    }
  };

  const handleUpdateSuccess = () => {
    setEditing(false);
    fetchLandlord();
  };

  const clearFeedback = () => {
    setActionError(null);
    setInviteResult(null);
  };

  const surfaceError = (err: any, fallback: string) => {
    setActionError(err?.response?.data?.message || err?.message || fallback);
  };

  // ── Actions ───────────────────────────────────────────────

  const handleInvite = async () => {
    if (!landlord?.email) {
      setActionError('This landlord has no email address on file. Add one first.');
      return;
    }
    if (!confirm(`Send a portal invitation to ${landlord.email}?`)) return;

    setActing('invite');
    clearFeedback();
    try {
      const result = await authAPI.invitePortalUser({
        role: 'LANDLORD',
        profileId: landlord.id,
        email: landlord.email,
        name: landlord.name,
      });
      setInviteResult(result);
      setPortalUser(result.user); // immediately reflect PENDING_INVITATION
    } catch (err) {
      surfaceError(err, 'Failed to send invitation.');
    } finally {
      setActing(null);
    }
  };

  const handleResend = async () => {
    if (!portalUser) return;
    if (!confirm(`Resend invitation to ${portalUser.email}?`)) return;

    setActing('resend');
    clearFeedback();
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
      surfaceError(err, 'Failed to resend invitation.');
    } finally {
      setActing(null);
    }
  };

  const handleSuspend = async () => {
    if (!portalUser) return;
    if (!confirm(`Suspend ${portalUser.name}'s portal access?`)) return;

    setActing('suspend');
    clearFeedback();
    try {
      const result = await authAPI.suspendPortalUser(portalUser.id);
      // Backend returns { success, message, user } — user has accountStatus.
      setPortalUser({
        ...portalUser,
        ...result.user,
      } as User);
    } catch (err) {
      surfaceError(err, 'Failed to suspend portal user.');
    } finally {
      setActing(null);
    }
  };

  const handleReactivate = async () => {
    if (!portalUser) return;
    if (!confirm(`Reactivate ${portalUser.name}'s portal access?`)) return;

    setActing('reactivate');
    clearFeedback();
    try {
      const result = await authAPI.reactivatePortalUser(portalUser.id);
      setPortalUser({
        ...portalUser,
        ...result.user,
      } as User);
    } catch (err) {
      surfaceError(err, 'Failed to reactivate portal user.');
    } finally {
      setActing(null);
    }
  };

  // ── Render ────────────────────────────────────────────────

  if (loading) {
    return <div>Loading...</div>;
  }

  if (!landlord) {
    return <div>Landlord not found</div>;
  }

  if (editing) {
    return (
      <div>
        <div className="flex flex-col gap-4 mb-6 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-semibold text-gray-800">Edit Landlord</h1>
          <Button
            variant="secondary"
            onClick={() => setEditing(false)}
            className="w-full sm:w-auto"
          >
            Cancel
          </Button>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <LandlordForm
            landlord={landlord}
            onSuccess={handleUpdateSuccess}
            onCancel={() => setEditing(false)}
          />
        </div>
      </div>
    );
  }

  const showInvite = canInvite && portalState === 'NOT_INVITED';
  const showResend = canInvite && portalState === 'PENDING_INVITATION';
  const showSuspend = canInvite && portalState === 'ACTIVE';
  const showReactivate = canInvite && portalState === 'SUSPENDED';

  return (
    <div>
      {/* Responsive header */}
      <div className="flex flex-col gap-4 mb-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-gray-800 wrap-break-word">
            {landlord.name}
          </h1>
          {portalUser && (
            <div className="mt-2 flex items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
              >
                {badge.label}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {showInvite && (
            <Button
              variant="secondary"
              onClick={handleInvite}
              disabled={acting === 'invite' || !landlord.email}
              title={!landlord.email ? 'Add an email address first' : undefined}
              className="flex-1 sm:flex-none"
            >
              {acting === 'invite' ? 'Sending…' : 'Invite Landlord'}
            </Button>
          )}

          {showResend && (
            <Button
              variant="secondary"
              onClick={handleResend}
              disabled={acting === 'resend'}
              className="flex-1 sm:flex-none"
            >
              {acting === 'resend' ? 'Resending…' : 'Resend Invite'}
            </Button>
          )}

          {showSuspend && (
            <Button
              variant="danger"
              onClick={handleSuspend}
              disabled={acting === 'suspend'}
              className="flex-1 sm:flex-none"
            >
              {acting === 'suspend' ? 'Suspending…' : 'Suspend'}
            </Button>
          )}

          {showReactivate && (
            <Button
              variant="secondary"
              onClick={handleReactivate}
              disabled={acting === 'reactivate'}
              className="flex-1 sm:flex-none"
            >
              {acting === 'reactivate' ? 'Reactivating…' : 'Re-Activate'}
            </Button>
          )}

          <Button
            onClick={() => setEditing(true)}
            className="flex-1 sm:flex-none"
          >
            Edit
          </Button>
          <Button
            variant="danger"
            onClick={handleDelete}
            className="flex-1 sm:flex-none"
          >
            Delete
          </Button>
        </div>
      </div>

      {actionError && (
        <div className="mb-6 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {actionError}
        </div>
      )}

      {inviteResult && (
        <div className="mb-6 rounded-md border border-green-200 bg-green-50 p-4 text-sm text-green-800">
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Landlord Information</h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-gray-500">Name</dt>
              <dd className="text-sm text-gray-900">{landlord.name}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Email</dt>
              <dd className="text-sm text-gray-900">
                {landlord.email || 'N/A'}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Phone</dt>
              <dd className="text-sm text-gray-900">
                {landlord.phone || 'N/A'}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Address</dt>
              <dd className="text-sm text-gray-900">
                {landlord.address || 'N/A'}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Properties</dt>
              <dd className="text-sm text-gray-900">
                {(landlord.properties ?? []).length}
              </dd>
            </div>
            {portalUser && (
              <>
                <div>
                  <dt className="text-sm font-medium text-gray-500">
                    Portal Account
                  </dt>
                  <dd className="text-sm text-gray-900">{portalUser.email}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">
                    Last Login
                  </dt>
                  <dd className="text-sm text-gray-900">
                    {portalUser.lastLoginAt
                      ? new Date(portalUser.lastLoginAt).toLocaleString()
                      : 'Never'}
                  </dd>
                </div>
              </>
            )}
          </dl>
        </div>

        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-4">Properties</h2>
          {(landlord.properties ?? []).length === 0 ? (
            <p className="text-gray-500">No properties assigned</p>
          ) : (
            <div className="space-y-3">
              {(landlord.properties ?? []).map((property) => (
                <div
                  key={property.id}
                  className="border-b pb-2 last:border-b-0"
                >
                  <h3 className="font-medium">{property.name}</h3>
                  <p className="text-sm text-gray-600">{property.address}</p>
                  <p className="text-xs text-gray-500 capitalize">
                    {property.form.toLowerCase()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}