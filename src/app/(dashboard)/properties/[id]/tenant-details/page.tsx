'use client';

import { WhatsAppSendButton } from '@/components/tenant/WhatsAppSendButton';
import { useEffect, useState, useCallback, useMemo, JSX } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion, Variants } from 'framer-motion';
import { Tenant, Invoice, InvoiceStatus, PaymentReport, PaymentPreview, CreatePaymentReportResponse, PaymentStatus, BillInvoice, PaymentPolicy, DemandLetter, DemandLetterStatus, CreatePaymentReportRequest, FreezeTenantRequest, UnfreezeTenantRequest, TenantFreezeHistoryResponse, FreezeSummary, User } from '@/types';
import { tenantsAPI, invoicesAPI, paymentsAPI, billInvoicesAPI, demandLettersAPI, authAPI } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/Switch';
import { toast } from 'sonner';
import { useWhatsApp } from '@/hooks/useWhatsApp';
import { generatePaymentReportPDF, generateBillInvoiceReportPDF, generateComprehensiveReportPDF } from '@/lib/pdfGenerator';
import { formatDateToOrdinal, getDaysRemaining } from '@/lib/dateUtils';
import { PermissionGuard } from '@/components/auth/PermissionGuard';
import { useGlobalPermissions } from '@/app/providers/PermissionsProvider';
import { PermissionCode } from '@/types';
import { AttachmentSection } from '@/components/tenant/AttachmentSection';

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

export default function TenantDetailPage() {
  const params = useParams();
  const router = useRouter();

  // Permission hooks - using the centralized permission system
  const {
    permissions,
    isAdmin,
    isManager,
    hasPermission,
    canAccessModule,
  } = useGlobalPermissions();

  // ==============================================
  // PAGE ACCESS PERMISSION CHECK
  // ==============================================
  const tenantDetailsAccessPermissions = useMemo(() => [
    PermissionCode.VIEW_TENANT_FINANCIALS,
    PermissionCode.VIEW_INVOICES,
    PermissionCode.VIEW_PAYMENT_REPORTS,
    PermissionCode.VIEW_BILL_INVOICES,
    PermissionCode.VIEW_DEMAND_LETTERS,
    PermissionCode.VIEW_OVERDUE_INVOICES,
    PermissionCode.RECORD_PAYMENTS,
    PermissionCode.CREATE_INVOICES,
    PermissionCode.CREATE_BILL_INVOICE,
    PermissionCode.DOWNLOAD_INVOICES,
    PermissionCode.CREATE_DEMAND_LETTER,
    PermissionCode.SEND_DEMAND_LETTERS,
    PermissionCode.AUTO_GENERATE_DEMAND_LETTER,
    PermissionCode.DOWNLOAD_DEMAND_LETTER,
  ], []);

  const canAccessTenantDetailsPage = useMemo(() => {
    if (isAdmin || isManager) return true;
    return tenantDetailsAccessPermissions.some(permission => hasPermission(permission));
  }, [isAdmin, isManager, hasPermission, tenantDetailsAccessPermissions]);

  // Redirect if user doesn't have permission
  useEffect(() => {
    if (!canAccessTenantDetailsPage) {
      router.push('/unauthorized');
    }
  }, [canAccessTenantDetailsPage, router]);

  // ==============================================
  // PERMISSION CHECKS FOR SPECIFIC FEATURES
  // ADMIN and MANAGER have full access
  // USER has limited access based on their permissions
  // Using centralized permission checks
  // ==============================================
  const canViewInvoices = isAdmin || isManager ||
    hasPermission(PermissionCode.VIEW_INVOICES) ||
    hasPermission(PermissionCode.CREATE_INVOICES) ||
    hasPermission(PermissionCode.DOWNLOAD_INVOICES);
  const canCreateInvoices = isAdmin || isManager || hasPermission(PermissionCode.CREATE_INVOICES);
  const canDeleteInvoices = isAdmin || isManager || hasPermission(PermissionCode.DELETE_INVOICES);
  const canDownloadInvoices = isAdmin || isManager || hasPermission(PermissionCode.DOWNLOAD_INVOICES);

  const canViewPayments = isAdmin || isManager ||
    hasPermission(PermissionCode.VIEW_PAYMENT_REPORTS) ||
    hasPermission(PermissionCode.RECORD_PAYMENTS);
  const canCreatePayments = isAdmin || isManager || hasPermission(PermissionCode.RECORD_PAYMENTS);
  const canDeletePayments = isAdmin || isManager || hasPermission(PermissionCode.DELETE_PAYMENT_RECORDS);

  // Aggregated payment report PDF — dedicated permission, NOT bound to view.
  const canDownloadPaymentReports =
    isAdmin || isManager || hasPermission(PermissionCode.DOWNLOAD_PAYMENT_REPORT);

  // Single payment receipt PDF — dedicated permission.
  const canDownloadPaymentReceipts =
    isAdmin || isManager || hasPermission(PermissionCode.DOWNLOAD_PAYMENT_RECEIPT);

  const canViewBillInvoices = isAdmin || isManager || hasPermission(PermissionCode.VIEW_BILL_INVOICES);
  const canDeleteBillInvoices = isAdmin || isManager || hasPermission(PermissionCode.DELETE_BILL_INVOICE);

  // Bill invoice PDF (single) — existing permission.
  const canDownloadBillInvoices =
    isAdmin || isManager || hasPermission(PermissionCode.DOWNLOAD_BILL_INVOICE);

  // Aggregated bill report PDF — new permission.
  const canDownloadBillReports =
    isAdmin || isManager || hasPermission(PermissionCode.DOWNLOAD_BILL_REPORT);

  const canCreateBillInvoices = isAdmin || isManager || hasPermission(PermissionCode.CREATE_BILL_INVOICE);

  const canViewDemandLetters = isAdmin || isManager ||
    hasPermission(PermissionCode.VIEW_DEMAND_LETTERS) ||
    hasPermission(PermissionCode.SEND_DEMAND_LETTERS) ||
    hasPermission(PermissionCode.AUTO_GENERATE_DEMAND_LETTER) ||
    hasPermission(PermissionCode.DOWNLOAD_DEMAND_LETTER);
  const canCreateDemandLetters = isAdmin || isManager ||
    hasPermission(PermissionCode.CREATE_DEMAND_LETTER) ||
    hasPermission(PermissionCode.AUTO_GENERATE_DEMAND_LETTER);

  const canViewOverdueInvoices = isAdmin || isManager || hasPermission(PermissionCode.VIEW_OVERDUE_INVOICES);

  // Aggregated comprehensive report PDF — new permission.
  // (Kept `canViewComprehensiveReport` as an alias so the rest of the file
  // doesn't need to change; remove the alias in a later cleanup.)
  const canDownloadComprehensiveReport =
    isAdmin || isManager || hasPermission(PermissionCode.DOWNLOAD_COMPREHENSIVE_REPORT);
  const canViewComprehensiveReport = canDownloadComprehensiveReport;

  // Also check module-level permissions from the centralized system
  const canAccessTenantsModule = canAccessModule('tenants');
  const canAccessInvoicesModule = canAccessModule('invoices');
  const canAccessPaymentsModule = canAccessModule('payments');
  const canAccessBillInvoicesModule = canAccessModule('billInvoices');
  const canAccessDemandLettersModule = canAccessModule('demandLetters');

  // State declarations
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [paymentReports, setPaymentReports] = useState<PaymentReport[]>([]);
  const [billInvoices, setBillInvoices] = useState<BillInvoice[]>([]);
  const [demandLetters, setDemandLetters] = useState<DemandLetter[]>([]);
  const [loading, setLoading] = useState(true);
  const [invoicesLoading, setInvoicesLoading] = useState(false);
  const [paymentReportsLoading, setPaymentReportsLoading] = useState(false);
  const [billInvoicesLoading, setBillInvoicesLoading] = useState(false);
  const [demandLettersLoading, setDemandLettersLoading] = useState(false);
  const [showInvoiceDialog, setShowInvoiceDialog] = useState(false);
  const [showInvoicesList, setShowInvoicesList] = useState(false);
  const [showPaymentReportsDialog, setShowPaymentReportsDialog] = useState(false);
  const [showCreatePaymentDialog, setShowCreatePaymentDialog] = useState(false);
  const [showBillInvoicesDialog, setShowBillInvoicesDialog] = useState(false);
  const [showPartialPaymentInvoiceDialog, setShowPartialPaymentInvoiceDialog] = useState(false);
  const [showDemandLetterDialog, setShowDemandLetterDialog] = useState(false);
  const [showDemandLettersListDialog, setShowDemandLettersListDialog] = useState(false);
  const [selectedPartialPayment, setSelectedPartialPayment] = useState<PaymentReport | null>(null);
  const [generatingPDF, setGeneratingPDF] = useState(false);
  const [generatingBillPDF, setGeneratingBillPDF] = useState(false);
  const [generatingComprehensivePDF, setGeneratingComprehensivePDF] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [creatingPayment, setCreatingPayment] = useState(false);
  const [generatingPartialInvoice, setGeneratingPartialInvoice] = useState(false);
  const [createMissingInvoices, setCreateMissingInvoices] = useState<boolean>(true);
  const [autoGenerateBalanceInvoice, setAutoGenerateBalanceInvoice] = useState<boolean>(true);
  const [updateExistingInvoices, setUpdateExistingInvoices] = useState<boolean>(true);
  const [generatingDemandLetter, setGeneratingDemandLetter] = useState(false);
  const [outstandingInvoices, setOutstandingInvoices] = useState<Invoice[]>([]);
  const [outstandingBillInvoices, setOutstandingBillInvoices] = useState<BillInvoice[]>([]);
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<string[]>([]);
  const [selectedBillInvoiceIds, setSelectedBillInvoiceIds] = useState<string[]>([]);
  const [loadingOutstanding, setLoadingOutstanding] = useState(false);
  const [showInvoiceSelection, setShowInvoiceSelection] = useState(true);
  const [overdueInvoices, setOverdueInvoices] = useState<Invoice[]>([]);
  const [showOverdueInvoicesDialog, setShowOverdueInvoicesDialog] = useState(false);
  const [deletingInvoiceId, setDeletingInvoiceId] = useState<string | null>(null);
  const [deletingBillInvoiceId, setDeletingBillInvoiceId] = useState<string | null>(null);
  const [paymentPreview, setPaymentPreview] = useState<PaymentPreview | null>(null);
  const [allocatedInvoices, setAllocatedInvoices] = useState<CreatePaymentReportResponse['invoices']>([]);
  const [overpaymentDetails, setOverpaymentDetails] = useState<CreatePaymentReportResponse['overpayment'] | null>(null);
  const [showPaymentAllocation, setShowPaymentAllocation] = useState(false);
  const [calculatingPreview, setCalculatingPreview] = useState(false);
  const [receiptsMap, setReceiptsMap] = useState<Map<string, PaymentReport>>(new Map());
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<string | null>(null);
  const [deletingPaymentReportId, setDeletingPaymentReportId] = useState<string | null>(null);

  // ==============================================
  // TENANT FREEZE STATE
  // ==============================================
  const [freezeDialogOpen, setFreezeDialogOpen] = useState(false);
  const [freezeAction, setFreezeAction] = useState<'freeze' | 'unfreeze'>('freeze');
  const [freezeStartDate, setFreezeStartDate] = useState('');
  const [freezeEndDate, setFreezeEndDate] = useState('');
  const [freezeReason, setFreezeReason] = useState('');
  const [unfreezeDate, setUnfreezeDate] = useState(new Date().toISOString().split('T')[0]);
  const [freezeSubmitting, setFreezeSubmitting] = useState(false);
  const [freezeHistory, setFreezeHistory] = useState<TenantFreezeHistoryResponse['data'] | null>(null);

  // Whether the tenant is currently frozen (rent accrual paused).
  const isTenantFrozen = useMemo(() => {
    if (!tenant) return false;
    // 1. Check root level (Prisma model field)
    if (typeof tenant.isFrozen === 'boolean') return tenant.isFrozen;
    // 2. Check statusInfo (from getTenant backend response)
    if (typeof (tenant as any).statusInfo?.isFrozen === 'boolean') {
      return (tenant as any).statusInfo.isFrozen;
    }
    // 3. Check lifecycle (from backend response)
    /* if (typeof tenant.lifecycle?.isFrozen === 'boolean') {
      return tenant.lifecycle.isFrozen;
    } */
    // 4. Fallback: Check freeze periods for any active/open freeze
    const periods = tenant.freezePeriods || [];
    const now = new Date();
    return periods.some(
      (p) => !p.endDate || new Date(p.endDate) >= now
    );
  }, [tenant]);

  // Freeze permission: only ADMIN or MANAGER can freeze/unfreeze.
  const canFreezeTenant = isAdmin || isManager;

  // While frozen, new invoices cannot be generated for this tenant.
  const canGenerateInvoiceForTenant = canCreateInvoices && !isTenantFrozen;

  // While frozen, payments may only be recorded against the balance the
  // tenant owed BEFORE the freeze started (arrears at freeze start).
  // - If there is no pre-freeze balance, payment recording is blocked.
  // - The amount entered is validated (and capped) against that balance.
  const preFreezeBalance = useMemo(() => {
    if (!isTenantFrozen) return 0;
    const summaries = freezeHistory?.freezeSummaries || tenant?.freezePeriods || [];
    // The current (open) freeze period is the most recent one
    const active: any = summaries[0];
    if (!active) return 0;
    const arrearsAtStart = typeof active.arrearsAtStart === 'number'
      ? active.arrearsAtStart
      : 0;
    if (arrearsAtStart > 0) return arrearsAtStart;
    // Fallback: current arrears minus anything collected during the freeze
    const currentArrears = freezeHistory?.currentArrears ?? 0;
    return Math.max(0, currentArrears - (active.collectedDuringFreeze || 0));
  }, [isTenantFrozen, freezeHistory, tenant]);

  const canRecordPaymentForTenant = canCreatePayments && (!isTenantFrozen || preFreezeBalance > 0);
  const effectivePaymentCap = isTenantFrozen ? preFreezeBalance : Infinity;

  const [invoiceForm, setInvoiceForm] = useState({
    dueDate: '',
    notes: '',
  });

  const [paymentForm, setPaymentForm] = useState({
    paymentPeriod: '',
    datePaid: new Date().toISOString().split('T')[0],
    amountPaid: '',
    notes: '',
    status: 'PAID' as PaymentStatus,
  });

  const [partialInvoiceForm, setPartialInvoiceForm] = useState({
    dueDate: '',
    notes: '',
  });

  const [demandLetterForm, setDemandLetterForm] = useState({
    demandPeriod: '',
    notes: '',
  });

  const tenantId = params.id as string;

  // ==============================================
  // TENANT FREEZE - DATA FETCHING
  // ==============================================
  // Fetch freeze history (incl. arrears impact) when the tenant is frozen so
  // payment recording can be capped at the pre-freeze balance.
  useEffect(() => {
    const fetchFreezeHistory = async () => {
      if (!tenantId || !canFreezeTenant) return;
      try {
        const response = await tenantsAPI.getFreezeHistory(tenantId);
        setFreezeHistory(response.data);
      } catch (error) {
        console.error('Error fetching freeze history:', error);
      }
    };
    fetchFreezeHistory();
  }, [tenantId, canFreezeTenant, isTenantFrozen]);

  // Fetch data based on permissions
  useEffect(() => {
    fetchTenant();
    if (canViewInvoices) {
      fetchInvoices();
    }
    if (canViewBillInvoices) {
      fetchBillInvoices();
    }
    if (canViewPayments) {
      fetchPaymentReports();
      fetchPaymentReportsWithReceipts();
    }
    if (canViewDemandLetters) {
      fetchDemandLetters();
    }
    if (canViewPayments) {
      fetchOutstandingInvoices();
    }
  }, [tenantId]);

  // Fetch payment preview when amount changes
  useEffect(() => {
    const fetchPreview = async () => {
      if (!tenantId || !paymentForm.amountPaid || parseFloat(paymentForm.amountPaid) <= 0) {
        setPaymentPreview(null);
        return;
      }
      try {
        setCalculatingPreview(true);
        const preview = await paymentsAPI.previewPayment(tenantId);
        setPaymentPreview(preview);
      } catch (error) {
        console.error('Error fetching payment preview:', error);
      } finally {
        setCalculatingPreview(false);
      }
    };
    const timeoutId = setTimeout(fetchPreview, 500);
    return () => clearTimeout(timeoutId);
  }, [paymentForm.amountPaid, tenantId]);

  useEffect(() => {
    if (showInvoiceDialog && tenant?.paymentSummary?.nextPayment?.dueDate) {
      const dueDate = new Date(tenant.paymentSummary.nextPayment.dueDate);
      const formattedDueDate = dueDate.toISOString().split('T')[0];
      setInvoiceForm(prev => ({
        ...prev,
        dueDate: formattedDueDate
      }));
    }
  }, [showInvoiceDialog, tenant?.paymentSummary?.nextPayment?.dueDate]);

  // Initialize payment period when dialog opens based on NEXT DUE DATE, falling back to current period
  useEffect(() => {
    if (showCreatePaymentDialog && tenant && !paymentForm.paymentPeriod) {
      let defaultPeriod = '';
      
      // 1. Priority: Use the next payment due date (prevents defaulting to current month if already paid)
      if (tenant.paymentSummary?.nextPayment?.dueDate) {
        defaultPeriod = getPeriodFromDate(tenant.paymentSummary.nextPayment.dueDate, tenant.paymentPolicy);
      } 
      // 2. Fallback: Current calendar period based on rent start
      else if (tenant.rentStart) {
        defaultPeriod = getCurrentPeriod(tenant.rentStart, tenant.paymentPolicy);
      }

      if (defaultPeriod) {
        setPaymentForm(prev => ({
          ...prev,
          paymentPeriod: defaultPeriod
        }));
      }
    }
  }, [showCreatePaymentDialog, tenant]);

  // Helper functions for payment period handling based on tenant's start date
  const getCurrentQuarter = (tenantStartDate?: string) => {
    const now = new Date();
    const startDate = tenantStartDate ? new Date(tenantStartDate) : now;
    // Calculate months from start date
    const monthsDiff = (now.getFullYear() - startDate.getFullYear()) * 12 +
      (now.getMonth() - startDate.getMonth());
    // Determine which quarter we're in based on months since start
    const quarterIndex = Math.floor(monthsDiff / 3);
    return {
      quarter: `Q${quarterIndex + 1}`,
      startMonth: startDate.getMonth(),
      startYear: startDate.getFullYear(),
      quarterIndex: quarterIndex
    };
  };

  const getQuarterMonths = (quarter: string, startDate?: Date) => {
    const baseDate = startDate || new Date();
    const quarterNum = parseInt(quarter.replace('Q', ''));
    const startMonth = baseDate.getMonth();
    const year = baseDate.getFullYear();
    // Calculate the actual start month for this quarter
    const quarterStartMonth = (startMonth + (quarterNum - 1) * 3) % 12;
    const quarterEndMonth = (startMonth + quarterNum * 3 - 1) % 12;
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    // Calculate year offset
    const yearOffset = Math.floor((startMonth + (quarterNum - 1) * 3) / 12);
    return {
      startMonth: monthNames[quarterStartMonth],
      endMonth: monthNames[quarterEndMonth],
      startYear: year + yearOffset,
      endYear: year + Math.floor((startMonth + quarterNum * 3 - 1) / 12),
      display: `${monthNames[quarterStartMonth]} - ${monthNames[quarterEndMonth]}`
    };
  };

  const getQuarterPeriods = (tenantStartDate: string, numQuarters: number = 8) => {
    const startDate = new Date(tenantStartDate);
    const periods = [];
    for (let i = 0; i < numQuarters; i++) {
      const quarterStart = new Date(startDate);
      quarterStart.setMonth(startDate.getMonth() + (i * 3));
      const quarterEnd = new Date(startDate);
      quarterEnd.setMonth(startDate.getMonth() + ((i + 1) * 3) - 1);
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      periods.push({
        quarter: `Q${i + 1}`,
        startMonth: monthNames[quarterStart.getMonth()],
        endMonth: monthNames[quarterEnd.getMonth()],
        startYear: quarterStart.getFullYear(),
        endYear: quarterEnd.getFullYear(),
        display: `${monthNames[quarterStart.getMonth()]} ${quarterStart.getFullYear()} - ${monthNames[quarterEnd.getMonth()]} ${quarterEnd.getFullYear()}`,
        startDate: quarterStart,
        endDate: quarterEnd,
        value: `${quarterStart.getFullYear()}-Q${i + 1}`
      });
    }
    return periods;
  };

  const getAnnualPeriods = (tenantStartDate: string, numYears: number = 5) => {
    const startDate = new Date(tenantStartDate);
    const periods = [];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    for (let i = 0; i < numYears; i++) {
      const yearStart = new Date(startDate);
      yearStart.setFullYear(startDate.getFullYear() + i);
      const yearEnd = new Date(startDate);
      yearEnd.setFullYear(startDate.getFullYear() + i + 1);
      yearEnd.setMonth(yearEnd.getMonth() - 1);
      periods.push({
        year: yearStart.getFullYear(),
        display: `${monthNames[yearStart.getMonth()]} ${yearStart.getFullYear()} - ${monthNames[yearEnd.getMonth()]} ${yearEnd.getFullYear()}`,
        startDate: yearStart,
        endDate: yearEnd,
        value: yearStart.getFullYear().toString()
      });
    }
    return periods;
  };

  const getCurrentPeriod = (tenantStartDate: string, paymentPolicy: string) => {
    const now = new Date();
    const startDate = new Date(tenantStartDate);
    if (paymentPolicy === 'MONTHLY') {
      return now.toISOString().slice(0, 7); // YYYY-MM
    } else if (paymentPolicy === 'QUARTERLY') {
      const monthsDiff = (now.getFullYear() - startDate.getFullYear()) * 12 +
        (now.getMonth() - startDate.getMonth());
      const quarterIndex = Math.floor(monthsDiff / 3);
      const yearOffset = Math.floor((startDate.getMonth() + quarterIndex * 3) / 12);
      const year = startDate.getFullYear() + yearOffset;
      return `${year}-Q${quarterIndex + 1}`;
    } else if (paymentPolicy === 'ANNUAL') {
      const yearsDiff = now.getFullYear() - startDate.getFullYear();
      // Check if we're past the anniversary date this year
      const currentYearAnniversary = new Date(now.getFullYear(), startDate.getMonth(), startDate.getDate());
      const yearOffset = now >= currentYearAnniversary ? 0 : 1;
      return (now.getFullYear() - yearOffset).toString();
    }
    return '';
  };
  //  ADD THIS NEW HELPER: Derive payment period from a specific date (e.g., next due date)
  const getPeriodFromDate = (dateStr: string, paymentPolicy: string) => {
    const date = new Date(dateStr);
    if (paymentPolicy === 'MONTHLY') {
      return date.toISOString().slice(0, 7); // YYYY-MM
    } else if (paymentPolicy === 'QUARTERLY') {
      const year = date.getFullYear();
      const month = date.getMonth();
      const quarter = Math.floor(month / 3) + 1;
      return `${year}-Q${quarter}`;
    } else if (paymentPolicy === 'ANNUAL') {
      return date.getFullYear().toString();
    }
    return '';
  };

  // ==============================================
  // TENANT FREEZE - ACTIONS
  // ==============================================
  const openFreezeDialog = (action: 'freeze' | 'unfreeze') => {
    setFreezeAction(action);
    setFreezeStartDate('');
    setFreezeEndDate('');
    setFreezeReason('');
    setUnfreezeDate(new Date().toISOString().split('T')[0]);
    setFreezeDialogOpen(true);
  };

  const handleFreezeSubmit = async () => {
    if (!tenant) return;
    try {
      setFreezeSubmitting(true);
      if (freezeAction === 'freeze') {
        const payload: FreezeTenantRequest = {};
        if (freezeStartDate) payload.freezeStartDate = freezeStartDate;
        if (freezeEndDate) payload.freezeEndDate = freezeEndDate;
        if (freezeReason.trim()) payload.reason = freezeReason.trim();
        const response = await tenantsAPI.freeze(tenantId, payload);
        toast.success(response.message || 'Tenant frozen successfully. Rent accrual paused.');
        setTenant(response.data.tenant);
      } else {
        const payload: UnfreezeTenantRequest = {};
        if (unfreezeDate) payload.unfreezeDate = unfreezeDate;
        if (freezeReason.trim()) payload.reason = freezeReason.trim();
        const response = await tenantsAPI.unfreeze(tenantId, payload);
        toast.success(response.message || 'Tenant unfrozen successfully. Rent accrual resumed.');
        setTenant(response.data.tenant);
      }
      setFreezeDialogOpen(false);
      // 🚨 CRITICAL FIX: Refetch the tenant to ensure all derived states
      // (like paymentSummary.status, lifecycle, and isFrozen) are perfectly in sync.
      await fetchTenant();
      fetchInvoices();
      fetchOutstandingInvoices();
      fetchPaymentReports(); // Refresh payment reports to update "FROZEN" status to "UP_TO_DATE"
    } catch (error: any) {
      console.error('Error toggling tenant freeze:', error);
      toast.error(error.message || 'Failed to update tenant freeze status');
    } finally {
      setFreezeSubmitting(false);
    }
  };

  // ==============================================
  // TENANT PORTAL ACCOUNT (ported from landlords/[id]/page.tsx)
  // RESTRICTED: ADMIN / MANAGER ONLY
  // ==============================================
  const canInvite = isAdmin || isManager;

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
        'TENANT',
        tenantRecordId
      );
      setPortalUser(user ?? null);
    } catch (err) {
      // Non-fatal: page still works, just no portal buttons state
      console.error('Failed to resolve tenant portal user:', err);
      setPortalUser(null);
    }
  }, []);

  const clearPortalFeedback = () => {
    setPortalActionError(null);
    setInviteResult(null);
  };

  const surfacePortalError = (err: any, fallback: string) => {
    setPortalActionError(
      err?.response?.data?.message || err?.message || fallback
    );
  };

  const handleInvite = async () => {
    if (!canInvite) return;
    if (!tenant?.email) {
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
        role: 'TENANT',
        profileId: tenantId,
        email: tenant.email,
        name: tenant.fullName,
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
    if (!canInvite) return;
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
    if (!canInvite) return;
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
    if (!canInvite) return;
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

  const fetchTenant = async () => {
    try {
      const data = await tenantsAPI.getById(tenantId);
      setTenant(data);
      // 🔒 Portal account data is restricted to ADMIN / MANAGER.
      // Other roles must not fetch (or see) it at all.
      if (canInvite) {
        await loadPortalUser(tenantId);
      }
    } catch (error) {
      console.error('Error fetching tenant:', error);
      toast.error('Failed to load tenant details');
    } finally {
      setLoading(false);
    }
  };

  const fetchInvoices = async () => {
    if (!canViewInvoices) return;
    try {
      setInvoicesLoading(true);
      const response = await invoicesAPI.getInvoicesByTenant(tenantId, {
        page: 1,
        limit: 1000,
      });
      setInvoices(response.data || []);
    } catch (error) {
      console.error('Error fetching invoices:', error);
      toast.error('Failed to load invoices');
    } finally {
      setInvoicesLoading(false);
    }
  };

  const fetchPaymentReports = async () => {
    if (!canViewPayments) return;
    try {
      setPaymentReportsLoading(true);
      const reports = await paymentsAPI.getPaymentsByTenant(tenantId);
      if (Array.isArray(reports)) {
        setPaymentReports(reports);
      } else {
        console.warn('Unexpected response from payments API:', reports);
        setPaymentReports([]);
      }
    } catch (error) {
      console.error('Error fetching payment reports:', error);
      toast.error('Failed to load payment reports');
      setPaymentReports([]);
    } finally {
      setPaymentReportsLoading(false);
    }
  };

  const fetchBillInvoices = async () => {
    if (!canViewBillInvoices) return;
    try {
      setBillInvoicesLoading(true);
      const response = await billInvoicesAPI.getByTenant(tenantId, {
        page: 1,
        limit: 1000,
      });
      setBillInvoices(response.data || []);
    } catch (error) {
      console.error('Error fetching bill invoices:', error);
    } finally {
      setBillInvoicesLoading(false);
    }
  };

  const fetchDemandLetters = async () => {
    if (!canViewDemandLetters) return;
    try {
      setDemandLettersLoading(true);
      const response = await demandLettersAPI.getAll({ tenantId });
      setDemandLetters(response.data || []);
    } catch (error) {
      console.error('Error fetching demand letters:', error);
      toast.error('Failed to load demand letters');
    } finally {
      setDemandLettersLoading(false);
    }
  };

  const fetchOverdueInvoices = async () => {
    try {
      const response = await demandLettersAPI.getOverdueInvoices(tenantId);
      return response?.invoices || [];
    } catch (error) {
      console.error('Error fetching overdue invoices:', error);
      toast.error('Failed to load overdue invoices');
      return [];
    }
  };

  const handleViewOverdueInvoices = async () => {
    if (!canViewOverdueInvoices) {
      toast.error('You do not have permission to view overdue invoices');
      return;
    }
    try {
      setLoadingOutstanding(true);
      const overdue = await fetchOverdueInvoices();
      setOverdueInvoices(overdue);
      if (overdue.length === 0) {
        toast.info('No overdue invoices found for this tenant');
      } else {
        setShowOverdueInvoicesDialog(true);
        toast.success(`Found ${overdue.length} overdue invoice(s)`);
      }
    } catch (error) {
      console.error('Error fetching overdue invoices:', error);
      toast.error('Failed to load overdue invoices');
    } finally {
      setLoadingOutstanding(false);
    }
  };

  const fetchOutstandingInvoices = async () => {
    if (!tenantId || !canViewPayments) return;
    try {
      setLoadingOutstanding(true);
      const data = await paymentsAPI.getOutstandingInvoices(tenantId, true);
      setOutstandingInvoices(data.rentInvoices || []);
    } catch (error) {
      console.error('Error fetching outstanding invoices:', error);
      toast.error('Failed to load outstanding invoices');
    } finally {
      setLoadingOutstanding(false);
    }
  };

  const calculatePaymentAmounts = () => {
    if (paymentPreview) {
      return {
        rent: paymentPreview.rent.amount,
        serviceCharge: paymentPreview.serviceCharge.inclusiveAmount || paymentPreview.serviceCharge.amount,
        vat: paymentPreview.vat.total,
        totalDue: paymentPreview.totalDue,
        monthlyEquivalent: paymentPreview.monthlyEquivalent
      };
    }
    if (!tenant) return { rent: 0, serviceCharge: 0, vat: 0, totalDue: 0, monthlyEquivalent: 0 };
    const monthlyRent = tenant.rent;
    let monthlyServiceCharge = 0;
    if (tenant.serviceCharge) {
      switch (tenant.serviceCharge.type) {
        case 'FIXED':
          monthlyServiceCharge = tenant.serviceCharge.fixedAmount || 0;
          break;
        case 'PERCENTAGE':
          monthlyServiceCharge = (monthlyRent * (tenant.serviceCharge.percentage || 0)) / 100;
          break;
        case 'PER_SQ_FT':
          monthlyServiceCharge = (tenant.unit?.sizeSqFt || 0) * (tenant.serviceCharge.perSqFtRate || 0);
          break;
      }
    }
    const monthlySubtotal = monthlyRent + monthlyServiceCharge;
    let monthlyVat = 0;
    if (tenant.vatType === 'INCLUSIVE' && tenant.vatRate) {
      monthlyVat = monthlySubtotal - (monthlySubtotal / (1 + tenant.vatRate / 100));
    } else if (tenant.vatType === 'EXCLUSIVE' && tenant.vatRate) {
      monthlyVat = (monthlySubtotal * tenant.vatRate) / 100;
    }
    const monthlyTotalDue = tenant.vatType === 'INCLUSIVE' ? monthlySubtotal : monthlySubtotal + monthlyVat;
    let multiplier = 1;
    switch (tenant.paymentPolicy) {
      case 'MONTHLY': multiplier = 1; break;
      case 'QUARTERLY': multiplier = 3; break;
      case 'ANNUAL': multiplier = 12; break;
    }
    const periodRent = monthlyRent * multiplier;
    const periodServiceCharge = monthlyServiceCharge * multiplier;
    const periodVat = monthlyVat * multiplier;
    const periodTotalDue = monthlyTotalDue * multiplier;
    return {
      rent: periodRent,
      serviceCharge: periodServiceCharge,
      vat: periodVat,
      totalDue: periodTotalDue,
      monthlyEquivalent: monthlyTotalDue
    };
  };

  const calculateSelectedBalance = () => {
    const rentBalance = outstandingInvoices
      .filter(inv => selectedInvoiceIds.includes(inv.id))
      .reduce((sum, inv) => sum + inv.balance, 0);
    const billBalance = outstandingBillInvoices
      .filter(bi => selectedBillInvoiceIds.includes(bi.id))
      .reduce((sum, bi) => sum + bi.balance, 0);
    return { rentBalance, billBalance, total: rentBalance + billBalance };
  };

  const calculatePaymentStatus = (): { status: PaymentStatus; details: string } => {
    const amountPaid = parseFloat(paymentForm.amountPaid) || 0;
    const selectedBalance = calculateSelectedBalance().total;
    const monthlyTotal = totalDue;
    if (amountPaid === 0) {
      return { status: 'UNPAID', details: 'No payment amount entered' };
    }
    if (amountPaid > selectedBalance && selectedBalance > 0) {
      const excess = amountPaid - selectedBalance;
      return {
        status: 'PAID',
        details: `Full payment + Ksh ${excess.toLocaleString()} overpayment/excess`
      };
    }
    if (amountPaid >= monthlyTotal) {
      return {
        status: 'PAID',
        details: amountPaid > monthlyTotal
          ? `Full payment with Ksh ${(amountPaid - monthlyTotal).toLocaleString()} excess`
          : 'Full payment'
      };
    }
    if (amountPaid > 0 && amountPaid < monthlyTotal) {
      const percentage = ((amountPaid / monthlyTotal) * 100).toFixed(1);
      return {
        status: 'PARTIAL',
        details: `Partial payment (${percentage}% of monthly due)`
      };
    }
    return { status: 'UNPAID', details: 'Payment amount insufficient' };
  };

  const handleCreatePayment = async () => {
    if (!paymentForm.paymentPeriod || !paymentForm.amountPaid) {
      toast.error('Please fill in the payment period and amount');
      return;
    }
    const amountPaid = parseFloat(paymentForm.amountPaid);
    if (isNaN(amountPaid) || amountPaid <= 0) {
      toast.error('Please enter a valid payment amount');
      return;
    }
    if (!canCreatePayments) {
      toast.error('You do not have permission to record payments');
      return;
    }
    // Frozen tenant: payments are only allowed against the pre-freeze balance
    if (isTenantFrozen) {
      if (preFreezeBalance <= 0) {
        toast.error('This tenant is currently frozen. No payments can be recorded until the tenant is unfrozen.');
        return;
      }
      if (amountPaid > preFreezeBalance) {
        toast.error(
          `This tenant is currently frozen. Payments are limited to the pre-freeze balance of Ksh ${preFreezeBalance.toLocaleString()}.`
        );
        return;
      }
    }
    try {
      setCreatingPayment(true);
      const paymentData: CreatePaymentReportRequest = {
        tenantId: tenantId!,
        amountPaid,
        notes: paymentForm.notes || undefined,
        paymentPeriod: paymentForm.paymentPeriod,
        invoiceIds: selectedInvoiceIds,
        createMissingInvoices,
        updateExistingInvoices,
        handleOverpayment: true
      };
      const response = await paymentsAPI.createPaymentReport(paymentData);
      setAllocatedInvoices(response.invoices);
      setOverpaymentDetails(response.overpayment || null);
      setShowPaymentAllocation(true);
      let successMessage = `Payment of Ksh ${amountPaid.toLocaleString()} recorded successfully!`;
      if (response.overpayment?.totalOverpayment) {
        successMessage += ` (Overpayment: Ksh ${response.overpayment.totalOverpayment.toLocaleString()})`;
      }
      if (response.commission) {
        successMessage += ` Commission: Ksh ${response.commission.commissionAmount.toLocaleString()}`;
      }
      toast.success(successMessage);
      setPaymentForm({
        paymentPeriod: '',
        datePaid: new Date().toISOString().split('T')[0],
        amountPaid: '',
        notes: '',
        status: 'PAID',
      });
      setSelectedInvoiceIds([]);
      setSelectedBillInvoiceIds([]);
      setShowInvoiceSelection(true);
      setCreateMissingInvoices(true);
      setAutoGenerateBalanceInvoice(true);
      setUpdateExistingInvoices(true);
      setPaymentPreview(null);
      fetchPaymentReports();
      fetchInvoices();
      fetchOutstandingInvoices();
      fetchPaymentReportsWithReceipts();
    } catch (error: any) {
      console.error('Error creating payment report:', error);
      toast.error(error.message || 'Failed to create payment report');
    } finally {
      setCreatingPayment(false);
    }
  };

  const handleGenerateInvoice = async () => {
    if (!invoiceForm.dueDate) {
      toast.error('Please select a due date');
      return;
    }
    if (!tenant) {
      toast.error('Tenant information not available');
      return;
    }
    if (!canCreateInvoices) {
      toast.error('You do not have permission to generate invoices');
      return;
    }
    // Frozen tenant: rent accrual is paused, so no new invoices may be generated
    if (isTenantFrozen) {
      toast.error(
        'This tenant is currently frozen. Rent accrual is paused and no new invoices can be generated until the tenant is unfrozen.'
      );
      return;
    }
    try {
      setGenerating(true);
      toast.loading(`Generating ${tenant.paymentPolicy} invoice...`);
      await invoicesAPI.generateInvoice({
        tenantId,
        dueDate: invoiceForm.dueDate,
        notes: invoiceForm.notes || `${tenant.paymentPolicy} rent invoice for ${tenant.fullName}`,
      });
      toast.dismiss();
      toast.success(`${tenant.paymentPolicy} invoice generated successfully!`);
      setShowInvoiceDialog(false);
      setInvoiceForm({ dueDate: '', notes: '' });
      fetchInvoices();
      fetchOutstandingInvoices();
    } catch (error) {
      console.error('Error generating invoice:', error);
      toast.dismiss();
      toast.error('Failed to generate invoice');
    } finally {
      setGenerating(false);
    }
  };

  const handleGeneratePartialPaymentInvoice = async () => {
    if (!selectedPartialPayment) {
      toast.error('No payment selected');
      return;
    }
    if (!partialInvoiceForm.dueDate) {
      toast.error('Please select a due date');
      return;
    }
    if (!tenant) {
      toast.error('Tenant information not available');
      return;
    }
    if (!canCreateInvoices) {
      toast.error('You do not have permission to generate invoices');
      return;
    }
    // Frozen tenant: rent accrual is paused, so no new balance invoices
    if (isTenantFrozen) {
      toast.error(
        'This tenant is currently frozen. Rent accrual is paused and no new invoices can be generated until the tenant is unfrozen.'
      );
      return;
    }
    try {
      setGeneratingPartialInvoice(true);
      toast.loading(`Generating ${tenant.paymentPolicy} balance invoice...`);
      await invoicesAPI.generateFromPartialPayment({
        paymentReportId: selectedPartialPayment.id,
        dueDate: partialInvoiceForm.dueDate,
        notes: partialInvoiceForm.notes || `Balance invoice for ${selectedPartialPayment.paymentPeriod} (${tenant.paymentPolicy})`,
      });
      toast.dismiss();
      toast.success(`${tenant.paymentPolicy} balance invoice generated successfully!`);
      setShowPartialPaymentInvoiceDialog(false);
      setPartialInvoiceForm({ dueDate: '', notes: '' });
      setSelectedPartialPayment(null);
      fetchInvoices();
      fetchPaymentReports();
      fetchOutstandingInvoices();
    } catch (error: any) {
      console.error('Error generating partial payment invoice:', error);
      toast.dismiss();
      toast.error(error.message || 'Failed to generate balance invoice');
    } finally {
      setGeneratingPartialInvoice(false);
    }
  };

  const handleDeletePaymentReport = async (paymentReportId: string, paymentPeriod: string) => {
    if (!canDeletePayments) {
      toast.error('You do not have permission to delete payment reports');
      return;
    }
    if (!confirm(`Are you sure you want to delete payment report for ${paymentPeriod}?\n\nThis will:\n• Delete the payment record\n• Delete associated receipt\n• Unlink or delete related invoices\n• Delete associated income record\n\nThis action cannot be undone!`)) {
      return;
    }
    try {
      setDeletingPaymentReportId(paymentReportId);
      const result = await paymentsAPI.deletePaymentReport(paymentReportId, {
        deleteLinkedInvoices: true,
        deleteBillInvoices: false,
        deleteIncome: true,
        force: false
      });
      toast.success(`Payment report for ${paymentPeriod} deleted successfully!`);
      let details = [];
      if (result.data.deletedReceipt) details.push('receipt deleted');
      if (result.data.deletedInvoices.length > 0) details.push(`${result.data.deletedInvoices.length} invoice(s) deleted`);
      if (result.data.deletedIncome) details.push('income record deleted');
      if (result.data.unlinkCount > 0) details.push(`${result.data.unlinkCount} records unlinked`);
      if (details.length > 0) {
        toast.info(`Cleanup: ${details.join(', ')}`);
      }
      fetchPaymentReports();
      fetchInvoices();
      fetchOutstandingInvoices();
    } catch (error: any) {
      console.error('Error deleting payment report:', error);
      if (error.message?.includes('90 days')) {
        toast.error(error.message);
      } else if (error.message?.includes('foreign key')) {
        toast.error('Cannot delete: Related records exist. Try unlinking first.');
      } else {
        toast.error(error.message || 'Failed to delete payment report');
      }
    } finally {
      setDeletingPaymentReportId(null);
    }
  };

  const handleGenerateDemandLetter = async () => {
    if (!tenant) {
      toast.error('Tenant information not available');
      return;
    }
    if (!canCreateDemandLetters) {
      toast.error('You do not have permission to generate demand letters');
      return;
    }
    try {
      setGeneratingDemandLetter(true);
      toast.loading('Generating demand letter...');
      const demandLetter = await demandLettersAPI.autoGenerate(tenantId);
      toast.dismiss();
      toast.success(`Demand letter ${demandLetter.letterNumber} generated successfully!`);
      setShowDemandLetterDialog(false);
      setDemandLetterForm({ demandPeriod: '', notes: '' });
      fetchDemandLetters();
      if (demandLetter.documentUrl) {
        await demandLettersAPI.downloadPDF(demandLetter.id);
      }
    } catch (error: any) {
      console.error('Error generating demand letter:', error);
      toast.dismiss();
      toast.error(error.message || 'Failed to generate demand letter');
    } finally {
      setGeneratingDemandLetter(false);
    }
  };

  const handleDownloadDemandLetter = async (demandLetterId: string) => {
    try {
      const blob = await demandLettersAPI.downloadPDF(demandLetterId);
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank');
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      toast.success('Demand letter download started');
    } catch (error) {
      console.error('Error downloading demand letter:', error);
      toast.error('Failed to download demand letter');
    }
  };

  const openPartialPaymentInvoiceDialog = (payment: PaymentReport) => {
    setSelectedPartialPayment(payment);
    setPartialInvoiceForm({
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      notes: `Balance invoice for ${payment.paymentPeriod}`,
    });
    setShowPartialPaymentInvoiceDialog(true);
  };

  const handleDownloadInvoice = async (invoiceId: string, invoiceNumber: string) => {
    if (!canDownloadInvoices) {
      toast.error('You do not have permission to download invoices');
      return;
    }
    try {
      const blob = await invoicesAPI.downloadInvoice(invoiceId);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${invoiceNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('Invoice downloaded successfully');
    } catch (error) {
      console.error('Error downloading invoice:', error);
      toast.error('Failed to download invoice');
    }
  };

  const { downloadAllPaymentReports } = useWhatsApp();

  const handleDownloadPaymentReport = async () => {
    if (!tenant) return;
    if (!canDownloadPaymentReports) {
      toast.error('You do not have permission to download payment reports');
      return;
    }
    try {
      setGeneratingPDF(true);
      toast.loading('Generating payment report PDF...');
      const result = await downloadAllPaymentReports(tenant.id, tenant.fullName);
      toast.dismiss();
      if (result.success) {
        toast.success('Payment report downloaded successfully!');
      } else {
        toast.error(result.message || 'Failed to download payment report');
      }
    } catch (error) {
      console.error('Error downloading payment report:', error);
      toast.dismiss();
      toast.error('Failed to download payment report');
    } finally {
      setGeneratingPDF(false);
    }
  };

  const handleDownloadBillPaymentReport = async () => {
    if (!tenant) return;
    if (!canDownloadBillReports) {
      toast.error('You do not have permission to download bill reports');
      return;
    }
    try {
      setGeneratingBillPDF(true);
      toast.loading('Generating bill payment report PDF...');
      await generateBillInvoiceReportPDF(tenant, billInvoices);
      toast.dismiss();
      toast.success('Bill payment report downloaded successfully!');
    } catch (error) {
      console.error('Error generating bill payment report:', error);
      toast.dismiss();
      toast.error('Failed to generate bill payment report');
    } finally {
      setGeneratingBillPDF(false);
    }
  };

  const handleDownloadComprehensiveReport = async () => {
    if (!tenant) return;
    if (!canViewComprehensiveReport) {
      toast.error('You do not have permission to download comprehensive reports');
      return;
    }
    
    try {
      setGeneratingComprehensivePDF(true);
      toast.loading('Generating comprehensive report PDF...');
      
      // FIX: Pass a high limit to ensure ALL invoices (including older UNPAID ones) are fetched
      const invoicesResponse = await invoicesAPI.getInvoicesByTenant(tenantId, { limit: 1000 });
      
      await generateComprehensiveReportPDF(
        tenant,
        paymentReports,
        billInvoices,
        invoicesResponse.data // This correctly resolves to the array of invoices
      );
      
      toast.dismiss();
      toast.success('Comprehensive report downloaded successfully!');
    } catch (error) {
      console.error('Error generating comprehensive report:', error);
      toast.dismiss();
      toast.error('Failed to generate comprehensive report');
    } finally {
      setGeneratingComprehensivePDF(false);
    }
  };

  const getStatusColor = (status: InvoiceStatus) => {
    switch (status) {
      case 'PAID':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'PARTIAL':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'UNPAID':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'OVERDUE':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'CANCELLED':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getPaymentStatusColor = (status: string) => {
    switch (status) {
      case 'PAID':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'PARTIAL':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getDemandLetterStatusColor = (status: DemandLetterStatus) => {
    switch (status) {
      case 'DRAFT':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      case 'GENERATED':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'SENT':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'ACKNOWLEDGED':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'SETTLED':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'ESCALATED':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getPaymentPolicyColor = (policy: PaymentPolicy) => {
    switch (policy) {
      case 'MONTHLY':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'QUARTERLY':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'ANNUAL':
        return 'bg-indigo-100 text-indigo-800 border-indigo-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const fetchPaymentReportsWithReceipts = async () => {
    try {
      const reports = await paymentsAPI.getPaymentsByTenant(tenantId);
      if (Array.isArray(reports)) {
        const newReceiptsMap = new Map<string, PaymentReport>();
        reports.forEach(report => {
          if (report.receiptUrl || report.receiptNumber) {
            report.invoices?.forEach(invoice => {
              newReceiptsMap.set(invoice.id, report);
            });
          }
        });
        setReceiptsMap(newReceiptsMap);
      }
    } catch (error) {
      console.error('Error fetching payment reports with receipts:', error);
    }
  };

  const handleDeleteInvoice = async (invoiceId: string, invoiceNumber: string) => {
    if (!canDeleteInvoices) {
      toast.error('You do not have permission to delete invoices');
      return;
    }
    if (!confirm(`Are you sure you want to delete invoice ${invoiceNumber}? This action cannot be undone.`)) {
      return;
    }
    try {
      setDeletingInvoiceId(invoiceId);
      await invoicesAPI.deleteInvoice(invoiceId);
      toast.success(`Invoice ${invoiceNumber} deleted successfully!`);
      setInvoices(prevInvoices => prevInvoices.filter(invoice => invoice.id !== invoiceId));
      fetchOutstandingInvoices();
    } catch (error) {
      console.error('Error deleting invoice:', error);
      toast.error('Failed to delete invoice');
    } finally {
      setDeletingInvoiceId(null);
    }
  };

  const handleDeleteBillInvoice = async (billInvoiceId: string, invoiceNumber: string) => {
    if (!canDeleteBillInvoices) {
      toast.error('You do not have permission to delete bill invoices');
      return;
    }
    if (!confirm(`Are you sure you want to delete bill invoice ${invoiceNumber}? This action cannot be undone.`)) {
      return;
    }
    try {
      setDeletingBillInvoiceId(billInvoiceId);
      await billInvoicesAPI.deleteBillInvoice(billInvoiceId);
      toast.success(`Bill invoice ${invoiceNumber} deleted successfully!`);
      setBillInvoices(prevInvoices => prevInvoices.filter(invoice => invoice.id !== billInvoiceId));
    } catch (error) {
      console.error('Error deleting bill invoice:', error);
      toast.error('Failed to delete bill invoice');
    } finally {
      setDeletingBillInvoiceId(null);
    }
  };

  const handleDownloadReceipt = async (paymentReportId: string, receiptNumber?: string) => {
    if (!canDownloadPaymentReceipts) {
      toast.error('You do not have permission to download payment receipts');
      return;
    }
    try {
      setDownloadingReceiptId(paymentReportId);
      const blob = await paymentsAPI.downloadReceipt(paymentReportId);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${receiptNumber || 'receipt'}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('Receipt downloaded successfully');
    } catch (error) {
      console.error('Error downloading receipt:', error);
      toast.error('Failed to download receipt');
    } finally {
      setDownloadingReceiptId(null);
    }
  };

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
      },
    },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        type: 'spring' as const,
        stiffness: 100,
        damping: 12,
      },
    },
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
          className="text-center"
        >
          <div className="relative w-16 h-16 mx-auto mb-4">
            <motion.div
              className="absolute inset-0 border-4 border-primary/20 rounded-full"
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            />
            <motion.div
              className="absolute inset-0 border-4 border-t-primary border-r-transparent border-b-transparent border-l-transparent rounded-full"
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            />
          </div>
          <p className="text-lg font-medium text-gray-800">Loading tenant details...</p>
        </motion.div>
      </div>
    );
  }

  if (!tenant) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center justify-center min-h-[60vh] text-center"
      >
        <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mb-4">
          <svg className="w-10 h-10 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-heading-color mb-2">Tenant Not Found</h2>
        <p className="text-gray-800 mb-6">The tenant you're looking for doesn't exist.</p>
        <Button onClick={() => router.back()}>Go Back</Button>
      </motion.div>
    );
  }

  const showPortalInvite = canInvite && portalState === 'NOT_INVITED';
  const showPortalResend = canInvite && portalState === 'PENDING_INVITATION';
  const showPortalSuspend = canInvite && portalState === 'ACTIVE';
  const showPortalReactivate = canInvite && portalState === 'SUSPENDED';

  const { rent, serviceCharge, vat, totalDue, monthlyEquivalent } = calculatePaymentAmounts();
  const partialPaymentsCount = paymentReports.filter(p => p.status === 'PARTIAL' && p.arrears > 0).length;

  // ==============================================
  // ACTION BUTTONS CONFIGURATION
  // ==============================================
  interface ActionButtonConfig {
    id: string;
    label: string;
    icon: JSX.Element;
    onClick: () => void;
    variant: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success' | 'warning' | 'info';
    permission: boolean;
    badge?: number;
    badgeColor?: string;
    description?: string;
    group?: 'invoices' | 'payments' | 'bills' | 'demand' | 'reports';
  }

  const actionButtons: ActionButtonConfig[] = [
    // Invoices Group
    {
      id: 'generate-invoice',
      label: 'Generate Invoice',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
      ),
      onClick: () => {
        if (isTenantFrozen) {
          toast.error(
            'This tenant is currently frozen. Rent accrual is paused and no new invoices can be generated until the tenant is unfrozen.'
          );
          return;
        }
        setShowInvoiceDialog(true);
      },
      variant: 'primary',
      permission: canGenerateInvoiceForTenant,
      description: isTenantFrozen ? 'Blocked: tenant is frozen' : 'Create new invoice',
      group: 'invoices'
    },
    {
      id: 'view-invoices',
      label: 'View Invoices',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
      onClick: () => setShowInvoicesList(true),
      variant: 'outline',
      permission: isAdmin || isManager || permissions.invoices.canView,
      badge: invoices.length,
      badgeColor: 'blue',
      description: `View all ${invoices.length} invoices`,
      group: 'invoices'
    },
    // Payments Group
    {
      id: 'record-payment',
      label: 'Record Payment',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
      ),
      onClick: () => {
        if (isTenantFrozen && preFreezeBalance <= 0) {
          toast.error(
            'This tenant is currently frozen and has no pre-freeze balance owed. No payments can be recorded until the tenant is unfrozen.'
          );
          return;
        }
        setShowCreatePaymentDialog(true);
      },
      variant: 'success',
      permission: canRecordPaymentForTenant,
      description: isTenantFrozen
        ? `Frozen: payments limited to pre-freeze balance (Ksh ${preFreezeBalance.toLocaleString()})`
        : 'Record new payment',
      group: 'payments'
    },
    {
      id: 'payment-reports',
      label: 'Payment Reports',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
        </svg>
      ),
      onClick: () => setShowPaymentReportsDialog(true),
      variant: 'info',
      permission: isAdmin || isManager || permissions.payments.canView,
      badge: paymentReports.length,
      badgeColor: 'green',
      description: partialPaymentsCount > 0
        ? `${partialPaymentsCount} partial payments`
        : `View all ${paymentReports.length} reports`,
      group: 'payments'
    },
    // Bills Group
    {
      id: 'bill-invoices',
      label: 'Bill Invoices',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
      onClick: () => setShowBillInvoicesDialog(true),
      variant: 'warning',
      permission: isAdmin || isManager || permissions.billInvoices.canView,
      badge: billInvoices.length,
      badgeColor: 'purple',
      description: `View all ${billInvoices.length} bill invoices`,
      group: 'bills'
    },
    {
      id: 'my-bills',
      label: 'My Bills',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
        </svg>
      ),
      onClick: () => router.push(`/properties/${params.id}/tenant-details/bills`),
      variant: 'secondary',
      permission: true, // Available to all logged in users
      description: 'View your bills',
      group: 'bills'
    },
    // Demand Letters Group
    {
      id: 'demand-letter',
      label: 'Demand Letter',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      ),
      onClick: () => setShowDemandLetterDialog(true),
      variant: 'danger',
      permission: isAdmin || isManager || permissions.demandLetters.canCreate,
      description: 'Generate demand letter',
      group: 'demand'
    },
    {
      id: 'view-demand-letters',
      label: 'View Demand Letters',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
      onClick: () => setShowDemandLettersListDialog(true),
      variant: 'outline',
      permission: isAdmin || isManager || permissions.demandLetters.canView,
      badge: demandLetters.length,
      badgeColor: 'orange',
      description: `View all ${demandLetters.length} demand letters`,
      group: 'demand'
    },
  ];

  // Filter buttons based on permissions
  const visibleButtons = actionButtons.filter(btn => btn.permission);

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      className="space-y-8 p-6 md:p-8"
    >
      {/* Back Button */}
      <motion.div variants={itemVariants}>
        <Button
          onClick={() => router.back()}
          className="group px-6 py-3 bg-gray-100 text-black hover:bg-gray-200 transition-all duration-300 shadow-sm hover:shadow-md rounded-lg"
        >
          <motion.span className="flex items-center gap-2" whileHover={{ x: -2 }}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back
          </motion.span>
        </Button>
      </motion.div>

      {/* Header Section */}
      <motion.div
        variants={itemVariants}
        className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6 pb-6 border-b-2 border-gray-100"
      >
        <div className="flex items-center gap-4">
          <motion.div
            whileHover={{ scale: 1.05, rotate: 5 }}
            className="w-16 h-16 bg-linear-to-br from-purple-100 to-purple-200 rounded-xl flex items-center justify-center shrink-0"
          >
            <svg className="w-8 h-8 text-purple-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </motion.div>
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-heading-color">{tenant.fullName}</h1>
            <div className="flex items-center gap-3 mt-2">
              <p className="text-gray-900 flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                </svg>
                ID: {tenant.id}
              </p>
              <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${getPaymentPolicyColor(tenant.paymentPolicy)}`}>
                {tenant.paymentPolicy}
              </span>
            </div>
          </div>
        </div>

        {/* ============================================ */}
        {/* IMPROVED ACTION BUTTONS SECTION */}
        {/* ============================================ */}
        <div className="w-full lg:w-auto">
          {/* Desktop: Grid layout with cards */}
          <div className="hidden lg:grid lg:grid-cols-4 gap-3">
            {visibleButtons.slice(0, 8).map((btn) => (
              <motion.button
                key={btn.id}
                whileHover={{ y: -2, scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={btn.onClick}
                className={`
                  group relative flex flex-col items-center justify-center p-4 rounded-xl 
                  transition-all duration-300 border-2 shadow-sm hover:shadow-lg
                  ${btn.variant === 'primary' && 'bg-primary border-primary hover:bg-primary/90 text-white'}
                  ${btn.variant === 'secondary' && 'bg-gray-100 border-gray-200 hover:bg-gray-200 text-gray-800'}
                  ${btn.variant === 'outline' && 'bg-white border-gray-300 hover:border-primary hover:bg-primary/5 text-gray-700'}
                  ${btn.variant === 'success' && 'bg-green-600 border-green-600 hover:bg-green-700 text-white'}
                  ${btn.variant === 'info' && 'bg-blue-600 border-blue-600 hover:bg-blue-700 text-white'}
                  ${btn.variant === 'warning' && 'bg-amber-600 border-amber-600 hover:bg-amber-700 text-white'}
                  ${btn.variant === 'danger' && 'bg-red-600 border-red-600 hover:bg-red-700 text-white'}
                `}
              >
                {/* Icon with background circle */}
                <div className={`
                  flex items-center justify-center w-10 h-10 rounded-full mb-2
                  ${btn.variant === 'primary' && 'bg-white/20 text-white'}
                  ${btn.variant === 'secondary' && 'bg-gray-200 text-gray-700'}
                  ${btn.variant === 'outline' && 'bg-gray-100 text-gray-600 group-hover:bg-primary/10 group-hover:text-primary'}
                  ${btn.variant === 'success' && 'bg-white/20 text-white'}
                  ${btn.variant === 'info' && 'bg-white/20 text-white'}
                  ${btn.variant === 'warning' && 'bg-white/20 text-white'}
                  ${btn.variant === 'danger' && 'bg-white/20 text-white'}
                `}>
                  {btn.icon}
                </div>
                {/* Label */}
                <span className="text-sm font-semibold text-center leading-tight">
                  {btn.label}
                </span>
                {/* Badge */}
                {btn.badge !== undefined && btn.badge > 0 && (
                  <span className={`
                    absolute -top-1 -right-1 flex items-center justify-center
                    min-w-5 h-5 px-1.5 rounded-full text-xs font-bold text-white
                    ${btn.badgeColor === 'blue' && 'bg-blue-500'}
                    ${btn.badgeColor === 'green' && 'bg-green-500'}
                    ${btn.badgeColor === 'purple' && 'bg-purple-500'}
                    ${btn.badgeColor === 'orange' && 'bg-orange-500'}
                    ${btn.badgeColor === 'red' && 'bg-red-500'}
                    ${!btn.badgeColor && 'bg-gray-500'}
                  `}>
                    {btn.badge > 99 ? '99+' : btn.badge}
                  </span>
                )}
                {/* Description tooltip on hover */}
                {btn.description && (
                  <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
                    <span className="text-[10px] bg-gray-900 text-white px-2 py-1 rounded whitespace-nowrap">
                      {btn.description}
                    </span>
                  </div>
                )}
              </motion.button>
            ))}
          </div>

          {/* Mobile/Tablet: Horizontal scrollable row */}
          <div className="lg:hidden relative">
            <div className="flex overflow-x-auto gap-3 pb-2 px-1 scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent">
              {visibleButtons.map((btn) => (
                <motion.button
                  key={btn.id}
                  whileTap={{ scale: 0.95 }}
                  onClick={btn.onClick}
                  className={`
                    group relative flex flex-col items-center justify-center p-3 rounded-xl 
                    transition-all duration-300 border-2 shadow-sm hover:shadow-lg min-w-20 shrink-0
                    ${btn.variant === 'primary' && 'bg-primary border-primary hover:bg-primary/90 text-white'}
                    ${btn.variant === 'secondary' && 'bg-gray-100 border-gray-200 hover:bg-gray-200 text-gray-800'}
                    ${btn.variant === 'outline' && 'bg-white border-gray-300 hover:border-primary hover:bg-primary/5 text-gray-700'}
                    ${btn.variant === 'success' && 'bg-green-600 border-green-600 hover:bg-green-700 text-white'}
                    ${btn.variant === 'info' && 'bg-blue-600 border-blue-600 hover:bg-blue-700 text-white'}
                    ${btn.variant === 'warning' && 'bg-amber-600 border-amber-600 hover:bg-amber-700 text-white'}
                    ${btn.variant === 'danger' && 'bg-red-600 border-red-600 hover:bg-red-700 text-white'}
                  `}
                >
                  <div className="flex items-center justify-center w-8 h-8 rounded-full mb-1">
                    {btn.icon}
                  </div>
                  <span className="text-xs font-semibold text-center leading-tight">
                    {btn.label}
                  </span>
                  {btn.badge !== undefined && btn.badge > 0 && (
                    <span className={`
                      absolute -top-1 -right-1 flex items-center justify-center
                      min-w-4 h-4 px-1 rounded-full text-[10px] font-bold text-white
                      ${btn.badgeColor === 'blue' && 'bg-blue-500'}
                      ${btn.badgeColor === 'green' && 'bg-green-500'}
                      ${btn.badgeColor === 'purple' && 'bg-purple-500'}
                      ${btn.badgeColor === 'orange' && 'bg-orange-500'}
                      ${btn.badgeColor === 'red' && 'bg-red-500'}
                      ${!btn.badgeColor && 'bg-gray-500'}
                    `}>
                      {btn.badge > 99 ? '99+' : btn.badge}
                    </span>
                  )}
                </motion.button>
              ))}
            </div>
            {/* Scroll indicator */}
            {visibleButtons.length > 4 && (
              <div className="absolute right-0 top-1/2 -translate-y-1/2 bg-linear-to-l from-white via-white/80 to-transparent w-12 h-full pointer-events-none" />
            )}
          </div>

          {/* Category labels for better UX */}
          <div className="hidden lg:flex lg:flex-wrap gap-1 mt-2 justify-center">
            {['invoices', 'payments', 'bills', 'demand'].map((group) => {
              const groupButtons = visibleButtons.filter(b => b.group === group);
              if (groupButtons.length === 0) return null;
              return (
                <span key={group} className="text-[10px] text-gray-400 uppercase tracking-wider font-medium px-2">
                  {group}
                </span>
              );
            })}
          </div>
        </div>
      </motion.div>

      {/* ============================================== */}
      {/* TENANT PORTAL ACCOUNT — ADMIN / MANAGER ONLY   */}
      {/* 🔒 Hidden entirely for all other roles.        */}
      {/* ============================================== */}
      {canInvite && (
        <motion.div
          variants={itemVariants}
          className="bg-white rounded-2xl p-8 shadow-lg border border-gray-200"
        >
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-emerald-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-heading-color">Tenant Portal Account</h2>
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
                {portalActing === 'invite' ? 'Sending…' : 'Invite Tenant'}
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
                variant="danger"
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
                ? 'Send an invitation to give this tenant access to their portal.'
                : 'Add an email address for this tenant first, then send an invitation.'}
            </p>
          )}
        </motion.div>
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Personal Information */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -2 }}
          className="bg-white rounded-2xl p-8 shadow-lg border border-gray-200"
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-purple-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-heading-color">Personal Information</h2>
          </div>
          <dl className="space-y-4">
            <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
              <svg className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <div className="flex-1">
                <dt className="text-sm font-semibold text-gray-500 mb-1">Full Name</dt>
                <dd className="text-sm text-gray-900 font-medium">{tenant.fullName}</dd>
              </div>
            </div>
            {tenant.contact && (
              <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                <svg className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
                <div className="flex-1">
                  <dt className="text-sm font-semibold text-gray-800 mb-1">Contact</dt>
                  <dd className="text-sm text-gray-900 font-medium">{tenant.contact}</dd>
                </div>
              </div>
            )}
            {tenant.KRAPin && (
              <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                <svg className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                </svg>
                <div className="flex-1">
                  <dt className="text-sm font-semibold text-gray-800 mb-1">KRA Pin</dt>
                  <dd className="text-sm text-gray-900 font-medium">{tenant.KRAPin}</dd>
                </div>
              </div>
            )}
            {tenant.POBox && (
              <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                <svg className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
                <div className="flex-1">
                  <dt className="text-sm font-semibold text-gray-800 mb-1">P.O. Box</dt>
                  <dd className="text-sm text-gray-900 font-medium">{tenant.POBox}</dd>
                </div>
              </div>
            )}
            {tenant.email && (
              <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                <svg className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                <div className="flex-1">
                  <dt className="text-sm font-semibold text-gray-800 mb-1">Email</dt>
                  <dd className="text-sm text-gray-900 font-medium">{tenant.email}</dd>
                </div>
              </div>
            )}
          </dl>
        </motion.div>

        {/* Lease Information */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -2 }}
          className="bg-white rounded-2xl p-8 shadow-lg border border-gray-200"
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-blue-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-heading-color">Lease Information</h2>
          </div>
          <dl className="space-y-4">
            <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
              <svg className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <div className="flex-1">
                <dt className="text-sm font-semibold text-gray-800 mb-1">Lease Term</dt>
                <dd className="text-sm text-gray-900 font-medium">{tenant.leaseTerm}</dd>
              </div>
            </div>
            {tenant.termStart && (
              <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                <svg className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <div className="flex-1">
                  <dt className="text-sm font-semibold text-gray-800 mb-1">Term Start Date</dt>
                  <dd className="text-sm text-gray-900 font-medium">
                    {new Date(tenant.termStart).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </dd>
                </div>
              </div>
            )}
            {tenant.rentStart && (
              <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                <svg className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div className="flex-1">
                  <dt className="text-sm font-semibold text-gray-800 mb-1">Rent Start Date</dt>
                  <dd className="text-sm text-gray-900 font-medium">
                    {new Date(tenant.rentStart).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </dd>
                </div>
              </div>
            )}
            {tenant.escalationRate && (
              <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                <svg className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
                <div className="flex-1">
                  <dt className="text-sm font-semibold text-gray-800 mb-1">Rent Escalation</dt>
                  <dd className="text-sm text-gray-900 font-medium">
                    {tenant.escalationRate}% {tenant.escalationFrequency && `(${tenant.escalationFrequency.toLowerCase().replace('_', '-')})`}
                  </dd>
                </div>
              </div>
            )}
            {tenant.serviceCharge && (
              <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                <svg className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div className="flex-1">
                  <dt className="text-sm font-semibold text-gray-800 mb-1">Service Charge</dt>
                  <dd className="text-sm text-gray-900 font-medium">
                    {tenant.serviceCharge.type === 'FIXED' && `Ksh ${tenant.serviceCharge.fixedAmount?.toLocaleString()}`}
                    {tenant.serviceCharge.type === 'PERCENTAGE' && `${tenant.serviceCharge.percentage}%`}
                    {tenant.serviceCharge.type === 'PER_SQ_FT' && `Ksh ${tenant.serviceCharge.perSqFtRate} per sq ft`}
                  </dd>
                </div>
              </div>
            )}
          </dl>
        </motion.div>

        {/* Rent Information */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -2 }}
          className="bg-white rounded-2xl p-8 shadow-lg border border-gray-200"
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-heading-color">Rent Information</h2>
          </div>
          <div className="space-y-6">
            <div className="p-6 bg-linear-to-r from-green-50 to-green-100 rounded-xl border border-green-200">
              <p className="text-sm font-semibold text-gray-800 mb-2">
                {tenant.paymentPolicy === 'MONTHLY' && 'Monthly Rent'}
                {tenant.paymentPolicy === 'QUARTERLY' && 'Quarterly Rent'}
                {tenant.paymentPolicy === 'ANNUAL' && 'Annual Rent'}
              </p>
              <p className="text-4xl font-bold text-gray-900">
                Ksh {tenant.rentInfo?.paymentAmount?.toLocaleString() || tenant.rent?.toLocaleString()}
              </p>
              <p className="text-sm text-gray-700 mt-2">
                {tenant.paymentPolicy === 'MONTHLY' && 'Per month'}
                {tenant.paymentPolicy === 'QUARTERLY' && 'Per quarter'}
                {tenant.paymentPolicy === 'ANNUAL' && 'Per year'}
              </p>
            </div>

            {tenant.paymentSummary?.nextPayment && (
              <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-semibold text-amber-800">Next Payment Due</span>
                  <span className={`text-xs font-bold px-2 py-1 rounded-full ${
                    tenant.paymentSummary.status === 'NOT_STARTED' ? 'bg-blue-100 text-blue-700' :
                    tenant.paymentSummary.nextPayment.isOverdue
                      ? 'bg-red-100 text-red-700'
                      : 'bg-green-100 text-green-700'
                  }`}>
                    {tenant.paymentSummary.status === 'NOT_STARTED' ? 'NOT STARTED' :
                    tenant.paymentSummary.nextPayment.isOverdue ? 'OVERDUE' : 'UPCOMING'}
                  </span>
                </div>
                <div className="mb-3">
                  <p className="text-2xl font-bold text-gray-900">
                    {formatDateToOrdinal(tenant.paymentSummary.nextPayment.dueDate)}
                  </p>
                  <p className="text-xs text-gray-600 mt-1">
                    Payment due by end of day
                  </p>
                </div>
                <div className="flex items-center justify-between mb-3 pb-3 border-b border-amber-200">
                  <span className="text-sm font-medium text-gray-700">Amount Due:</span>
                  <span className="text-lg font-bold text-amber-700">
                    Ksh {tenant.paymentSummary.nextPayment.amount?.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">Time Remaining:</span>
                  <span className={`text-sm font-semibold ${
                    tenant.paymentSummary.nextPayment.timeRemaining?.isOverdue
                      ? 'text-red-600'
                      : 'text-green-600'
                  }`}>
                    {tenant.paymentSummary.nextPayment.timeRemaining?.formatted ||
                    (() => {
                      const days = getDaysRemaining(tenant.paymentSummary.nextPayment.dueDate);
                      if (days === 0) return 'Due today';
                      if (days === 1) return '1 day remaining';
                      if (days < 0) return `Overdue by ${Math.abs(days)} days`;
                      return `${days} days remaining`;
                    })()}
                  </span>
                </div>
                {tenant.paymentSummary.nextPayment.gracePeriodEnd && (
                  <div className="mt-3 pt-2 text-xs text-gray-500 border-t border-amber-100">
                    <span className="font-medium">Grace Period:</span> Until {formatDateToOrdinal(tenant.paymentSummary.nextPayment.gracePeriodEnd)}
                  </div>
                )}
              </div>
            )}

            {tenant.paymentSummary?.currentPeriod && !tenant.paymentSummary.currentPeriod.isPending && (
              <div className="p-4 bg-blue-50 rounded-xl border border-blue-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-blue-800">Current Billing Period</span>
                  <span className="text-xs font-medium text-blue-700">
                    {Math.round(tenant.paymentSummary.currentPeriod.progressPercentage || 0)}% Complete
                  </span>
                </div>
                <div className="mb-2">
                  <p className="text-sm text-gray-700">
                    {formatDateToOrdinal(tenant.paymentSummary.currentPeriod.periodStart)} - {formatDateToOrdinal(tenant.paymentSummary.currentPeriod.periodEnd)}
                  </p>
                </div>
                <div className="w-full bg-blue-200 rounded-full h-2 mb-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${Math.min(tenant.paymentSummary.currentPeriod.progressPercentage || 0, 100)}%` }}
                  />
                </div>
                <p className="text-xs text-blue-700">
                  {tenant.paymentSummary.currentPeriod.daysRemainingInPeriod} days remaining in this period
                </p>
              </div>
            )}

            {tenant.paymentSummary?.currentPeriod?.isPending && (
              <div className="p-4 bg-blue-50 rounded-xl border border-blue-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-blue-800">First Billing Period</span>
                  <span className="text-xs font-medium text-blue-700">Pending</span>
                </div>
                <div className="mb-2">
                  <p className="text-sm text-gray-700">
                    {formatDateToOrdinal(tenant.paymentSummary.currentPeriod.periodStart)} - {formatDateToOrdinal(tenant.paymentSummary.currentPeriod.periodEnd)}
                  </p>
                </div>
                <p className="text-xs text-blue-700">
                  Billing period will begin on {formatDateToOrdinal(tenant.paymentSummary.currentPeriod.periodStart)}
                </p>
              </div>
            )}

            {tenant.paymentSummary?.status && (
              <div className={`p-3 rounded-lg ${
                tenant.paymentSummary.status === 'UP_TO_DATE' ? 'bg-green-50 border border-green-200' :
                tenant.paymentSummary.status === 'OVERDUE' ? 'bg-red-50 border border-red-200' :
                tenant.paymentSummary.status === 'PARTIALLY_PAID' ? 'bg-yellow-50 border border-yellow-200' :
                tenant.paymentSummary.status === 'NOT_STARTED' ? 'bg-blue-50 border border-blue-200' :
                tenant.paymentSummary.status === 'UNPAID' ? 'bg-red-50 border border-red-200' :
                tenant.paymentSummary.status === 'OVERPAID' ? 'bg-orange-50 border border-orange-200' :
                'bg-gray-50 border border-gray-200'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">Payment Status:</span>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                    tenant.paymentSummary.status === 'UP_TO_DATE' ? 'bg-green-100 text-green-700' :
                    tenant.paymentSummary.status === 'OVERDUE' ? 'bg-red-100 text-red-700' :
                    tenant.paymentSummary.status === 'PARTIALLY_PAID' ? 'bg-yellow-100 text-yellow-700' :
                    tenant.paymentSummary.status === 'NOT_STARTED' ? 'bg-blue-100 text-blue-700' :
                    tenant.paymentSummary.status === 'UNPAID' ? 'bg-red-100 text-red-700' :
                    tenant.paymentSummary.status === 'OVERPAID' ? 'bg-orange-100 text-orange-700' :
                    'bg-gray-100 text-gray-700'
                  }`}>
                    {tenant.paymentSummary.status === 'NOT_STARTED' ? 'NOT STARTED' :
                    tenant.paymentSummary.status === 'UNPAID' ? 'UNPAID' :
                    tenant.paymentSummary.status === 'OVERPAID' ? 'OVERPAID' :
                    tenant.paymentSummary.status.replace(/_/g, ' ')}
                  </span>
                </div>
                {tenant.paymentSummary.status === 'NOT_STARTED' && tenant.paymentSummary.rentStartDate && (
                  <p className="text-xs text-blue-700 mt-2">
                    Rent payments will begin on {formatDateToOrdinal(tenant.paymentSummary.rentStartDate)}
                  </p>
                )}
                {tenant.paymentSummary.status === 'UNPAID' && (
                  <p className="text-xs text-red-700 mt-2">
                    No payments have been recorded. Please make your first payment.
                  </p>
                )}
                {tenant.paymentSummary.status === 'OVERPAID' && (
                  <p className="text-xs text-orange-700 mt-2">
                    You have a credit balance. Future payments will be adjusted automatically.
                  </p>
                )}
                {tenant.paymentSummary.status === 'PARTIALLY_PAID' && (
                  <p className="text-xs text-yellow-700 mt-2">
                    Partial payment received. Outstanding balance: Ksh {tenant.paymentSummary.paymentHistory?.outstandingBalance?.toLocaleString()}
                  </p>
                )}
                {tenant.paymentSummary.status === 'OVERDUE' && (
                  <p className="text-xs text-red-700 mt-2">
                    Payment is overdue. Please make payment immediately to avoid penalties.
                  </p>
                )}
              </div>
            )}

            {tenant.escalationRate && tenant.escalationRate > 0 && tenant.rentSchedule && tenant.rentSchedule.length > 1 && (
              <div className="p-3 bg-purple-50 rounded-lg border border-purple-200">
                <div className="flex items-start gap-2">
                  <svg className="w-4 h-4 text-purple-600 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-purple-800">Rent Escalation Notice</p>
                    <p className="text-xs text-purple-700 mt-1">
                      Rent will increase by {tenant.escalationRate}% every {tenant.escalationFrequency === 'BI_ANNUALLY' ? '6 months' : 'year'}.
                      Next increase: {formatDateToOrdinal(tenant.rentSchedule[1]?.date)} to Ksh {tenant.rentSchedule[1]?.monthlyRent?.toLocaleString()}
                    </p>
                    {tenant.rentSchedule.length > 2 && (
                      <details className="mt-2">
                        <summary className="text-xs text-purple-600 cursor-pointer hover:text-purple-800">
                          View full escalation schedule
                        </summary>
                        <div className="mt-2 space-y-1 pl-2 border-l-2 border-purple-200">
                          {tenant.rentSchedule.slice(1).map((schedule, idx) => (
                            <div key={idx} className="text-xs text-purple-700 flex justify-between">
                              <span>Effective {formatDateToOrdinal(schedule.date)}:</span>
                              <span className="font-semibold">Ksh {schedule.monthlyRent.toLocaleString()}/month</span>
                            </div>
                          ))}
                        </div>
                      </details>
                    )}
                  </div>
                </div>
              </div>
            )}

            {tenant.deposit && (
              <div className="p-4 bg-gray-50 rounded-xl">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-gray-800">Security Deposit</span>
                  <span className="text-lg font-bold text-gray-900">Ksh {tenant.deposit.toLocaleString()}</span>
                </div>
              </div>
            )}

            <div className="p-4 bg-linear-to-r from-blue-50 to-purple-50 rounded-xl border border-blue-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-gray-800">Payment Policy</span>
                <span className={`px-3 py-1 rounded-full text-sm font-bold border ${getPaymentPolicyColor(tenant.paymentPolicy)}`}>
                  {tenant.paymentPolicy}
                </span>
              </div>
              <p className="text-xs text-gray-600 mt-2">
                All invoices will be generated based on this policy
              </p>
            </div>
          </div>
        </motion.div>

        {/* Unit Information */}
        {tenant.unit && (
          <motion.div
            variants={itemVariants}
            whileHover={{ y: -2 }}
            className="bg-white rounded-2xl p-8 shadow-lg border border-gray-200"
          >
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-heading-color">Unit Information</h2>
            </div>
            <dl className="space-y-4">
              {tenant.unit.unitNo && (
                <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                  <svg className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                  <div className="flex-1">
                    <dt className="text-sm font-semibold text-gray-800 mb-1">Unit Number</dt>
                    <dd className="text-sm text-gray-900 font-medium">{tenant.unit.unitNo}</dd>
                  </div>
                </div>
              )}
              {tenant.unit.floor && (
                <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                  <svg className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                  <div className="flex-1">
                    <dt className="text-sm font-semibold text-gray-800 mb-1">Floor</dt>
                    <dd className="text-sm text-gray-900 font-medium">{tenant.unit.floor}</dd>
                  </div>
                </div>
              )}
              <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                <svg className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
                <div className="flex-1">
                  <dt className="text-sm font-semibold text-gray-800 mb-1">Unit Type</dt>
                  <dd className="text-sm text-gray-900 font-medium">{tenant.unit.unitType}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                <svg className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                </svg>
                <div className="flex-1">
                  <dt className="text-sm font-semibold text-gray-800 mb-1">Size</dt>
                  <dd className="text-sm text-gray-900 font-medium">{tenant.unit.sizeSqFt} sq ft</dd>
                </div>
              </div>
              {tenant.unit.bedrooms && (
                <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                  <svg className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                  </svg>
                  <div className="flex-1">
                    <dt className="text-sm font-semibold text-gray-800 mb-1">Bedrooms</dt>
                    <dd className="text-sm text-gray-900 font-medium">{tenant.unit.bedrooms}</dd>
                  </div>
                </div>
              )}
              {tenant.unit.bathrooms && (
                <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                  <svg className="w-5 h-5 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z" />
                  </svg>
                  <div className="flex-1">
                    <dt className="text-sm font-semibold text-gray-800 mb-1">Bathrooms</dt>
                    <dd className="text-sm text-gray-900 font-medium">{tenant.unit.bathrooms}</dd>
                  </div>
                </div>
              )}
            </dl>
          </motion.div>
        )}

        {/* ============================================= */}
        {/* ATTACHMENTS SECTION - Full width */}
        {/* ============================================= */}
        <motion.div variants={itemVariants} className="col-span-1 lg:col-span-2">
          <AttachmentSection
            tenantId={tenantId}
            isAdmin={isAdmin}
            isManager={isManager}
            canEdit={canCreateInvoices || canCreatePayments}
            canDelete={isAdmin || isManager}
          />
        </motion.div>

        {/* ============================================= */}
        {/* FREEZE / UNFREEZE SECTION - Admin/Manager only */}
        {/* ============================================= */}
        {canFreezeTenant && (
          <motion.div variants={itemVariants} className="col-span-1 lg:col-span-2">
            <div
              className={`rounded-2xl p-6 shadow-lg border ${
                isTenantFrozen ? 'bg-red-50 border-red-300' : 'bg-white border-gray-200'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                      isTenantFrozen ? 'bg-red-100' : 'bg-blue-100'
                    }`}
                  >
                    <svg
                      className={`w-6 h-6 ${isTenantFrozen ? 'text-red-700' : 'text-blue-700'}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"
                      />
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-heading-color flex items-center gap-2">
                      Tenant Freeze Control
                      {isTenantFrozen && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-600 text-white">
                          FROZEN — RENT ACCRUAL PAUSED
                        </span>
                      )}
                    </h2>
                    <p className="text-sm text-gray-600 mt-0.5">
                      {isTenantFrozen
                        ? preFreezeBalance > 0
                          ? `This tenant is frozen. Only the pre-freeze balance of Ksh ${preFreezeBalance.toLocaleString()} can be collected; no new invoices can be generated.`
                          : 'This tenant is frozen. Rent accrual is paused; no invoices or payments can be processed until unfrozen.'
                        : 'Freezing a tenant stops rent accrual from the effective date. Invoices cannot be generated while frozen, and payments are limited to the balance owed before the freeze.'}
                    </p>
                    {isTenantFrozen && freezeHistory?.freezeSummaries && freezeHistory.freezeSummaries.length > 0 && (
                      (() => {
                        const activeSummary: FreezeSummary | undefined = freezeHistory.freezeSummaries[0];
                        if (!activeSummary) return null;
                        return (
                          <p className="text-xs text-gray-500 mt-1">
                            Current freeze started{' '}
                            {new Date(activeSummary.startDate).toLocaleDateString('en-GB')}
                            {activeSummary.endDate
                              ? ` · ends ${new Date(activeSummary.endDate).toLocaleDateString('en-GB')}`
                              : ' · open-ended'}
                            {activeSummary.arrearsAtStart > 0
                              ? ` · arrears at freeze start: Ksh ${activeSummary.arrearsAtStart.toLocaleString()}`
                              : ' · no arrears at freeze start'}
                            {activeSummary.collectedDuringFreeze > 0
                              ? ` · collected during freeze: Ksh ${activeSummary.collectedDuringFreeze.toLocaleString()}`
                              : ''}
                          </p>
                        );
                      })()
                    )}
                  </div>
                </div>
                <Button
                  variant={isTenantFrozen ? 'primary' : 'danger'}
                  onClick={() => openFreezeDialog(isTenantFrozen ? 'unfreeze' : 'freeze')}
                  disabled={freezeSubmitting}
                  className="shrink-0"
                >
                  {isTenantFrozen ? (
                    <>
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Unfreeze Tenant
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
                      </svg>
                      Freeze Tenant
                    </>
                  )}
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Generate Invoice Dialog */}
      <Dialog open={showInvoiceDialog} onOpenChange={setShowInvoiceDialog}>
        <DialogContent className="sm:max-w-125">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-heading-color">Generate Invoice</DialogTitle>
            <DialogDescription className="text-gray-700">
              Generate a new invoice for {tenant.fullName}
            </DialogDescription>
          </DialogHeader>
          {isTenantFrozen && (
            <div className="mt-2 p-3 bg-red-50 rounded-lg border border-red-200">
              <div className="flex items-start gap-2">
                <svg className="w-4 h-4 text-red-600 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <div className="flex-1">
                  <p className="text-xs font-semibold text-red-800">Tenant Frozen</p>
                  <p className="text-xs text-red-700 mt-1">
                    Rent accrual is paused for this tenant. New invoices cannot be generated until the tenant is unfrozen.
                  </p>
                </div>
              </div>
            </div>
          )}
          {tenant.paymentSummary?.nextPayment && (
            <div className="mt-2 p-3 bg-amber-50 rounded-lg border border-amber-200">
              <div className="flex items-start gap-2">
                <svg className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div className="flex-1">
                  <p className="text-xs font-semibold text-amber-800">Next Payment Due Date</p>
                  <p className="text-sm font-bold text-amber-900">
                    {formatDateToOrdinal(tenant.paymentSummary.nextPayment.dueDate)}
                  </p>
                  <p className="text-xs text-amber-700 mt-1">
                    {tenant.paymentSummary.nextPayment.timeRemaining?.formatted || 'Due soon'}
                  </p>
                </div>
              </div>
            </div>
          )}
          <div className="mt-2 p-3 bg-blue-50 rounded-lg border border-blue-200">
            <div className="text-sm text-blue-900 font-medium">
              Payment Policy: <span className="font-bold">{tenant.paymentPolicy}</span>
            </div>
            <div className="text-xs text-blue-700 mt-1">
              The invoice will be generated according to this policy
            </div>
          </div>
          <div className="space-y-6 py-4">
            <div className="space-y-2">
              <Label htmlFor="dueDate" className="text-sm font-semibold text-gray-800">
                Due Date <span className="text-red-500">*</span>
              </Label>
              <Input
                id="dueDate"
                type="date"
                value={invoiceForm.dueDate}
                onChange={(e) => setInvoiceForm({ ...invoiceForm, dueDate: e.target.value })}
                className="w-full text-gray-800"
              />
              <p className="text-xs text-gray-500">
                Recommended: Use the next payment due date shown above
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes" className="text-sm font-semibold text-gray-800">
                Notes (Optional)
              </Label>
              <Textarea
                id="notes"
                placeholder={`Add any additional notes (e.g., ${tenant.paymentPolicy} rent for ${new Date(tenant.paymentSummary?.nextPayment?.dueDate || new Date()).toLocaleDateString('default', { month: 'long', year: 'numeric' })})`}
                value={invoiceForm.notes}
                onChange={(e) => setInvoiceForm({ ...invoiceForm, notes: e.target.value })}
                className="min-h-25 text-gray-800"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowInvoiceDialog(false)}
              disabled={generating}
            >
              Cancel
            </Button>
            <Button
              onClick={handleGenerateInvoice}
              disabled={generating || !invoiceForm.dueDate || isTenantFrozen}
              className="bg-primary hover:bg-primary/90"
            >
              {generating ? (
                <>
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Generating...
                </>
              ) : (
                'Generate Invoice'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Invoices List Dialog - With Delete button for ADMIN and MANAGER */}
      <Dialog open={showInvoicesList} onOpenChange={setShowInvoicesList}>
        <DialogContent className="max-w-6xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-heading-color">Invoices</DialogTitle>
            <DialogDescription className="text-gray-700">
              All invoices for {tenant.fullName}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {invoicesLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
              </div>
            ) : invoices.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <svg className="w-16 h-16 mx-auto mb-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <p className="text-lg font-medium">No invoices found</p>
                <p className="text-sm mt-1">Generate your first invoice to get started</p>
              </div>
            ) : (
              <div className="grid gap-4">
                {invoices.map((invoice) => (
                  <motion.div
                    key={invoice.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-6 border border-gray-200 rounded-xl hover:shadow-lg transition-shadow bg-white"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-3 flex-1">
                        <div className="flex items-center gap-3 flex-wrap">
                          <h3 className="text-lg font-bold text-gray-900">{invoice.invoiceNumber}</h3>
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${getStatusColor(invoice.status)}`}>
                            {invoice.status}
                          </span>
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${getPaymentPolicyColor(invoice.paymentPolicy)}`}>
                            {invoice.paymentPolicy}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                          <div>
                            <p className="text-gray-500 font-medium">Period</p>
                            <p className="text-gray-900 font-semibold">{invoice.paymentPeriod}</p>
                          </div>
                          <div>
                            <p className="text-gray-500 font-medium">Issue Date</p>
                            <p className="text-gray-900 font-semibold">
                              {new Date(invoice.issueDate).toLocaleDateString()}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-500 font-medium">Due Date</p>
                            <p className="text-gray-900 font-semibold">
                              {new Date(invoice.dueDate).toLocaleDateString()}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-500 font-medium">Total Due</p>
                            <p className="text-gray-900 font-bold">Ksh {invoice.totalDue.toLocaleString()}</p>
                          </div>
                        </div>
                        {invoice.amountPaid > 0 && (
                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <p className="text-gray-500 font-medium">Amount Paid</p>
                              <p className="text-green-700 font-bold">Ksh {invoice.amountPaid.toLocaleString()}</p>
                            </div>
                            <div>
                              <p className="text-gray-500 font-medium">Balance</p>
                              <p className="text-red-700 font-bold">Ksh {invoice.balance.toLocaleString()}</p>
                            </div>
                          </div>
                        )}
                        {invoice.notes && (
                          <div className="text-sm">
                            <p className="text-gray-500 font-medium">Notes</p>
                            <p className="text-gray-700">{invoice.notes}</p>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col sm:flex-row lg:flex-col gap-2 shrink-0 w-full sm:w-auto">
                        <WhatsAppSendButton
                          tenantId={tenantId}
                          documentType="Invoice"
                          documentId={invoice.id}
                          tenantPhone={tenant.contact}
                        />
                        <Button
                          onClick={() => handleDownloadInvoice(invoice.id, invoice.invoiceNumber)}
                          variant="outline"
                          size="sm"
                          className="flex-1 justify-center"
                        >
                          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                          </svg>
                          Download
                        </Button>
                        {/* Delete Button - Only visible for ADMIN and MANAGER */}
                        {(isAdmin || isManager) && (
                          <Button
                            onClick={() => handleDeleteInvoice(invoice.id, invoice.invoiceNumber)}
                            variant="outline"
                            size="sm"
                            disabled={deletingInvoiceId === invoice.id}
                            className="flex-1 justify-center border-2 border-red-500 text-red-600 hover:bg-red-50 hover:text-red-700 hover:border-red-600 font-medium transition-all duration-200"
                          >
                            {deletingInvoiceId === invoice.id ? (
                              <>
                                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-red-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Deleting...
                              </>
                            ) : (
                              <>
                                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                                Delete
                              </>
                            )}
                          </Button>
                        )}
                        {receiptsMap.has(invoice.id) && (
                          <Button
                            onClick={() => {
                              const paymentReport = receiptsMap.get(invoice.id);
                              if (paymentReport) {
                                handleDownloadReceipt(paymentReport.id, paymentReport.receiptNumber || undefined);
                              }
                            }}
                            variant="outline"
                            size="sm"
                            disabled={downloadingReceiptId === receiptsMap.get(invoice.id)?.id}
                            className="flex-1 justify-center bg-green-50 border-green-300 text-green-700 hover:bg-green-100 hover:text-green-800 hover:border-green-400"
                          >
                            {downloadingReceiptId === receiptsMap.get(invoice.id)?.id ? (
                              <>
                                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-green-700" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Loading...
                              </>
                            ) : (
                              <>
                                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                Receipt
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Create Payment Dialog */}
      <Dialog open={showCreatePaymentDialog} onOpenChange={setShowCreatePaymentDialog}>
        <DialogContent className="sm:max-w-225 max-h-[90vh] flex flex-col p-0">
          <div className="px-6 pt-6 pb-0">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-heading-color">Record Payment</DialogTitle>
              <DialogDescription className="text-gray-700">
                Record a new payment for {tenant.fullName}
                {paymentPreview?.existingCredit ? (
                  <span className="ml-2 px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full font-semibold">
                    Credit Available: Ksh {paymentPreview.existingCredit.toLocaleString()}
                  </span>
                ) : null}
              </DialogDescription>
            </DialogHeader>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-4">
            <div className="space-y-6">
              {/* Payment Policy Header */}
              <div className="p-4 bg-linear-to-r from-purple-50 to-indigo-50 rounded-xl border border-purple-200">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-purple-800 mb-1">Payment Policy</h3>
                    <p className="text-2xl font-bold text-purple-900">
                      {tenant.paymentPolicy === 'MONTHLY' && 'Monthly Payment'}
                      {tenant.paymentPolicy === 'QUARTERLY' && 'Quarterly Payment'}
                      {tenant.paymentPolicy === 'ANNUAL' && 'Annual Payment'}
                    </p>
                  </div>
                  <div className={`px-4 py-2 rounded-full text-sm font-bold border ${getPaymentPolicyColor(tenant.paymentPolicy)}`}>
                    {tenant.paymentPolicy}
                  </div>
                </div>
                <p className="text-xs text-purple-700 mt-2">
                  {tenant.paymentPolicy === 'MONTHLY' && 'Payment due every month'}
                  {tenant.paymentPolicy === 'QUARTERLY' && 'Payment due every 3 months'}
                  {tenant.paymentPolicy === 'ANNUAL' && 'Payment due once per year'}
                </p>
                {tenant.rentStart && (
                  <p className="text-xs text-purple-600 mt-1">
                    Rent start date: {new Date(tenant.rentStart).toLocaleDateString()}
                  </p>
                )}
              </div>

              {/* Payment Preview Section */}
              {paymentPreview && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 bg-linear-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-200"
                >
                  <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                    Payment Preview ({tenant.paymentPolicy})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                    {/* Rent Card */}
                    <div className="p-3 bg-white rounded-lg shadow-sm">
                      <p className="text-gray-600 font-medium text-xs">
                        {tenant.paymentPolicy === 'MONTHLY' && 'Monthly Rent'}
                        {tenant.paymentPolicy === 'QUARTERLY' && 'Quarterly Rent'}
                        {tenant.paymentPolicy === 'ANNUAL' && 'Annual Rent'}
                      </p>
                      <p className="text-gray-900 font-bold text-base">Ksh {paymentPreview.rent.amount.toLocaleString()}</p>
                      {paymentPreview.rent.vatType !== 'NOT_APPLICABLE' && (
                        <div className="mt-1">
                          <p className="text-xs text-gray-500">
                            {paymentPreview.rent.vatType} ({paymentPreview.rent.vatRate}%)
                          </p>
                          <p className="text-xs text-gray-500">
                            VAT: Ksh {paymentPreview.rent.vatAmount.toLocaleString()}
                          </p>
                        </div>
                      )}
                      {tenant.paymentPolicy !== 'MONTHLY' && (
                        <p className="text-xs text-gray-500 mt-1">
                          (Ksh {tenant.rent?.toLocaleString()}/month)
                        </p>
                      )}
                    </div>
                    {/* Service Charge Card */}
                    <div className="p-3 bg-white rounded-lg shadow-sm">
                      <p className="text-gray-600 font-medium text-xs">Service Charge</p>
                      {paymentPreview.serviceCharge.hasVat ? (
                        <>
                          <p className="text-gray-900 font-bold text-base">
                            Ksh {paymentPreview.serviceCharge.inclusiveAmount.toLocaleString()}
                          </p>
                          <div className="mt-1">
                            <p className="text-xs text-gray-500">
                              {paymentPreview.serviceCharge.vatType} ({paymentPreview.serviceCharge.vatRate}%)
                            </p>
                            <p className="text-xs text-gray-500">
                              VAT: Ksh {paymentPreview.serviceCharge.vatAmount.toLocaleString()}
                            </p>
                            <p className="text-xs text-gray-400">
                              Excl. VAT: Ksh {paymentPreview.serviceCharge.exclusiveAmount.toLocaleString()}
                            </p>
                          </div>
                        </>
                      ) : (
                        <p className="text-gray-900 font-bold text-base">
                          Ksh {paymentPreview.serviceCharge.amount.toLocaleString()}
                        </p>
                      )}
                      {paymentPreview.serviceCharge.type === 'PERCENTAGE' && (
                        <p className="text-xs text-gray-500 mt-1">
                          {paymentPreview.serviceCharge.percentage}% of rent
                        </p>
                      )}
                      {paymentPreview.serviceCharge.type === 'FIXED' && (
                        <p className="text-xs text-gray-500 mt-1">Fixed amount</p>
                      )}
                      {paymentPreview.serviceCharge.type === 'PER_SQ_FT' && (
                        <p className="text-xs text-gray-500 mt-1">Per sq ft</p>
                      )}
                    </div>
                    {/* VAT Breakdown Card */}
                    <div className="p-3 bg-white rounded-lg shadow-sm">
                      <p className="text-gray-600 font-medium text-xs">VAT Breakdown</p>
                      <div className="space-y-1 mt-1">
                        {paymentPreview.vat.rent.hasVat && (
                          <div className="flex justify-between text-xs">
                            <span className="text-gray-500">Rent VAT:</span>
                            <span className="font-semibold text-gray-700">
                              Ksh {paymentPreview.vat.rent.amount.toLocaleString()}
                            </span>
                          </div>
                        )}
                        {paymentPreview.vat.serviceCharge.hasVat && (
                          <div className="flex justify-between text-xs">
                            <span className="text-gray-500">SC VAT:</span>
                            <span className="font-semibold text-gray-700">
                              Ksh {paymentPreview.vat.serviceCharge.amount.toLocaleString()}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between text-xs font-bold border-t pt-1 mt-1">
                          <span className="text-gray-600">Total VAT:</span>
                          <span className="text-blue-700">Ksh {paymentPreview.vat.total.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                    {/* Total Due Card */}
                    <div className="p-3 bg-indigo-100 rounded-lg shadow-sm border-2 border-indigo-300">
                      <p className="text-indigo-800 font-medium text-xs">
                        Total {tenant.paymentPolicy === 'MONTHLY' ? 'Monthly' : tenant.paymentPolicy === 'QUARTERLY' ? 'Quarterly' : 'Annual'} Due
                      </p>
                      <p className="text-indigo-900 font-bold text-lg">Ksh {paymentPreview.totalDue.toLocaleString()}</p>
                    </div>
                  </div>
                  {/* Credit Information */}
                  {paymentPreview.existingCredit > 0 && (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="p-2 bg-green-100 rounded-lg border border-green-300">
                        <p className="text-xs text-green-800 font-medium">Credit Available</p>
                        <p className="text-green-900 font-bold">Ksh {paymentPreview.existingCredit.toLocaleString()}</p>
                      </div>
                      <div className="p-2 bg-green-50 rounded-lg border border-green-200">
                        <p className="text-xs text-green-800 font-medium">Net Due After Credit</p>
                        <p className="text-green-900 font-bold">Ksh {paymentPreview.netDueAfterCredit.toLocaleString()}</p>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {/* Outstanding Invoices Section */}
              <div className="p-4 bg-orange-50 rounded-xl border border-orange-200">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-800">Outstanding Invoices</h3>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowInvoiceSelection(!showInvoiceSelection)}
                    className="text-sm"
                  >
                    {showInvoiceSelection ? 'Hide' : 'Show'}
                  </Button>
                </div>
                {showInvoiceSelection && (
                  <>
                    {loadingOutstanding ? (
                      <div className="flex items-center justify-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600"></div>
                      </div>
                    ) : (
                      <>
                        {(selectedInvoiceIds.length > 0 || selectedBillInvoiceIds.length > 0) && (
                          <div className="mb-4 p-3 bg-white rounded-lg border-2 border-orange-300 shadow-sm">
                            <div className="flex items-center justify-between text-sm mb-2">
                              <span className="font-semibold text-gray-700">
                                Selected: {selectedInvoiceIds.length + selectedBillInvoiceIds.length} invoice(s)
                              </span>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setSelectedInvoiceIds([]);
                                  setSelectedBillInvoiceIds([]);
                                }}
                                className="text-xs text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                              >
                                Clear All
                              </Button>
                            </div>
                            <div className="space-y-1 text-xs">
                              {calculateSelectedBalance().rentBalance > 0 && (
                                <div className="flex justify-between text-gray-600">
                                  <span>Rent Balance:</span>
                                  <span className="font-semibold text-red-600">Ksh {calculateSelectedBalance().rentBalance.toLocaleString()}</span>
                                </div>
                              )}
                              {calculateSelectedBalance().billBalance > 0 && (
                                <div className="flex justify-between text-gray-600">
                                  <span>Bill Balance:</span>
                                  <span className="font-semibold text-red-600">Ksh {calculateSelectedBalance().billBalance.toLocaleString()}</span>
                                </div>
                              )}
                              <div className="flex justify-between text-sm font-bold border-t pt-1 mt-1">
                                <span className="text-gray-800">Total Selected Balance:</span>
                                <span className="text-red-700">Ksh {calculateSelectedBalance().total.toLocaleString()}</span>
                              </div>
                            </div>
                          </div>
                        )}
                        {outstandingInvoices.length > 0 && (
                          <div className="mb-4">
                            <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                              <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
                              Rent Invoices ({outstandingInvoices.length})
                            </h4>
                            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                              {outstandingInvoices.map((invoice) => (
                                <motion.label
                                  key={invoice.id}
                                  whileHover={{ scale: 1.01 }}
                                  className={`flex items-start gap-3 p-3 rounded-lg border-2 transition-all cursor-pointer ${
                                    selectedInvoiceIds.includes(invoice.id)
                                      ? 'border-orange-500 bg-orange-100 shadow-md'
                                      : 'border-gray-200 hover:border-orange-300 bg-white hover:shadow-sm'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={selectedInvoiceIds.includes(invoice.id)}
                                    onChange={(e) => {
                                      if (e.target.checked) {
                                        setSelectedInvoiceIds([...selectedInvoiceIds, invoice.id]);
                                      } else {
                                        setSelectedInvoiceIds(selectedInvoiceIds.filter(id => id !== invoice.id));
                                      }
                                    }}
                                    className="mt-1 h-4 w-4 text-orange-600 focus:ring-orange-500 border-gray-300 rounded"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between mb-1 flex-wrap gap-1">
                                      <span className="font-semibold text-sm text-gray-900 truncate">
                                        {invoice.invoiceNumber}
                                      </span>
                                      <div className="flex items-center gap-1">
                                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getPaymentPolicyColor(invoice.paymentPolicy)}`}>
                                          {invoice.paymentPolicy}
                                        </span>
                                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(invoice.status)}`}>
                                          {invoice.status}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
                                      <div>
                                        <span className="font-medium">Period:</span> {invoice.paymentPeriod}
                                      </div>
                                      <div>
                                        <span className="font-medium">Due:</span> {new Date(invoice.dueDate).toLocaleDateString()}
                                      </div>
                                      <div>
                                        <span className="font-medium">Total:</span> Ksh {invoice.totalDue.toLocaleString()}
                                      </div>
                                      <div>
                                        <span className="font-medium">Balance:</span>{' '}
                                        <span className="text-red-600 font-bold">
                                          Ksh {invoice.balance.toLocaleString()}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                </motion.label>
                              ))}
                            </div>
                          </div>
                        )}
                        {selectedInvoiceIds.length === 0 && selectedBillInvoiceIds.length === 0 &&
                        (outstandingInvoices.length > 0 || outstandingBillInvoices.length > 0) && (
                          <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
                            <div className="flex items-start gap-2">
                              <svg className="w-5 h-5 text-blue-600 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                              <p className="text-xs text-blue-800">
                                <strong>Auto-Allocation Mode:</strong> Payment will be automatically applied to the oldest outstanding invoices first (FIFO).
                              </p>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}
              </div>

              {/* Payment Options Section */}
              <div className="p-4 bg-blue-50 rounded-xl border border-blue-200">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  Payment Options
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-white rounded-lg shadow-sm">
                    <div>
                      <Label htmlFor="createMissingInvoices" className="text-sm font-semibold text-gray-800">
                        Create Missing Invoice
                      </Label>
                      <p className="text-xs text-gray-600 mt-1">
                        Automatically create an invoice if none exists for the period
                      </p>
                    </div>
                    <Switch
                      id="createMissingInvoices"
                      checked={createMissingInvoices}
                      onCheckedChange={setCreateMissingInvoices}
                    />
                  </div>
                  <div className="flex items-center justify-between p-3 bg-white rounded-lg shadow-sm">
                    <div>
                      <Label htmlFor="autoGenerateBalanceInvoice" className="text-sm font-semibold text-gray-800">
                        Generate Balance Invoice
                      </Label>
                      <p className="text-xs text-gray-600 mt-1">
                        Create a new invoice for remaining balance if payment is partial
                      </p>
                    </div>
                    <Switch
                      id="autoGenerateBalanceInvoice"
                      checked={autoGenerateBalanceInvoice}
                      onCheckedChange={setAutoGenerateBalanceInvoice}
                    />
                  </div>
                  <div className="flex items-center justify-between p-3 bg-white rounded-lg shadow-sm">
                    <div>
                      <Label htmlFor="updateExistingInvoices" className="text-sm font-semibold text-gray-800">
                        Update Existing Invoices
                      </Label>
                      <p className="text-xs text-gray-600 mt-1">
                        Apply payment to existing unpaid invoices for the same period
                      </p>
                    </div>
                    <Switch
                      id="updateExistingInvoices"
                      checked={updateExistingInvoices}
                      onCheckedChange={setUpdateExistingInvoices}
                    />
                  </div>
                </div>
              </div>

              {/* Payment Form Fields - DYNAMIC BASED ON PAYMENT POLICY */}
              <div className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="paymentPeriod" className="text-sm font-semibold text-gray-800">
                    Payment Period <span className="text-red-500">*</span>
                  </Label>

                  {/* Target Period Indicator may not be necessarily the current date */}
                  {tenant.rentStart && (
                    <div className={`p-3 border rounded-lg mb-3 ${
                      tenant.paymentSummary?.nextPayment?.isOverdue 
                        ? 'bg-red-50 border-red-200' 
                        : 'bg-blue-50 border-blue-200'
                    }`}>
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full animate-pulse ${
                          tenant.paymentSummary?.nextPayment?.isOverdue ? 'bg-red-500' : 'bg-blue-500'
                        }`}></div>
                        <p className={`text-sm ${
                          tenant.paymentSummary?.nextPayment?.isOverdue ? 'text-red-800' : 'text-blue-800'
                        }`}>
                          <span className="font-semibold">
                            {tenant.paymentSummary?.nextPayment?.dueDate ? 'Next Due Period' : 'Current Period'}:
                          </span>{' '}
                          {tenant.paymentSummary?.nextPayment?.dueDate 
                            ? (tenant.paymentPolicy === 'MONTHLY' 
                                ? new Date(tenant.paymentSummary.nextPayment.dueDate).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
                                : tenant.paymentPolicy === 'QUARTERLY' 
                                  ? getPeriodFromDate(tenant.paymentSummary.nextPayment.dueDate, 'QUARTERLY').replace('-', ' ')
                                  : getPeriodFromDate(tenant.paymentSummary.nextPayment.dueDate, 'ANNUAL'))
                            : (tenant.paymentPolicy === 'MONTHLY' 
                                ? new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
                                : tenant.paymentPolicy === 'QUARTERLY' 
                                  ? getQuarterPeriods(tenant.rentStart, 1)[0]?.display
                                  : getAnnualPeriods(tenant.rentStart, 1)[0]?.display)
                          }
                          {tenant.paymentSummary?.nextPayment?.isOverdue && ' (OVERDUE)'}
                        </p>
                      </div>
                    </div>
                  )}
                  {/* Monthly - Month picker */}
                  {tenant.paymentPolicy === 'MONTHLY' && (
                    <div>
                      <Input
                        id="paymentPeriod"
                        type="month"
                        value={paymentForm.paymentPeriod}
                        onChange={(e) => setPaymentForm({ ...paymentForm, paymentPeriod: e.target.value })}
                        className="w-full text-gray-900"
                        required
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        Select the month for this payment
                      </p>
                    </div>
                  )}
                  {/* Quarterly - Quarter selection based on tenant's start date */}
                  {tenant.paymentPolicy === 'QUARTERLY' && tenant.rentStart && (
                    <div>
                      <div className="grid grid-cols-2 gap-3 mb-3">
                        <div>
                          <Label className="text-xs text-gray-600">
                            Year
                          </Label>
                          <select
                            value={paymentForm.paymentPeriod ? paymentForm.paymentPeriod.split('-')[0] : ''}
                            onChange={(e) => {
                              const year = e.target.value;
                              const currentQuarter = paymentForm.paymentPeriod?.split('-')[1] || 'Q1';
                              setPaymentForm({ ...paymentForm, paymentPeriod: `${year}-${currentQuarter}` });
                            }}
                            className="w-full p-2 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          >
                            {getQuarterPeriods(tenant.rentStart, 8).map((period, index) => (
                              <option key={index} value={period.startYear}>
                                {period.startYear} ({period.display})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <Label className="text-xs text-gray-600">
                            Quarter
                          </Label>
                          <select
                            value={paymentForm.paymentPeriod?.split('-')[1] || 'Q1'}
                            onChange={(e) => {
                              const quarter = e.target.value;
                              const currentYear = paymentForm.paymentPeriod?.split('-')[0] || new Date().getFullYear().toString();
                              setPaymentForm({ ...paymentForm, paymentPeriod: `${currentYear}-${quarter}` });
                            }}
                            className="w-full p-2 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          >
                            {getQuarterPeriods(tenant.rentStart, 8).map((period, index) => (
                              <option key={index} value={period.quarter}>
                                {period.quarter} ({period.display})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      {/* Quick quarter buttons based on tenant's start date */}
                      <div className="flex gap-2 flex-wrap">
                        {getQuarterPeriods(tenant.rentStart, 4).map((period, index) => (
                          <button
                            key={index}
                            type="button"
                            onClick={() => setPaymentForm({ ...paymentForm, paymentPeriod: period.value })}
                            className={`px-3 py-1 text-xs rounded-full border transition-all ${
                              paymentForm.paymentPeriod === period.value
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white text-gray-700 border-gray-300 hover:border-blue-400'
                            }`}
                          >
                            {period.quarter} ({period.display})
                          </button>
                        ))}
                      </div>
                      <p className="text-xs text-gray-500 mt-2">
                        Quarters are calculated from rent start date: {new Date(tenant.rentStart).toLocaleDateString()}
                      </p>
                    </div>
                  )}
                  {/* Annual - Year selection based on tenant's start date */}
                  {tenant.paymentPolicy === 'ANNUAL' && tenant.rentStart && (
                    <div>
                      <div>
                        <Label className="text-xs text-gray-600">
                          Year
                        </Label>
                        <select
                          value={paymentForm.paymentPeriod}
                          onChange={(e) => setPaymentForm({ ...paymentForm, paymentPeriod: e.target.value })}
                          className="w-full p-2 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          {getAnnualPeriods(tenant.rentStart, 5).map((period, index) => (
                            <option key={index} value={period.value}>
                              {period.display}
                            </option>
                          ))}
                        </select>
                      </div>
                      {/* Quick year buttons based on tenant's start date */}
                      <div className="flex gap-2 flex-wrap mt-3">
                        {getAnnualPeriods(tenant.rentStart, 5).map((period, index) => (
                          <button
                            key={index}
                            type="button"
                            onClick={() => setPaymentForm({ ...paymentForm, paymentPeriod: period.value })}
                            className={`px-3 py-1 text-xs rounded-full border transition-all ${
                              paymentForm.paymentPeriod === period.value
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white text-gray-700 border-gray-300 hover:border-blue-400'
                            }`}
                          >
                            {period.display}
                          </button>
                        ))}
                      </div>
                      <p className="text-xs text-gray-500 mt-2">
                        Years are calculated from rent start date: {new Date(tenant.rentStart).toLocaleDateString()}
                      </p>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="amountPaid" className="text-sm font-semibold text-gray-800">
                    Amount Paid <span className="text-red-500">*</span>
                  </Label>
                  {isTenantFrozen && (
                    <div className="p-2 bg-red-50 border border-red-200 rounded text-xs text-red-800">
                      <span className="font-semibold">❄️ Tenant Frozen:</span> Rent accrual is paused. Payments are limited to the balance owed before the freeze
                      {preFreezeBalance > 0 && (
                        <> — maximum <span className="font-bold">Ksh {preFreezeBalance.toLocaleString()}</span></>
                      )}
                    </div>
                  )}
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 font-semibold">Ksh</span>
                    <Input
                      id="amountPaid"
                      type="number"
                      placeholder={`Enter amount (${tenant.paymentPolicy === 'MONTHLY' ? 'monthly' : tenant.paymentPolicy === 'QUARTERLY' ? 'quarterly' : 'annual'} payment)`}
                      value={paymentForm.amountPaid}
                      onChange={(e) => setPaymentForm({ ...paymentForm, amountPaid: e.target.value })}
                      className="w-full text-gray-900 pl-12 text-lg font-semibold"
                      required
                    />
                  </div>
                  {paymentForm.amountPaid && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="mt-3 p-3 bg-gray-50 rounded-lg border space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Payment Status:</span>
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                          calculatePaymentStatus().status === 'PAID'
                            ? 'bg-green-100 text-green-800 border border-green-300'
                            : calculatePaymentStatus().status === 'PARTIAL'
                            ? 'bg-yellow-100 text-yellow-800 border border-yellow-300'
                            : 'bg-red-100 text-red-800 border border-red-300'
                        }`}>
                          {calculatePaymentStatus().status}
                        </span>
                      </div>
                      <p className="text-xs text-gray-600">{calculatePaymentStatus().details}</p>
                      {parseFloat(paymentForm.amountPaid) > 0 && parseFloat(paymentForm.amountPaid) < totalDue && (
                        <div className="mt-2">
                          <div className="flex justify-between text-xs text-gray-600 mb-1">
                            <span>Payment Progress</span>
                            <span>{((parseFloat(paymentForm.amountPaid) / totalDue) * 100).toFixed(1)}%</span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div
                              className="bg-yellow-500 h-2 rounded-full transition-all duration-300"
                              style={{ width: `${Math.min((parseFloat(paymentForm.amountPaid) / totalDue) * 100, 100)}%` }}
                            />
                          </div>
                        </div>
                      )}
                      {parseFloat(paymentForm.amountPaid) > totalDue && (
                        <div className="p-2 bg-amber-50 border border-amber-200 rounded text-xs text-amber-800">
                          <span className="font-semibold">⚠️ Overpayment:</span> Excess of Ksh {(parseFloat(paymentForm.amountPaid) - totalDue).toLocaleString()} will be handled according to your overpayment settings.
                        </div>
                      )}
                    </motion.div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="paymentNotes" className="text-sm font-semibold text-gray-800">
                    Notes (Optional)
                  </Label>
                  <Textarea
                    id="paymentNotes"
                    placeholder={`Add any additional notes about this ${tenant.paymentPolicy === 'MONTHLY' ? 'monthly' : tenant.paymentPolicy === 'QUARTERLY' ? 'quarterly' : 'annual'} payment...`}
                    value={paymentForm.notes}
                    onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                    className="min-h-20 text-gray-900"
                  />
                </div>
              </div>
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t bg-gray-50">
            <Button
              variant="outline"
              onClick={() => {
                setShowCreatePaymentDialog(false);
                setSelectedInvoiceIds([]);
                setSelectedBillInvoiceIds([]);
                setPaymentPreview(null);
              }}
              disabled={creatingPayment}
              className="min-w-24"
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreatePayment}
              disabled={
                creatingPayment ||
                !paymentForm.paymentPeriod ||
                !paymentForm.amountPaid ||
                (isTenantFrozen &&
                  (preFreezeBalance <= 0 ||
                    parseFloat(paymentForm.amountPaid || '0') > preFreezeBalance))
              }
              className="bg-blue-600 hover:bg-blue-700 min-w-24"
            >
              {creatingPayment ? (
                <>
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Processing...
                </>
              ) : (
                `Record ${tenant.paymentPolicy === 'MONTHLY' ? 'Monthly' : tenant.paymentPolicy === 'QUARTERLY' ? 'Quarterly' : 'Annual'} Payment`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment Allocation Result Dialog */}
      <Dialog open={showPaymentAllocation} onOpenChange={setShowPaymentAllocation}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-heading-color">Payment Allocation Details</DialogTitle>
            <DialogDescription>
              Detailed breakdown of how your payment was allocated
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-4">
            {allocatedInvoices.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-lg font-semibold text-gray-800">Invoices Paid/Updated</h3>
                <div className="space-y-2">
                  {allocatedInvoices.map((inv) => (
                    <div key={inv.id} className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-bold text-gray-900">{inv.invoiceNumber}</span>
                        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                          inv.newStatus === 'PAID' ? 'bg-green-100 text-green-800' :
                          inv.newStatus === 'PARTIAL' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {inv.newStatus}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-4 text-sm">
                        <div>
                          <p className="text-gray-600">Previous Balance</p>
                          <p className="font-semibold">Ksh {(inv.previousBalance ?? 0).toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Payment Applied</p>
                          <p className="font-semibold text-green-600">Ksh {(inv.paymentApplied ?? 0).toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">New Balance</p>
                          <p className="font-semibold text-red-600">Ksh {inv.newBalance.toLocaleString()}</p>
                        </div>
                      </div>
                      {inv.selectionType && (
                        <div className="mt-2 text-xs text-gray-500">
                          Allocation Method: {inv.selectionType.replace(/_/g, ' ')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {overpaymentDetails && overpaymentDetails.totalOverpayment > 0 && (
              <div className="p-4 bg-amber-50 rounded-xl border-2 border-amber-200">
                <h3 className="text-lg font-semibold text-amber-900 mb-3">Overpayment Handling</h3>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-amber-800">Total Overpayment:</span>
                    <span className="font-bold text-amber-900">Ksh {overpaymentDetails.totalOverpayment.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-amber-800">Applied to Current Period:</span>
                    <span className="font-semibold text-amber-900">Ksh {overpaymentDetails.currentPeriodPayment.toLocaleString()}</span>
                  </div>
                  {overpaymentDetails.allocations.length > 0 && (
                    <div className="mt-3">
                      <p className="text-sm font-semibold text-amber-800 mb-2">Allocations:</p>
                      <div className="space-y-2">
                        {overpaymentDetails.allocations.map((alloc, idx) => (
                          <div key={idx} className="p-2 bg-white rounded border border-amber-200 text-sm">
                            <div className="flex justify-between">
                              <span className="text-gray-700">{alloc.type.replace(/_/g, ' ')}</span>
                              <span className="font-semibold">Ksh {(alloc.amountCovered ?? alloc.amount ?? 0).toLocaleString()}</span>
                            </div>
                            {alloc.period && <div className="text-xs text-gray-500">Period: {alloc.period}</div>}
                            {alloc.invoiceNumber && <div className="text-xs text-gray-500">Invoice: {alloc.invoiceNumber}</div>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button onClick={() => setShowPaymentAllocation(false)} className="bg-blue-600 hover:bg-blue-700">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment Reports Dialog */}
      <Dialog open={showPaymentReportsDialog} onOpenChange={setShowPaymentReportsDialog}>
        <DialogContent className="max-w-6xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-heading-color">Payment Reports</DialogTitle>
            <DialogDescription className="text-gray-700">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <span className="text-sm sm:text-base">All payment reports for {tenant.fullName}</span>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {(isAdmin || isManager || permissions.payments.canDownloadReport) && (
                    <Button
                      onClick={handleDownloadPaymentReport}
                      disabled={generatingPDF || paymentReports.length === 0}
                      size="sm"
                      className="w-full sm:w-auto whitespace-nowrap"
                    >
                      {generatingPDF ? (
                        <>
                          <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Generating...
                        </>
                      ) : (
                        <>
                          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                          </svg>
                          Download Report
                        </>
                      )}
                    </Button>
                  )}
                  {(isAdmin || isManager || permissions.payments.canDownloadReport) && paymentReports.length > 0 && (
                    <WhatsAppSendButton
                      tenantId={tenant.id}
                      documentType="All Payment Reports"
                      tenantPhone={tenant.contact}
                      size="sm"
                      showLabel
                    />
                  )}
                </div>
              </div>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {paymentReportsLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
              </div>
            ) : paymentReports.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <svg className="w-16 h-16 mx-auto mb-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
                <p className="text-lg font-medium">No payment reports found</p>
                <p className="text-sm mt-1">Record your first payment to get started</p>
              </div>
            ) : (
              <div className="grid gap-4">
                {paymentReports.map((report) => (
                  <motion.div
                    key={report.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 sm:p-6 border border-gray-200 rounded-xl hover:shadow-lg transition-shadow bg-white"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start gap-4">
                      <div className="space-y-3 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                          <h3 className="text-base sm:text-lg font-bold text-gray-900">{report.paymentPeriod}</h3>
                          <span className={`px-2 sm:px-3 py-1 rounded-full text-xs font-semibold border ${getPaymentStatusColor(report.status)}`}>
                            {report.status}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 text-sm">
                          <div>
                            <p className="text-gray-500 font-medium text-xs sm:text-sm">Total Due</p>
                            <p className="text-gray-900 font-bold text-sm sm:text-base">Ksh {report.totalDue.toLocaleString()}</p>
                          </div>
                          <div>
                            <p className="text-gray-500 font-medium text-xs sm:text-sm">Amount Paid</p>
                            <p className="text-green-700 font-bold text-sm sm:text-base">Ksh {report.amountPaid.toLocaleString()}</p>
                          </div>
                          {report.arrears > 0 && (
                            <div>
                              <p className="text-gray-500 font-medium text-xs sm:text-sm">Arrears</p>
                              <p className="text-red-700 font-bold text-sm sm:text-base">Ksh {report.arrears.toLocaleString()}</p>
                            </div>
                          )}
                          <div>
                            <p className="text-gray-500 font-medium text-xs sm:text-sm">Date Paid</p>
                            <p className="text-gray-900 font-semibold text-xs sm:text-sm">
                              {new Date(report.datePaid).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        {report.notes && (
                          <div className="text-sm">
                            <p className="text-gray-500 font-medium text-xs sm:text-sm">Notes</p>
                            <p className="text-gray-700 text-xs sm:text-sm wrap-break-words">{report.notes}</p>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-row lg:flex-col gap-2 shrink-0 w-full lg:w-auto mt-2 lg:mt-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-gray-100">
                        {report.status === 'PARTIAL' && report.arrears > 0 && (isAdmin || isManager || permissions.invoices.canCreate) && (
                          <Button
                            onClick={() => openPartialPaymentInvoiceDialog(report)}
                            size="sm"
                            className="flex-1 lg:flex-none bg-yellow-600 hover:bg-yellow-700 text-xs sm:text-sm whitespace-nowrap"
                          >
                            <svg className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            <span className="hidden sm:inline">Generate Balance Invoice</span>
                            <span className="sm:hidden">Balance Invoice</span>
                          </Button>
                        )}
                        {(isAdmin || isManager || permissions.payments.canDelete) && (
                          <Button
                            onClick={() => handleDeletePaymentReport(report.id, report.paymentPeriod)}
                            variant="outline"
                            size="sm"
                            disabled={deletingPaymentReportId === report.id}
                            className="flex-1 lg:flex-none border-2 border-red-500 text-red-600 hover:bg-red-50 hover:text-red-700 font-medium transition-all duration-200 text-xs sm:text-sm whitespace-nowrap"
                          >
                            {deletingPaymentReportId === report.id ? (
                              <>
                                <svg className="animate-spin -ml-1 mr-2 h-3 w-3 sm:h-4 sm:w-4 text-red-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                <span className="hidden sm:inline">Deleting...</span>
                                <span className="sm:hidden">...</span>
                              </>
                            ) : (
                              <>
                                <svg className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                                <span className="hidden sm:inline">Delete</span>
                                <span className="sm:hidden">Del</span>
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Partial Payment Invoice Dialog */}
      <Dialog open={showPartialPaymentInvoiceDialog} onOpenChange={setShowPartialPaymentInvoiceDialog}>
        <DialogContent className="sm:max-w-125">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-heading-color">Generate Balance Invoice</DialogTitle>
            <DialogDescription className="text-gray-700">
              {selectedPartialPayment && (
                <>
                  Generate invoice for outstanding balance of{' '}
                  <span className="font-bold text-red-700">
                    Ksh {selectedPartialPayment.arrears.toLocaleString()}
                  </span>
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          {selectedPartialPayment && (
            <>
              <div className="mt-2 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                <div className="text-sm text-yellow-900">
                  Period: <span className="font-bold">{selectedPartialPayment.paymentPeriod}</span>
                </div>
                <div className="text-sm text-yellow-900">
                  Paid: Ksh {selectedPartialPayment.amountPaid.toLocaleString()} of Ksh {selectedPartialPayment.totalDue.toLocaleString()}
                </div>
              </div>
              <div className="mt-2 p-3 bg-blue-50 rounded-lg border border-blue-200">
                <div className="text-sm text-blue-900 font-medium">
                  Payment Policy: <span className="font-bold">{tenant.paymentPolicy}</span>
                </div>
              </div>
            </>
          )}
          <div className="space-y-6 py-4">
            <div className="space-y-2">
              <Label htmlFor="partialDueDate" className="text-sm font-semibold text-gray-800">
                Due Date <span className="text-red-500">*</span>
              </Label>
              <Input
                id="partialDueDate"
                type="date"
                value={partialInvoiceForm.dueDate}
                onChange={(e) => setPartialInvoiceForm({ ...partialInvoiceForm, dueDate: e.target.value })}
                className="w-full"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="partialNotes" className="text-sm font-semibold text-gray-800">
                Notes (Optional)
              </Label>
              <Textarea
                id="partialNotes"
                placeholder="Add any additional notes"
                value={partialInvoiceForm.notes}
                onChange={(e) => setPartialInvoiceForm({ ...partialInvoiceForm, notes: e.target.value })}
                className="min-h-25"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowPartialPaymentInvoiceDialog(false);
                setSelectedPartialPayment(null);
              }}
              disabled={generatingPartialInvoice}
            >
              Cancel
            </Button>
            {(isAdmin || isManager || permissions.invoices.canCreate) && (
              <Button
                onClick={handleGeneratePartialPaymentInvoice}
                disabled={generatingPartialInvoice || !partialInvoiceForm.dueDate}
                className="bg-yellow-600 hover:bg-yellow-700"
              >
                {generatingPartialInvoice ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Generating...
                  </>
                ) : (
                  'Generate Balance Invoice'
                )}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bill Invoices Dialog - With Delete button for ADMIN and MANAGER */}
      <Dialog open={showBillInvoicesDialog} onOpenChange={setShowBillInvoicesDialog}>
        <DialogContent className="max-w-6xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-heading-color">Bill Invoices</DialogTitle>
            <DialogDescription className="text-gray-700">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <span>All bill invoices for {tenant.fullName}</span>
                <div className="flex gap-2 flex-wrap">
                  {(isAdmin || isManager || permissions.payments.canDownloadBillReport) && (
                    <div className="flex items-center gap-2 p-1.5 rounded-lg border border-gray-200 bg-gray-50">
                      <Button
                        onClick={handleDownloadBillPaymentReport}
                        disabled={generatingBillPDF || billInvoices.length === 0}
                        size="sm"
                        variant="outline"
                      >
                        {generatingBillPDF ? (
                          <>
                            <svg className="animate-spin -ml-1 mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Generating...
                          </>
                        ) : (
                          <>
                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                            Bill Report
                          </>
                        )}
                      </Button>
                      <WhatsAppSendButton tenantId={tenantId} documentType="Bill Report" tenantPhone={tenant.contact} size="sm" />
                    </div>
                  )}
                  {canViewComprehensiveReport && (
                    <div className="flex items-center gap-2 p-1.5 rounded-lg border border-gray-200 bg-gray-50">
                      <Button
                        onClick={handleDownloadComprehensiveReport}
                        disabled={generatingComprehensivePDF || (paymentReports.length === 0 && billInvoices.length === 0 && (!invoices || invoices.length === 0))}
                        size="sm"
                      >
                        {generatingComprehensivePDF ? (
                          <>
                            <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Generating...
                          </>
                        ) : (
                          <>
                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                            Full Report
                          </>
                        )}
                      </Button>
                      <WhatsAppSendButton tenantId={tenantId} documentType="Full Report" tenantPhone={tenant.contact} size="sm" />
                    </div>
                  )}
                </div>
              </div>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {billInvoicesLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
              </div>
            ) : billInvoices.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <svg className="w-16 h-16 mx-auto mb-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <p className="text-lg font-medium">No bill invoices found</p>
                <p className="text-sm mt-1">Bill invoices will appear here once generated</p>
              </div>
            ) : (
              <div className="grid gap-4">
                {billInvoices.map((billInvoice) => (
                  <motion.div
                    key={billInvoice.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-6 border border-gray-200 rounded-xl hover:shadow-lg transition-shadow bg-white"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-lg font-bold text-gray-900">{billInvoice.invoiceNumber}</h3>
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${getStatusColor(billInvoice.status)}`}>
                            {billInvoice.status}
                          </span>
                          <span className="px-3 py-1 rounded-full text-xs font-semibold border bg-purple-100 text-purple-800 border-purple-200">
                            {billInvoice.billType}
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
                        <div>
                          <p className="text-gray-500 font-medium">Issue Date</p>
                          <p className="text-gray-900 font-semibold">
                            {new Date(billInvoice.issueDate).toLocaleDateString()}
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-500 font-medium">Due Date</p>
                          <p className="text-gray-900 font-semibold">
                            {new Date(billInvoice.dueDate).toLocaleDateString()}
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-500 font-medium">Units</p>
                          <p className="text-gray-900 font-bold">{billInvoice.units}</p>
                        </div>
                        <div>
                          <p className="text-gray-500 font-medium">Grand Total</p>
                          <p className="text-gray-900 font-bold">Ksh {billInvoice.grandTotal.toLocaleString()}</p>
                        </div>
                        {billInvoice.balance > 0 && (
                          <div>
                            <p className="text-gray-500 font-medium">Balance</p>
                            <p className="text-red-700 font-bold">Ksh {billInvoice.balance.toLocaleString()}</p>
                          </div>
                        )}
                      </div>
                      {billInvoice.notes && (
                        <div className="text-sm">
                          <p className="text-gray-500 font-medium">Notes</p>
                          <p className="text-gray-700">{billInvoice.notes}</p>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col gap-2 mt-4">
                      {/* Delete Button - Only visible for ADMIN and MANAGER */}
                      {(isAdmin || isManager) && (
                        <Button
                          onClick={() => handleDeleteBillInvoice(billInvoice.id, billInvoice.invoiceNumber)}
                          variant="outline"
                          size="sm"
                          disabled={deletingBillInvoiceId === billInvoice.id}
                          className="w-full bg-linear-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white font-medium shadow-md hover:shadow-lg transition-all duration-200 border border-red-700"
                        >
                          {deletingBillInvoiceId === billInvoice.id ? (
                            <>
                              <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                              </svg>
                              Deleting...
                            </>
                          ) : (
                            <>
                              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                              Delete
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Demand Letter Generation Dialog */}
      <Dialog open={showDemandLetterDialog} onOpenChange={setShowDemandLetterDialog}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <div className="shrink-0 px-6 pt-6">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-heading-color">Generate Demand Letter</DialogTitle>
              <DialogDescription className="text-gray-600">
                Generate a demand letter for {tenant.fullName} based on overdue invoices. The system will automatically calculate outstanding amounts and generate the appropriate demand letter.
              </DialogDescription>
            </DialogHeader>
          </div>
          <div className="flex-1 overflow-y-auto pr-2 -mr-2">
            <div className="space-y-6 py-4 pr-2">
              <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-yellow-600 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <div>
                    <p className="text-sm font-semibold text-yellow-800 mb-1">Automatic Generation</p>
                    <p className="text-sm text-yellow-700">
                      The system will automatically fetch all overdue invoices for this tenant and calculate the total outstanding amount.
                    </p>
                    {(isAdmin || isManager || permissions.demandLetters.canView) && (
                      <Button
                        onClick={handleViewOverdueInvoices}
                        variant="outline"
                        disabled={loadingOutstanding}
                        className="text-yellow-700 hover:text-yellow-800 p-0 h-auto mt-2 flex items-center gap-1"
                      >
                        {loadingOutstanding && (
                          <svg className="animate-spin h-4 w-4 text-yellow-700" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                        )}
                        View overdue invoices
                      </Button>
                    )}
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="demand-notes" className="text-sm font-medium text-gray-700">
                  Additional Notes (Optional)
                  <span className="text-gray-400 ml-1 font-normal">
                    - Add any instructions or specific details for the demand letter
                  </span>
                </Label>
                <Textarea
                  id="demand-notes"
                  placeholder="Example: Include a 14-day payment deadline. Mention that legal action may be pursued if payment is not received. Note any previous payment arrangements that were not honored..."
                  value={demandLetterForm.notes}
                  onChange={(e) => setDemandLetterForm({ ...demandLetterForm, notes: e.target.value })}
                  className="min-h-30 resize-y placeholder:text-gray-500 placeholder:italic placeholder:text-sm border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">
                  These notes will be incorporated into the demand letter content
                </p>
              </div>
              <div className="space-y-2 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm font-semibold text-blue-800">The demand letter will include:</p>
                <ul className="text-sm text-blue-700 space-y-1 list-disc list-inside">
                  <li>All overdue invoices with dates and amounts</li>
                  <li>Total outstanding balance</li>
                  <li>Tenant and property information</li>
                  <li>Payment instructions and deadline</li>
                  <li>Legal notice and consequences</li>
                </ul>
              </div>
              <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg">
                <p className="text-sm font-semibold text-gray-800 mb-2">Important Reminders:</p>
                <ul className="text-sm text-gray-600 space-y-1 list-disc list-inside">
                  <li>The demand letter will be saved to the tenant's documents</li>
                  <li>A notification will be sent to the tenant</li>
                  <li>You can preview the letter before finalizing</li>
                  <li>The letter will be dated with today's date</li>
                </ul>
              </div>
            </div>
          </div>
          <DialogFooter className="shrink-0 pt-4 border-t border-gray-200">
            <Button
              variant="outline"
              onClick={() => {
                setShowDemandLetterDialog(false);
                setDemandLetterForm({ demandPeriod: '', notes: '' });
              }}
              disabled={generatingDemandLetter}
              className="px-6"
            >
              Cancel
            </Button>
            {(isAdmin || isManager || permissions.demandLetters.canCreate) && (
              <Button
                onClick={handleGenerateDemandLetter}
                disabled={generatingDemandLetter}
                className="bg-red-600 hover:bg-red-700 text-white px-6"
              >
                {generatingDemandLetter ? (
                  <>
                    <motion.div
                      className="w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                    />
                    Generating...
                  </>
                ) : (
                  'Generate Demand Letter'
                )}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Overdue Invoices Dialog */}
      <Dialog open={showOverdueInvoicesDialog} onOpenChange={setShowOverdueInvoicesDialog}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-heading-color">Overdue Invoices</DialogTitle>
            <DialogDescription className="text-gray-700">
              Overdue invoices for {tenant.fullName}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {loadingOutstanding ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
              </div>
            ) : overdueInvoices.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <svg className="w-16 h-16 mx-auto mb-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <p className="text-lg font-medium">No overdue invoices found</p>
                <p className="text-sm mt-1">All invoices are up to date</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-red-800">Total Overdue Amount</p>
                      <p className="text-2xl font-bold text-red-700">
                        Ksh {overdueInvoices.reduce((sum, invoice) => sum + invoice.balance, 0).toLocaleString()}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-red-800">Overdue Invoices</p>
                      <p className="text-2xl font-bold text-red-700">{overdueInvoices.length}</p>
                    </div>
                  </div>
                </div>
                <div className="grid gap-4">
                  {overdueInvoices.map((invoice) => (
                    <motion.div
                      key={invoice.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-6 border border-gray-200 rounded-xl hover:shadow-lg transition-shadow bg-white"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-lg font-bold text-gray-900">{invoice.invoiceNumber}</h3>
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${getStatusColor(invoice.status)}`}>
                              {invoice.status}
                            </span>
                            <span className="px-3 py-1 rounded-full text-xs font-semibold border bg-red-100 text-red-800 border-red-200">
                              OVERDUE
                            </span>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-semibold text-red-700">Balance Due</p>
                            <p className="text-lg font-bold text-red-700">Ksh {invoice.balance.toLocaleString()}</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                          <div>
                            <p className="text-gray-500 font-medium">Period</p>
                            <p className="text-gray-900 font-semibold">{invoice.paymentPeriod}</p>
                          </div>
                          <div>
                            <p className="text-gray-500 font-medium">Issue Date</p>
                            <p className="text-gray-900 font-semibold">
                              {new Date(invoice.issueDate).toLocaleDateString()}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-500 font-medium">Due Date</p>
                            <p className="text-gray-900 font-semibold">
                              {new Date(invoice.dueDate).toLocaleDateString()}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-500 font-medium">Days Overdue</p>
                            <p className="text-red-700 font-bold">
                              {Math.max(0, Math.floor((Date.now() - new Date(invoice.dueDate).getTime()) / (1000 * 60 * 60 * 24)))} days
                            </p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <p className="text-gray-500 font-medium">Total Due</p>
                            <p className="text-gray-900 font-bold">Ksh {invoice.totalDue.toLocaleString()}</p>
                          </div>
                          <div>
                            <p className="text-gray-500 font-medium">Amount Paid</p>
                            <p className="text-green-700 font-semibold">Ksh {invoice.amountPaid.toLocaleString()}</p>
                          </div>
                        </div>
                        {invoice.notes && (
                          <div className="text-sm">
                            <p className="text-gray-500 font-medium">Notes</p>
                            <p className="text-gray-700">{invoice.notes}</p>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowOverdueInvoicesDialog(false)}
              className="px-6"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Demand Letters List Dialog */}
      <Dialog open={showDemandLettersListDialog} onOpenChange={setShowDemandLettersListDialog}>
        <DialogContent className="max-w-6xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-heading-color">Demand Letters</DialogTitle>
            <DialogDescription>
              All demand letters generated for {tenant.fullName}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {demandLettersLoading ? (
              <div className="flex items-center justify-center py-12">
                <motion.div
                  className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                />
              </div>
            ) : demandLetters.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-gray-800" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <p className="text-gray-800">No demand letters found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 font-semibold text-gray-700">Letter No.</th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700">Issue Date</th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700">Amount</th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700">Rental Period</th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700">Status</th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-700">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {demandLetters.map((letter) => (
                      <tr key={letter.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                        <td className="py-3 px-4 font-semibold text-gray-900">{letter.letterNumber}</td>
                        <td className="py-3 px-4 text-gray-800 font-medium">
                          {letter.issueDate ? new Date(letter.issueDate).toLocaleDateString() : 'N/A'}
                        </td>
                        <td className="py-3 px-4 font-bold text-gray-900">
                          Ksh {letter.outstandingAmount?.toLocaleString() ?? '0'}
                        </td>
                        <td className="py-3 px-4 text-gray-800 font-medium">{letter.rentalPeriod}</td>
                        <td className="py-3 px-4">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${getDemandLetterStatusColor(letter.status)}`}>
                            {letter.status}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <WhatsAppSendButton
                            tenantId={tenantId}
                            documentType="Demand Letter"
                            documentId={letter.id}
                            tenantPhone={tenant.contact}
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDownloadDemandLetter(letter.id)}
                            className="flex items-center gap-2 text-gray-800 hover:text-gray-900 border-gray-400 hover:border-gray-600 bg-white hover:bg-gray-50 font-medium"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            Download
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Freeze / Unfreeze Dialog */}
      <Dialog open={freezeDialogOpen} onOpenChange={setFreezeDialogOpen}>
        <DialogContent className="sm:max-w-md max-h-[90vh] flex flex-col overflow-hidden">
          <div className="shrink-0">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-heading-color">
                {freezeAction === 'freeze' ? 'Freeze Tenant' : 'Unfreeze Tenant'}
              </DialogTitle>
              <DialogDescription className="text-gray-700">
                {freezeAction === 'freeze'
                  ? `Stop rent accrual for ${tenant.fullName} from the effective date. While frozen, no new invoices can be generated and payments are limited to the pre-freeze balance.`
                  : `Resume rent accrual for ${tenant.fullName} from the effective date.`}
              </DialogDescription>
            </DialogHeader>
          </div>
          <div className="space-y-6 py-4 flex-1 overflow-y-auto pr-2">
            {freezeAction === 'freeze' ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="freezeStartDate" className="text-sm font-semibold text-gray-800">
                    Freeze Start Date <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="freezeStartDate"
                    type="date"
                    value={freezeStartDate || new Date().toISOString().split('T')[0]}
                    onChange={(e) => setFreezeStartDate(e.target.value)}
                    className="w-full text-gray-800"
                  />
                  <p className="text-xs text-gray-500">
                    Rent stops accruing from this date. Defaults to today if left empty.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="freezeEndDate" className="text-sm font-semibold text-gray-800">
                    Freeze End Date (Optional)
                  </Label>
                  <Input
                    id="freezeEndDate"
                    type="date"
                    value={freezeEndDate}
                    onChange={(e) => setFreezeEndDate(e.target.value)}
                    className="w-full text-gray-800"
                  />
                  <p className="text-xs text-gray-500">
                    Leave empty for an open-ended freeze. You can unfreeze manually at any time.
                  </p>
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="unfreezeDate" className="text-sm font-semibold text-gray-800">
                  Unfreeze Effective Date
                </Label>
                <Input
                  id="unfreezeDate"
                  type="date"
                  value={unfreezeDate}
                  onChange={(e) => setUnfreezeDate(e.target.value)}
                  className="w-full text-gray-800"
                />
                <p className="text-xs text-gray-500">
                  Rent accrual resumes from this date.
                </p>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="freezeReason" className="text-sm font-semibold text-gray-800">
                Reason (Optional)
              </Label>
              <Textarea
                id="freezeReason"
                placeholder={
                  freezeAction === 'freeze'
                    ? 'e.g., Tenant traveling abroad, pending lease renewal, dispute under review...'
                    : 'e.g., Tenant returned, payment plan agreed...'
                }
                value={freezeReason}
                onChange={(e) => setFreezeReason(e.target.value)}
                className="min-h-20 text-gray-800"
              />
            </div>
            {freezeAction === 'freeze' && (
              <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
                <div className="flex items-start gap-2">
                  <svg className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-amber-800">What happens when frozen</p>
                    <ul className="text-xs text-amber-700 mt-1 list-disc list-inside space-y-0.5">
                      <li>Rent stops accruing from the freeze start date</li>
                      <li>No new invoices can be generated for this tenant</li>
                      <li>Payments can only be recorded against the balance owed before the freeze</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="shrink-0 border-t pt-4 mt-auto">
            <Button
              variant="outline"
              onClick={() => setFreezeDialogOpen(false)}
              disabled={freezeSubmitting}
            >
              Cancel
            </Button>
            <Button
              onClick={handleFreezeSubmit}
              disabled={
                freezeSubmitting ||
                (freezeAction === 'freeze' &&
                  freezeStartDate !== '' &&
                  freezeEndDate !== '' &&
                  freezeEndDate <= freezeStartDate)
              }
              className={freezeAction === 'freeze' ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}
            >
              {freezeSubmitting ? (
                <>
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Processing...
                </>
              ) : (
                freezeAction === 'freeze' ? 'Freeze Tenant' : 'Unfreeze Tenant'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}