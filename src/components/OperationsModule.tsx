import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Lock,
  MapPin,
  PackageCheck,
  Pencil,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  BookingLineItem,
  CampaignPhotoFieldKey,
  CampaignPhotoSet,
  CampaignPhotoStage,
  ConfirmLaterReason,
  ExpenseRecord,
  FlexReceiptRecord,
  LandlordAgreementRecord,
  LandlordPaymentRecord,
  MountingBranchPart,
  MountingExecutionJob,
  MountingExecutionMode,
  PurchaseOrderBudgetLineItem,
  PurchaseOrderLineItem,
  PurchaseOrderRecord,
  WorkOrderStatus,
} from '../types';
import {
  SiteExpenseVoucherPreviewData,
  exportFlexReceiptRegisterExcel,
  exportLandlordPaymentReceiptPdf,
  exportPurchaseOrderPdf,
  exportSiteExpenseLedger,
  exportSiteExpenseVoucherPdf,
  formatLedgerDdMmYyyy,
  numberToIndianWords,
} from '../utils/exporters';
import { resolveSiteImage, sanitizeDownloadHref, sanitizeImageSrc } from '../utils/siteAssets';
import { ActualBillingSheet } from './ActualBillingSheet';
import { WorkOrderModal } from './WorkOrderModal';
import {
  WorkOrderSummaryDashboard,
  resolveWorkOrderStatus,
} from './WorkOrderSummaryDashboard';
import { DashboardHeader } from './DashboardHeader';
import { MountingJobRegisterPanel } from './MountingJobRegisterPanel';
import { HoardingElectricityPanel } from './HoardingElectricityPanel';
import {
  DepartmentTasksBanner,
  DepartmentTasksPanel,
} from './DepartmentTasksPanel';

type BranchMountingTab =
  | 'mounting-silchar'
  | 'mounting-meghalaya'
  | 'mounting-tripura'
  | 'mounting-guwahati';

type AssignMountingSubTab = 'queue' | BranchMountingTab;

type OpsTab =
  | 'booking-confirmation'
  | 'flex-receipt'
  | 'assign-mounting'
  | 'mounting-register'
  | 'ops-po'
  | 'expenses'
  | 'hoarding-electricity'
  | 'actual-billing'
  | 'landlords'
  | 'campaign-photos'
  | 'dept-tasks';

const CAMPAIGN_PHOTO_FIELDS = [
  { key: 'gpsShortView', label: '1. GPS Short View' },
  { key: 'gpsLongView', label: '2. GPS Long View' },
  { key: 'paperDatedShortView', label: '3. Paper Dated Short View' },
  { key: 'paperDatedLongView', label: '4. Paper Dated Long View' },
  { key: 'viewAppsPhoto', label: '5. View Apps Photo' },
  { key: 'highResShortView', label: '6. High Res Short View' },
  { key: 'highResLongView', label: '7. High Res Long View' },
] as const;

const formatTime12h = (hhmm?: string): string => {
  if (!hhmm || !/^\d{2}:\d{2}/.test(hhmm)) return '';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${mStr.slice(0, 2)} ${suffix}`;
};

const formatIsoDateTime = (iso?: string): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} · ${formatTime12h(`${hh}:${min}`)}`;
};

const formatDateAndTime = (
  dateStr?: string,
  timeStr?: string,
  fallbackIso?: string
): string => {
  if (dateStr && timeStr) {
    return `${dateStr} · ${formatTime12h(timeStr)}`;
  }
  if (fallbackIso) {
    const formatted = formatIsoDateTime(fallbackIso);
    if (dateStr && formatted.includes('·')) {
      return `${dateStr} · ${formatted.split('·')[1].trim()}`;
    }
    return formatted;
  }
  return dateStr || '—';
};

const MOUNTING_BRANCH_PARTS: MountingBranchPart[] = [
  'Sent to Silchar Branch FOR MOUNTING',
  'Sent to Meghalaya Branch FOR MOUNTING',
  'Sent to Tripura Branch FOR MOUNTING',
  'Sent to Guwahati HO FOR MOUNTING',
];

const MOUNTING_BRANCH_SHORT_LABEL: Record<MountingBranchPart, string> = {
  'Sent to Silchar Branch FOR MOUNTING': 'Silchar Branch',
  'Sent to Meghalaya Branch FOR MOUNTING': 'Meghalaya Branch',
  'Sent to Tripura Branch FOR MOUNTING': 'Tripura Branch',
  'Sent to Guwahati HO FOR MOUNTING': 'Guwahati HO',
};

const MOUNTING_BRANCH_TAB_LABEL: Record<MountingBranchPart, string> = {
  'Sent to Silchar Branch FOR MOUNTING': 'SILCHAR BRANCH MOUNTING / OTHER EXECUTION JOB',
  'Sent to Meghalaya Branch FOR MOUNTING': 'MEGHALAYA BRANCH MOUNTING / OTHER EXECUTION JOB',
  'Sent to Tripura Branch FOR MOUNTING': 'TRIPURA BRANCH MOUNTING / OTHER EXECUTION JOB',
  'Sent to Guwahati HO FOR MOUNTING': 'GUWAHATI HO MOUNTING / OTHER EXECUTION JOB',
};

const GUWAHATI_HO_BRANCH: MountingBranchPart = 'Sent to Guwahati HO FOR MOUNTING';

const BRANCH_TAB_TO_PART: Record<BranchMountingTab, MountingBranchPart> = {
  'mounting-silchar': 'Sent to Silchar Branch FOR MOUNTING',
  'mounting-meghalaya': 'Sent to Meghalaya Branch FOR MOUNTING',
  'mounting-tripura': 'Sent to Tripura Branch FOR MOUNTING',
  'mounting-guwahati': 'Sent to Guwahati HO FOR MOUNTING',
};

const PART_TO_BRANCH_TAB: Record<MountingBranchPart, BranchMountingTab> = {
  'Sent to Silchar Branch FOR MOUNTING': 'mounting-silchar',
  'Sent to Meghalaya Branch FOR MOUNTING': 'mounting-meghalaya',
  'Sent to Tripura Branch FOR MOUNTING': 'mounting-tripura',
  'Sent to Guwahati HO FOR MOUNTING': 'mounting-guwahati',
};

export const OperationsModule: React.FC = () => {
  const {
    db,
    currentUser,
    superAdminAuth,
    requestSuperAdmin,
    apiRequest,
    refreshState,
    sectionTabs,
    setSectionTab,
  } = useApp();
  const tab = (sectionTabs.operations as OpsTab) || 'booking-confirmation';
  const setTab = (next: OpsTab) => setSectionTab('operations', next);
  const [notice, setNotice] = useState<string | null>(null);
  const [woStatusFilter, setWoStatusFilter] = useState<'All' | WorkOrderStatus>('All');
  const [updatingWoStatusId, setUpdatingWoStatusId] = useState<string | null>(null);
  const [confirmLaterOpenKey, setConfirmLaterOpenKey] = useState<string | null>(null);
  const [superAdminModifyOpenKey, setSuperAdminModifyOpenKey] = useState<string | null>(null);
  const [confirmLaterReason, setConfirmLaterReason] =
    useState<ConfirmLaterReason>('Landlord Issue');
  const [confirmLaterRemarks, setConfirmLaterRemarks] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const handleUpdateWorkOrderStatus = async (
    poId: string,
    nextStatus: WorkOrderStatus
  ) => {
    setUpdatingWoStatusId(poId);
    try {
      const updated = await apiRequest<PurchaseOrderRecord>(
        `/api/purchase-orders/${poId}/status`,
        'PATCH',
        {
          workOrderStatus: nextStatus,
          actor: currentUser.name,
        }
      );
      setNotice(`Work Order ${updated.poNumber} marked as ${nextStatus}.`);
    } catch (err) {
      setNotice(
        err instanceof Error
          ? err.message
          : 'Failed to update Work Order status.'
      );
    } finally {
      setUpdatingWoStatusId(null);
    }
  };

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  const UNDO_WINDOW_MS = 30 * 60 * 1000;
  const canSuperAdminModify =
    currentUser.role === 'Super Admin' || Boolean(superAdminAuth);

  const getUndoWindowStatus = (
    li?: BookingLineItem,
    linkedJob?: MountingExecutionJob
  ): { withinWindow: boolean; remainingMinutes: number } => {
    if (!li) return { withinWindow: false, remainingMinutes: 0 };
    const rawTs =
      li.executionConfirmedAt ||
      linkedJob?.updatedAt ||
      (li.executionConfirmedDate ? `${li.executionConfirmedDate}T00:00:00` : '');
    if (!rawTs) return { withinWindow: false, remainingMinutes: 0 };
    const ts = new Date(rawTs).getTime();
    if (Number.isNaN(ts)) return { withinWindow: false, remainingMinutes: 0 };
    const elapsed = nowMs - ts;
    if (elapsed <= UNDO_WINDOW_MS) {
      const rem = Math.max(1, Math.ceil((UNDO_WINDOW_MS - elapsed) / 60000));
      return { withinWindow: true, remainingMinutes: rem };
    }
    return { withinWindow: false, remainingMinutes: 0 };
  };

  const isExecutionConfirmedStatus = (status?: string) =>
    status === 'Confirmed for Execution' ||
    status === 'Assigned to Worker' ||
    status === 'Completed';
  const nowObj = new Date();
  const todayIso = `${nowObj.getFullYear()}-${String(nowObj.getMonth() + 1).padStart(2, '0')}-${String(nowObj.getDate()).padStart(2, '0')}`;
  const currentTimeHHMM = `${String(nowObj.getHours()).padStart(2, '0')}:${String(nowObj.getMinutes()).padStart(2, '0')}`;

  // Flex Receipt Register form & daily filter state
  const activeBookingSites = useMemo(() => {
    const rows: {
      key: string;
      bookingId: string;
      bookingNo: string;
      lineItemId: string;
      siteId: string;
      siteCode: string;
      siteLocation: string;
      clientName: string;
      campaignName: string;
      totalSqFt: number;
      mountingOption: string;
      periodLabel: string;
      suggestedPrinter: string;
      linkedPoNo: string;
      workerId?: string;
    }[] = [];
    for (const b of db.bookings) {
      if (b.status !== 'Confirmed' && b.status !== 'Sent to Execution') continue;
      for (const li of b.lineItems) {
        const linkedPo =
          db.purchaseOrders.find(
            (po) =>
              (po.poCategory === 'Flex Printing' || po.poCategory === 'Flex Other') &&
              ((po.linkedLineItemIds && po.linkedLineItemIds.includes(li.id)) ||
                (po.items && po.items.some((it) => it.siteId === li.siteId) && (!po.campaignName || po.campaignName === b.campaignName)) ||
                (po.linkedBookingNos &&
                  po.linkedBookingNos.includes(b.bookingNo) &&
                  (po.siteId === li.siteId ||
                    Boolean(po.items?.some((it) => it.siteId === li.siteId)))) ||
                (po.siteId === li.siteId && po.campaignName === b.campaignName))
          ) ||
          db.purchaseOrders.find(
            (po) =>
              (po.poCategory === 'Flex Printing' || po.poCategory === 'Flex Other') &&
              (po.siteId === li.siteId ||
                Boolean(po.items?.some((it) => it.siteId === li.siteId)))
          );
        const linkedJob = db.mountingJobs.find(
          (j) =>
            (j.bookingId === b.id && j.lineItemId === li.id) ||
            (j.bookingId === b.id && j.siteId === li.siteId)
        );
        const suggestedPrinter = linkedPo?.vendorOrWorkerName
          ? linkedPo.vendorOrWorkerName
          : li.mountingOption === 'Mounting by Client'
          ? `Client Supplied (${b.clientName})`
          : `Client / Store (${b.clientName})`;
        rows.push({
          key: `${b.id}::${li.id}`,
          bookingId: b.id,
          bookingNo: b.bookingNo,
          lineItemId: li.id,
          siteId: li.siteId,
          siteCode: li.siteCode,
          siteLocation: li.siteLocation,
          clientName: b.clientName,
          campaignName: b.campaignName,
          totalSqFt: li.totalSqFt,
          mountingOption: li.mountingOption || 'Mounting Execution',
          periodLabel: li.periodFrom
            ? `${li.periodFrom} → ${li.periodTo}`
            : 'Job Only',
          suggestedPrinter,
          linkedPoNo: linkedPo?.poNumber || '',
          workerId: linkedJob?.workerId,
        });
      }
    }
    return rows;
  }, [db.bookings, db.purchaseOrders, db.mountingJobs]);

  const [flxReceivedDate, setFlxReceivedDate] = useState(todayIso);
  const [flxReceivedTime, setFlxReceivedTime] = useState(currentTimeHHMM);
  const [flxSelectedKey, setFlxSelectedKey] = useState<string>('manual');
  const [flxManualSiteId, setFlxManualSiteId] = useState(db.inventory[0]?.id || '');
  const [flxSelectedSiteIds, setFlxSelectedSiteIds] = useState<string[]>(() =>
    db.inventory[0]?.id ? [db.inventory[0].id] : []
  );
  const [flxSitePickerOpen, setFlxSitePickerOpen] = useState(false);
  const [flxSiteSearch, setFlxSiteSearch] = useState('');
  const [flxManualClient, setFlxManualClient] = useState('');
  const [flxManualCampaign, setFlxManualCampaign] = useState('');
  const [flxPrinterOrSource, setFlxPrinterOrSource] = useState('');
  const [flxRollsOrQty, setFlxRollsOrQty] = useState('1');
  const [flxCondition, setFlxCondition] = useState<
    'Good / Ready' | 'Damaged / Reprint Needed'
  >('Good / Ready');
  const [flxRemarks, setFlxRemarks] = useState('');
  const [flxMoveToMountingJob, setFlxMoveToMountingJob] = useState(true);
  const [lastGeneratedReceipt, setLastGeneratedReceipt] =
    useState<FlexReceiptRecord | null>(null);
  const [lastGeneratedReceipts, setLastGeneratedReceipts] = useState<
    FlexReceiptRecord[]
  >([]);

  const [flxFilterDate, setFlxFilterDate] = useState('');
  const [flxFilterStatus, setFlxFilterStatus] = useState<
    'ALL' | 'Received (In Store)' | 'Dispatched to Worker'
  >('ALL');
  const [flxSearch, setFlxSearch] = useState('');

  const nextFlexReceiptNo = useMemo(() => {
    let maxSeq = 0;
    for (const r of db.flexReceipts || []) {
      const m = /(\d+)$/.exec(r.receiptNo || '');
      if (m) {
        const n = Number(m[1]);
        if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
      }
    }
    return `BNAS-FLX-2026-${String(maxSeq + 1).padStart(3, '0')}`;
  }, [db.flexReceipts]);

  const selectedBookingSite = activeBookingSites.find((r) => r.key === flxSelectedKey);

  const flxSelectedSites = useMemo(() => {
    const idSet = new Set(flxSelectedSiteIds);
    return db.inventory.filter((s) => idSet.has(s.id));
  }, [db.inventory, flxSelectedSiteIds]);

  // Keep Qty / Rolls automatically equal to the number of selected site codes (e.g. 3 sites = 3 qty)
  useEffect(() => {
    setFlxRollsOrQty(String(flxSelectedSites.length));
  }, [flxSelectedSites.length]);

  const flxSameBookingSiteIds = useMemo(() => {
    if (!selectedBookingSite) return [] as string[];
    const seen = new Set<string>();
    const ids: string[] = [];
    for (const row of activeBookingSites) {
      if (row.bookingId === selectedBookingSite.bookingId && row.siteId && !seen.has(row.siteId)) {
        seen.add(row.siteId);
        ids.push(row.siteId);
      }
    }
    return ids;
  }, [activeBookingSites, selectedBookingSite]);

  const toggleFlxSiteId = (siteId: string) => {
    setFlxSelectedSiteIds((prev) => {
      const exists = prev.includes(siteId);
      const next = exists ? prev.filter((id) => id !== siteId) : [...prev, siteId];
      if (next.length === 1) {
        setFlxManualSiteId(next[0]);
        if (flxSelectedKey === 'manual') {
          const matched = activeBookingSites.find((r) => r.siteId === next[0]);
          if (matched) {
            setFlxManualClient(matched.clientName);
            setFlxManualCampaign(matched.campaignName);
            setFlxPrinterOrSource(matched.suggestedPrinter);
          }
        }
      } else if (next.length > 1) {
        setFlxManualSiteId(next[0]);
      }
      return next;
    });
  };

  const filteredFlexReceipts = useMemo(() => {
    const list = db.flexReceipts || [];
    const q = flxSearch.trim().toLowerCase();
    return list.filter((r) => {
      if (flxFilterDate && r.receivedDate !== flxFilterDate && r.despatchDate !== flxFilterDate) {
        return false;
      }
      if (flxFilterStatus !== 'ALL' && r.despatchStatus !== flxFilterStatus) {
        return false;
      }
      if (q) {
        const hay = `${r.receiptNo} ${r.siteCode} ${r.siteLocation} ${r.bookingNo || ''} ${r.clientName} ${r.campaignName} ${r.printerOrSource} ${r.workerName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [db.flexReceipts, flxFilterDate, flxFilterStatus, flxSearch]);

  // Assign Mounting Job sub-tabs (Queue + 4 separate branch tabs under main head Assign Mounting Job)
  const [assignMountingSubTab, setAssignMountingSubTab] =
    useState<AssignMountingSubTab>('queue');
  const activeBranchTabPart: MountingBranchPart | null =
    tab === 'assign-mounting' && assignMountingSubTab !== 'queue'
      ? BRANCH_TAB_TO_PART[assignMountingSubTab]
      : null;
  const openBranchSubTab = (branch: MountingBranchPart) => {
    setAssignMountingSubTab(PART_TO_BRANCH_TAB[branch]);
    setTab('assign-mounting');
  };
  const [mountingSearch, setMountingSearch] = useState('');
  const [selectedWoJobIds, setSelectedWoJobIds] = useState<string[]>([]);
  const [woPrintClientName, setWoPrintClientName] = useState<boolean>(true);
  const [woPrintCampaignName, setWoPrintCampaignName] = useState<boolean>(true);
  const [woJobBookRefNo, setWoJobBookRefNo] = useState<string>('');
  const [woRemoveBookRefNo, setWoRemoveBookRefNo] = useState<string>('');
  const [woIssuing, setWoIssuing] = useState(false);
  const [woError, setWoError] = useState<string | null>(null);
  const [workerRateDrafts, setWorkerRateDrafts] = useState<
    Record<string, { isFixedRate: boolean; rateInput: string }>
  >({});
  const [activeWorkOrderModal, setActiveWorkOrderModal] = useState<{
    poId: string;
    mode: 'view' | 'edit';
    adminAuth?: { userId: string; password: string };
  } | null>(null);

  const openAdminModifyWorkOrder = (poId: string) => {
    requestSuperAdmin((auth) => {
      setActiveWorkOrderModal({ poId, mode: 'edit', adminAuth: auth });
    });
  };

  const issueGuwahatiWorkOrder = async (
    jobs: MountingExecutionJob[],
    printClientName: boolean,
    printCampaignName: boolean
  ) => {
    setWoError(null);
    if (jobs.length === 0) {
      setWoError('Select at least one Guwahati HO mounting job to issue a Work Order.');
      return;
    }
    const missingWorker = jobs.find((j) => !j.workerId && !j.workerName);
    if (missingWorker) {
      setWoError(
        `Please select a Worker (From Master) for ${missingWorker.siteCode} (${missingWorker.bookingNo}) before issuing a Work Order.`
      );
      return;
    }
    const workerKeys = new Set(
      jobs.map((j) => (j.workerId || j.workerName || '').trim())
    );
    if (workerKeys.size > 1) {
      setWoError(
        'One consolidated Work Order can only combine mounting jobs assigned to the SAME worker.'
      );
      return;
    }

    const primaryJob = jobs[0];
    const workerRec = db.masters.workers.find(
      (w) =>
        (primaryJob.workerId && w.id === primaryJob.workerId) ||
        (primaryJob.workerName && w.name === primaryJob.workerName)
    );
    const workerName = workerRec?.name || primaryJob.workerName || 'Assigned Crew';
    const items: PurchaseOrderLineItem[] = jobs.map((j) => {
      const isFixed = Boolean(j.isFixedRate);
      const rate = Number(j.ratePerSqFt || 4.5);
      const amt = isFixed
        ? Number(j.jobAmount || 0)
        : j.jobAmount || Math.round(rate * Number(j.totalSqFt || 0));
      const matchedSite = db.inventory.find(
        (s) => (j.siteId && s.id === j.siteId) || (j.siteCode && s.code === j.siteCode)
      );
      return {
        mountingJobId: j.id,
        bookingNo: j.bookingNo,
        siteId: j.siteId,
        siteCode: j.siteCode,
        siteLocation: j.siteLocation,
        size:
          matchedSite && matchedSite.widthFt && matchedSite.heightFt
            ? `${matchedSite.widthFt} x ${matchedSite.heightFt} ft`
            : undefined,
        widthFt: matchedSite?.widthFt,
        heightFt: matchedSite?.heightFt,
        lightingType: matchedSite?.type || undefined,
        clientName: j.clientName,
        campaignName: j.campaignName,
        executionMode: j.executionMode || 'Direct from HO',
        jobStatus: j.status,
        totalSqFt: Number(j.totalSqFt || 0),
        rate: isFixed ? 0 : rate,
        amount: amt,
        isFixedRate: isFixed,
      };
    });
    const totalSqFt = items.reduce((sum, it) => sum + it.totalSqFt, 0);
    const totalAmount = items.reduce((sum, it) => sum + it.amount, 0);
    const linkedBookingNos = Array.from(
      new Set(jobs.map((j) => j.bookingNo).filter(Boolean))
    );
    const uniqueClients = Array.from(
      new Set(jobs.map((j) => j.clientName).filter(Boolean))
    );
    const uniqueCampaigns = Array.from(
      new Set(jobs.map((j) => j.campaignName).filter(Boolean))
    );
    const uniqueModes = Array.from(
      new Set(items.map((it) => it.executionMode || 'Direct from HO'))
    );

    setWoIssuing(true);
    try {
      const po = await apiRequest<PurchaseOrderRecord>('/api/purchase-orders', 'POST', {
        documentType: 'Work Order',
        department: 'Operations',
        poCategory:
          jobs.length === 1 && primaryJob.mountingOption === 'Flex Printing'
            ? 'Flex Printing'
            : 'Mounting Execution',
        mountingJobId: primaryJob.id,
        mountingJobIds: jobs.map((j) => j.id),
        mountingOption: primaryJob.mountingOption || 'Mounting Execution',
        workerId: workerRec?.id || primaryJob.workerId,
        workerMobile: workerRec?.mobileNo,
        vendorOrWorkerName: workerName,
        siteId: jobs.length === 1 ? primaryJob.siteId : undefined,
        siteCode:
          jobs.length === 1
            ? primaryJob.siteCode
            : `${jobs.length} Sites (${jobs.map((j) => j.siteCode).join(', ')})`,
        size: jobs.length === 1 ? items[0]?.size : undefined,
        lightingType: jobs.length === 1 ? items[0]?.lightingType : undefined,
        jobBookRefNo: woJobBookRefNo.trim() || undefined,
        removeBookRefNo: woRemoveBookRefNo.trim() || undefined,
        items,
        linkedBookingNos,
        clientName: uniqueClients.join(', '),
        campaignName: uniqueCampaigns.join(', '),
        executionMode: uniqueModes.length === 1 ? uniqueModes[0] : 'Direct from HO',
        printClientName,
        printCampaignName,
        printClientAndCampaign: printClientName && printCampaignName,
        totalSqFt,
        rate: jobs.length === 1 ? items[0].rate : undefined,
        amount: totalAmount,
        description:
          jobs.length > 1
            ? `Consolidated Mounting Work Order (${jobs.length} jobs) for ${workerName} — ${GUWAHATI_HO_BRANCH}.`
            : `${
                primaryJob.mountingOption === 'Flex Printing'
                  ? 'Flex printing job'
                  : 'Flex mounting execution'
              } at ${primaryJob.siteLocation} (${GUWAHATI_HO_BRANCH}). Remarks: ${
                primaryJob.marketingRemarks || 'Standard'
              }`,
        createdBy: currentUser.name,
      });
      await refreshState();
      exportPurchaseOrderPdf(po, {
        printClientName,
        printCampaignName,
        inventory: db.inventory,
      });
      setSelectedWoJobIds((prev) => prev.filter((id) => !jobs.some((j) => j.id === id)));
      setWoJobBookRefNo('');
      setWoRemoveBookRefNo('');
      const printSummary =
        printClientName && printCampaignName
          ? 'With Client & Campaign'
          : printClientName
          ? 'Client Name Only'
          : printCampaignName
          ? 'Campaign Name Only'
          : 'Without Client & Campaign';
      setNotice(
        `Work Order ${po.poNumber} (A4 PDF · ${jobs.length} job${
          jobs.length > 1 ? 's' : ''
        } · ${printSummary}) issued for ${workerName}.`
      );
      setActiveWorkOrderModal({ poId: po.id, mode: 'view' });
    } catch (err) {
      setWoError(err instanceof Error ? err.message : 'Failed to issue Work Order.');
    } finally {
      setWoIssuing(false);
    }
  };

  const getJobMountingBranch = (job: MountingExecutionJob): MountingBranchPart => {
    if (job.mountingBranch && MOUNTING_BRANCH_PARTS.includes(job.mountingBranch)) {
      return job.mountingBranch;
    }
    const site =
      db.inventory.find(
        (s) => (job.siteId && s.id === job.siteId) || (job.siteCode && s.code === job.siteCode)
      ) || null;
    const hay = [
      site?.state || '',
      site?.zone || '',
      site?.location || '',
      job.siteCode || '',
      job.siteLocation || '',
    ]
      .join(' ')
      .toLowerCase();

    if (
      hay.includes('silchar') ||
      hay.includes('barak') ||
      hay.includes('brk') ||
      hay.includes('karimganj') ||
      hay.includes('hailakandi')
    ) {
      return 'Sent to Silchar Branch FOR MOUNTING';
    }
    if (
      hay.includes('meghalaya') ||
      hay.includes('shillong') ||
      hay.includes('shl') ||
      hay.includes('tura')
    ) {
      return 'Sent to Meghalaya Branch FOR MOUNTING';
    }
    if (
      hay.includes('tripura') ||
      hay.includes('agartala') ||
      hay.includes('agt') ||
      hay.includes('udaipur')
    ) {
      return 'Sent to Tripura Branch FOR MOUNTING';
    }
    return 'Sent to Guwahati HO FOR MOUNTING';
  };

  const isJobBranchConfirmedFrozen = (job?: MountingExecutionJob): boolean =>
    Boolean(
      job &&
        job.mountingBranch &&
        MOUNTING_BRANCH_PARTS.includes(job.mountingBranch) &&
        job.branchAssignedBy &&
        job.branchAssignedAt
    );

  const branchConfirmedMountingJobs = useMemo(
    () => db.mountingJobs.filter((job) => isJobBranchConfirmedFrozen(job)),
    [db.mountingJobs]
  );

  const getFirstMountingPhotoForJob = (
    job: MountingExecutionJob
  ): CampaignPhotoSet | undefined => {
    const sets = db.campaignPhotos || [];
    return (
      sets.find(
        (p) =>
          p.stage === 'First Mounting' &&
          p.bookingId === job.bookingId &&
          (p.siteId === job.siteId || p.siteCode === job.siteCode)
      ) ||
      sets.find(
        (p) =>
          p.stage === 'First Mounting' &&
          p.bookingNo === job.bookingNo &&
          p.siteCode === job.siteCode
      ) ||
      (job.firstMountingPhotoId
        ? sets.find((p) => p.id === job.firstMountingPhotoId)
        : undefined)
    );
  };

  const filteredMountingJobs = useMemo(() => {
    const q = mountingSearch.trim().toLowerCase();
    return branchConfirmedMountingJobs.filter((job) => {
      const branch = getJobMountingBranch(job);
      if (activeBranchTabPart && branch !== activeBranchTabPart) {
        return false;
      }
      if (!q) return true;
      const hay = `${job.siteCode} ${job.bookingNo} ${job.clientName} ${job.campaignName} ${job.siteLocation} ${job.workerName || ''} ${branch} ${job.flexReceiptNo || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [branchConfirmedMountingJobs, db.inventory, activeBranchTabPart, mountingSearch]);

  const mountingBranchSummaries = useMemo(() => {
    return MOUNTING_BRANCH_PARTS.map((branch) => {
      const items = branchConfirmedMountingJobs.filter(
        (job) => getJobMountingBranch(job) === branch
      );
      const mountedCount = items.filter((j) => j.status === 'Mounted').length;
      const assignedCount = items.filter((j) => j.status === 'Worker Assigned').length;
      const queuedCount = items.filter(
        (j) => j.status === 'Queued for Execution' || j.status === 'Remounting Required'
      ).length;
      const totalSqFt = items.reduce((sum, j) => sum + Number(j.totalSqFt || 0), 0);
      return {
        branch,
        tabId: PART_TO_BRANCH_TAB[branch],
        total: items.length,
        mountedCount,
        assignedCount,
        queuedCount,
        totalSqFt,
      };
    });
  }, [branchConfirmedMountingJobs, db.inventory]);

  const groupedMountingBranches = useMemo(() => {
    if (!activeBranchTabPart) {
      return [] as [MountingBranchPart, MountingExecutionJob[]][];
    }
    const items = filteredMountingJobs.filter(
      (job) => getJobMountingBranch(job) === activeBranchTabPart
    );
    return [[activeBranchTabPart, items]] as [MountingBranchPart, MountingExecutionJob[]][];
  }, [filteredMountingJobs, activeBranchTabPart, db.inventory]);

  // Dedicated Assign Mounting Job tab state (Strictly Booking Confirmed + Confirm Later from Booking Confirm*)
  const [assignBranchFilter, setAssignBranchFilter] = useState<
    'ALL' | 'UNASSIGNED' | MountingBranchPart
  >('ALL');
  const [assignPartFilter, setAssignPartFilter] = useState<
    'all' | 'confirmed' | 'confirm-later'
  >('all');
  const [assignSearch, setAssignSearch] = useState('');
  const [selectedAssignRowKeys, setSelectedAssignRowKeys] = useState<string[]>([]);
  const [rowBranchDrafts, setRowBranchDrafts] = useState<
    Record<string, MountingBranchPart | ''>
  >({});
  const [rowWorkerDrafts, setRowWorkerDrafts] = useState<
    Record<string, { workerId?: string; isFixedRate?: boolean; rateInput?: string }>
  >({});
  const [savingRowWorkerKey, setSavingRowWorkerKey] = useState<string | null>(null);
  const [assigningRowKey, setAssigningRowKey] = useState<string | null>(null);
  const [bulkAssigning, setBulkAssigning] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  const inferBranchForSite = (
    siteId?: string,
    siteCode?: string,
    siteLocation?: string
  ): MountingBranchPart => {
    const site =
      db.inventory.find(
        (s) => (siteId && s.id === siteId) || (siteCode && s.code === siteCode)
      ) || null;
    const hay = [
      site?.state || '',
      site?.zone || '',
      site?.location || '',
      siteCode || '',
      siteLocation || '',
    ]
      .join(' ')
      .toLowerCase();

    if (
      hay.includes('silchar') ||
      hay.includes('barak') ||
      hay.includes('brk') ||
      hay.includes('karimganj') ||
      hay.includes('hailakandi')
    ) {
      return 'Sent to Silchar Branch FOR MOUNTING';
    }
    if (
      hay.includes('meghalaya') ||
      hay.includes('shillong') ||
      hay.includes('shl') ||
      hay.includes('tura')
    ) {
      return 'Sent to Meghalaya Branch FOR MOUNTING';
    }
    if (
      hay.includes('tripura') ||
      hay.includes('agartala') ||
      hay.includes('agt') ||
      hay.includes('udaipur')
    ) {
      return 'Sent to Tripura Branch FOR MOUNTING';
    }
    return 'Sent to Guwahati HO FOR MOUNTING';
  };

  interface AssignBranchRow {
    rowKey: string;
    job?: MountingExecutionJob;
    bookingId: string;
    bookingNo: string;
    bookingDate: string;
    sourceType: string;
    lineItemId: string;
    siteId: string;
    siteCode: string;
    siteLocation: string;
    zoneLabel: string;
    clientName: string;
    campaignName: string;
    totalSqFt: number;
    mountingOption: string;
    periodLabel: string;
    scheduledDate: string;
    confirmPart: 'confirmed' | 'confirm-later';
    executionStatusLabel: string;
    confirmLaterReason?: string;
    confirmLaterRemarks?: string;
    confirmLaterBy?: string;
    confirmLaterDate?: string;
    issueSolvedBy?: string;
    issueSolvedDate?: string;
    confirmedBy?: string;
    hasSavedBranch: boolean;
    effectiveBranch: MountingBranchPart;
    branchAssignedBy?: string;
    branchAssignedAt?: string;
  }

  const allBookingConfirmAssignRows = useMemo<AssignBranchRow[]>(() => {
    const rows: AssignBranchRow[] = [];

    for (const b of db.bookings) {
      if (b.status !== 'Confirmed' && b.status !== 'Sent to Execution') continue;
      for (const li of b.lineItems) {
        const linkedJob = db.mountingJobs.find(
          (j) =>
            (j.bookingId === b.id && j.lineItemId === li.id) ||
            (j.bookingId === b.id && !j.lineItemId && j.siteId === li.siteId)
        );

        const isConfirmedPart =
          Boolean(linkedJob) || isExecutionConfirmedStatus(li.mountingStatus);
        const isConfirmLaterPart =
          !isConfirmedPart && li.mountingStatus === 'Confirm Later';

        // Strictly ONLY Booking Confirmed & Confirm Later parts from Booking Confirm*
        if (!isConfirmedPart && !isConfirmLaterPart) continue;

        const site = db.inventory.find(
          (s) => s.id === li.siteId || s.code === li.siteCode
        );
        const zoneLabel = site
          ? `${site.zone}${site.state ? `, ${site.state}` : ''}`
          : 'Unassigned Zone';

        const hasSavedBranch = isJobBranchConfirmedFrozen(linkedJob);
        const effectiveBranch = linkedJob
          ? getJobMountingBranch(linkedJob)
          : inferBranchForSite(li.siteId, li.siteCode, li.siteLocation);

        rows.push({
          rowKey: `bkg::${b.id}::${li.id}`,
          job: linkedJob,
          bookingId: b.id,
          bookingNo: b.bookingNo,
          bookingDate: (b.createdAt || '').slice(0, 10),
          sourceType: b.sourceType,
          lineItemId: li.id,
          siteId: li.siteId,
          siteCode: li.siteCode,
          siteLocation: li.siteLocation,
          zoneLabel,
          clientName: b.clientName,
          campaignName: b.campaignName,
          totalSqFt: li.totalSqFt,
          mountingOption: li.mountingOption || 'Mounting Execution',
          periodLabel: li.periodFrom
            ? `${li.periodFrom} → ${li.periodTo}`
            : 'Job Only',
          scheduledDate: linkedJob?.scheduledDate || li.periodFrom || todayIso,
          confirmPart: isConfirmedPart ? 'confirmed' : 'confirm-later',
          executionStatusLabel: isConfirmedPart
            ? linkedJob?.status || li.mountingStatus || 'Confirmed for Execution'
            : 'Confirm Later',
          confirmLaterReason: li.confirmLaterReason,
          confirmLaterRemarks: li.confirmLaterRemarks,
          confirmLaterBy: li.confirmLaterBy,
          confirmLaterDate: li.confirmLaterDate,
          issueSolvedBy: li.issueSolvedBy,
          issueSolvedDate: li.issueSolvedDate,
          confirmedBy: li.executionConfirmedBy || linkedJob?.confirmedBy,
          hasSavedBranch,
          effectiveBranch,
          branchAssignedBy: linkedJob?.branchAssignedBy,
          branchAssignedAt: linkedJob?.branchAssignedAt,
        });
      }
    }

    return rows;
  }, [db.bookings, db.mountingJobs, db.inventory, todayIso]);

  const assignBranchCardSummaries = useMemo(() => {
    return MOUNTING_BRANCH_PARTS.map((branch) => {
      const items = allBookingConfirmAssignRows.filter(
        (r) => r.hasSavedBranch && r.effectiveBranch === branch
      );
      const confirmedCount = items.filter((r) => r.confirmPart === 'confirmed').length;
      const totalSqFt = items.reduce((sum, r) => sum + Number(r.totalSqFt || 0), 0);
      return {
        branch,
        total: items.length,
        confirmedCount,
        totalSqFt,
      };
    });
  }, [allBookingConfirmAssignRows]);

  const assignPartCounts = useMemo(() => {
    const confirmed = allBookingConfirmAssignRows.filter(
      (r) => r.confirmPart === 'confirmed'
    ).length;
    const confirmLater = allBookingConfirmAssignRows.filter(
      (r) => r.confirmPart === 'confirm-later'
    ).length;
    const unassignedBranch = allBookingConfirmAssignRows.filter(
      (r) => !r.hasSavedBranch
    ).length;
    return {
      total: allBookingConfirmAssignRows.length,
      confirmed,
      confirmLater,
      unassignedBranch,
    };
  }, [allBookingConfirmAssignRows]);

  const filteredAssignQueueRows = useMemo(() => {
    const q = assignSearch.trim().toLowerCase();
    return allBookingConfirmAssignRows.filter((row) => {
      if (assignBranchFilter === 'UNASSIGNED') {
        if (row.hasSavedBranch) return false;
      } else if (
        assignBranchFilter !== 'ALL' &&
        (!row.hasSavedBranch || row.effectiveBranch !== assignBranchFilter)
      ) {
        return false;
      }
      if (assignPartFilter === 'confirmed' && row.confirmPart !== 'confirmed') {
        return false;
      }
      if (assignPartFilter === 'confirm-later' && row.confirmPart !== 'confirm-later') {
        return false;
      }
      if (!q) return true;
      const hay = `${row.siteCode} ${row.bookingNo} ${row.clientName} ${row.campaignName} ${row.siteLocation} ${row.zoneLabel} ${row.effectiveBranch} ${row.confirmLaterReason || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [
    allBookingConfirmAssignRows,
    assignBranchFilter,
    assignPartFilter,
    assignSearch,
  ]);

  const assignRowToBranch = async (
    row: AssignBranchRow,
    targetBranch: MountingBranchPart,
    workerPayload?: {
      workerId: string;
      workerName: string;
      isFixedRate: boolean;
      ratePerSqFt: number;
      jobAmount: number;
      freezeWorker: boolean;
    }
  ) => {
    setAssignError(null);
    setAssigningRowKey(row.rowKey);
    const actorName = currentUser?.name || 'Operations';
    const includeWorker =
      Boolean(workerPayload?.workerId) && targetBranch === GUWAHATI_HO_BRANCH;
    const postPayload = {
      bookingId: row.bookingId,
      lineItemId: row.lineItemId,
      siteId: row.siteId,
      siteCode: row.siteCode,
      siteLocation: row.siteLocation,
      clientName: row.clientName,
      campaignName: row.campaignName,
      totalSqFt: row.totalSqFt,
      mountingOption: row.mountingOption,
      mountingBranch: targetBranch,
      scheduledDate: row.scheduledDate,
      actor: actorName,
      ...(includeWorker && workerPayload
        ? {
            workerId: workerPayload.workerId,
            workerName: workerPayload.workerName,
            isFixedRate: workerPayload.isFixedRate,
            ratePerSqFt: workerPayload.ratePerSqFt,
            jobAmount: workerPayload.jobAmount,
            freezeWorker: workerPayload.freezeWorker,
            status: 'Worker Assigned' as const,
          }
        : {}),
    };
    try {
      if (row.job) {
        try {
          await apiRequest(`/api/operations/mounting-jobs/${row.job.id}`, 'PATCH', {
            mountingBranch: targetBranch,
            actor: actorName,
            ...(includeWorker && workerPayload
              ? {
                  workerId: workerPayload.workerId,
                  workerName: workerPayload.workerName,
                  isFixedRate: workerPayload.isFixedRate,
                  ratePerSqFt: workerPayload.ratePerSqFt,
                  jobAmount: workerPayload.jobAmount,
                  freezeWorker: workerPayload.freezeWorker,
                  status: 'Worker Assigned' as const,
                }
              : {}),
          });
        } catch (patchErr) {
          const msg = patchErr instanceof Error ? patchErr.message.toLowerCase() : '';
          if (msg.includes('404') || msg.includes('not found')) {
            await apiRequest('/api/operations/mounting-jobs', 'POST', postPayload);
          } else {
            throw patchErr;
          }
        }
      } else {
        await apiRequest('/api/operations/mounting-jobs', 'POST', postPayload);
      }
      await refreshState();
      const partIdx = MOUNTING_BRANCH_PARTS.indexOf(targetBranch) + 1;
      setNotice(
        includeWorker && workerPayload
          ? `Confirmed & froze ${row.siteCode} (${row.bookingNo}) under Part ${partIdx} — ${targetBranch}, assigned to ${workerPayload.workerName} (${
              workerPayload.isFixedRate
                ? `Fix Rate ₹${workerPayload.jobAmount.toLocaleString('en-IN')}`
                : `₹${workerPayload.ratePerSqFt}/Sq Ft · ₹${workerPayload.jobAmount.toLocaleString('en-IN')}`
            }).`
          : `Confirmed & froze ${row.siteCode} (${row.bookingNo}) under Part ${partIdx} — ${targetBranch}. Mounting Job started under Part ${partIdx}.`
      );
    } catch (err) {
      setAssignError(
        err instanceof Error ? err.message : 'Failed to confirm & freeze execution branch.'
      );
    } finally {
      setAssigningRowKey(null);
    }
  };

  const saveRowWorkerAndRate = async (
    row: AssignBranchRow,
    workerPayload: {
      workerId: string;
      workerName: string;
      isFixedRate: boolean;
      ratePerSqFt: number;
      jobAmount: number;
    }
  ) => {
    if (!row.job) return;
    if (!workerPayload.workerId) {
      setAssignError(
        `Please select a Worker (From Master) for ${row.siteCode} before freezing.`
      );
      return;
    }
    setAssignError(null);
    setSavingRowWorkerKey(row.rowKey);
    try {
      await apiRequest(`/api/operations/mounting-jobs/${row.job.id}`, 'PATCH', {
        workerId: workerPayload.workerId,
        workerName: workerPayload.workerName,
        isFixedRate: workerPayload.isFixedRate,
        ratePerSqFt: workerPayload.ratePerSqFt,
        jobAmount: workerPayload.jobAmount,
        status: 'Worker Assigned',
        freezeWorker: true,
        actor: currentUser?.name || 'Operations',
      });
      await refreshState();
      setRowWorkerDrafts((prev) => {
        const next = { ...prev };
        delete next[row.rowKey];
        return next;
      });
      setNotice(
        `Assigned & frozen ${row.siteCode} to ${workerPayload.workerName} (${
          workerPayload.isFixedRate
            ? `Fix Rate ₹${workerPayload.jobAmount.toLocaleString('en-IN')}`
            : `₹${workerPayload.ratePerSqFt}/Sq Ft · ₹${workerPayload.jobAmount.toLocaleString('en-IN')}`
        }). Issue Work Order under Work Orders.`
      );
    } catch (err) {
      setAssignError(
        err instanceof Error ? err.message : 'Failed to assign & freeze worker and rate.'
      );
    } finally {
      setSavingRowWorkerKey(null);
    }
  };

  const [viewingBranchAssignJob, setViewingBranchAssignJob] =
    useState<MountingExecutionJob | null>(null);
  const [superAdminBranchModal, setSuperAdminBranchModal] = useState<{
    job: MountingExecutionJob;
    nextBranch: MountingBranchPart;
    scheduledDate: string;
    remarks: string;
  } | null>(null);
  const [superAdminBranchBusy, setSuperAdminBranchBusy] = useState(false);
  const [superAdminBranchError, setSuperAdminBranchError] = useState<string | null>(null);

  const openSuperAdminModifyBranch = (job: MountingExecutionJob) => {
    const currentBranch = getJobMountingBranch(job);
    requestSuperAdmin(() => {
      setSuperAdminBranchError(null);
      setSuperAdminBranchBusy(false);
      setSuperAdminBranchModal({
        job,
        nextBranch: currentBranch,
        scheduledDate: job.scheduledDate || todayIso,
        remarks: job.branchAssignmentRemarks || '',
      });
    });
  };

  // Ops PO form (PO Purpose loaded from Master Registry)
  const opsPoPurposeOptions = useMemo(() => {
    const fromMaster = db.masters.poPurposes;
    if (Array.isArray(fromMaster) && fromMaster.length > 0) return fromMaster;
    return [
      'New Hoarding Installation',
      'Repair & Maintenance',
      'Flex Remove',
      'Flex Remounting',
      'Flex Refitting',
      'Others Job',
      'Office Material Purchase / Others',
    ];
  }, [db.masters.poPurposes]);
  const [opsPoCat, setOpsPoCat] = useState<string>(
    db.masters.poPurposes?.[0] || 'New Hoarding Installation'
  );
  const [showAddPoPurpose, setShowAddPoPurpose] = useState(false);
  const [newOpsPoPurpose, setNewOpsPoPurpose] = useState('');
  const [addingPoPurpose, setAddingPoPurpose] = useState(false);
  const [opsPoVendor, setOpsPoVendor] = useState('');
  const [opsPoMasterParty, setOpsPoMasterParty] = useState('');
  const [opsPoWorkerId, setOpsPoWorkerId] = useState('');
  const [opsPoWorkerMobile, setOpsPoWorkerMobile] = useState('');
  const opsPoVendorMasterOptions = useMemo(() => {
    const byName = new Map<string, { name: string; contactNo?: string }>();
    for (const rec of db.masters.hiredAgencyRecords || []) {
      const name = (rec.name || '').trim();
      if (name) {
        byName.set(name.toLowerCase(), { name, contactNo: rec.contactNo });
      }
    }
    for (const rawName of db.masters.hiredAgencies || []) {
      const name = String(rawName || '').trim();
      if (name && !byName.has(name.toLowerCase())) {
        byName.set(name.toLowerCase(), { name });
      }
    }
    return Array.from(byName.values());
  }, [db.masters.hiredAgencyRecords, db.masters.hiredAgencies]);
  const [opsPoSiteItems, setOpsPoSiteItems] = useState<
    {
      siteId: string;
      totalSqFt: string;
      isFixedRate: boolean;
      rate: string;
      fixedAmount: string;
    }[]
  >([]);
  const [opsPoFormError, setOpsPoFormError] = useState<string | null>(null);
  const [opsPoAmount, setOpsPoAmount] = useState('25000');
  const [opsPoJobBookRefNo, setOpsPoJobBookRefNo] = useState('');
  const [opsPoRemoveBookRefNo, setOpsPoRemoveBookRefNo] = useState('');
  const [opsPoBudgetItems, setOpsPoBudgetItems] = useState<
    PurchaseOrderBudgetLineItem[]
  >(() => [
    {
      id: `po-bgt-${Date.now()}-0`,
      head: 'Operations',
      particulars: '',
      amountMode: 'calculated',
      qty: 1,
      unitRate: 0,
      amount: 0,
    },
  ]);

  const nextOpDirectWoNumber = useMemo(() => {
    const yr = new Date().getFullYear();
    const prefix = `BNAS/OPDIRECT/${yr}/`;
    const maxSl = db.purchaseOrders.reduce((max, po) => {
      const num = String(po.poNumber || '');
      if (!num.startsWith(prefix)) return max;
      const parsed = parseInt(num.slice(prefix.length), 10);
      return Number.isFinite(parsed) && parsed > max ? parsed : max;
    }, 0);
    return `${prefix}${String(maxSl + 1).padStart(3, '0')}`;
  }, [db.purchaseOrders]);

  const opsPoComputedLineItems: PurchaseOrderLineItem[] = useMemo(() => {
    return opsPoSiteItems
      .map((row) => {
        const site = db.inventory.find((s) => s.id === row.siteId);
        if (!site) return null;
        const sqFt = Number(row.totalSqFt || site.totalSqFt || 0);
        const rateNum = Number(row.rate || 0);
        const amount = row.isFixedRate
          ? Number(row.fixedAmount || 0)
          : Math.round(sqFt * rateNum);
        return {
          siteId: site.id,
          siteCode: site.code,
          siteLocation: site.location,
          size:
            site.widthFt && site.heightFt
              ? `${site.widthFt} x ${site.heightFt} ft`
              : undefined,
          widthFt: site.widthFt,
          heightFt: site.heightFt,
          lightingType: site.type || undefined,
          totalSqFt: sqFt,
          rate: row.isFixedRate ? 0 : rateNum,
          amount,
          isFixedRate: row.isFixedRate,
        } as PurchaseOrderLineItem;
      })
      .filter((item): item is PurchaseOrderLineItem => Boolean(item));
  }, [opsPoSiteItems, db.inventory]);

  const opsPoComputedTotalSqFt = useMemo(
    () => opsPoComputedLineItems.reduce((sum, it) => sum + Number(it.totalSqFt || 0), 0),
    [opsPoComputedLineItems]
  );

  const opsPoComputedSiteTotalAmount = useMemo(
    () => opsPoComputedLineItems.reduce((sum, it) => sum + Number(it.amount || 0), 0),
    [opsPoComputedLineItems]
  );

  const opsPoActiveBudgetItems = useMemo(() => {
    return opsPoBudgetItems
      .map((li) => {
        const isDirect = li.amountMode === 'direct';
        const computedAmt = isDirect
          ? Math.max(0, Number(li.amount || 0))
          : li.amount > 0
          ? Math.max(0, Number(li.amount || 0))
          : Math.round(Math.max(1, Number(li.qty || 1)) * Math.max(0, Number(li.unitRate || 0)));
        return {
          ...li,
          head: li.head.trim() || 'Operations',
          particulars: li.particulars.trim(),
          qty: isDirect ? 1 : Math.max(1, Number(li.qty || 1)),
          unitRate: isDirect ? 0 : Math.max(0, Number(li.unitRate || 0)),
          amount: computedAmt,
        };
      })
      .filter((li) => Boolean(li.particulars) || li.amount > 0);
  }, [opsPoBudgetItems]);

  const opsPoBudgetTotalAmount = useMemo(
    () => opsPoActiveBudgetItems.reduce((sum, it) => sum + Number(it.amount || 0), 0),
    [opsPoActiveBudgetItems]
  );

  const opsPoComputedTotalAmount = useMemo(
    () => opsPoComputedSiteTotalAmount + opsPoBudgetTotalAmount,
    [opsPoComputedSiteTotalAmount, opsPoBudgetTotalAmount]
  );

  // Ops Expenses form
  const [expSiteSearch, setExpSiteSearch] = useState('');
  const [expSiteIds, setExpSiteIds] = useState<string[]>(() =>
    db.inventory[0]?.id ? [db.inventory[0].id] : []
  );
  const [expHead, setExpHead] = useState(
    db.masters.expenseHeads[0] || 'Transportation / Courier'
  );
  const [expTransportMode, setExpTransportMode] = useState('');
  const [expCustomTransportMode, setExpCustomTransportMode] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState('2026-11-12');
  const [expRemarks, setExpRemarks] = useState('');
  const [expFormError, setExpFormError] = useState<string | null>(null);
  const [previewSiteExpense, setPreviewSiteExpense] =
    useState<SiteExpenseVoucherPreviewData | null>(null);

  const isTransportExpenseHead = /\b(transport|transportation|courier|freight|logistics|cargo)\b/i.test(
    expHead
  );
  const resolvedExpTransportMode =
    expTransportMode === 'Other'
      ? expCustomTransportMode.trim()
      : expTransportMode.trim();

  const expSelectedSites = useMemo(() => {
    const idSet = new Set(expSiteIds);
    return db.inventory.filter((s) => idSet.has(s.id));
  }, [db.inventory, expSiteIds]);

  const expSplitPreview = useMemo(() => {
    const totalAmount = Math.max(0, Number(expAmount || 0));
    const count = expSelectedSites.length;
    if (count === 0) return [];
    const totalSqFt = expSelectedSites.reduce(
      (sum, s) => sum + Math.max(0, Number(s.totalSqFt || 0)),
      0
    );
    let allocated = 0;
    return expSelectedSites.map((site, idx) => {
      const sqFt = Math.max(0, Number(site.totalSqFt || 0));
      const shareRatio = totalSqFt > 0 ? sqFt / totalSqFt : 1 / count;
      let amount = 0;
      if (totalAmount > 0) {
        if (idx === count - 1) {
          amount = Math.max(0, Math.round((totalAmount - allocated) * 100) / 100);
        } else {
          amount = Math.round(totalAmount * shareRatio * 100) / 100;
          allocated += amount;
        }
      }
      return {
        site,
        sqFt,
        totalSqFt,
        sharePct: shareRatio * 100,
        amount,
      };
    });
  }, [expSelectedSites, expAmount]);

  const toggleExpSiteId = (siteId: string) => {
    setExpSiteIds((prev) =>
      prev.includes(siteId)
        ? prev.filter((id) => id !== siteId)
        : [...prev, siteId]
    );
  };

  // Landlord workspace navigation & filters
  const [landlordSubTab, setLandlordSubTab] = useState<'list' | 'add' | 'receipts'>('list');
  const [landlordSearch, setLandlordSearch] = useState('');
  const [landlordZoneFilter, setLandlordZoneFilter] = useState('ALL');
  const [landlordStatusFilter, setLandlordStatusFilter] = useState<'all' | 'active' | 'expired'>('all');
  const [landlordAsOnDate, setLandlordAsOnDate] = useState('2026-11-17');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});
  const [landlordReceiptSearch, setLandlordReceiptSearch] = useState('');

  // Landlord agreement form (Add / Renew tab)
  const [selectedLandlordId, setSelectedLandlordId] = useState(
    db.masters.landlords[0]?.id || ''
  );
  const [agrFileNo, setAgrFileNo] = useState(
    db.masters.landlords[0]?.officeFileNo || ''
  );
  const [agrFrom, setAgrFrom] = useState('2026-04-01');
  const [agrTo, setAgrTo] = useState('2027-03-31');
  const [agrAmount, setAgrAmount] = useState('240000');
  const [agrPaidUpto, setAgrPaidUpto] = useState('');
  const [agrNotes, setAgrNotes] = useState('');
  const [agrStatus, setAgrStatus] = useState<'Active' | 'Expired'>('Active');
  const [agrBankAccName, setAgrBankAccName] = useState('');
  const [agrBankName, setAgrBankName] = useState('');
  const [agrAccNo, setAgrAccNo] = useState('');
  const [agrIfsc, setAgrIfsc] = useState('');
  const [agrUpi, setAgrUpi] = useState('');
  const [agrProofName, setAgrProofName] = useState('');
  const [agrProofUrl, setAgrProofUrl] = useState('');
  const [renewingFromId, setRenewingFromId] = useState<string | null>(null);
  const [recordLastPayment, setRecordLastPayment] = useState<'No' | 'Yes'>('No');
  const [lastPayDate, setLastPayDate] = useState('2026-11-17');
  const [lastPayPeriodFrom, setLastPayPeriodFrom] = useState('2026-10-01');
  const [lastPayPeriodTo, setLastPayPeriodTo] = useState('2026-10-31');
  const [lastPayAmount, setLastPayAmount] = useState('');
  const [lastPayMode, setLastPayMode] = useState<
    'Cheque' | 'Cash' | 'NEFT' | 'RTGS' | 'IMPS' | 'UPI'
  >('Cheque');
  const [lastPayRef, setLastPayRef] = useState('');
  const [lastPayRemarks, setLastPayRemarks] = useState('');
  const [viewingAgreement, setViewingAgreement] =
    useState<LandlordAgreementRecord | null>(null);
  const [editingAgreement, setEditingAgreement] =
    useState<LandlordAgreementRecord | null>(null);
  const [editAdminAuth, setEditAdminAuth] = useState<
    { userId: string; password: string } | undefined
  >(undefined);
  const [editFileNo, setEditFileNo] = useState('');
  const [editStatus, setEditStatus] = useState<'Active' | 'Expired'>('Active');
  const [editFrom, setEditFrom] = useState('');
  const [editTo, setEditTo] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editPaidUpto, setEditPaidUpto] = useState('');
  const [editBankAccName, setEditBankAccName] = useState('');
  const [editBankName, setEditBankName] = useState('');
  const [editAccNo, setEditAccNo] = useState('');
  const [editIfsc, setEditIfsc] = useState('');
  const [editUpi, setEditUpi] = useState('');
  const [editProofName, setEditProofName] = useState('');
  const [editProofUrl, setEditProofUrl] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const openAdminModifyAgreement = (agr: LandlordAgreementRecord) => {
    requestSuperAdmin((auth) => {
      setEditAdminAuth(auth);
      setEditingAgreement(agr);
      setEditFileNo(agr.fileNo || '');
      setEditStatus(agr.status === 'Expired' ? 'Expired' : 'Active');
      setEditFrom(agr.periodFrom || '');
      setEditTo(agr.periodTo || '');
      setEditAmount(String(agr.agreementAmount || 0));
      setEditPaidUpto(agr.paidUptoDate || '');
      setEditBankAccName(agr.bankAccountName || '');
      setEditBankName(agr.bankName || '');
      setEditAccNo(agr.accountNumber || '');
      setEditIfsc(agr.ifscCode || '');
      setEditUpi(agr.upiId || '');
      setEditProofName(agr.proofFileName || '');
      setEditProofUrl(agr.proofDataUrl || '');
      setEditNotes(agr.importantNotes || '');
    });
  };

  // Landlord payment & Money Receipt form
  const [payAgreementId, setPayAgreementId] = useState(
    db.landlordAgreements[0]?.id || ''
  );
  const [payDate, setPayDate] = useState('2026-11-17');
  const [payPeriodFrom, setPayPeriodFrom] = useState('2026-11-01');
  const [payPeriodTo, setPayPeriodTo] = useState('2026-11-30');
  const [payAmount, setPayAmount] = useState(
    db.landlordAgreements[0]?.monthlyAmount
      ? String(db.landlordAgreements[0].monthlyAmount)
      : ''
  );
  const [payMode, setPayMode] = useState('NEFT');
  const [payRef, setPayRef] = useState('');
  const [payRemarks, setPayRemarks] = useState('');
  const [lastIssuedLandlordReceipt, setLastIssuedLandlordReceipt] =
    useState<LandlordPaymentRecord | null>(null);
  const [previewLandlordReceipt, setPreviewLandlordReceipt] =
    useState<LandlordPaymentRecord | null>(null);

  // Campaign photos state
  const [cpBookingId, setCpBookingId] = useState(db.bookings[0]?.id || '');
  const [cpSiteId, setCpSiteId] = useState(db.inventory[0]?.id || '');
  const [cpStage, setCpStage] = useState<CampaignPhotoStage>('First Mounting');
  const [cpMountingDate, setCpMountingDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [cpRemountReason, setCpRemountReason] = useState<
    'For Damage' | 'For Creative Change' | 'Others'
  >('For Damage');
  const [viewingFirstMountingPhoto, setViewingFirstMountingPhoto] =
    useState<CampaignPhotoSet | null>(null);
  const [cpPhotos, setCpPhotos] = useState<Record<CampaignPhotoFieldKey, string>>({
    gpsShortView: '',
    gpsLongView: '',
    paperDatedShortView: '',
    paperDatedLongView: '',
    viewAppsPhoto: '',
    highResShortView: '',
    highResLongView: '',
  });
  const [cpPhotoDates, setCpPhotoDates] = useState<
    Record<CampaignPhotoFieldKey, string>
  >({
    gpsShortView: '',
    gpsLongView: '',
    paperDatedShortView: '',
    paperDatedLongView: '',
    viewAppsPhoto: '',
    highResShortView: '',
    highResLongView: '',
  });
  const [cpPhotoDateFrozen, setCpPhotoDateFrozen] = useState<
    Record<CampaignPhotoFieldKey, boolean>
  >({
    gpsShortView: false,
    gpsLongView: false,
    paperDatedShortView: false,
    paperDatedLongView: false,
    viewAppsPhoto: false,
    highResShortView: false,
    highResLongView: false,
  });
  const [cpPhotoDateAdminUnlocked, setCpPhotoDateAdminUnlocked] = useState<
    Record<CampaignPhotoFieldKey, boolean>
  >({
    gpsShortView: false,
    gpsLongView: false,
    paperDatedShortView: false,
    paperDatedLongView: false,
    viewAppsPhoto: false,
    highResShortView: false,
    highResLongView: false,
  });
  const [cpFormError, setCpFormError] = useState<string | null>(null);
  const [adminEditPhotoDateModal, setAdminEditPhotoDateModal] = useState<{
    set: CampaignPhotoSet;
    photoKey: CampaignPhotoFieldKey;
    photoLabel: string;
    nextDate: string;
    adminAuth: { userId: string; password: string };
  } | null>(null);
  const [adminEditPhotoDateBusy, setAdminEditPhotoDateBusy] = useState(false);
  const [adminEditPhotoDateError, setAdminEditPhotoDateError] = useState<string | null>(null);

  const landlordSites = useMemo(
    () => db.inventory.filter((s) => s.landlordId === selectedLandlordId),
    [db.inventory, selectedLandlordId]
  );

  const selectedLandlord = db.masters.landlords.find(
    (l) => l.id === selectedLandlordId
  );

  const calcMonths = (from: string, to: string) => {
    const d1 = new Date(from);
    const d2 = new Date(to);
    if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return 12;
    const months =
      (d2.getFullYear() - d1.getFullYear()) * 12 +
      (d2.getMonth() - d1.getMonth()) +
      1;
    return months > 0 ? months : 1;
  };

  const monthlyAgrAmount = Math.round(
    Number(agrAmount || 0) / calcMonths(agrFrom, agrTo)
  );

  const isAgreementActive = (agr: LandlordAgreementRecord) => {
    if (agr.status === 'Expired') return false;
    const today = new Date().toISOString().slice(0, 10);
    return agr.periodFrom <= today && today <= agr.periodTo;
  };

  const getAgreementZone = (agr: LandlordAgreementRecord): string => {
    if (agr.zone && agr.zone.trim()) return agr.zone.trim();
    const matchedSite =
      db.inventory.find(
        (s) =>
          agr.siteIds?.includes(s.id) ||
          agr.siteCodes?.includes(s.code) ||
          s.landlordId === agr.landlordId
      ) || null;
    return matchedSite?.zone || 'Unassigned Zone';
  };

  const addDaysIso = (isoDate: string, days: number): string => {
    const [y, m, d] = isoDate.split('-').map(Number);
    if (!y || !m || !d) return isoDate;
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().slice(0, 10);
  };

  const getEffectivePaidUpto = (agr: LandlordAgreementRecord): string => {
    if (agr.paidUptoDate) return agr.paidUptoDate;
    const pays = db.landlordPayments
      .filter((p) => p.agreementId === agr.id && p.periodTo)
      .sort((a, b) => (b.periodTo || '').localeCompare(a.periodTo || ''));
    return pays[0]?.periodTo || '';
  };

  const getNextDueIso = (agr: LandlordAgreementRecord): string | null => {
    const paidUpto = getEffectivePaidUpto(agr);
    if (!paidUpto) return agr.periodFrom;
    const nextIso = addDaysIso(paidUpto, 1);
    if (nextIso > agr.periodTo) return null;
    return nextIso;
  };

  const calcMonthsInclusive = (startIso: string, endIso: string): number => {
    if (!startIso || !endIso || startIso > endIso) return 0;
    const [sY, sM] = startIso.split('-').map(Number);
    const [eY, eM] = endIso.split('-').map(Number);
    if (!sY || !sM || !eY || !eM) return 0;
    return Math.max(0, (eY - sY) * 12 + (eM - sM) + 1);
  };

  const calcAsOnDateDue = (
    agr: LandlordAgreementRecord,
    asOnIso: string
  ): number => {
    const effectiveEndIso = asOnIso < agr.periodTo ? asOnIso : agr.periodTo;
    if (effectiveEndIso < agr.periodFrom) return 0;

    const agrPayments = db.landlordPayments.filter(
      (p) => p.agreementId === agr.id
    );
    const trackedPayments = agrPayments.filter((p) => p.periodFrom && p.periodTo);
    const paidUpto = getEffectivePaidUpto(agr);

    if (trackedPayments.length > 0) {
      const earliestPayStart = trackedPayments.reduce(
        (min, p) => (p.periodFrom! < min ? p.periodFrom! : min),
        trackedPayments[0].periodFrom!
      );
      const latestPaidTo = trackedPayments.reduce(
        (max, p) => (p.periodTo! > max ? p.periodTo! : max),
        trackedPayments[0].periodTo!
      );

      if (paidUpto && paidUpto > latestPaidTo) {
        if (effectiveEndIso <= paidUpto) return 0;
        const unpaidStartIso = addDaysIso(paidUpto, 1);
        const startIso =
          unpaidStartIso > agr.periodFrom ? unpaidStartIso : agr.periodFrom;
        const unpaidMonths = calcMonthsInclusive(startIso, effectiveEndIso);
        const untrackedPaid = agrPayments
          .filter((p) => !p.periodTo)
          .reduce((sum, p) => sum + Number(p.amountPaid || 0), 0);
        return Math.max(0, unpaidMonths * agr.monthlyAmount - untrackedPaid);
      }

      if (effectiveEndIso < earliestPayStart) {
        if (paidUpto && effectiveEndIso <= paidUpto) return 0;
        const preMonths = calcMonthsInclusive(agr.periodFrom, effectiveEndIso);
        return Math.max(0, preMonths * agr.monthlyAmount);
      }

      const monthsSinceTrackedStart = calcMonthsInclusive(
        earliestPayStart,
        effectiveEndIso
      );
      const expectedSinceTrackedStart =
        monthsSinceTrackedStart * agr.monthlyAmount;
      const totalPaid = agrPayments.reduce(
        (sum, p) => sum + Number(p.amountPaid || 0),
        0
      );
      return Math.max(0, expectedSinceTrackedStart - totalPaid);
    }

    if (paidUpto) {
      if (effectiveEndIso <= paidUpto) return 0;
      const unpaidStartIso = addDaysIso(paidUpto, 1);
      const startIso =
        unpaidStartIso > agr.periodFrom ? unpaidStartIso : agr.periodFrom;
      const unpaidMonths = calcMonthsInclusive(startIso, effectiveEndIso);
      const totalPaid = agrPayments.reduce(
        (sum, p) => sum + Number(p.amountPaid || 0),
        0
      );
      return Math.max(0, unpaidMonths * agr.monthlyAmount - totalPaid);
    }

    const elapsedMonths = calcMonthsInclusive(agr.periodFrom, effectiveEndIso);
    const accrued = elapsedMonths * agr.monthlyAmount;
    const paid = agrPayments.reduce(
      (sum, p) => sum + Number(p.amountPaid || 0),
      0
    );
    return Math.max(0, accrued - paid);
  };

  const calcAmountDueEndOfMonth = (agr: LandlordAgreementRecord) => {
    const now = new Date();
    const endOfCurrentMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0)
      .toISOString()
      .slice(0, 10);
    return calcAsOnDateDue(agr, endOfCurrentMonth);
  };

  const landlordZoneOptions = useMemo(() => {
    const zoneSet = new Set<string>();
    db.landlordAgreements.forEach((agr) => {
      zoneSet.add(getAgreementZone(agr));
    });
    Object.values(db.masters.zonesByState || {}).forEach((zones) => {
      zones.forEach((z) => {
        if (z) zoneSet.add(z);
      });
    });
    return Array.from(zoneSet).sort((a, b) => a.localeCompare(b));
  }, [db.landlordAgreements, db.inventory, db.masters.zonesByState]);

  const filteredLandlordAgreements = useMemo(() => {
    const q = landlordSearch.trim().toLowerCase();
    return db.landlordAgreements.filter((agr) => {
      const active = isAgreementActive(agr);
      if (landlordStatusFilter === 'active' && !active) return false;
      if (landlordStatusFilter === 'expired' && active) return false;

      const zone = getAgreementZone(agr);
      if (landlordZoneFilter !== 'ALL' && zone !== landlordZoneFilter) return false;

      if (!q) return true;
      return (
        agr.landlordName.toLowerCase().includes(q) ||
        agr.fileNo.toLowerCase().includes(q) ||
        zone.toLowerCase().includes(q) ||
        agr.siteCodes.join(', ').toLowerCase().includes(q) ||
        (agr.bankName || '').toLowerCase().includes(q) ||
        (agr.accountNumber || '').toLowerCase().includes(q) ||
        (agr.upiId || '').toLowerCase().includes(q)
      );
    });
  }, [
    db.landlordAgreements,
    db.inventory,
    landlordSearch,
    landlordZoneFilter,
    landlordStatusFilter,
  ]);

  const groupedLandlordZones = useMemo(() => {
    const groups = new Map<string, LandlordAgreementRecord[]>();
    filteredLandlordAgreements.forEach((agr) => {
      const z = getAgreementZone(agr);
      const list = groups.get(z) || [];
      list.push(agr);
      groups.set(z, list);
    });
    return Array.from(groups.entries()).sort((a, b) => {
      if (a[0] === 'Unassigned Zone') return 1;
      if (b[0] === 'Unassigned Zone') return -1;
      return a[0].localeCompare(b[0]);
    });
  }, [filteredLandlordAgreements, db.inventory]);

  const landlordStats = useMemo(() => {
    let activeCount = 0;
    let expiredCount = 0;
    let monthlyTotal = 0;
    const zones = new Set<string>();
    db.landlordAgreements.forEach((agr) => {
      zones.add(getAgreementZone(agr));
      if (isAgreementActive(agr)) {
        activeCount += 1;
        monthlyTotal += agr.monthlyAmount;
      } else {
        expiredCount += 1;
      }
    });
    const receiptsTotal = db.landlordPayments.reduce(
      (sum, p) => sum + p.amountPaid,
      0
    );
    return {
      total: db.landlordAgreements.length,
      activeCount,
      expiredCount,
      zoneCount: zones.size,
      monthlyTotal,
      receiptsCount: db.landlordPayments.length,
      receiptsTotal,
    };
  }, [db.landlordAgreements, db.landlordPayments, db.inventory]);

  const opsOpenTasksCount = db.tasks.filter(
    (tk) => tk.department === 'Operations' && tk.status !== 'Done'
  ).length;
  const opsWorkOrdersCount = db.purchaseOrders.filter(
    (po) => po.department === 'Operations'
  ).length;

  return (
    <div className="space-y-6">
      <DashboardHeader
        title="Operations Dashboard"
        subtitle="Booking execution, flex receipts, mounting jobs, worker Work Orders, site expenses, actual billing, landlord agreements & campaign photos"
        metrics={[
          {
            label: 'Active Bookings',
            value: String(
              db.bookings.filter((b) => b.status !== 'Cancelled').length
            ),
          },
          {
            label: 'Mounting Jobs',
            value: String(db.mountingJobs.length),
            tone: 'blue',
          },
          {
            label: 'Work Orders',
            value: String(opsWorkOrdersCount),
            tone: 'emerald',
          },
          {
            label: 'Open Tasks',
            value: String(opsOpenTasksCount),
            tone: opsOpenTasksCount > 0 ? 'amber' : 'default',
          },
        ]}
        activeTab={tab}
        onTabChange={(id) => setTab(id as OpsTab)}
        tabs={[
          { id: 'booking-confirmation', label: 'Booking Confirm*' },
          { id: 'flex-receipt', label: 'Flex Receipt Register' },
          { id: 'assign-mounting', label: 'Assign Mounting Job' },
          {
            id: 'mounting-register',
            label: 'Mounting Job Register',
            meta: db.mountingJobs.length || undefined,
          },
          { id: 'ops-po', label: 'Work Orders', meta: opsWorkOrdersCount },
          { id: 'expenses', label: 'Expenses' },
          {
            id: 'hoarding-electricity',
            label: 'Hoarding Electricity',
            meta:
              db.inventory.filter((s) => {
                const t = String(s.type || '').toLowerCase();
                return Boolean(t) && !t.includes('non-lit') && !t.includes('non lit');
              }).length || undefined,
          },
          { id: 'actual-billing', label: 'Actual Billing' },
          { id: 'landlords', label: 'Landlord Details' },
          { id: 'campaign-photos', label: 'Campaign Photos' },
          {
            id: 'dept-tasks',
            label: 'To-Do Tasks',
            meta: opsOpenTasksCount > 0 ? opsOpenTasksCount : undefined,
          },
        ]}
      />

      {tab !== 'dept-tasks' && (
        <DepartmentTasksBanner
          department="Operations"
          onOpenTasks={() => setTab('dept-tasks')}
        />
      )}

      {notice && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* Mounting Job Register — Two Parts (By Client Directly & By Branch) */}
      {tab === 'mounting-register' && (
        <MountingJobRegisterPanel
          inventory={db.inventory}
          bookings={db.bookings}
          mountingJobs={db.mountingJobs}
          currentUserName={currentUser.name}
          apiRequest={apiRequest}
          onOpenBranchTab={(branch) => openBranchSubTab(branch)}
          onNotice={(msg) => setNotice(msg)}
        />
      )}

      {/* Hoarding Electricity Expenses (Monthly Register for All Lit Hoardings) */}
      {tab === 'hoarding-electricity' && (
        <HoardingElectricityPanel
          inventory={db.inventory}
          records={db.hoardingElectricityExpenses || []}
          currentUserName={currentUser.name}
          apiRequest={apiRequest}
          refreshState={refreshState}
          onNotice={(msg) => setNotice(msg)}
        />
      )}

      {/* Visual Summary Dashboard: Operations Work Orders by Status */}
      {tab === 'ops-po' && (
        <WorkOrderSummaryDashboard
          purchaseOrders={db.purchaseOrders}
          mountingJobs={db.mountingJobs}
          selectedStatus={woStatusFilter}
          onSelectStatus={setWoStatusFilter}
          onUpdateStatus={handleUpdateWorkOrderStatus}
          updatingStatusId={updatingWoStatusId}
          onViewWorkOrder={(poId) =>
            setActiveWorkOrderModal({ poId, mode: 'view' })
          }
          onExportPdf={(po) =>
            exportPurchaseOrderPdf(po, {
              printClientName: woPrintClientName,
              printCampaignName: woPrintCampaignName,
              inventory: db.inventory,
            })
          }
          onNavigateToOpsPo={() => setTab('ops-po')}
          isOnOpsPoTab={tab === 'ops-po'}
        />
      )}

      {/* 1. Booking Confirmation* */}
      {tab === 'booking-confirmation' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Booking Confirmation* (Synced from Marketing Bookings & Client Proposals)
            </h2>
            <p className="text-xs text-slate-500">
              Review each hoarding site code from Marketing and Confirm for Execution individually (with Undo option)
            </p>
          </div>
          <div className="space-y-3">
            {db.bookings
              .filter((b) => b.status === 'Confirmed' || b.status === 'Sent to Execution')
              .map((b) => {
                const confirmedCount = b.lineItems.filter((li) => {
                  const hasJob = db.mountingJobs.some(
                    (j) => j.bookingId === b.id && j.lineItemId === li.id
                  );
                  return hasJob || isExecutionConfirmedStatus(li.mountingStatus);
                }).length;
                const confirmLaterCount = b.lineItems.filter(
                  (li) => li.mountingStatus === 'Confirm Later'
                ).length;
                const allConfirmed =
                  b.lineItems.length > 0 && confirmedCount === b.lineItems.length;
                const startDates = b.lineItems
                  .map((li) => li.periodFrom)
                  .filter((d): d is string => Boolean(d))
                  .sort();
                const endDates = b.lineItems
                  .map((li) => li.periodTo)
                  .filter((d): d is string => Boolean(d))
                  .sort();
                const campaignStart = startDates[0] || '';
                const campaignEnd = endDates[endDates.length - 1] || '';
                const bookingDate = (b.createdAt || '').slice(0, 10);
                const confirmedUsers = Array.from(
                  new Set(
                    b.lineItems
                      .map((li) => {
                        const job = db.mountingJobs.find(
                          (j) => j.bookingId === b.id && j.lineItemId === li.id
                        );
                        return li.executionConfirmedBy || job?.confirmedBy;
                      })
                      .filter((u): u is string => Boolean(u))
                  )
                );

                return (
                  <div
                    key={b.id}
                    className="rounded-lg border border-slate-200 p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <p className="font-mono text-xs font-bold text-slate-900">
                          {b.bookingNo} · {b.sourceType} · {b.status} ·{' '}
                          <span className="text-blue-700 tabular-nums">
                            {confirmedCount}/{b.lineItems.length} Sites Confirmed
                          </span>
                          {confirmLaterCount > 0 && (
                            <span className="text-amber-700 tabular-nums">
                              {' · '}
                              {confirmLaterCount} Confirm Later
                            </span>
                          )}
                        </p>
                        <p className="text-sm font-semibold text-slate-900">
                          {b.clientName} — {b.campaignName}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-1 rounded border border-blue-300 bg-blue-50 px-2 py-0.5 font-mono font-bold text-blue-900">
                            Booking Date: {bookingDate || '—'}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono font-bold text-amber-950">
                            Starting Campaign Period:{' '}
                            {campaignStart
                              ? `${campaignStart}${campaignEnd ? ` → ${campaignEnd}` : ''}`
                              : 'Job Only'}
                          </span>
                          <span className="text-slate-600">
                            Booked by: <strong className="text-slate-800">{b.createdBy}</strong>
                          </span>
                          {confirmedUsers.length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-900">
                              Confirmed for Execution by:{' '}
                              <strong>{confirmedUsers.join(', ')}</strong>
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {!allConfirmed ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(
                                `/api/operations/confirm-execution/${b.id}`,
                                'POST',
                                { actor: currentUser.name }
                              );
                              setNotice(
                                `All sites in ${b.bookingNo} confirmed by ${currentUser.name} and sent to Assign Mounting Job for branch assignment.`
                              );
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap shrink-0"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Confirm All Sites
                          </button>
                        ) : (() => {
                          const hasExpiredConfirmedSite = b.lineItems.some((li) => {
                            const job = db.mountingJobs.find(
                              (j) => j.bookingId === b.id && j.lineItemId === li.id
                            );
                            const isConf =
                              Boolean(job) || isExecutionConfirmedStatus(li.mountingStatus);
                            return isConf && !getUndoWindowStatus(li, job).withinWindow;
                          });
                          if (!hasExpiredConfirmedSite) {
                            return (
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiRequest(
                                    `/api/operations/undo-execution/${b.id}`,
                                    'POST',
                                    { actor: currentUser.name }
                                  );
                                  setNotice(
                                    `Undid execution confirmation for all sites in ${b.bookingNo}.`
                                  );
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 whitespace-nowrap shrink-0"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Undo All
                              </button>
                            );
                          }
                          if (canSuperAdminModify) {
                            return (
                              <button
                                type="button"
                                onClick={() => {
                                  requestSuperAdmin(async (auth) => {
                                    await apiRequest(
                                      `/api/operations/undo-execution/${b.id}`,
                                      'POST',
                                      { actor: currentUser.name },
                                      auth
                                    );
                                    setNotice(
                                      `Super Admin undid execution confirmation for all sites in ${b.bookingNo}.`
                                    );
                                  });
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-200 whitespace-nowrap shrink-0"
                              >
                                <Lock className="h-3.5 w-3.5 text-amber-700" />
                                Undo All (Super Admin)
                              </button>
                            );
                          }
                          return (
                            <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-500 whitespace-nowrap">
                              <Lock className="h-3 w-3 text-slate-400" />
                              Locked (&gt;30m · Super Admin Only)
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 text-slate-500">
                            <th className="py-2 pr-3">Site Code</th>
                            <th className="py-2 pr-3">Location</th>
                            <th className="py-2 pr-3">Revenue Head</th>
                            <th className="py-2 pr-3">Job Assign for Execution</th>
                            <th className="py-2 pr-3">Starting &amp; Campaign Period</th>
                            <th className="py-2 pr-3 text-right">Sq Ft</th>
                            <th className="py-2 text-right">
                              Execution (Confirmed / Confirm Later / Undo)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {b.lineItems.map((li) => {
                            const linkedJob = db.mountingJobs.find(
                              (j) => j.bookingId === b.id && j.lineItemId === li.id
                            );
                            const isSiteConfirmed =
                              Boolean(linkedJob) ||
                              isExecutionConfirmedStatus(li.mountingStatus);
                            const isConfirmLater =
                              !isSiteConfirmed && li.mountingStatus === 'Confirm Later';
                            const rowKey = `booking::${b.id}::${li.id}`;
                            const isReasonPickerOpen = confirmLaterOpenKey === rowKey;
                            const isSuperAdminModifyOpen = superAdminModifyOpenKey === rowKey;
                            const undoStatus = getUndoWindowStatus(li, linkedJob);
                            const confirmedUser =
                              li.executionConfirmedBy ||
                              linkedJob?.confirmedBy ||
                              (isSiteConfirmed ? 'Operations Team' : '');
                            const mountingOpt = li.mountingOption || 'Mounting Execution';

                            return (
                              <tr key={li.id}>
                                <td className="py-2 pr-3 align-middle">
                                  <div className="font-mono font-semibold text-slate-900">
                                    {li.siteCode}
                                  </div>
                                  <div className="mt-0.5 text-[11px] font-medium">
                                    {isSiteConfirmed ? (
                                      <span className="text-emerald-700">
                                        {linkedJob?.status || li.mountingStatus || 'Confirmed for Execution'}
                                      </span>
                                    ) : isConfirmLater ? (
                                      <span className="text-amber-700">
                                        Confirm Later — {li.confirmLaterReason || 'Issue Pending'}
                                      </span>
                                    ) : (
                                      <span className="text-slate-400">Pending Confirmation</span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2 pr-3 text-slate-600 align-middle">
                                  {li.siteLocation}
                                </td>
                                <td className="py-2 pr-3 align-middle">{li.revenueHead}</td>
                                <td className="py-2 pr-3 align-middle">
                                  <div
                                    className={`text-xs font-semibold ${
                                      mountingOpt === 'Mounting by Client'
                                        ? 'text-amber-700'
                                        : mountingOpt === 'Mounting Not Applicable'
                                        ? 'text-slate-700'
                                        : mountingOpt === 'Flex Printing'
                                        ? 'text-indigo-700'
                                        : 'text-blue-700'
                                    }`}
                                  >
                                    {mountingOpt}
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    {mountingOpt === 'Mounting by Client' ||
                                    mountingOpt === 'Mounting Not Applicable'
                                      ? 'No Work Order'
                                      : mountingOpt === 'Flex Printing'
                                      ? 'Shown under Marketing PO'
                                      : 'Work Order Enabled'}
                                  </div>
                                </td>
                                <td className="py-2 pr-3 font-mono text-[11px] align-middle whitespace-nowrap">
                                  {li.periodFrom ? (
                                    <div className="inline-flex items-center gap-1">
                                      <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-bold text-amber-950">
                                        {li.periodFrom}
                                      </span>
                                      <span className="text-slate-400">→</span>
                                      <span className="text-slate-700">{li.periodTo}</span>
                                    </div>
                                  ) : (
                                    'Job Only'
                                  )}
                                </td>
                                <td className="py-2 pr-3 text-right font-mono tabular-nums align-middle">
                                  {li.totalSqFt}
                                </td>
                                <td className="py-2 text-right align-middle">
                                  {isSiteConfirmed ? (
                                    <div className="inline-flex flex-col items-end gap-1">
                                      <div className="inline-flex items-center justify-end gap-2">
                                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                                          <CheckCircle2 className="h-3.5 w-3.5" />
                                          Confirmed
                                        </span>
                                        {undoStatus.withinWindow ? (
                                          <button
                                            type="button"
                                            title="Undo available for 30 minutes after confirmation"
                                            onClick={async () => {
                                              await apiRequest(
                                                `/api/operations/undo-execution/${b.id}/site/${li.id}`,
                                                'POST',
                                                { actor: currentUser.name }
                                              );
                                              setNotice(
                                                `Undid execution confirmation for ${li.siteCode} (${b.bookingNo}).`
                                              );
                                            }}
                                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 whitespace-nowrap shrink-0"
                                          >
                                            <RotateCcw className="h-3 w-3" />
                                            Undo ({undoStatus.remainingMinutes}m)
                                          </button>
                                        ) : (
                                          <button
                                            type="button"
                                            title="Locked (>30m) — Click to authenticate Super Admin & Modify"
                                            onClick={() => {
                                              if (isSuperAdminModifyOpen) {
                                                setSuperAdminModifyOpenKey(null);
                                              } else {
                                                requestSuperAdmin(() => {
                                                  setConfirmLaterReason(
                                                    li.confirmLaterReason || 'Landlord Issue'
                                                  );
                                                  setConfirmLaterRemarks(
                                                    li.confirmLaterRemarks || ''
                                                  );
                                                  setSuperAdminModifyOpenKey(rowKey);
                                                });
                                              }
                                            }}
                                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-200 whitespace-nowrap shrink-0"
                                          >
                                            <Lock className="h-3 w-3 text-amber-700" />
                                            Modify (Super Admin)
                                          </button>
                                        )}
                                      </div>
                                      <div className="text-[11px] font-medium text-emerald-800">
                                        By: <strong>{confirmedUser}</strong>
                                        {li.executionConfirmedDate
                                          ? ` (${li.executionConfirmedDate})`
                                          : ''}
                                      </div>
                                      {li.issueSolvedBy && (
                                        <div className="text-[10px] font-medium text-teal-800">
                                          Solved ({li.confirmLaterReason || 'Issue'}) by{' '}
                                          <strong>{li.issueSolvedBy}</strong>
                                          {li.issueSolvedDate ? ` (${li.issueSolvedDate})` : ''}
                                        </div>
                                      )}
                                      {isSuperAdminModifyOpen && canSuperAdminModify && (
                                        <div className="mt-1 w-64 rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-left space-y-2 whitespace-normal">
                                          <div className="flex items-center justify-between text-[11px] font-bold text-slate-800">
                                            <span>Super Admin Modify (&gt;30m)</span>
                                            <button
                                              type="button"
                                              onClick={() => setSuperAdminModifyOpenKey(null)}
                                              className="text-[10px] font-medium text-slate-500 hover:text-slate-800"
                                            >
                                              Close
                                            </button>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              requestSuperAdmin(async (auth) => {
                                                await apiRequest(
                                                  `/api/operations/undo-execution/${b.id}/site/${li.id}`,
                                                  'POST',
                                                  { actor: currentUser.name },
                                                  auth
                                                );
                                                setSuperAdminModifyOpenKey(null);
                                                setNotice(
                                                  `Super Admin reverted ${li.siteCode} (${b.bookingNo}) back to Pending.`
                                                );
                                              });
                                            }}
                                            className="w-full inline-flex items-center justify-center gap-1 rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                                          >
                                            <RotateCcw className="h-3 w-3" />
                                            Undo to Pending
                                          </button>
                                          <div className="border-t border-slate-200 pt-2 space-y-1.5">
                                            <div className="text-[10px] font-semibold text-slate-600">
                                              Or Move to Confirm Later:
                                            </div>
                                            <select
                                              value={confirmLaterReason}
                                              onChange={(e) =>
                                                setConfirmLaterReason(
                                                  e.target.value as ConfirmLaterReason
                                                )
                                              }
                                              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800"
                                            >
                                              <option value="Landlord Issue">Landlord Issue</option>
                                              <option value="Payment to Landlord Issue">
                                                Payment to Landlord Issue
                                              </option>
                                              <option value="Other Issue">Other Issue</option>
                                            </select>
                                            <input
                                              type="text"
                                              value={confirmLaterRemarks}
                                              onChange={(e) =>
                                                setConfirmLaterRemarks(e.target.value)
                                              }
                                              placeholder="Issue remarks (optional)..."
                                              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
                                            />
                                            <button
                                              type="button"
                                              onClick={() => {
                                                requestSuperAdmin(async (auth) => {
                                                  await apiRequest(
                                                    `/api/operations/confirm-later/${b.id}/site/${li.id}`,
                                                    'POST',
                                                    {
                                                      reason: confirmLaterReason,
                                                      remarks: confirmLaterRemarks,
                                                      actor: currentUser.name,
                                                    },
                                                    auth
                                                  );
                                                  setSuperAdminModifyOpenKey(null);
                                                  setConfirmLaterRemarks('');
                                                  setNotice(
                                                    `Super Admin moved ${li.siteCode} (${b.bookingNo}) to Confirm Later: ${confirmLaterReason}.`
                                                  );
                                                });
                                              }}
                                              className="w-full rounded bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-900"
                                            >
                                              Move to Confirm Later
                                            </button>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="inline-flex flex-col items-end gap-1.5">
                                      {isConfirmLater ? (
                                        <>
                                          <div className="inline-flex items-center justify-end gap-1.5">
                                            <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 whitespace-nowrap">
                                              <Clock className="h-3 w-3" />
                                              Confirm Later
                                            </span>
                                            <button
                                              type="button"
                                              onClick={async () => {
                                                await apiRequest(
                                                  `/api/operations/confirm-execution/${b.id}/site/${li.id}`,
                                                  'POST',
                                                  { actor: currentUser.name, solveIssue: true }
                                                );
                                                if (confirmLaterOpenKey === rowKey) {
                                                  setConfirmLaterOpenKey(null);
                                                }
                                                setNotice(
                                                  `Solved issue (${li.confirmLaterReason || 'Issue'}) and confirmed ${li.siteCode} (${b.bookingNo}) by ${currentUser.name}.`
                                                );
                                              }}
                                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
                                            >
                                              <Wrench className="h-3 w-3" />
                                              Solve Issue &amp; Confirm
                                            </button>
                                          </div>
                                          <div className="text-[11px] font-semibold text-amber-900">
                                            Reason: {li.confirmLaterReason || 'Other Issue'}
                                          </div>
                                          {li.confirmLaterRemarks && (
                                            <div className="max-w-[230px] whitespace-normal text-[10px] text-slate-600 italic">
                                              {li.confirmLaterRemarks}
                                            </div>
                                          )}
                                          <div className="text-[10px] text-slate-600">
                                            Hold by: <strong>{li.confirmLaterBy || 'Operations'}</strong>
                                            {li.confirmLaterDate ? ` (${li.confirmLaterDate})` : ''}
                                          </div>
                                          <div className="inline-flex items-center gap-2 text-[11px]">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setConfirmLaterOpenKey(
                                                  isReasonPickerOpen ? null : rowKey
                                                );
                                                setConfirmLaterReason(
                                                  li.confirmLaterReason || 'Landlord Issue'
                                                );
                                                setConfirmLaterRemarks(li.confirmLaterRemarks || '');
                                              }}
                                              className="font-semibold text-blue-700 hover:underline"
                                            >
                                              Edit Reason
                                            </button>
                                            <span className="text-slate-300">|</span>
                                            <button
                                              type="button"
                                              onClick={async () => {
                                                await apiRequest(
                                                  `/api/operations/clear-confirm-later/${b.id}/site/${li.id}`,
                                                  'POST',
                                                  { actor: currentUser.name }
                                                );
                                                if (confirmLaterOpenKey === rowKey) {
                                                  setConfirmLaterOpenKey(null);
                                                }
                                                setNotice(
                                                  `Cleared Confirm Later hold for ${li.siteCode} (${b.bookingNo}).`
                                                );
                                              }}
                                              className="font-semibold text-slate-600 hover:text-slate-900 hover:underline"
                                            >
                                              Reset
                                            </button>
                                          </div>
                                        </>
                                      ) : (
                                        <div className="inline-flex items-center justify-end gap-1.5">
                                          <button
                                            type="button"
                                            onClick={async () => {
                                              await apiRequest(
                                                `/api/operations/confirm-execution/${b.id}/site/${li.id}`,
                                                'POST',
                                                { actor: currentUser.name }
                                              );
                                              if (confirmLaterOpenKey === rowKey) {
                                                setConfirmLaterOpenKey(null);
                                              }
                                              setNotice(
                                                `${li.siteCode} (${b.bookingNo}) confirmed by ${currentUser.name} and sent to Assign Mounting Job for branch assignment.`
                                              );
                                            }}
                                            className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
                                          >
                                            <CheckCircle2 className="h-3.5 w-3.5" />
                                            Confirmed
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              if (isReasonPickerOpen) {
                                                setConfirmLaterOpenKey(null);
                                              } else {
                                                setConfirmLaterOpenKey(rowKey);
                                                setConfirmLaterReason('Landlord Issue');
                                                setConfirmLaterRemarks('');
                                              }
                                            }}
                                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 whitespace-nowrap shrink-0"
                                          >
                                            <Clock className="h-3.5 w-3.5" />
                                            Confirm Later
                                          </button>
                                        </div>
                                      )}

                                      {isReasonPickerOpen && (
                                        <div className="mt-1 w-64 rounded-lg border border-amber-300 bg-amber-50/90 p-2.5 text-left space-y-2">
                                          <div className="text-[11px] font-bold text-amber-950">
                                            Reason for Confirm Later
                                          </div>
                                          <select
                                            value={confirmLaterReason}
                                            onChange={(e) =>
                                              setConfirmLaterReason(
                                                e.target.value as ConfirmLaterReason
                                              )
                                            }
                                            className="w-full rounded border border-amber-300 bg-white px-2 py-1 text-xs font-medium text-slate-800"
                                          >
                                            <option value="Landlord Issue">Landlord Issue</option>
                                            <option value="Payment to Landlord Issue">
                                              Payment to Landlord Issue
                                            </option>
                                            <option value="Other Issue">Other Issue</option>
                                          </select>
                                          <input
                                            type="text"
                                            value={confirmLaterRemarks}
                                            onChange={(e) => setConfirmLaterRemarks(e.target.value)}
                                            placeholder="Issue details / remarks (optional)..."
                                            className="w-full rounded border border-amber-200 bg-white px-2 py-1 text-xs text-slate-800"
                                          />
                                          <div className="flex items-center justify-end gap-1.5">
                                            <button
                                              type="button"
                                              onClick={() => setConfirmLaterOpenKey(null)}
                                              className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                                            >
                                              Cancel
                                            </button>
                                            <button
                                              type="button"
                                              onClick={async () => {
                                                await apiRequest(
                                                  `/api/operations/confirm-later/${b.id}/site/${li.id}`,
                                                  'POST',
                                                  {
                                                    reason: confirmLaterReason,
                                                    remarks: confirmLaterRemarks,
                                                    actor: currentUser.name,
                                                  }
                                                );
                                                setConfirmLaterOpenKey(null);
                                                setConfirmLaterRemarks('');
                                                setNotice(
                                                  `Marked ${li.siteCode} (${b.bookingNo}) as Confirm Later: ${confirmLaterReason}.`
                                                );
                                              }}
                                              className="rounded bg-amber-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-800"
                                            >
                                              Save Hold
                                            </button>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* 1.5 Assign Mounting Job — Main Head containing Assign Queue + 4 Separate Branch Tabs */}
      {tab === 'assign-mounting' && (() => {
        const confirmedRows = filteredAssignQueueRows.filter(
          (r) => r.confirmPart === 'confirmed'
        );
        const confirmLaterRows = filteredAssignQueueRows.filter(
          (r) => r.confirmPart === 'confirm-later'
        );

        return (
          <div className="space-y-5">
            {/* Sub-Tabs under Main Head: Assign Mounting Job */}
            <div className="rounded-xl border border-slate-300 bg-white p-2 shadow-sm">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAssignMountingSubTab('queue')}
                  className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                    assignMountingSubTab === 'queue'
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Assign Branch Queue ({assignPartCounts.total})
                </button>
                {mountingBranchSummaries.map((bs) => {
                  const isActiveSubTab = assignMountingSubTab === bs.tabId;
                  return (
                    <button
                      key={bs.tabId}
                      type="button"
                      onClick={() => setAssignMountingSubTab(bs.tabId)}
                      className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                        isActiveSubTab
                          ? 'bg-blue-700 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-900'
                      }`}
                    >
                      {MOUNTING_BRANCH_TAB_LABEL[bs.branch]} ({bs.total})
                    </button>
                  );
                })}
              </div>
            </div>

            {assignMountingSubTab === 'queue' && (
              <>
            {/* Header + 4 Branch Summary & Filter Cards */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Assign Mounting Job — Confirmed for Execution &amp; Confirm Later
                  </h2>
                  <p className="text-xs text-slate-500">
                    Part 1 shows sites Confirmed for Mounting Execution. Once an Execution Branch is confirmed, it auto-freezes with View &amp; Modify (Super Admin) options and moves into its Branch Tab above. Part 2 keeps Confirm Later holds highlighted.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAssignBranchFilter('ALL')}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                      assignBranchFilter === 'ALL'
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    All ({assignPartCounts.total})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const targetBranch =
                        assignBranchFilter !== 'ALL' && assignBranchFilter !== 'UNASSIGNED'
                          ? assignBranchFilter
                          : GUWAHATI_HO_BRANCH;
                      openBranchSubTab(targetBranch);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100 whitespace-nowrap"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    Open Branch Tab →
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {assignBranchCardSummaries.map((bs, idx) => {
                  const isFiltered = assignBranchFilter === bs.branch;
                  return (
                    <button
                      key={bs.branch}
                      type="button"
                      onClick={() =>
                        setAssignBranchFilter(isFiltered ? 'ALL' : bs.branch)
                      }
                      className={`rounded-lg border p-3.5 text-left transition-all ${
                        isFiltered
                          ? 'border-blue-700 bg-blue-50/80 ring-2 ring-blue-600'
                          : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-blue-800">
                          Part {idx + 1} · {isFiltered ? 'Filtered' : 'Branch'}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-slate-700 tabular-nums">
                          {bs.total} Site(s)
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-bold text-slate-900">
                        {MOUNTING_BRANCH_SHORT_LABEL[bs.branch]}
                      </div>
                      <div className="text-[11px] text-slate-600">{bs.branch}</div>
                      <div className="mt-2 font-mono text-[10px] text-slate-600 tabular-nums">
                        {bs.totalSqFt.toLocaleString('en-IN')} Sq Ft
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Filter Strip & Search */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAssignPartFilter('all');
                      if (assignBranchFilter === 'UNASSIGNED') {
                        setAssignBranchFilter('ALL');
                      }
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      assignPartFilter === 'all' && assignBranchFilter !== 'UNASSIGNED'
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Both Parts ({assignPartCounts.total})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAssignPartFilter('confirmed');
                      if (assignBranchFilter === 'UNASSIGNED') {
                        setAssignBranchFilter('ALL');
                      }
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      assignPartFilter === 'confirmed'
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                    }`}
                  >
                    Confirmed for Mounting Execution ({assignPartCounts.confirmed})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAssignPartFilter('confirm-later');
                      if (assignBranchFilter === 'UNASSIGNED') {
                        setAssignBranchFilter('ALL');
                      }
                    }}
                    className={`rounded-lg border-2 px-2.5 py-1.5 text-xs font-bold transition-colors ring-1 ring-amber-300 ${
                      assignPartFilter === 'confirm-later'
                        ? 'border-amber-600 bg-amber-500 text-slate-950 shadow-sm'
                        : 'border-amber-400 bg-amber-100 text-amber-950 hover:bg-amber-200'
                    }`}
                  >
                    Confirm Later Hold ({assignPartCounts.confirmLater})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setAssignBranchFilter(
                        assignBranchFilter === 'UNASSIGNED' ? 'ALL' : 'UNASSIGNED'
                      )
                    }
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      assignBranchFilter === 'UNASSIGNED'
                        ? 'border-blue-700 bg-blue-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Not Assigned to Branch ({assignPartCounts.unassignedBranch})
                  </button>
                </div>

                <div className="relative min-w-[230px]">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={assignSearch}
                    onChange={(e) => setAssignSearch(e.target.value)}
                    placeholder="Search site code, booking no, client, zone..."
                    className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-7 text-xs"
                  />
                  {assignSearch && (
                    <button
                      type="button"
                      onClick={() => setAssignSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Bulk Assign Bar (Only for Confirmed for Mounting Execution rows) */}
              {selectedAssignRowKeys.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-blue-200 bg-blue-50/70 p-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-blue-950">
                    <span>{selectedAssignRowKeys.length} confirmed site(s) selected</span>
                    <button
                      type="button"
                      onClick={() => setSelectedAssignRowKeys([])}
                      className="text-[11px] font-semibold text-blue-700 hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {MOUNTING_BRANCH_PARTS.map((bPart, bIdx) => (
                      <button
                        key={bPart}
                        type="button"
                        disabled={bulkAssigning}
                        onClick={async () => {
                          const selectedRows = confirmedRows.filter((r) =>
                            selectedAssignRowKeys.includes(r.rowKey)
                          );
                          if (selectedRows.length === 0) return;
                          setAssignError(null);
                          setBulkAssigning(true);
                          try {
                            const items = selectedRows.map((r) =>
                              r.job
                                ? {
                                    jobId: r.job.id,
                                    bookingId: r.bookingId,
                                    lineItemId: r.lineItemId,
                                  }
                                : {
                                    bookingId: r.bookingId,
                                    lineItemId: r.lineItemId,
                                  }
                            );
                            const res = await apiRequest<{
                              updatedCount: number;
                              mountingBranch: MountingBranchPart;
                            }>('/api/operations/mounting-jobs/bulk-assign-branch', 'POST', {
                              items,
                              mountingBranch: bPart,
                              actor: currentUser.name,
                            });
                            await refreshState();
                            setRowBranchDrafts((prev) => {
                              const next = { ...prev };
                              for (const sr of selectedRows) {
                                delete next[sr.rowKey];
                              }
                              return next;
                            });
                            setSelectedAssignRowKeys([]);
                            setNotice(
                              `Confirmed & froze ${res.updatedCount} site(s) under Part ${bIdx + 1} — ${bPart}. Now visible branch-wise under Mounting Job.`
                            );
                          } catch (err) {
                            setAssignError(
                              err instanceof Error
                                ? err.message
                                : 'Failed to bulk confirm & freeze selected rows.'
                            );
                          } finally {
                            setBulkAssigning(false);
                          }
                        }}
                        className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60"
                      >
                        {bulkAssigning
                          ? 'Locking...'
                          : `Confirm & Lock Selected → ${bIdx + 1}. ${MOUNTING_BRANCH_SHORT_LABEL[bPart]}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* PART 1: Confirmed for Mounting Execution (Branch Assignment Option Available) */}
            {assignPartFilter !== 'confirm-later' && (
              <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 bg-emerald-50/80 px-5 py-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                    <h3 className="font-display text-sm font-bold text-emerald-950">
                      1. Confirmed for Mounting Execution ({confirmedRows.length})
                    </h3>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-emerald-800">
                    Branch, Worker (From Master) &amp; Fixed Rate Assignment — Confirm &amp; Freeze Row-Wise
                  </span>
                </div>

                {assignError && (
                  <div className="mx-5 mt-3 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                    <span>{assignError}</span>
                    <button
                      type="button"
                      onClick={() => setAssignError(null)}
                      className="font-bold text-red-900"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-900 text-[10px] font-bold uppercase tracking-wider text-slate-200">
                      <tr>
                        <th className="w-8 px-2.5 py-2 text-center">
                          <input
                            type="checkbox"
                            aria-label="Select all unfrozen confirmed sites"
                            checked={(() => {
                              const unfrozen = confirmedRows.filter(
                                (r) => !(r.hasSavedBranch && Boolean(r.job))
                              );
                              return (
                                unfrozen.length > 0 &&
                                unfrozen.every((r) => selectedAssignRowKeys.includes(r.rowKey))
                              );
                            })()}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedAssignRowKeys(
                                  confirmedRows
                                    .filter((r) => !(r.hasSavedBranch && Boolean(r.job)))
                                    .map((r) => r.rowKey)
                                );
                              } else {
                                setSelectedAssignRowKeys([]);
                              }
                            }}
                            className="h-3.5 w-3.5 rounded border-slate-400 text-blue-600"
                          />
                        </th>
                        <th className="px-3 py-2 min-w-[200px] max-w-[240px]">Site &amp; Area</th>
                        <th className="px-3 py-2 min-w-[210px] max-w-[250px]">Client &amp; Booking</th>
                        <th className="px-3 py-2 min-w-[185px]">Execution Branch</th>
                        <th className="px-3 py-2 min-w-[255px]">
                          Worker (Master) &amp; Fixed Rate
                        </th>
                        <th className="px-3 py-2 text-right min-w-[150px]">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {confirmedRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-4 py-6 text-center text-xs text-slate-500"
                          >
                            No Confirmed for Mounting Execution sites match your current filter.
                          </td>
                        </tr>
                      ) : (
                        confirmedRows.map((row) => {
                          const isBranchFrozen = row.hasSavedBranch && Boolean(row.job);
                          const checked =
                            !isBranchFrozen && selectedAssignRowKeys.includes(row.rowKey);
                          const savedBranch = row.effectiveBranch;
                          const selectedBranch =
                            (rowBranchDrafts[row.rowKey] as MountingBranchPart | '') ||
                            savedBranch;
                          const activeBranchForRow = isBranchFrozen
                            ? row.effectiveBranch
                            : selectedBranch;
                          const isGuwahatiRow = activeBranchForRow === GUWAHATI_HO_BRANCH;
                          const isNoWorkerOpt =
                            row.mountingOption === 'Mounting by Client' ||
                            row.mountingOption === 'Mounting Not Applicable';
                          const isDirty =
                            Boolean(rowBranchDrafts[row.rowKey]) &&
                            rowBranchDrafts[row.rowKey] !== savedBranch;
                          const savedPartIdx = row.hasSavedBranch
                            ? MOUNTING_BRANCH_PARTS.indexOf(row.effectiveBranch) + 1
                            : 0;
                          const workerDraft = rowWorkerDrafts[row.rowKey];
                          const draftWorkerId =
                            workerDraft?.workerId !== undefined
                              ? workerDraft.workerId
                              : row.job?.workerId || '';
                          const draftWorkerObj = db.masters.workers.find(
                            (w) => w.id === draftWorkerId
                          );
                          const draftWorkerName =
                            draftWorkerObj?.name ||
                            (draftWorkerId && draftWorkerId === row.job?.workerId
                              ? row.job?.workerName || ''
                              : '');
                          const draftIsFixed =
                            workerDraft?.isFixedRate !== undefined
                              ? workerDraft.isFixedRate
                              : Boolean(row.job?.isFixedRate);
                          const draftRateInput =
                            workerDraft?.rateInput !== undefined
                              ? workerDraft.rateInput
                              : draftIsFixed
                              ? String(
                                  row.job?.jobAmount ??
                                    Math.round((row.job?.ratePerSqFt || 4.5) * row.totalSqFt)
                                )
                              : String(row.job?.ratePerSqFt ?? 4.5);
                          const parsedNumericRate = Number(draftRateInput);
                          const safeRateVal =
                            Number.isFinite(parsedNumericRate) && parsedNumericRate >= 0
                              ? parsedNumericRate
                              : 0;
                          const previewRowAmt = draftIsFixed
                            ? Math.round(safeRateVal)
                            : Math.round(safeRateVal * Number(row.totalSqFt || 0));
                          const isRowWoIssued = Boolean(row.job?.poNumber);
                          const linkedRowWo = row.job?.poNumber
                            ? db.purchaseOrders.find((p) => p.poNumber === row.job!.poNumber)
                            : undefined;
                          const isRowWorkerFrozen = Boolean(
                            row.job?.workerFrozen || isRowWoIssued
                          );

                          return (
                            <tr
                              key={row.rowKey}
                              className={`transition-colors ${
                                isBranchFrozen
                                  ? 'bg-emerald-50/15 hover:bg-emerald-50/35'
                                  : checked
                                  ? 'bg-blue-50/40'
                                  : 'hover:bg-slate-50/80'
                              }`}
                            >
                              <td className="px-2.5 py-2 text-center align-middle">
                                <input
                                  type="checkbox"
                                  disabled={isBranchFrozen}
                                  checked={checked}
                                  title={
                                    isBranchFrozen
                                      ? 'Execution branch confirmed & frozen — use Modify (Super Admin)'
                                      : 'Select for bulk branch assignment'
                                  }
                                  onChange={(e) => {
                                    if (isBranchFrozen) return;
                                    if (e.target.checked) {
                                      setSelectedAssignRowKeys((prev) => [
                                        ...prev,
                                        row.rowKey,
                                      ]);
                                    } else {
                                      setSelectedAssignRowKeys((prev) =>
                                        prev.filter((k) => k !== row.rowKey)
                                      );
                                    }
                                  }}
                                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                                />
                              </td>

                              <td className="px-3 py-2 align-middle max-w-[240px]">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-xs font-bold text-blue-700 whitespace-nowrap">
                                    {row.siteCode}
                                  </span>
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                                    {row.totalSqFt.toLocaleString('en-IN')} Sq Ft
                                  </span>
                                </div>
                                <div
                                  className="mt-0.5 truncate text-[11px] font-medium text-slate-800"
                                  title={`${row.siteLocation} · ${row.zoneLabel}`}
                                >
                                  {row.siteLocation}
                                </div>
                                <div className="truncate font-mono text-[10px] text-slate-400">
                                  {row.zoneLabel}
                                </div>
                              </td>

                              <td className="px-3 py-2 align-middle max-w-[250px]">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className="truncate text-xs font-semibold text-slate-900"
                                    title={row.clientName}
                                  >
                                    {row.clientName}
                                  </span>
                                  {row.issueSolvedBy && (
                                    <span
                                      title={`From Confirm Later (${row.confirmLaterReason || 'Solved'}) by ${row.issueSolvedBy}`}
                                      className="shrink-0 rounded bg-amber-100 px-1 py-0.5 text-[9px] font-bold text-amber-900"
                                    >
                                      Solved
                                    </span>
                                  )}
                                </div>
                                <div
                                  className="mt-0.5 truncate text-[11px] text-slate-500"
                                  title={`${row.bookingNo} · ${row.campaignName}`}
                                >
                                  <span className="font-mono font-semibold text-slate-700">
                                    {row.bookingNo}
                                  </span>{' '}
                                  · {row.campaignName}
                                </div>
                                <div className="truncate font-mono text-[10px] text-slate-400">
                                  {row.periodLabel} · {row.mountingOption}
                                </div>
                              </td>

                              <td className="px-3 py-2 align-middle">
                                <div className="space-y-1">
                                  {isBranchFrozen ? (
                                    <>
                                      <select
                                        aria-label={`Frozen Execution Branch for ${row.siteCode} (${row.bookingNo})`}
                                        value={row.effectiveBranch}
                                        disabled
                                        title="Branch Confirmed & Frozen — Use Modify (Super Admin) to change"
                                        className="w-full cursor-not-allowed rounded-md border border-emerald-200 bg-emerald-50/50 px-2 py-1 text-[11px] font-semibold text-slate-800"
                                      >
                                        {MOUNTING_BRANCH_PARTS.map((bPart, bIdx) => (
                                          <option key={bPart} value={bPart}>
                                            Part {bIdx + 1} · {MOUNTING_BRANCH_SHORT_LABEL[bPart]}
                                          </option>
                                        ))}
                                      </select>
                                      <div className="flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                                        <Lock className="h-2.5 w-2.5 shrink-0" />
                                        <span className="truncate">
                                          Locked · Part {savedPartIdx}
                                          {row.branchAssignedAt
                                            ? ` (${row.branchAssignedAt.slice(0, 10)})`
                                            : ''}
                                        </span>
                                      </div>
                                    </>
                                  ) : (
                                    <>
                                      <select
                                        aria-label={`Select Branch for ${row.siteCode} (${row.bookingNo})`}
                                        value={selectedBranch}
                                        onChange={(e) => {
                                          const nextVal = e.target.value as MountingBranchPart;
                                          setRowBranchDrafts((prev) => ({
                                            ...prev,
                                            [row.rowKey]: nextVal,
                                          }));
                                        }}
                                        className={`w-full rounded-md border px-2 py-1 text-[11px] font-semibold focus:outline-none ${
                                          isDirty
                                            ? 'border-blue-600 bg-blue-50/40 text-blue-950 ring-1 ring-blue-500'
                                            : 'border-slate-300 bg-white text-slate-900 hover:border-slate-400'
                                        }`}
                                      >
                                        {MOUNTING_BRANCH_PARTS.map((bPart, bIdx) => (
                                          <option key={bPart} value={bPart}>
                                            Part {bIdx + 1} · {MOUNTING_BRANCH_SHORT_LABEL[bPart]}
                                          </option>
                                        ))}
                                      </select>
                                      <div className="text-[10px] font-medium text-amber-700">
                                        Pending lock
                                      </div>
                                    </>
                                  )}
                                </div>
                              </td>

                              <td className="px-3 py-2 align-middle">
                                {isNoWorkerOpt ? (
                                  <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                                    Not Required ({row.mountingOption})
                                  </span>
                                ) : !isGuwahatiRow ? (
                                  <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                                    Guwahati HO only · Branch tracks Flex &amp; Photo
                                  </span>
                                ) : isRowWorkerFrozen && row.job ? (
                                  <div
                                    className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 ${
                                      isRowWoIssued
                                        ? 'border-indigo-200 bg-indigo-50/50'
                                        : 'border-emerald-200 bg-emerald-50/60'
                                    }`}
                                  >
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-1">
                                        <span className="truncate text-[11px] font-bold text-slate-900">
                                          {row.job.workerName || 'Assigned Worker'}
                                        </span>
                                        {isRowWoIssued ? (
                                          <span
                                            title={`Work Order Issued: ${row.job.poNumber}`}
                                            className="inline-flex shrink-0 items-center gap-0.5 rounded bg-indigo-700 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white"
                                          >
                                            <CheckCircle2 className="h-2.5 w-2.5" />
                                            WO Issued
                                          </span>
                                        ) : (
                                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-700 px-1.5 py-0.5 text-[9px] font-bold text-white">
                                            <Lock className="h-2.5 w-2.5" />
                                            Frozen
                                          </span>
                                        )}
                                      </div>
                                      <div className="mt-0.5 font-mono text-[10px] font-semibold text-emerald-900 tabular-nums">
                                        {row.job.isFixedRate
                                          ? 'Fix Rate'
                                          : `₹${row.job.ratePerSqFt ?? 4.5}/Sq Ft`}{' '}
                                        · ₹
                                        {Number(
                                          row.job.jobAmount ||
                                            Math.round(
                                              (row.job.ratePerSqFt || 4.5) * row.totalSqFt
                                            )
                                        ).toLocaleString('en-IN')}
                                        {isRowWoIssued && (
                                          <span className="ml-1 text-indigo-800">
                                            ({row.job.poNumber})
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      title={
                                        isRowWoIssued
                                          ? 'WO Issued — Modify (Admin)'
                                          : 'Modify Worker / Rate (Super Admin)'
                                      }
                                      onClick={() => {
                                        if (linkedRowWo) {
                                          openAdminModifyWorkOrder(linkedRowWo.id);
                                          return;
                                        }
                                        requestSuperAdmin(async (auth) => {
                                          try {
                                            await apiRequest(
                                              `/api/operations/mounting-jobs/${row.job!.id}`,
                                              'PATCH',
                                              {
                                                unfreezeWorker: true,
                                                superAdminId: auth.userId,
                                                superAdminPassword: auth.password,
                                                actor: currentUser.name,
                                              }
                                            );
                                            await refreshState();
                                            setNotice(
                                              `Super Admin unlocked Worker & Fixed Rate for ${row.siteCode}.`
                                            );
                                          } catch (err) {
                                            setAssignError(
                                              err instanceof Error
                                                ? err.message
                                                : 'Failed to unlock Worker & Rate.'
                                            );
                                          }
                                        });
                                      }}
                                      className="inline-flex shrink-0 items-center gap-1 rounded bg-slate-900 px-2 py-1 text-[10px] font-bold text-white hover:bg-slate-700 whitespace-nowrap"
                                    >
                                      <ShieldCheck className="h-3 w-3 text-yellow-300" />
                                      Modify (Admin)
                                    </button>
                                  </div>
                                ) : (
                                  <div className="space-y-1">
                                    <select
                                      aria-label={`Assign Worker from Master for ${row.siteCode}`}
                                      value={draftWorkerId}
                                      onChange={(e) => {
                                        const nextWorkerId = e.target.value;
                                        setRowWorkerDrafts((prev) => ({
                                          ...prev,
                                          [row.rowKey]: {
                                            ...prev[row.rowKey],
                                            workerId: nextWorkerId,
                                          },
                                        }));
                                      }}
                                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                                    >
                                      <option value="">-- Select Worker (Master) --</option>
                                      {db.masters.workers.map((w) => (
                                        <option key={w.id} value={w.id}>
                                          {w.name} ({w.mobileNo})
                                        </option>
                                      ))}
                                    </select>

                                    <div className="flex items-center gap-1.5">
                                      <div className="inline-flex shrink-0 rounded border border-slate-300 bg-slate-100 p-0.5 text-[10px] font-bold">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const nextRate =
                                              row.job?.ratePerSqFt && row.job.ratePerSqFt > 0
                                                ? String(row.job.ratePerSqFt)
                                                : '4.5';
                                            setRowWorkerDrafts((prev) => ({
                                              ...prev,
                                              [row.rowKey]: {
                                                ...prev[row.rowKey],
                                                isFixedRate: false,
                                                rateInput: nextRate,
                                              },
                                            }));
                                          }}
                                          className={`rounded px-1.5 py-0.5 transition-colors ${
                                            !draftIsFixed
                                              ? 'bg-slate-900 text-white'
                                              : 'text-slate-600 hover:text-slate-900'
                                          }`}
                                        >
                                          Sq Ft
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const defaultFixed =
                                              row.job?.jobAmount && row.job.jobAmount > 0
                                                ? String(row.job.jobAmount)
                                                : String(
                                                    Math.round(
                                                      (row.job?.ratePerSqFt || 4.5) *
                                                        row.totalSqFt
                                                    )
                                                  );
                                            setRowWorkerDrafts((prev) => ({
                                              ...prev,
                                              [row.rowKey]: {
                                                ...prev[row.rowKey],
                                                isFixedRate: true,
                                                rateInput: defaultFixed,
                                              },
                                            }));
                                          }}
                                          className={`rounded px-1.5 py-0.5 transition-colors ${
                                            draftIsFixed
                                              ? 'bg-blue-700 text-white'
                                              : 'text-slate-600 hover:text-slate-900'
                                          }`}
                                        >
                                          Fix
                                        </button>
                                      </div>

                                      <input
                                        type="number"
                                        min="0"
                                        step={draftIsFixed ? '1' : '0.5'}
                                        aria-label={
                                          draftIsFixed
                                            ? `Fixed Rate Amount for ${row.siteCode}`
                                            : `Rate per Sq Ft for ${row.siteCode}`
                                        }
                                        placeholder={draftIsFixed ? 'Fix ₹' : '₹/SqFt'}
                                        value={draftRateInput}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setRowWorkerDrafts((prev) => ({
                                            ...prev,
                                            [row.rowKey]: {
                                              ...prev[row.rowKey],
                                              rateInput: val,
                                            },
                                          }));
                                        }}
                                        className="w-20 rounded-md border border-slate-300 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
                                      />

                                      <span className="font-mono text-[11px] font-bold text-emerald-800 tabular-nums whitespace-nowrap">
                                        ₹{previewRowAmt.toLocaleString('en-IN')}
                                      </span>

                                      {isBranchFrozen && row.job && (
                                        <button
                                          type="button"
                                          disabled={savingRowWorkerKey === row.rowKey}
                                          onClick={() =>
                                            saveRowWorkerAndRate(row, {
                                              workerId: draftWorkerId,
                                              workerName: draftWorkerName,
                                              isFixedRate: draftIsFixed,
                                              ratePerSqFt: draftIsFixed ? 0 : safeRateVal,
                                              jobAmount: previewRowAmt,
                                            })
                                          }
                                          className="ml-auto inline-flex shrink-0 items-center gap-1 rounded bg-emerald-700 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60 whitespace-nowrap"
                                        >
                                          <Lock className="h-2.5 w-2.5" />
                                          {savingRowWorkerKey === row.rowKey
                                            ? '...'
                                            : 'Freeze'}
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </td>

                              <td className="px-3 py-2 align-middle text-right">
                                {isBranchFrozen && row.job ? (
                                  <div className="inline-flex flex-col items-end gap-1">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => setViewingBranchAssignJob(row.job!)}
                                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 whitespace-nowrap"
                                      >
                                        <Eye className="h-3 w-3" />
                                        View
                                      </button>
                                      <button
                                        type="button"
                                        title="Modify Execution Branch (Super Admin)"
                                        onClick={() => openSuperAdminModifyBranch(row.job!)}
                                        className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white hover:bg-slate-700 whitespace-nowrap"
                                      >
                                        <ShieldCheck className="h-3 w-3 text-yellow-300" />
                                        Modify
                                      </button>
                                    </div>
                                    <span className="text-[10px] text-slate-400 truncate max-w-[140px]">
                                      {row.branchAssignedBy || row.confirmedBy || 'Operations'}
                                    </span>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={assigningRowKey === row.rowKey}
                                    onClick={async () => {
                                      const targetBranch = selectedBranch || row.effectiveBranch;
                                      const workerPayload =
                                        targetBranch === GUWAHATI_HO_BRANCH &&
                                        !isNoWorkerOpt &&
                                        draftWorkerId
                                          ? {
                                              workerId: draftWorkerId,
                                              workerName: draftWorkerName,
                                              isFixedRate: draftIsFixed,
                                              ratePerSqFt: draftIsFixed ? 0 : safeRateVal,
                                              jobAmount: previewRowAmt,
                                              freezeWorker: true,
                                            }
                                          : undefined;
                                      await assignRowToBranch(
                                        row,
                                        targetBranch,
                                        workerPayload
                                      );
                                      setRowBranchDrafts((prev) => {
                                        const next = { ...prev };
                                        delete next[row.rowKey];
                                        return next;
                                      });
                                      setRowWorkerDrafts((prev) => {
                                        const next = { ...prev };
                                        delete next[row.rowKey];
                                        return next;
                                      });
                                    }}
                                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
                                      assigningRowKey === row.rowKey
                                        ? 'cursor-wait border border-blue-300 bg-blue-100 text-blue-700'
                                        : 'bg-blue-700 text-white hover:bg-blue-800 shadow-xs'
                                    }`}
                                  >
                                    <Lock className="h-3 w-3" />
                                    {assigningRowKey === row.rowKey
                                      ? 'Locking...'
                                      : isGuwahatiRow && !isNoWorkerOpt && draftWorkerId
                                      ? 'Confirm & Freeze'
                                      : 'Confirm & Lock'}
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* PART 2: Confirm Later (ALWAYS Highlighted — Confirm to Unlock Branch Assignment) */}
            {assignPartFilter !== 'confirmed' && (
              <section className="rounded-xl border-2 border-amber-400 bg-amber-50/90 shadow-sm overflow-hidden ring-2 ring-amber-200/80">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-amber-400 bg-amber-200/90 px-5 py-3">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-amber-950" />
                    <h3 className="font-display text-sm font-bold text-amber-950">
                      2. Confirm Later — Highlighted Hold Queue ({confirmLaterRows.length})
                    </h3>
                    <span className="rounded border border-amber-600 bg-amber-500 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-slate-950">
                      Always Highlighted
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-amber-950">
                    Confirm item for Execution to unlock Branch Assignment in Part 1
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-amber-900 text-[11px] uppercase tracking-wide text-amber-50">
                      <tr>
                        <th className="px-3 py-2.5">Site Code &amp; Location</th>
                        <th className="px-3 py-2.5">Booking / Client &amp; Campaign</th>
                        <th className="px-3 py-2.5">Period / Sq Ft</th>
                        <th className="px-3 py-2.5">Confirm Later Reason &amp; Hold Details</th>
                        <th className="px-3 py-2.5">Branch Assignment Option</th>
                        <th className="px-3 py-2.5 text-right min-w-[180px]">Confirm to Unlock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-200 bg-amber-50">
                      {confirmLaterRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-4 py-6 text-center text-xs font-semibold text-amber-950"
                          >
                            No sites are currently on Confirm Later hold. Any site marked Confirm Later in Booking Confirm* will appear highlighted here until confirmed for execution.
                          </td>
                        </tr>
                      ) : (
                        confirmLaterRows.map((row) => (
                          <tr
                            key={row.rowKey}
                            className="border-l-4 border-l-amber-500 bg-amber-50 hover:bg-amber-100/80 transition-colors"
                          >
                            <td className="px-3 py-3 align-top">
                              <div className="font-mono text-xs font-bold text-amber-950">
                                {row.siteCode}
                              </div>
                              <div className="mt-0.5 text-xs font-semibold text-slate-900">
                                {row.siteLocation}
                              </div>
                              <div className="mt-0.5 font-mono text-[10px] text-amber-900">
                                {row.zoneLabel}
                              </div>
                            </td>

                            <td className="px-3 py-3 align-top">
                              <div className="font-mono text-[11px] font-bold text-slate-900">
                                {row.bookingNo}{' '}
                                <span className="font-normal text-slate-600">
                                  · {row.mountingOption}
                                </span>
                              </div>
                              <div className="mt-0.5 text-xs font-semibold text-slate-900">
                                {row.clientName}
                              </div>
                              <div className="text-[11px] text-slate-700">
                                {row.campaignName}
                              </div>
                            </td>

                            <td className="px-3 py-3 align-top font-mono text-[11px] whitespace-nowrap">
                              <div className="font-semibold text-slate-900 tabular-nums">
                                {row.totalSqFt.toLocaleString('en-IN')} Sq Ft
                              </div>
                              <div className="mt-0.5 text-[10px] text-amber-950">
                                {row.periodLabel}
                              </div>
                            </td>

                            <td className="px-3 py-3 align-top">
                              <div className="space-y-1">
                                <span className="inline-block rounded border border-amber-500 bg-amber-200 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-950">
                                  CONFIRM LATER HOLD
                                </span>
                                <div className="text-xs font-bold text-amber-950">
                                  {row.confirmLaterReason || 'Issue Pending'}
                                </div>
                                {row.confirmLaterRemarks && (
                                  <div className="max-w-[220px] text-[11px] italic text-amber-900">
                                    {row.confirmLaterRemarks}
                                  </div>
                                )}
                                {row.confirmLaterBy && (
                                  <div className="text-[10px] font-medium text-amber-900">
                                    Hold by <strong>{row.confirmLaterBy}</strong>
                                    {row.confirmLaterDate ? ` (${row.confirmLaterDate})` : ''}
                                  </div>
                                )}
                              </div>
                            </td>

                            <td className="px-3 py-3 align-top">
                              <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-100/90 px-2.5 py-1.5 text-[11px] font-semibold text-amber-950">
                                <Lock className="h-3.5 w-3.5 text-amber-800 shrink-0" />
                                <span>
                                  Locked — Confirm for Execution first to select branch
                                </span>
                              </div>
                            </td>

                            <td className="px-3 py-3 align-top text-right">
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiRequest(
                                    `/api/operations/confirm-execution/${row.bookingId}/site/${row.lineItemId}`,
                                    'POST',
                                    { actor: currentUser.name, solveIssue: true }
                                  );
                                  setNotice(
                                    `Confirmed ${row.siteCode} (${row.bookingNo}) for Mounting Execution. Branch assignment option is now available in Part 1.`
                                  );
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 shadow-sm whitespace-nowrap"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Confirm for Execution
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
              </>
            )}

            {/* 4 Separate Branch Tabs under Main Head Assign Mounting Job */}
            {activeBranchTabPart && (
              <div className="space-y-4">
                {/* Branch Tab Header & Search */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900">
                        {MOUNTING_BRANCH_TAB_LABEL[activeBranchTabPart]}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {activeBranchTabPart === GUWAHATI_HO_BRANCH
                          ? 'Guwahati HO handles Worker Assignment (From Master), Mode of Execution, Status & Rate. Issue, View & Modify all Work Orders under the Work Orders tab.'
                          : 'Branch tab displays Flex Despatched DATE, FLEX RECEIVED DATE & DATE OF MOUNTING (Connected to Campaign Photo First Mounting) per hoarding site.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative min-w-[220px]">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={mountingSearch}
                          onChange={(e) => setMountingSearch(e.target.value)}
                          placeholder="Search site, booking, client, worker..."
                          className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                        />
                        {mountingSearch && (
                          <button
                            type="button"
                            onClick={() => setMountingSearch('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                            aria-label="Clear mounting search"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {assignPartCounts.unassignedBranch > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-950">
                      <span className="font-medium">
                        <strong>{assignPartCounts.unassignedBranch}</strong> site(s) in Assign Branch Queue have not completed Branch Confirm &amp; Lock yet.
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAssignBranchFilter('UNASSIGNED');
                          setAssignMountingSubTab('queue');
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-amber-400 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-950 hover:bg-amber-100 whitespace-nowrap"
                      >
                        Go to Assign Branch Queue →
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {mountingBranchSummaries.map((bs, idx) => {
                      const selected = assignMountingSubTab === bs.tabId;
                      const isGuwahatiCard = bs.branch === GUWAHATI_HO_BRANCH;
                      return (
                        <button
                          key={bs.branch}
                          type="button"
                          onClick={() => setAssignMountingSubTab(bs.tabId)}
                          className={`rounded-lg border p-3 text-left transition-all ${
                            selected
                              ? 'border-blue-700 bg-blue-50/70 ring-2 ring-blue-600'
                              : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-blue-800">
                              Branch {idx + 1} · {isGuwahatiCard ? 'Exec & WO' : 'Dates & Photo'}
                            </span>
                            <span className="font-mono text-[11px] font-bold text-slate-700 tabular-nums">
                              {bs.total} Job(s)
                            </span>
                          </div>
                          <div className="mt-1 text-xs font-bold text-slate-900">
                            {MOUNTING_BRANCH_TAB_LABEL[bs.branch]}
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[10px] text-slate-600 tabular-nums">
                            <span>{bs.totalSqFt.toLocaleString('en-IN')} Sq Ft</span>
                            <span className="font-semibold text-emerald-700">
                              {isGuwahatiCard
                                ? `${bs.mountedCount} Mounted · ${bs.queuedCount + bs.assignedCount} Open`
                                : `${bs.mountedCount} Photo Mounted`}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

          {/* Active Branch Section */}
          {groupedMountingBranches.map(([branchName, branchJobs]) => {
            const partNumber = MOUNTING_BRANCH_PARTS.indexOf(branchName) + 1;
            const partSqFt = branchJobs.reduce(
              (sum, j) => sum + Number(j.totalSqFt || 0),
              0
            );
            const partMounted = branchJobs.filter(
              (j) => j.status === 'Mounted'
            ).length;
            const isGuwahatiPart = branchName === GUWAHATI_HO_BRANCH;
            return (
              <section key={branchName} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-300 bg-slate-900 px-4 py-2.5 text-white">
                  <div className="flex flex-wrap items-center gap-2">
                    <Wrench className="h-4 w-4 text-yellow-400" />
                    <span className="rounded bg-blue-700 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-yellow-300">
                      Part {partNumber}
                    </span>
                    <h3 className="font-display text-sm font-bold tracking-wide uppercase">
                      {branchName}
                    </h3>
                    <span className="text-xs text-slate-300 tabular-nums">
                      · {branchJobs.length} Job(s)
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        isGuwahatiPart
                          ? 'bg-emerald-700 text-emerald-100'
                          : 'bg-slate-700 text-amber-200'
                      }`}
                    >
                      {isGuwahatiPart
                        ? 'Worker Assignment & Execution (Issue Work Orders in Work Orders)'
                        : 'Flex Despatched / Received & First Mounting Photo Only'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums">
                    <span className="text-slate-200">
                      Area:{' '}
                      <strong className="text-white">
                        {partSqFt.toLocaleString('en-IN')} Sq Ft
                      </strong>
                    </span>
                    <span className="text-emerald-300">
                      Mounted: <strong>{partMounted}</strong>
                    </span>
                  </div>
                </div>

                {branchJobs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-5 text-center text-xs text-slate-500">
                    No mounting jobs assigned to{' '}
                    <strong className="text-slate-800">
                      Part {partNumber} — {branchName}
                    </strong>
                    {mountingSearch ? ' matching your search.' : '.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {branchJobs.map((job) => {
                      const isClientMounting = job.mountingOption === 'Mounting by Client';
                      const isMountingNA = job.mountingOption === 'Mounting Not Applicable';
                      const isFlexPrinting = job.mountingOption === 'Flex Printing';
                      const noWorkOrder = isClientMounting || isMountingNA;
                      const currentJobBranch = getJobMountingBranch(job);
                      const isGuwahatiJob = currentJobBranch === GUWAHATI_HO_BRANCH;
                      const firstMountingPhoto = getFirstMountingPhotoForJob(job);
                      const connectedMountingDate =
                        firstMountingPhoto?.mountingDate ||
                        (firstMountingPhoto?.uploadedAt
                          ? firstMountingPhoto.uploadedAt.slice(0, 10)
                          : undefined) ||
                        job.firstMountingDate;

                      if (!isGuwahatiJob) {
                        return (
                          <div
                            key={job.id}
                            className="rounded-lg border border-slate-200 bg-white p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <p className="font-mono text-xs font-bold text-blue-700">
                                  {job.siteCode} · {job.bookingNo} · {job.totalSqFt} Sq Ft ·{' '}
                                  <span className="text-slate-700">
                                    {job.mountingOption || 'Mounting Execution'}
                                  </span>
                                </p>
                                <p className="text-sm font-semibold text-slate-900">
                                  {job.siteLocation} — {job.clientName}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                                  <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-900">
                                    Part {MOUNTING_BRANCH_PARTS.indexOf(currentJobBranch) + 1} ·{' '}
                                    {currentJobBranch}
                                  </span>
                                  {job.flexReceiptNo && (
                                    <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono font-bold text-emerald-900">
                                      <PackageCheck className="h-3 w-3 text-emerald-700" />
                                      {job.flexReceiptNo}
                                    </span>
                                  )}
                                  <span className="text-slate-500">
                                    Campaign: {job.campaignName}
                                  </span>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  title="Confirmed Execution Branch is locked/frozen — Super Admin required to change"
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-900"
                                >
                                  <Lock className="h-3.5 w-3.5 text-emerald-700" />
                                  Part {MOUNTING_BRANCH_PARTS.indexOf(currentJobBranch) + 1} ·{' '}
                                  {MOUNTING_BRANCH_SHORT_LABEL[currentJobBranch]} (Locked)
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setViewingBranchAssignJob(job)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-50"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  View
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openSuperAdminModifyBranch(job)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                                >
                                  <ShieldCheck className="h-3.5 w-3.5 text-yellow-300" />
                                  Modify (Super Admin)
                                </button>
                              </div>
                            </div>

                            {/* Other 3 Branches (Silchar, Meghalaya, Tripura): 3-Row Register Table per Hoarding Site */}
                            <div className="overflow-x-auto rounded-lg border border-slate-300">
                              <table className="w-full border-collapse text-xs">
                                <tbody>
                                  <tr className="border-b border-slate-300">
                                    <th
                                      scope="row"
                                      className="w-56 sm:w-64 border-r border-slate-300 bg-slate-50 px-3.5 py-2.5 text-left font-semibold tracking-wide text-slate-900 align-middle"
                                    >
                                      Flex Despatched DATE
                                    </th>
                                    <td className="bg-white px-3.5 py-2 align-middle">
                                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                                        <div className="flex flex-wrap items-center gap-2.5">
                                          <input
                                            type="date"
                                            value={job.flexDespatchDate || ''}
                                            onChange={async (e) => {
                                              try {
                                                await apiRequest(
                                                  `/api/operations/mounting-jobs/${job.id}`,
                                                  'PATCH',
                                                  {
                                                    flexDespatchDate: e.target.value,
                                                    actor: currentUser.name,
                                                  }
                                                );
                                                await refreshState();
                                              } catch (err) {
                                                console.error(err);
                                              }
                                            }}
                                            className="rounded border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs text-slate-900"
                                          />
                                          <span
                                            className={`font-mono text-xs font-semibold ${
                                              job.flexDespatchDate
                                                ? 'text-blue-800'
                                                : 'text-slate-400'
                                            }`}
                                          >
                                            {job.flexDespatchDate
                                              ? formatDateAndTime(
                                                  job.flexDespatchDate,
                                                  job.flexDespatchTime
                                                )
                                              : 'Pending Flex Despatch Date'}
                                          </span>
                                        </div>
                                        {job.flexDespatchDate && (
                                          <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
                                            Dispatched from Store / HO
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                  </tr>

                                  <tr className="border-b border-slate-300">
                                    <th
                                      scope="row"
                                      className="w-56 sm:w-64 border-r border-slate-300 bg-slate-50 px-3.5 py-2.5 text-left font-semibold uppercase tracking-wide text-slate-900 align-middle"
                                    >
                                      FLEX RECEIVED DATE
                                    </th>
                                    <td className="bg-white px-3.5 py-2 align-middle">
                                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                                        <div className="flex flex-wrap items-center gap-2.5">
                                          <input
                                            type="date"
                                            value={job.flexReceivedDate || ''}
                                            onChange={async (e) => {
                                              try {
                                                await apiRequest(
                                                  `/api/operations/mounting-jobs/${job.id}`,
                                                  'PATCH',
                                                  {
                                                    flexReceivedDate: e.target.value,
                                                    actor: currentUser.name,
                                                  }
                                                );
                                                await refreshState();
                                              } catch (err) {
                                                console.error(err);
                                              }
                                            }}
                                            className="rounded border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs text-slate-900"
                                          />
                                          <span
                                            className={`font-mono text-xs font-semibold ${
                                              job.flexReceivedDate
                                                ? 'text-emerald-800'
                                                : 'text-slate-400'
                                            }`}
                                          >
                                            {job.flexReceivedDate
                                              ? formatDateAndTime(
                                                  job.flexReceivedDate,
                                                  job.flexReceivedTime
                                                )
                                              : 'Pending Flex Received Date'}
                                          </span>
                                        </div>
                                        {job.flexReceiptNo && (
                                          <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-900">
                                            Receipt: {job.flexReceiptNo}
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                  </tr>

                                  <tr>
                                    <th
                                      scope="row"
                                      className="w-56 sm:w-64 border-r border-slate-300 bg-slate-50 px-3.5 py-2.5 text-left font-semibold uppercase tracking-wide text-slate-900 align-middle"
                                    >
                                      DATE OF MOUNTING
                                    </th>
                                    <td className="bg-white px-3.5 py-2.5 align-middle">
                                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span className="font-mono text-[11px] font-bold uppercase tracking-wide text-slate-800">
                                            CONNECTED TO CAMPAIGN PHOTO FIRST MOUNTING
                                          </span>
                                          {connectedMountingDate ? (
                                            <span className="inline-flex items-center gap-1.5 rounded border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-900">
                                              <Camera className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                                              {formatLedgerDdMmYyyy(connectedMountingDate)}
                                            </span>
                                          ) : (
                                            <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-900">
                                              Awaiting First Mounting Photo
                                            </span>
                                          )}
                                          {firstMountingPhoto && (
                                            <span className="text-[11px] text-slate-500">
                                              (by {firstMountingPhoto.uploadedBy})
                                            </span>
                                          )}
                                        </div>

                                        <div className="flex items-center gap-2">
                                          {firstMountingPhoto ? (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setViewingFirstMountingPhoto(firstMountingPhoto)
                                              }
                                              className="inline-flex items-center gap-1 rounded border border-blue-300 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-800 hover:bg-blue-100 whitespace-nowrap"
                                            >
                                              <Eye className="h-3 w-3" />
                                              View First Mounting Photo
                                            </button>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                if (job.bookingId) setCpBookingId(job.bookingId);
                                                if (job.siteId) setCpSiteId(job.siteId);
                                                setCpStage('First Mounting');
                                                setTab('campaign-photos');
                                              }}
                                              className="rounded bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-700 whitespace-nowrap"
                                            >
                                              Upload First Mounting Photo →
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                </tbody>
                              </table>
                            </div>
                          </div>
                        );
                      }

                      const isJobWoIssued = Boolean(job.poNumber);
                      const isWorkerFrozen = Boolean(job.workerFrozen || isJobWoIssued);
                      const hasWorkerSelected = Boolean(job.workerId || job.workerName);

                      return (
                        <div
                          key={job.id}
                          className={`rounded-lg border p-4 space-y-3 transition-colors ${
                            isWorkerFrozen
                              ? 'border-emerald-300 bg-emerald-50/15'
                              : isClientMounting
                              ? 'border-amber-200 bg-amber-50/20'
                              : isMountingNA
                              ? 'border-slate-300 bg-slate-50/70'
                              : isFlexPrinting
                              ? 'border-indigo-200 bg-indigo-50/20'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          {/* Clean Job Card Header */}
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold text-blue-700">
                                <span>{job.siteCode}</span>
                                <span className="text-slate-400">·</span>
                                <span>{job.bookingNo}</span>
                                <span className="text-slate-400">·</span>
                                <span className="text-slate-700">{job.totalSqFt} Sq Ft</span>
                                <span className="text-slate-400">·</span>
                                <span
                                  className={
                                    isClientMounting
                                      ? 'text-amber-700'
                                      : isMountingNA
                                      ? 'text-slate-600'
                                      : isFlexPrinting
                                      ? 'text-indigo-700'
                                      : 'text-slate-700'
                                  }
                                >
                                  {job.mountingOption || 'Mounting Execution'}
                                </span>
                              </div>
                              <p className="text-sm font-semibold text-slate-900">
                                {job.siteLocation} — {job.clientName}{' '}
                                <span className="font-normal text-slate-500">
                                  ({job.campaignName})
                                </span>
                              </p>
                              {(job.flexReceiptNo || connectedMountingDate) && (
                                <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px]">
                                  {job.flexReceiptNo && (
                                    <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-900">
                                      <PackageCheck className="h-3 w-3 text-emerald-700" />
                                      Flex: {job.flexReceiptNo}
                                      {job.flexReceivedDate
                                        ? ` · Rcvd ${formatDateAndTime(job.flexReceivedDate, job.flexReceivedTime)}`
                                        : ''}
                                    </span>
                                  )}
                                  {connectedMountingDate && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        firstMountingPhoto &&
                                        setViewingFirstMountingPhoto(firstMountingPhoto)
                                      }
                                      className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-900 hover:bg-emerald-100"
                                    >
                                      <Camera className="h-3 w-3 text-emerald-700" />
                                      First Mounting: {formatLedgerDdMmYyyy(connectedMountingDate)}
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {isJobWoIssued && (
                                <span className="inline-flex items-center gap-1 rounded-md border border-indigo-300 bg-indigo-50 px-2.5 py-1 font-mono text-[11px] font-bold text-indigo-900">
                                  <CheckCircle2 className="h-3 w-3 text-indigo-700" />
                                  WO Issued · {job.poNumber}
                                </span>
                              )}
                              {isWorkerFrozen && !isJobWoIssued && (
                                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-900">
                                  <Lock className="h-3 w-3 text-emerald-700" />
                                  Worker Frozen
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => setViewingBranchAssignJob(job)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() => openSuperAdminModifyBranch(job)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                title="Modify confirmed execution branch (Super Admin)"
                              >
                                <ShieldCheck className="h-3.5 w-3.5 text-slate-600" />
                                Branch (Super Admin)
                              </button>
                            </div>
                          </div>

                          {noWorkOrder ? (
                            <div
                              className={`flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs ${
                                isClientMounting
                                  ? 'border-amber-200/70'
                                  : 'border-slate-200'
                              }`}
                            >
                              <span
                                className={`font-semibold ${
                                  isClientMounting ? 'text-amber-900' : 'text-slate-800'
                                }`}
                              >
                                {isClientMounting
                                  ? 'Mounting by Client — No Worker Assignment Required'
                                  : 'Mounting Not Applicable — No Worker Assignment Required'}
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-semibold text-slate-600">
                                  Status:
                                </span>
                                <select
                                  value={job.status}
                                  onChange={async (e) => {
                                    await apiRequest(
                                      `/api/operations/mounting-jobs/${job.id}`,
                                      'PATCH',
                                      {
                                        status: e.target.value,
                                        actor: currentUser.name,
                                      }
                                    );
                                    await refreshState();
                                  }}
                                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900"
                                >
                                  <option value="Queued for Execution">Sent to Branch</option>
                                  <option value="Mounted">Mounted</option>
                                  <option value="Remounting Required">Remounting Required</option>
                                </select>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-3 border-t border-slate-200 pt-3">
                              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                                {/* 1. SELECT WORKER FROM MASTER */}
                                <div>
                                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700">
                                    1. Select Worker (Master)
                                  </label>
                                  <select
                                    value={job.workerId || ''}
                                    disabled={isWorkerFrozen}
                                    onChange={async (e) => {
                                      const w = db.masters.workers.find(
                                        (x) => x.id === e.target.value
                                      );
                                      if (!w) return;
                                      const rate = job.ratePerSqFt || 4.5;
                                      await apiRequest(
                                        `/api/operations/mounting-jobs/${job.id}`,
                                        'PATCH',
                                        {
                                          workerId: w.id,
                                          workerName: w.name,
                                          ratePerSqFt: rate,
                                          jobAmount: Math.round(rate * job.totalSqFt),
                                          status:
                                            job.status === 'Mounted'
                                              ? 'Mounted'
                                              : 'Worker Assigned',
                                          actor: currentUser.name,
                                        }
                                      );
                                      await refreshState();
                                    }}
                                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600"
                                  >
                                    <option value="">Select Worker from Master...</option>
                                    {db.masters.workers.map((w) => (
                                      <option key={w.id} value={w.id}>
                                        {w.name} ({w.mobileNo})
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                {/* 2. MODE OF EXECUTION */}
                                <div>
                                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700">
                                    2. Mode of Execution
                                  </label>
                                  <select
                                    value={job.executionMode || 'Direct from HO'}
                                    disabled={isWorkerFrozen}
                                    onChange={async (e) => {
                                      const mode = e.target.value as MountingExecutionMode;
                                      await apiRequest(
                                        `/api/operations/mounting-jobs/${job.id}`,
                                        'PATCH',
                                        {
                                          executionMode: mode,
                                          actor: currentUser.name,
                                        }
                                      );
                                      await refreshState();
                                    }}
                                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600"
                                  >
                                    <option value="Direct from HO">1. Direct from HO</option>
                                    <option value="Despatched to Worker">
                                      2. Despatched to Worker
                                    </option>
                                  </select>
                                </div>

                                {/* 3. STATUS */}
                                <div>
                                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700">
                                    3. Status
                                  </label>
                                  <select
                                    value={job.status}
                                    onChange={async (e) => {
                                      await apiRequest(
                                        `/api/operations/mounting-jobs/${job.id}`,
                                        'PATCH',
                                        {
                                          status: e.target.value,
                                          actor: currentUser.name,
                                        }
                                      );
                                      await refreshState();
                                    }}
                                    className={`w-full rounded border px-2.5 py-1.5 text-xs font-bold ${
                                      job.status === 'Mounted'
                                        ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                                        : 'border-slate-300 bg-white text-slate-900'
                                    }`}
                                  >
                                    <option value="Queued for Execution">
                                      Sent to Branch (Pending)
                                    </option>
                                    <option value="Worker Assigned">Worker Assigned</option>
                                    <option value="Mounted">Mounted</option>
                                    <option value="Remounting Required">Remounting Required</option>
                                  </select>
                                </div>

                                {/* 4. FIX RATE / RATE PER SQ FT */}
                                {(() => {
                                  const draft = workerRateDrafts[job.id];
                                  const isFixed =
                                    draft !== undefined
                                      ? draft.isFixedRate
                                      : Boolean(job.isFixedRate);
                                  const inputVal =
                                    draft !== undefined
                                      ? draft.rateInput
                                      : isFixed
                                      ? String(
                                          job.jobAmount ||
                                            Math.round(
                                              (job.ratePerSqFt || 4.5) * job.totalSqFt
                                            )
                                        )
                                      : String(job.ratePerSqFt || 4.5);
                                  const numericVal = Number(inputVal || 0);
                                  const computedAmt = isFixed
                                    ? Math.round(numericVal)
                                    : Math.round(numericVal * job.totalSqFt);

                                  const persistRate = async (
                                    nextFixed: boolean,
                                    nextRaw: string
                                  ) => {
                                    if (isWorkerFrozen) return;
                                    const num = Math.max(0, Number(nextRaw || 0));
                                    await apiRequest(
                                      `/api/operations/mounting-jobs/${job.id}`,
                                      'PATCH',
                                      {
                                        isFixedRate: nextFixed,
                                        ratePerSqFt: nextFixed
                                          ? job.ratePerSqFt || 0
                                          : num,
                                        jobAmount: nextFixed
                                          ? Math.round(num)
                                          : Math.round(num * job.totalSqFt),
                                        actor: currentUser.name,
                                      }
                                    );
                                    await refreshState();
                                  };

                                  return (
                                    <div>
                                      <div className="mb-1 flex items-center justify-between gap-1">
                                        <label className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
                                          4. Fix Rate / Sq Ft
                                        </label>
                                        <div className="inline-flex rounded border border-slate-300 bg-slate-100 p-0.5 text-[10px] font-bold">
                                          <button
                                            type="button"
                                            disabled={isWorkerFrozen}
                                            onClick={async () => {
                                              const nextRate = String(
                                                job.ratePerSqFt || 4.5
                                              );
                                              setWorkerRateDrafts((prev) => ({
                                                ...prev,
                                                [job.id]: {
                                                  isFixedRate: false,
                                                  rateInput: nextRate,
                                                },
                                              }));
                                              await persistRate(false, nextRate);
                                            }}
                                            className={`rounded px-1.5 py-0.5 transition-colors disabled:cursor-not-allowed ${
                                              !isFixed
                                                ? 'bg-slate-900 text-white'
                                                : 'text-slate-600 hover:text-slate-900'
                                            }`}
                                          >
                                            Per Sq Ft
                                          </button>
                                          <button
                                            type="button"
                                            disabled={isWorkerFrozen}
                                            onClick={async () => {
                                              const nextFixedAmt = String(
                                                job.jobAmount ||
                                                  Math.round(
                                                    (job.ratePerSqFt || 4.5) *
                                                      job.totalSqFt
                                                  )
                                              );
                                              setWorkerRateDrafts((prev) => ({
                                                ...prev,
                                                [job.id]: {
                                                  isFixedRate: true,
                                                  rateInput: nextFixedAmt,
                                                },
                                              }));
                                              await persistRate(true, nextFixedAmt);
                                            }}
                                            className={`rounded px-1.5 py-0.5 transition-colors disabled:cursor-not-allowed ${
                                              isFixed
                                                ? 'bg-blue-700 text-white'
                                                : 'text-slate-600 hover:text-slate-900'
                                            }`}
                                          >
                                            Fix Rate
                                          </button>
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-1.5">
                                        <input
                                          type="number"
                                          min={0}
                                          step={isFixed ? '50' : '0.5'}
                                          disabled={isWorkerFrozen}
                                          value={inputVal}
                                          onChange={(e) =>
                                            setWorkerRateDrafts((prev) => ({
                                              ...prev,
                                              [job.id]: {
                                                isFixedRate: isFixed,
                                                rateInput: e.target.value,
                                              },
                                            }))
                                          }
                                          onBlur={() => persistRate(isFixed, inputVal)}
                                          className={`rounded border px-2 py-1.5 font-mono text-xs disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600 ${
                                            isFixed
                                              ? 'w-28 border-blue-300 bg-blue-50/40 font-bold text-blue-950'
                                              : 'w-20 border-slate-300 bg-white text-slate-900'
                                          }`}
                                          placeholder={isFixed ? 'Fixed ₹' : '₹/SqFt'}
                                          title={
                                            isFixed
                                              ? 'Fixed Lump Sum Rate (INR)'
                                              : 'Rate per Sq Ft (INR)'
                                          }
                                        />
                                        <div className="flex-1 rounded border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs font-bold text-slate-900 tabular-nums text-right">
                                          {isFixed ? 'Fixed: ' : ''}₹
                                          {computedAmt.toLocaleString('en-IN')}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })()}
                              </div>

                              {/* Assign to Worker & Fix Rate (Freeze) Footer */}
                              {(() => {
                                const draft = workerRateDrafts[job.id];
                                const effectiveIsFixed =
                                  draft !== undefined
                                    ? draft.isFixedRate
                                    : Boolean(job.isFixedRate);
                                const effectiveInput =
                                  draft !== undefined
                                    ? Number(draft.rateInput || 0)
                                    : effectiveIsFixed
                                    ? Number(
                                        job.jobAmount ||
                                          Math.round(
                                            (job.ratePerSqFt || 4.5) * job.totalSqFt
                                          )
                                      )
                                    : Number(job.ratePerSqFt || 4.5);
                                const effectiveAmount = effectiveIsFixed
                                  ? Math.round(effectiveInput)
                                  : Math.round(effectiveInput * job.totalSqFt);

                                return (
                                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                                    {isWorkerFrozen ? (
                                      <>
                                        <div className="flex flex-wrap items-center gap-2 text-emerald-900">
                                          <Lock className="h-3.5 w-3.5 text-emerald-700" />
                                          <span className="font-semibold">
                                            Assigned to <strong>{job.workerName}</strong> ·{' '}
                                            {job.isFixedRate
                                              ? `Fix Rate ₹${Number(
                                                  job.jobAmount || 0
                                                ).toLocaleString('en-IN')}`
                                              : `₹${job.ratePerSqFt || 4.5}/Sq Ft (₹${Number(
                                                  job.jobAmount || 0
                                                ).toLocaleString('en-IN')})`}{' '}
                                            · Frozen
                                          </span>
                                          {job.workerFrozenBy && (
                                            <span className="text-[11px] text-slate-600">
                                              by {job.workerFrozenBy}
                                              {job.workerFrozenAt
                                                ? ` (${formatLedgerDdMmYyyy(
                                                    job.workerFrozenAt.slice(0, 10)
                                                  )})`
                                                : ''}
                                            </span>
                                          )}
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            requestSuperAdmin(async (auth) => {
                                              await apiRequest(
                                                `/api/operations/mounting-jobs/${job.id}`,
                                                'PATCH',
                                                {
                                                  unfreezeWorker: true,
                                                  actor: currentUser.name,
                                                },
                                                auth
                                              );
                                              setWorkerRateDrafts((prev) => {
                                                const copy = { ...prev };
                                                delete copy[job.id];
                                                return copy;
                                              });
                                              await refreshState();
                                              setNotice(
                                                `Super Admin unlocked worker & rate for ${job.siteCode}.`
                                              );
                                            });
                                          }}
                                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                                        >
                                          <ShieldCheck className="h-3.5 w-3.5 text-slate-700" />
                                          Modify Worker / Rate (Super Admin)
                                        </button>
                                      </>
                                    ) : (
                                      <>
                                        <span className="text-[11px] text-slate-600">
                                          {hasWorkerSelected
                                            ? `Worker: ${job.workerName} · ${
                                                effectiveIsFixed
                                                  ? `Fix Rate ₹${effectiveAmount.toLocaleString('en-IN')}`
                                                  : `₹${effectiveInput}/Sq Ft = ₹${effectiveAmount.toLocaleString('en-IN')}`
                                              }. Freeze to lock before issuing Work Order in Work Orders.`
                                            : 'Select Worker from Master and fix rate above, then click Assign to Worker & Freeze.'}
                                        </span>
                                        <button
                                          type="button"
                                          disabled={!hasWorkerSelected || effectiveAmount <= 0}
                                          onClick={async () => {
                                            await apiRequest(
                                              `/api/operations/mounting-jobs/${job.id}`,
                                              'PATCH',
                                              {
                                                isFixedRate: effectiveIsFixed,
                                                ratePerSqFt: effectiveIsFixed
                                                  ? job.ratePerSqFt || 0
                                                  : effectiveInput,
                                                jobAmount: effectiveAmount,
                                                freezeWorker: true,
                                                actor: currentUser.name,
                                              }
                                            );
                                            setWorkerRateDrafts((prev) => {
                                              const copy = { ...prev };
                                              delete copy[job.id];
                                              return copy;
                                            });
                                            await refreshState();
                                            setNotice(
                                              `Assigned to ${job.workerName} (${
                                                effectiveIsFixed
                                                  ? `Fix Rate ₹${effectiveAmount.toLocaleString('en-IN')}`
                                                  : `₹${effectiveInput}/Sq Ft · ₹${effectiveAmount.toLocaleString('en-IN')}`
                                              }) & Frozen for ${job.siteCode}. Issue Work Order under Work Orders.`
                                            );
                                          }}
                                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                                        >
                                          <Lock className="h-3.5 w-3.5" />
                                          Assign to Worker &amp; Fix Rate (Freeze)
                                        </button>
                                      </>
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
              </div>
            )}
          </div>
        );
      })()}

      {/* Flex Receipt Register (Daily Basis + Worker Despatch with Date) */}
      {tab === 'flex-receipt' && (
        <div className="space-y-6">
          {/* Daily Flex Receipt Entry Form */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const targetSiteIds =
                flxSelectedSiteIds.length > 0
                  ? flxSelectedSiteIds
                  : selectedBookingSite?.siteId
                  ? [selectedBookingSite.siteId]
                  : flxManualSiteId
                  ? [flxManualSiteId]
                  : [];

              if (targetSiteIds.length === 0) {
                setNotice('Please select at least one Site Code before generating a Flex Receipt.');
                return;
              }

              const createdList: FlexReceiptRecord[] = [];
              const totalRequestedQty = Math.max(
                targetSiteIds.length,
                Math.round(Number(flxRollsOrQty || targetSiteIds.length))
              );
              const basePerSiteQty = Math.floor(totalRequestedQty / targetSiteIds.length);
              const remainderQty = totalRequestedQty % targetSiteIds.length;

              for (let idx = 0; idx < targetSiteIds.length; idx++) {
                const targetSiteId = targetSiteIds[idx];
                const perSiteQty = Math.max(
                  1,
                  basePerSiteQty + (idx < remainderQty ? 1 : 0)
                );
                const invSite = db.inventory.find((s) => s.id === targetSiteId);
                // Prefer exact selected booking row, or same-booking row for this site, or fallback to inventory site
                const matchedBookingRow =
                  selectedBookingSite && selectedBookingSite.siteId === targetSiteId
                    ? selectedBookingSite
                    : selectedBookingSite
                    ? activeBookingSites.find(
                        (r) =>
                          r.bookingId === selectedBookingSite.bookingId &&
                          r.siteId === targetSiteId
                      )
                    : activeBookingSites.find((r) => r.siteId === targetSiteId);

                const payload = matchedBookingRow
                  ? {
                      receivedDate: flxReceivedDate,
                      receivedTime: flxReceivedTime,
                      bookingId: matchedBookingRow.bookingId,
                      bookingNo: matchedBookingRow.bookingNo,
                      lineItemId: matchedBookingRow.lineItemId,
                      siteId: invSite?.id || matchedBookingRow.siteId,
                      siteCode: invSite?.code || matchedBookingRow.siteCode,
                      siteLocation: invSite?.location || matchedBookingRow.siteLocation,
                      clientName: flxManualClient || matchedBookingRow.clientName,
                      campaignName: flxManualCampaign || matchedBookingRow.campaignName,
                      totalSqFt: invSite?.totalSqFt || matchedBookingRow.totalSqFt,
                      printerOrSource:
                        flxPrinterOrSource || matchedBookingRow.suggestedPrinter,
                      rollsOrQty: perSiteQty,
                      condition: flxCondition,
                      receiptRemarks: flxRemarks,
                      moveToMountingJob: flxMoveToMountingJob,
                      actor: currentUser.name,
                    }
                  : {
                      receivedDate: flxReceivedDate,
                      receivedTime: flxReceivedTime,
                      bookingId: selectedBookingSite?.bookingId,
                      bookingNo: selectedBookingSite?.bookingNo,
                      siteId: invSite?.id || targetSiteId,
                      siteCode: invSite?.code || '',
                      siteLocation: invSite?.location || '',
                      clientName:
                        flxManualClient ||
                        selectedBookingSite?.clientName ||
                        'Store / Direct Client',
                      campaignName:
                        flxManualCampaign ||
                        selectedBookingSite?.campaignName ||
                        'General Campaign',
                      totalSqFt: invSite?.totalSqFt || 0,
                      printerOrSource:
                        flxPrinterOrSource ||
                        selectedBookingSite?.suggestedPrinter ||
                        'Direct / Store',
                      rollsOrQty: perSiteQty,
                      condition: flxCondition,
                      receiptRemarks: flxRemarks,
                      moveToMountingJob: flxMoveToMountingJob,
                      actor: currentUser.name,
                    };

                const created = await apiRequest<FlexReceiptRecord>(
                  '/api/operations/flex-receipts',
                  'POST',
                  payload
                );
                createdList.push(created);
              }

              const latest = createdList[createdList.length - 1];
              setLastGeneratedReceipt(latest);
              setLastGeneratedReceipts(createdList);
              setFlxSitePickerOpen(false);
              setFlxRemarks('');
              if (createdList.length === 1) {
                setNotice(
                  `Generated Flex Receipt ${latest.receiptNo} for ${latest.siteCode} on ${formatDateAndTime(
                    latest.receivedDate,
                    latest.receivedTime,
                    latest.createdAt
                  )}${
                    latest.movedToMountingJob || latest.mountingJobId
                      ? ` & moved to Mounting Job (${formatIsoDateTime(latest.movedToMountingJobAt || latest.createdAt)}).`
                      : '.'
                  }`
                );
              } else {
                setNotice(
                  `Generated ${createdList.length} Flex Receipts (${createdList
                    .map((r) => `${r.receiptNo}: ${r.siteCode}`)
                    .join(', ')})${
                    flxMoveToMountingJob ? ' & moved all to Mounting Jobs.' : '.'
                  }`
                );
              }
            }}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Log Daily Flex Receipt &amp; Generate Receipt Number
                </h2>
                <p className="text-xs text-slate-500">
                  Select Booking / Site Code to auto-detect Printer / Received From, Client Name, Campaign Details &amp; Sq Ft, generate a Flex Receipt Number, and move to Mounting Job with Date &amp; Time
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                <span className="rounded border border-blue-300 bg-blue-50 px-2.5 py-1 font-bold text-blue-900">
                  Next Flex Receipt No: {nextFlexReceiptNo}
                </span>
                <span className="text-slate-600">
                  Entry Date &amp; Time:{' '}
                  <span className="font-bold text-slate-900">
                    {formatDateAndTime(flxReceivedDate, flxReceivedTime)}
                  </span>
                </span>
              </div>
            </div>

            {lastGeneratedReceipt && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950">
                <div className="flex flex-wrap items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>
                    {lastGeneratedReceipts.length > 1 ? (
                      <>
                        Generated{' '}
                        <strong className="font-mono text-emerald-900">
                          {lastGeneratedReceipts.length} Flex Receipts
                        </strong>{' '}
                        (
                        {lastGeneratedReceipts
                          .map((r) => `${r.receiptNo} · ${r.siteCode}`)
                          .join(', ')}
                        ) on{' '}
                        <strong className="font-mono">
                          {formatDateAndTime(
                            lastGeneratedReceipt.receivedDate,
                            lastGeneratedReceipt.receivedTime,
                            lastGeneratedReceipt.createdAt
                          )}
                        </strong>
                      </>
                    ) : (
                      <>
                        Generated Flex Receipt Number{' '}
                        <strong className="font-mono text-emerald-900">
                          {lastGeneratedReceipt.receiptNo}
                        </strong>{' '}
                        for <strong className="font-mono">{lastGeneratedReceipt.siteCode}</strong> on{' '}
                        <strong className="font-mono">
                          {formatDateAndTime(
                            lastGeneratedReceipt.receivedDate,
                            lastGeneratedReceipt.receivedTime,
                            lastGeneratedReceipt.createdAt
                          )}
                        </strong>
                      </>
                    )}
                    {lastGeneratedReceipt.movedToMountingJob ||
                    lastGeneratedReceipt.mountingJobId
                      ? ` — Moved to Mounting Job on ${formatIsoDateTime(
                          lastGeneratedReceipt.movedToMountingJobAt ||
                            lastGeneratedReceipt.createdAt
                        )}`
                      : ' — Stored in Flex Register'}
                  </span>
                </div>
                {(lastGeneratedReceipt.movedToMountingJob ||
                  lastGeneratedReceipt.mountingJobId) && (
                  <button
                    type="button"
                    onClick={() => {
                      const linkedJob = db.mountingJobs.find(
                        (j) => j.id === lastGeneratedReceipt.mountingJobId
                      );
                      openBranchSubTab(
                        linkedJob
                          ? getJobMountingBranch(linkedJob)
                          : GUWAHATI_HO_BRANCH
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded border border-emerald-700 bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                  >
                    View in Assign Mounting Job
                    <ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-4 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  Received Date &amp; Time (Daily) *
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="date"
                    required
                    value={flxReceivedDate}
                    onChange={(e) => setFlxReceivedDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-2 py-2 font-mono text-xs"
                  />
                  <input
                    type="time"
                    required
                    value={flxReceivedTime}
                    onChange={(e) => setFlxReceivedTime(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-2 py-2 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block font-medium text-slate-700">
                  Link Confirmed Booking &amp; Site Code (Auto-Detect Details)
                </label>
                <select
                  value={flxSelectedKey}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFlxSelectedKey(val);
                    if (val === 'manual') {
                      const matched = activeBookingSites.find(
                        (r) => r.siteId === flxManualSiteId
                      );
                      setFlxManualClient(matched?.clientName || '');
                      setFlxManualCampaign(matched?.campaignName || '');
                      setFlxPrinterOrSource(matched?.suggestedPrinter || '');
                      return;
                    }
                    const found = activeBookingSites.find((r) => r.key === val);
                    if (found) {
                      setFlxManualSiteId(found.siteId);
                      if (found.siteId) {
                        setFlxSelectedSiteIds([found.siteId]);
                      }
                      setFlxManualClient(found.clientName);
                      setFlxManualCampaign(found.campaignName);
                      setFlxPrinterOrSource(found.suggestedPrinter);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-900"
                >
                  <option value="manual">-- Select Site Manually (Direct / Store) --</option>
                  {activeBookingSites.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.siteCode} · {item.bookingNo} · {item.clientName} ({item.totalSqFt} Sq Ft · {item.mountingOption})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  Printer / Received From *
                </label>
                <input
                  required
                  value={flxPrinterOrSource}
                  onChange={(e) => setFlxPrinterOrSource(e.target.value)}
                  placeholder="Auto-detected or enter printer..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-900"
                />
                {selectedBookingSite?.linkedPoNo && (
                  <p className="mt-0.5 font-mono text-[10px] text-emerald-700">
                    Auto-detected from {selectedBookingSite.linkedPoNo}
                  </p>
                )}
              </div>

              <div className="relative">
                <label className="mb-1 flex items-center justify-between gap-2 font-medium text-slate-700">
                  <span>
                    Site Code{flxSelectedSites.length > 1 ? 's' : ''} *
                  </span>
                  {flxSelectedSites.length > 0 && (
                    <span className="font-mono text-[10px] font-semibold text-blue-700">
                      {flxSelectedSites.length} selected ·{' '}
                      {flxSelectedSites
                        .reduce((sum, s) => sum + (s.totalSqFt || 0), 0)
                        .toLocaleString('en-IN')}{' '}
                      Sq Ft
                    </span>
                  )}
                </label>

                <button
                  type="button"
                  onClick={() => setFlxSitePickerOpen((o) => !o)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left text-xs text-slate-900 hover:border-blue-400 focus:border-blue-500 focus:outline-none"
                >
                  <span className="truncate font-medium">
                    {flxSelectedSites.length === 0
                      ? '-- Select Site Code(s) --'
                      : flxSelectedSites.length === 1
                      ? `${flxSelectedSites[0].code} — ${flxSelectedSites[0].location} (${flxSelectedSites[0].totalSqFt} Sq Ft)`
                      : `${flxSelectedSites.length} Sites: ${flxSelectedSites
                          .map((s) => s.code)
                          .join(', ')}`}
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${
                      flxSitePickerOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {flxSelectedSites.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {flxSelectedSites.map((s) => (
                      <span
                        key={s.id}
                        className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-800"
                        title={`${s.code} — ${s.location} (${s.totalSqFt} Sq Ft)`}
                      >
                        {s.code} ({s.totalSqFt}sf)
                        <button
                          type="button"
                          onClick={() => toggleFlxSiteId(s.id)}
                          className="text-blue-600 hover:text-blue-950"
                          aria-label={`Remove ${s.code}`}
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {flxSitePickerOpen && (
                  <div className="absolute left-0 right-0 z-30 mt-1 rounded-lg border border-slate-300 bg-white shadow-lg">
                    <div className="border-b border-slate-200 p-2 space-y-1.5">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={flxSiteSearch}
                          onChange={(e) => setFlxSiteSearch(e.target.value)}
                          placeholder="Search site code or location..."
                          className="w-full rounded border border-slate-200 bg-slate-50 py-1 pl-6 pr-2 text-[11px] focus:border-blue-500 focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                        <div className="flex items-center gap-2">
                          {flxSameBookingSiteIds.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setFlxSelectedSiteIds(flxSameBookingSiteIds)}
                              className="font-semibold text-blue-700 hover:underline"
                            >
                              All Booking Sites ({flxSameBookingSiteIds.length})
                            </button>
                          )}
                          {flxSelectedSiteIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setFlxSelectedSiteIds([])}
                              className="font-medium text-slate-500 hover:text-red-600"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setFlxSitePickerOpen(false)}
                          className="rounded bg-slate-900 px-2 py-0.5 font-semibold text-white hover:bg-slate-700"
                        >
                          Done
                        </button>
                      </div>
                    </div>

                    <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                      {db.inventory
                        .filter((s) => {
                          const q = flxSiteSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            s.code.toLowerCase().includes(q) ||
                            s.location.toLowerCase().includes(q) ||
                            (s.zone || '').toLowerCase().includes(q)
                          );
                        })
                        .map((s) => {
                          const checked = flxSelectedSiteIds.includes(s.id);
                          const inBooking = flxSameBookingSiteIds.includes(s.id);
                          return (
                            <label
                              key={s.id}
                              className={`flex cursor-pointer items-start gap-2 px-2.5 py-1.5 text-[11px] hover:bg-slate-50 ${
                                checked ? 'bg-blue-50/70' : ''
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleFlxSiteId(s.id)}
                                className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-500"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-mono font-semibold text-slate-900">
                                    {s.code}
                                  </span>
                                  <span className="font-mono text-[10px] text-slate-500">
                                    {s.totalSqFt} Sq Ft
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                                  <span className="truncate">{s.location}</span>
                                  {inBooking && (
                                    <span className="shrink-0 rounded bg-emerald-100 px-1 py-0.2 font-semibold text-emerald-800">
                                      Booking
                                    </span>
                                  )}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  Client Name
                </label>
                <input
                  value={flxManualClient}
                  onChange={(e) => setFlxManualClient(e.target.value)}
                  placeholder="Auto-detected or enter client..."
                  className={`w-full rounded-lg border px-2.5 py-2 text-xs ${
                    selectedBookingSite
                      ? 'border-blue-200 bg-blue-50/30 font-medium text-slate-900'
                      : 'border-slate-200 bg-white'
                  }`}
                />
              </div>

              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  Campaign Details
                </label>
                <input
                  value={flxManualCampaign}
                  onChange={(e) => setFlxManualCampaign(e.target.value)}
                  placeholder="Auto-detected or enter campaign..."
                  className={`w-full rounded-lg border px-2.5 py-2 text-xs ${
                    selectedBookingSite
                      ? 'border-blue-200 bg-blue-50/30 font-medium text-slate-900'
                      : 'border-slate-200 bg-white'
                  }`}
                />
                {selectedBookingSite && (
                  <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                    {selectedBookingSite.bookingNo} · {selectedBookingSite.periodLabel} · {selectedBookingSite.mountingOption}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 flex items-center justify-between gap-2 font-medium text-slate-700">
                  <span>Qty / Rolls</span>
                  <span className="font-mono text-[10px] font-semibold text-blue-700">
                    = {flxSelectedSites.length} site{flxSelectedSites.length === 1 ? '' : 's'}
                  </span>
                </label>
                <input
                  type="number"
                  min={Math.max(1, flxSelectedSites.length)}
                  value={flxRollsOrQty}
                  onChange={(e) => setFlxRollsOrQty(e.target.value)}
                  className="w-full rounded-lg border border-blue-200 bg-blue-50/30 px-2.5 py-2 font-mono text-xs font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  Print Condition
                </label>
                <select
                  value={flxCondition}
                  onChange={(e) =>
                    setFlxCondition(
                      e.target.value as 'Good / Ready' | 'Damaged / Reprint Needed'
                    )
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                >
                  <option value="Good / Ready">Good / Ready</option>
                  <option value="Damaged / Reprint Needed">
                    Damaged / Reprint Needed
                  </option>
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="mb-1 block font-medium text-slate-700">
                  Receipt Remarks
                </label>
                <input
                  value={flxRemarks}
                  onChange={(e) => setFlxRemarks(e.target.value)}
                  placeholder="Challan no, flex quality check, store rack location..."
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                />
              </div>
            </div>

            {/* Move to Mounting Job option */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
              <div className="flex flex-wrap items-center gap-6">
                <label className="inline-flex items-center gap-2 font-semibold text-blue-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={flxMoveToMountingJob}
                    onChange={(e) => setFlxMoveToMountingJob(e.target.checked)}
                  />
                  Move to Mounting Execution Job automatically upon generating Flex Receipt Number
                </label>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <PackageCheck className="h-3.5 w-3.5" />
                {flxSelectedSites.length > 1
                  ? flxMoveToMountingJob
                    ? `Generate ${flxSelectedSites.length} Flex Receipt Nos & Move to Mounting Jobs`
                    : `Generate ${flxSelectedSites.length} Flex Receipt Nos (Store Only)`
                  : flxMoveToMountingJob
                  ? 'Generate Flex Receipt No & Move to Mounting Job'
                  : 'Generate Flex Receipt No (Store Only)'}
              </button>
            </div>
          </form>

          {/* Daily Flex Receipt & Worker Despatch Register */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Daily Flex Receipt &amp; Worker Despatch Register
                </h2>
                <p className="text-xs text-slate-500">
                  Filter by daily date, track store stock vs dispatched rolls, and assign Despatch Date + Worker for mounting execution
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportFlexReceiptRegisterExcel(
                    filteredFlexReceipts,
                    flxFilterDate
                      ? `BNAS_Flex_Register_${flxFilterDate}.xlsx`
                      : 'BNAS_Flex_Receipt_Register.xlsx'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                Export Register Excel
              </button>
            </div>

            {/* Daily Summary Counters */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] font-medium text-slate-500">
                  {flxFilterDate ? `Entries on ${flxFilterDate}` : 'Total Flex Receipts'}
                </div>
                <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
                  {filteredFlexReceipts.length} item(s) ·{' '}
                  {filteredFlexReceipts
                    .reduce((s, r) => s + Number(r.totalSqFt || 0), 0)
                    .toLocaleString('en-IN')}{' '}
                  Sq Ft
                </div>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                <div className="text-[11px] font-medium text-amber-800">
                  Received (In Store — Pending Despatch)
                </div>
                <div className="mt-0.5 font-mono text-base font-bold text-amber-900 tabular-nums">
                  {
                    filteredFlexReceipts.filter(
                      (r) => r.despatchStatus === 'Received (In Store)'
                    ).length
                  }{' '}
                  item(s)
                </div>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                <div className="text-[11px] font-medium text-emerald-800">
                  Dispatched to Worker
                </div>
                <div className="mt-0.5 font-mono text-base font-bold text-emerald-900 tabular-nums">
                  {
                    filteredFlexReceipts.filter(
                      (r) => r.despatchStatus === 'Dispatched to Worker'
                    ).length
                  }{' '}
                  item(s)
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] font-medium text-slate-500">
                  Total Rolls / Qty
                </div>
                <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
                  {filteredFlexReceipts.reduce((s, r) => s + Number(r.rollsOrQty || 1), 0)}{' '}
                  roll(s)
                </div>
              </div>
            </div>

            {/* Daily Date & Status Filters */}
            <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Daily Date Filter
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={flxFilterDate}
                    onChange={(e) => setFlxFilterDate(e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setFlxFilterDate(todayIso)}
                    className={`rounded border px-2 py-1 text-[11px] font-semibold ${
                      flxFilterDate === todayIso
                        ? 'border-blue-700 bg-blue-700 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlxFilterDate('')}
                    className={`rounded border px-2 py-1 text-[11px] font-semibold ${
                      flxFilterDate === ''
                        ? 'border-slate-800 bg-slate-800 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    All Dates
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Despatch Status
                </label>
                <select
                  value={flxFilterStatus}
                  onChange={(e) =>
                    setFlxFilterStatus(
                      e.target.value as
                        | 'ALL'
                        | 'Received (In Store)'
                        | 'Dispatched to Worker'
                    )
                  }
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="Received (In Store)">Received (In Store)</option>
                  <option value="Dispatched to Worker">Dispatched to Worker</option>
                </select>
              </div>

              <div className="flex-1 min-w-[200px]">
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Search Site / Booking / Client / Worker
                </label>
                <input
                  value={flxSearch}
                  onChange={(e) => setFlxSearch(e.target.value)}
                  placeholder="Filter by receipt no, site code, worker, client..."
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1 text-xs"
                />
              </div>
            </div>

            {/* Register Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Receipt No &amp; Date / Time</th>
                    <th className="px-3 py-2.5">Site &amp; Booking Ref</th>
                    <th className="px-3 py-2.5">Client &amp; Campaign</th>
                    <th className="px-3 py-2.5">Printer &amp; Condition</th>
                    <th className="px-3 py-2.5 text-right">Sq Ft / Qty</th>
                    <th className="px-3 py-2.5 text-right">
                      Confirmation Status / Reason
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredFlexReceipts.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-xs text-slate-500"
                      >
                        No flex receipt records match the current daily date or filter.
                      </td>
                    </tr>
                  ) : (
                    filteredFlexReceipts.map((r) => {
                      const isDispatched = r.despatchStatus === 'Dispatched to Worker';
                      const linkedBooking = db.bookings.find(
                        (b) =>
                          (r.bookingId && b.id === r.bookingId) ||
                          (r.bookingNo && b.bookingNo === r.bookingNo)
                      );
                      const linkedLineItem = linkedBooking?.lineItems.find(
                        (li) =>
                          (r.lineItemId && li.id === r.lineItemId) ||
                          (r.siteId && li.siteId === r.siteId)
                      );
                      const linkedJob = db.mountingJobs.find(
                        (j) =>
                          (r.mountingJobId && j.id === r.mountingJobId) ||
                          (linkedBooking &&
                            linkedLineItem &&
                            j.bookingId === linkedBooking.id &&
                            j.lineItemId === linkedLineItem.id)
                      );
                      const isBookingConfirmed = Boolean(
                        linkedBooking &&
                          (linkedBooking.status === 'Confirmed' ||
                            linkedBooking.status === 'Sent to Execution')
                      );
                      const isSiteConfirmed =
                        Boolean(linkedJob) ||
                        isExecutionConfirmedStatus(linkedLineItem?.mountingStatus);
                      const isConfirmLater =
                        !isSiteConfirmed &&
                        linkedLineItem?.mountingStatus === 'Confirm Later';
                      const confirmedUser =
                        linkedLineItem?.executionConfirmedBy ||
                        linkedJob?.confirmedBy ||
                        r.movedToMountingJobBy ||
                        (isSiteConfirmed ? 'Operations Team' : '');
                      const confirmedDate =
                        linkedLineItem?.executionConfirmedDate ||
                        (r.movedToMountingJobAt
                          ? r.movedToMountingJobAt.slice(0, 10)
                          : '');

                      return (
                        <tr
                          key={r.id}
                          className={
                            isDispatched ? 'bg-emerald-50/20' : 'hover:bg-slate-50'
                          }
                        >
                          <td className="px-3 py-3 whitespace-nowrap align-top">
                            <div className="font-mono font-bold text-slate-900">
                              {r.receiptNo}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-slate-700">
                              <Calendar className="h-3 w-3 text-slate-400" />
                              Rcvd: {formatDateAndTime(r.receivedDate, r.receivedTime, r.createdAt)}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              By {r.receivedBy}
                            </div>
                            <div className="mt-1 space-y-0.5">
                              {r.movedToMountingJob || r.mountingJobId ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const linkedJob = db.mountingJobs.find(
                                        (j) => j.id === r.mountingJobId
                                      );
                                      openBranchSubTab(
                                        linkedJob
                                          ? getJobMountingBranch(linkedJob)
                                          : GUWAHATI_HO_BRANCH
                                      );
                                    }}
                                    className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100"
                                  >
                                    <CheckCircle2 className="h-2.5 w-2.5" />
                                    Moved to Branch Tab →
                                  </button>
                                  <div className="font-mono text-[10px] text-emerald-800">
                                    Moved: {formatIsoDateTime(r.movedToMountingJobAt || r.createdAt)}
                                  </div>
                                </>
                              ) : (
                                <span className="inline-flex items-center rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                  In Flex Store Only
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-3 align-top">
                            <div className="font-mono font-semibold text-blue-700">
                              {r.siteCode}
                            </div>
                            <div className="text-[11px] text-slate-600 max-w-[180px]">
                              {r.siteLocation}
                            </div>
                            {r.bookingNo && (
                              <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                                {r.bookingNo}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3 align-top">
                            <div className="font-medium text-slate-900">
                              {r.clientName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {r.campaignName}
                            </div>
                            {r.receiptRemarks && (
                              <div className="mt-0.5 text-[10px] text-slate-500 italic">
                                {r.receiptRemarks}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3 align-top">
                            <div className="font-medium text-slate-800">
                              {r.printerOrSource}
                            </div>
                            <div
                              className={`mt-0.5 text-[11px] font-semibold ${
                                r.condition === 'Damaged / Reprint Needed'
                                  ? 'text-red-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {r.condition}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap align-top">
                            <div className="font-semibold text-slate-900">
                              {r.totalSqFt} Sq Ft
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {r.rollsOrQty} roll(s)
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right align-top">
                            {isSiteConfirmed ? (
                              <div className="inline-flex flex-col items-end gap-1">
                                <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 whitespace-nowrap">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Confirmed
                                </span>
                                {confirmedUser && (
                                  <div className="text-[11px] text-emerald-800">
                                    By: <strong>{confirmedUser}</strong>
                                    {confirmedDate ? (
                                      <span className="font-mono"> ({confirmedDate})</span>
                                    ) : null}
                                  </div>
                                )}
                                {linkedLineItem?.issueSolvedBy && (
                                  <div className="max-w-[220px] whitespace-normal text-[10px] font-medium text-teal-800">
                                    Solved ({linkedLineItem.confirmLaterReason || 'Issue'}) by{' '}
                                    <strong>{linkedLineItem.issueSolvedBy}</strong>
                                    {linkedLineItem.issueSolvedDate
                                      ? ` (${linkedLineItem.issueSolvedDate})`
                                      : ''}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="inline-flex flex-col items-end gap-1">
                                <span
                                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                                    isConfirmLater
                                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                                      : 'border-slate-300 bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  <Clock className="h-3 w-3" />
                                  Not Confirmed
                                </span>
                                {isConfirmLater ? (
                                  <>
                                    <div className="max-w-[230px] whitespace-normal text-[11px] font-semibold text-amber-900">
                                      Reason: {linkedLineItem?.confirmLaterReason || 'Other Issue'}
                                    </div>
                                    {linkedLineItem?.confirmLaterRemarks && (
                                      <div className="max-w-[230px] whitespace-normal text-[10px] text-slate-600 italic">
                                        {linkedLineItem.confirmLaterRemarks}
                                      </div>
                                    )}
                                    <div className="text-[10px] text-slate-500">
                                      Hold by:{' '}
                                      <strong>{linkedLineItem?.confirmLaterBy || 'Operations'}</strong>
                                      {linkedLineItem?.confirmLaterDate ? (
                                        <span className="font-mono">
                                          {' '}
                                          ({linkedLineItem.confirmLaterDate})
                                        </span>
                                      ) : null}
                                    </div>
                                  </>
                                ) : (
                                  <div className="max-w-[230px] whitespace-normal text-[11px] font-medium text-slate-600">
                                    Reason:{' '}
                                    {linkedBooking && !isBookingConfirmed
                                      ? `Booking Pending Approval (${linkedBooking.status})`
                                      : linkedBooking && linkedLineItem
                                      ? 'Pending Execution Confirmation'
                                      : 'Direct / No Booking Linked'}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. Ops PO — All Mounting Work Orders (Issue / View / Modify / A4 PDF) + Operations POs */}
      {tab === 'ops-po' && (
        <div className="space-y-6">
          {/* ALL WORK ORDER PART: Issue Mounting Work Order (A4 Size) from Guwahati HO Assigned Jobs */}
          {(() => {
            const guwahatiEligibleJobs = db.mountingJobs.filter(
              (j) =>
                j.mountingBranch === GUWAHATI_HO_BRANCH &&
                Boolean(j.branchAssignedBy || j.branchAssignedAt) &&
                j.mountingOption !== 'Mounting by Client' &&
                j.mountingOption !== 'Mounting Not Applicable'
            );
            const selectedJobs = guwahatiEligibleJobs.filter((j) =>
              selectedWoJobIds.includes(j.id)
            );
            const selectedWorkerKey = selectedJobs[0]
              ? (selectedJobs[0].workerId || selectedJobs[0].workerName || '').trim()
              : '';
            const selectedWorkerName = selectedJobs[0]?.workerName || '';
            const selectedSqFt = selectedJobs.reduce(
              (s, j) => s + Number(j.totalSqFt || 0),
              0
            );
            const selectedAmount = selectedJobs.reduce(
              (s, j) =>
                s + (j.jobAmount || Math.round((j.ratePerSqFt || 4.5) * j.totalSqFt)),
              0
            );

            // Group assigned jobs without an issued WO by worker for 1-click same-worker selection
            const workerGroups = new Map<
              string,
              { workerKey: string; workerName: string; jobs: MountingExecutionJob[] }
            >();
            for (const j of guwahatiEligibleJobs) {
              if (j.poNumber) continue;
              const key = (j.workerId || j.workerName || '').trim();
              if (!key) continue;
              const existing = workerGroups.get(key);
              if (existing) {
                existing.jobs.push(j);
              } else {
                workerGroups.set(key, {
                  workerKey: key,
                  workerName: j.workerName || key,
                  jobs: [j],
                });
              }
            }

            return (
              <section className="rounded-xl border border-blue-200 bg-white p-5 shadow-xs space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-bold text-slate-900">
                        Issue Mounting Work Order (A4 Size) — Guwahati HO Execution Jobs
                      </h2>
                      <span className="rounded bg-blue-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-blue-900">
                        One Work Order for Same Worker of Different Mounting Jobs
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Assign workers in <strong>Assign Mounting Job → Guwahati HO Mounting</strong>, then select one or multiple jobs of the <strong>same worker</strong> below to issue a consolidated A4 Work Order.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-blue-300 bg-blue-50/50 px-3 py-1.5 text-xs font-semibold text-slate-900">
                      <input
                        type="checkbox"
                        checked={woPrintClientName}
                        onChange={(e) => setWoPrintClientName(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                      />
                      <span>Print Client Name (Optional)</span>
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-blue-300 bg-blue-50/50 px-3 py-1.5 text-xs font-semibold text-slate-900">
                      <input
                        type="checkbox"
                        checked={woPrintCampaignName}
                        onChange={(e) => setWoPrintCampaignName(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                      />
                      <span>Print Campaign Name (Optional)</span>
                    </label>
                  </div>
                </div>

                {/* Optional Book Reference Numbers for Work Order */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs">
                    <span className="whitespace-nowrap font-semibold text-slate-700">
                      Job Book Ref. No:
                    </span>
                    <input
                      type="text"
                      value={woJobBookRefNo}
                      onChange={(e) => setWoJobBookRefNo(e.target.value)}
                      placeholder="Optional (e.g. JB-2026-104)"
                      className="w-full bg-transparent font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none"
                    />
                  </label>
                  <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs">
                    <span className="whitespace-nowrap font-semibold text-slate-700">
                      Remove Book Ref. No:
                    </span>
                    <input
                      type="text"
                      value={woRemoveBookRefNo}
                      onChange={(e) => setWoRemoveBookRefNo(e.target.value)}
                      placeholder="Optional (e.g. RB-2026-042)"
                      className="w-full bg-transparent font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none"
                    />
                  </label>
                </div>

                {workerGroups.size > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-700">
                      Quick Select Same Worker:
                    </span>
                    {Array.from(workerGroups.values()).map((wg) => {
                      const allSelected =
                        wg.jobs.length > 0 &&
                        wg.jobs.every((j) => selectedWoJobIds.includes(j.id)) &&
                        selectedJobs.length === wg.jobs.length;
                      return (
                        <button
                          key={wg.workerKey}
                          type="button"
                          onClick={() => {
                            setWoError(null);
                            if (allSelected) {
                              setSelectedWoJobIds([]);
                            } else {
                              setSelectedWoJobIds(wg.jobs.map((j) => j.id));
                            }
                          }}
                          className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                            allSelected
                              ? 'border-blue-700 bg-blue-700 text-white'
                              : 'border-slate-300 bg-slate-50 text-slate-800 hover:border-blue-400 hover:bg-blue-50'
                          }`}
                        >
                          {wg.workerName} ({wg.jobs.length} Job
                          {wg.jobs.length > 1 ? 's' : ''})
                        </button>
                      );
                    })}
                  </div>
                )}

                {woError && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                    <span>{woError}</span>
                    <button
                      type="button"
                      onClick={() => setWoError(null)}
                      className="font-bold text-red-900"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                {selectedJobs.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-300 bg-blue-50/70 px-4 py-2.5">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="rounded bg-blue-700 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                        {selectedJobs.length} Job{selectedJobs.length > 1 ? 's' : ''} Selected
                      </span>
                      <span className="font-semibold text-slate-900">
                        Worker: {selectedWorkerName || selectedWorkerKey}
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {selectedSqFt.toLocaleString('en-IN')} Sq Ft
                      </span>
                      <span className="font-mono font-bold text-emerald-800 tabular-nums">
                        Total: ₹{selectedAmount.toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedWoJobIds([])}
                        className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 underline"
                      >
                        Clear Selection
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={woIssuing}
                      onClick={() =>
                        issueGuwahatiWorkOrder(
                          selectedJobs,
                          woPrintClientName,
                          woPrintCampaignName
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60 whitespace-nowrap"
                    >
                      <FileText className="h-3.5 w-3.5 text-yellow-300" />
                      {woIssuing
                        ? 'Issuing Work Order...'
                        : selectedJobs.length > 1
                        ? `Issue Combined Work Order (${selectedJobs.length} Jobs · A4 PDF)`
                        : 'Issue Work Order (A4 PDF)'}
                    </button>
                  </div>
                )}

                {guwahatiEligibleJobs.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                    No confirmed <strong>Guwahati HO</strong> mounting jobs found yet. Confirm jobs under <strong>Assign Mounting Job → Guwahati HO Mounting</strong> and assign a worker from Master to issue Work Orders here.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-700">
                        <tr>
                          <th className="px-3 py-2.5 w-8 text-center">Sel</th>
                          <th className="px-3 py-2.5">Site Code &amp; Booking</th>
                          <th className="px-3 py-2.5">Client &amp; Campaign</th>
                          <th className="px-3 py-2.5">Assigned Worker (Master)</th>
                          <th className="px-3 py-2.5">Mode &amp; Status</th>
                          <th className="px-3 py-2.5 text-right">Sq Ft / Rate / Amt</th>
                          <th className="px-3 py-2.5 text-right">Work Order Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {guwahatiEligibleJobs.map((job) => {
                          const jobWorkerKey = (job.workerId || job.workerName || '').trim();
                          const isChecked = selectedWoJobIds.includes(job.id);
                          const isDifferentWorker =
                            Boolean(selectedWorkerKey) &&
                            Boolean(jobWorkerKey) &&
                            jobWorkerKey !== selectedWorkerKey;
                          const linkedWo = job.poNumber
                            ? db.purchaseOrders.find((p) => p.poNumber === job.poNumber)
                            : undefined;
                          const rate = job.ratePerSqFt || 4.5;
                          const amt =
                            job.jobAmount || Math.round(rate * Number(job.totalSqFt || 0));

                          return (
                            <tr
                              key={job.id}
                              className={
                                isChecked
                                  ? 'bg-blue-50/50'
                                  : 'bg-white hover:bg-slate-50/70'
                              }
                            >
                              <td className="px-3 py-2.5 text-center">
                                <input
                                  type="checkbox"
                                  aria-label={`Select ${job.siteCode} for Work Order`}
                                  checked={isChecked}
                                  disabled={
                                    !jobWorkerKey || isDifferentWorker || Boolean(linkedWo)
                                  }
                                  title={
                                    linkedWo
                                      ? `WO Issued (${linkedWo.poNumber}) — use Modify (Admin) to edit`
                                      : !jobWorkerKey
                                      ? 'Assign a Worker in Assign Mounting Job first'
                                      : isDifferentWorker
                                      ? 'Only mounting jobs of the SAME worker can be combined into one Work Order'
                                      : 'Select to include in a Combined Work Order'
                                  }
                                  onChange={(e) => {
                                    setWoError(null);
                                    if (e.target.checked) {
                                      setSelectedWoJobIds((prev) =>
                                        prev.includes(job.id) ? prev : [...prev, job.id]
                                      );
                                    } else {
                                      setSelectedWoJobIds((prev) =>
                                        prev.filter((id) => id !== job.id)
                                      );
                                    }
                                  }}
                                  className="h-4 w-4 rounded border-slate-300 text-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                                />
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="font-mono font-bold text-blue-700">
                                  {job.siteCode}{' '}
                                  <span className="font-normal text-slate-500">
                                    ({job.bookingNo})
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-600">
                                  {job.siteLocation}
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="font-semibold text-slate-900">
                                  {job.clientName}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {job.campaignName}
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                {jobWorkerKey ? (
                                  <div className="space-y-0.5">
                                    <div className="font-semibold text-slate-900">
                                      {job.workerName}
                                    </div>
                                    {job.workerFrozen ? (
                                      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200">
                                        <Lock className="h-2.5 w-2.5" />
                                        Frozen
                                      </span>
                                    ) : (
                                      <span className="inline-block text-[10px] font-medium text-amber-700">
                                        Not Frozen Yet
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => openBranchSubTab(GUWAHATI_HO_BRANCH)}
                                    className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900 hover:bg-amber-100"
                                  >
                                    Assign Worker in Guwahati HO →
                                  </button>
                                )}
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="font-medium text-slate-800">
                                  {job.executionMode || 'Direct from HO'}
                                </div>
                                <span
                                  className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                    job.status === 'Mounted'
                                      ? 'bg-emerald-100 text-emerald-900'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  {job.status}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                                <div className="text-[11px] text-slate-600">
                                  {job.isFixedRate ? (
                                    <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-800">
                                      Fix Rate ({job.totalSqFt} Sq Ft)
                                    </span>
                                  ) : (
                                    `${job.totalSqFt} Sq Ft × ₹${rate}`
                                  )}
                                </div>
                                <div className="font-bold text-slate-900">
                                  ₹{amt.toLocaleString('en-IN')}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                  {linkedWo ? (
                                    <>
                                      <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-900 border border-emerald-300 whitespace-nowrap">
                                        <CheckCircle2 className="h-3 w-3 text-emerald-700" />
                                        WO Issued · {linkedWo.poNumber}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setActiveWorkOrderModal({
                                            poId: linkedWo.id,
                                            mode: 'view',
                                          })
                                        }
                                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                                      >
                                        <Eye className="h-3 w-3" />
                                        View
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openAdminModifyWorkOrder(linkedWo.id)}
                                        className="inline-flex items-center gap-1 rounded bg-slate-900 px-2 py-1 text-[11px] font-bold text-white hover:bg-slate-700 whitespace-nowrap"
                                      >
                                        <ShieldCheck className="h-3 w-3 text-yellow-300" />
                                        Modify (Admin)
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={!jobWorkerKey || woIssuing}
                                      onClick={() =>
                                        issueGuwahatiWorkOrder(
                                          [job],
                                          woPrintClientName,
                                          woPrintCampaignName
                                        )
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                                    >
                                      <FileText className="h-3 w-3 text-yellow-300" />
                                      Issue WO (A4)
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            );
          })()}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setOpsPoFormError(null);
              const isOfficeMisc = opsPoCat === 'Office Material Purchase / Others';
              const missingParticularsRow = opsPoActiveBudgetItems.find(
                (li) => li.amount > 0 && !li.particulars
              );
              if (missingParticularsRow) {
                setOpsPoFormError(
                  'Please enter Particulars for every Budget Line Item that has an amount.'
                );
                return;
              }
              if (
                !isOfficeMisc &&
                opsPoComputedLineItems.length === 0 &&
                opsPoActiveBudgetItems.length === 0
              ) {
                setOpsPoFormError(
                  'Please select at least one Target Hoarding Site or add at least one Budget Line Item.'
                );
                return;
              }
              const singleItem =
                !isOfficeMisc && opsPoComputedLineItems.length === 1
                  ? opsPoComputedLineItems[0]
                  : undefined;
              const finalAmount = isOfficeMisc
                ? opsPoActiveBudgetItems.length > 0
                  ? opsPoBudgetTotalAmount
                  : Number(opsPoAmount || 0)
                : opsPoComputedTotalAmount;
              const po = await apiRequest<PurchaseOrderRecord>(
                '/api/purchase-orders',
                'POST',
                {
                  department: 'Operations',
                  documentType: 'Work Order',
                  workOrderSeries: 'OPDIRECT',
                  poCategory: opsPoCat,
                  workerId: opsPoWorkerId || undefined,
                  workerMobile: opsPoWorkerMobile || undefined,
                  vendorOrWorkerName: opsPoVendor.trim(),
                  siteId: isOfficeMisc ? undefined : singleItem?.siteId,
                  siteCode: isOfficeMisc
                    ? 'OFFICE'
                    : opsPoComputedLineItems.length === 1
                    ? opsPoComputedLineItems[0].siteCode
                    : opsPoComputedLineItems.length > 1
                    ? `${opsPoComputedLineItems.length} Sites (${opsPoComputedLineItems
                        .map((i) => i.siteCode)
                        .join(', ')})`
                    : 'BUDGET-ITEMS',
                  size: isOfficeMisc ? undefined : singleItem?.size,
                  lightingType: isOfficeMisc ? undefined : singleItem?.lightingType,
                  items:
                    !isOfficeMisc && opsPoComputedLineItems.length > 0
                      ? opsPoComputedLineItems
                      : undefined,
                  budgetLineItems:
                    opsPoActiveBudgetItems.length > 0
                      ? opsPoActiveBudgetItems
                      : undefined,
                  totalSqFt:
                    !isOfficeMisc && opsPoComputedTotalSqFt > 0
                      ? opsPoComputedTotalSqFt
                      : undefined,
                  rate:
                    !isOfficeMisc && singleItem && !singleItem.isFixedRate
                      ? singleItem.rate
                      : undefined,
                  jobBookRefNo: opsPoJobBookRefNo.trim() || undefined,
                  removeBookRefNo: opsPoRemoveBookRefNo.trim() || undefined,
                  amount: finalAmount,
                  description: '',
                  createdBy: currentUser.name,
                }
              );
              setOpsPoVendor('');
              setOpsPoMasterParty('');
              setOpsPoWorkerId('');
              setOpsPoWorkerMobile('');
              setOpsPoSiteItems([]);
              setOpsPoBudgetItems([
                {
                  id: `po-bgt-${Date.now()}-0`,
                  head: 'Operations',
                  particulars: '',
                  amountMode: 'calculated',
                  qty: 1,
                  unitRate: 0,
                  amount: 0,
                },
              ]);
              setOpsPoJobBookRefNo('');
              setOpsPoRemoveBookRefNo('');
              const summaryParts: string[] = [];
              if (!isOfficeMisc && opsPoComputedLineItems.length > 0) {
                summaryParts.push(
                  `${opsPoComputedLineItems.length} site${
                    opsPoComputedLineItems.length > 1 ? 's' : ''
                  }`
                );
              }
              if (opsPoActiveBudgetItems.length > 0) {
                summaryParts.push(
                  `${opsPoActiveBudgetItems.length} budget item${
                    opsPoActiveBudgetItems.length > 1 ? 's' : ''
                  }`
                );
              }
              setNotice(
                `Operations Work Order ${po.poNumber} generated${
                  summaryParts.length > 0 ? ` (${summaryParts.join(' · ')})` : ''
                }.`
              );
            }}
            className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-slate-900">
              Operation Self Created Work Order (Directly Issued)
            </h2>
            <p className="-mt-2 text-xs text-slate-600">
              WO Number:{' '}
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {nextOpDirectWoNumber}
              </span>
            </p>
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="block text-xs font-medium text-slate-700">
                  Work Order Purpose (From Master)
                </label>
                <button
                  type="button"
                  onClick={() => setShowAddPoPurpose((prev) => !prev)}
                  className="text-[11px] font-semibold text-blue-700 hover:underline"
                >
                  {showAddPoPurpose ? 'Cancel' : '+ Add to Master'}
                </button>
              </div>
              <select
                value={opsPoCat}
                onChange={(e) => setOpsPoCat(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              >
                {opsPoPurposeOptions.map((purpose) => (
                  <option key={purpose} value={purpose}>
                    For {purpose}
                  </option>
                ))}
              </select>
              {showAddPoPurpose && (
                <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 p-2">
                  <input
                    type="text"
                    value={newOpsPoPurpose}
                    onChange={(e) => setNewOpsPoPurpose(e.target.value)}
                    placeholder="New Work Order Purpose name..."
                    className="flex-1 rounded border border-blue-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    disabled={addingPoPurpose || !newOpsPoPurpose.trim()}
                    onClick={async () => {
                      const trimmed = newOpsPoPurpose.trim();
                      if (!trimmed) return;
                      setAddingPoPurpose(true);
                      try {
                        await apiRequest('/api/masters/poPurposes', 'POST', {
                          name: trimmed,
                          actor: currentUser.name,
                        });
                        await refreshState();
                        setOpsPoCat(trimmed);
                        setNewOpsPoPurpose('');
                        setShowAddPoPurpose(false);
                        setNotice(`"${trimmed}" added to Work Order Purpose Master.`);
                      } finally {
                        setAddingPoPurpose(false);
                      }
                    }}
                    className="rounded bg-blue-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
                  >
                    {addingPoPurpose ? 'Saving...' : 'Save Master'}
                  </button>
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Vendor / Worker / Contractor Name *
              </label>
              <select
                value={opsPoMasterParty}
                onChange={(e) => {
                  const val = e.target.value;
                  setOpsPoMasterParty(val);
                  if (!val) {
                    setOpsPoWorkerId('');
                    setOpsPoWorkerMobile('');
                    return;
                  }
                  if (val.startsWith('worker:')) {
                    const wId = val.slice('worker:'.length);
                    const found = db.masters.workers.find((w) => w.id === wId);
                    if (found) {
                      setOpsPoVendor(found.name);
                      setOpsPoWorkerId(found.id);
                      setOpsPoWorkerMobile(found.mobileNo || '');
                    }
                  } else if (val.startsWith('vendor:')) {
                    const vName = val.slice('vendor:'.length);
                    const found = opsPoVendorMasterOptions.find(
                      (v) => v.name === vName
                    );
                    if (found) {
                      setOpsPoVendor(found.name);
                      setOpsPoWorkerId('');
                      setOpsPoWorkerMobile(found.contactNo || '');
                    }
                  }
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
              >
                <option value="">
                  -- Select Vendor or Worker from Master (Optional) --
                </option>
                {db.masters.workers.length > 0 && (
                  <optgroup label="Workers (From Worker Master)">
                    {db.masters.workers.map((w) => (
                      <option key={w.id} value={`worker:${w.id}`}>
                        {w.name}
                        {w.mobileNo ? ` (${w.mobileNo})` : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
                {opsPoVendorMasterOptions.length > 0 && (
                  <optgroup label="Vendors / Hired Agencies (From Master)">
                    {opsPoVendorMasterOptions.map((v) => (
                      <option key={v.name} value={`vendor:${v.name}`}>
                        {v.name}
                        {v.contactNo ? ` (${v.contactNo})` : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <input
                required
                value={opsPoVendor}
                onChange={(e) => {
                  setOpsPoVendor(e.target.value);
                  if (opsPoMasterParty) {
                    setOpsPoMasterParty('');
                    setOpsPoWorkerId('');
                    setOpsPoWorkerMobile('');
                  }
                }}
                placeholder="Or enter Vendor / Contractor / Worker name manually"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            {opsPoCat !== 'Office Material Purchase / Others' ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-slate-800">
                    Target Hoarding Site(s) — Sq Ft, Rate &amp; Amount *
                  </label>
                  {opsPoSiteItems.length > 0 && (
                    <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-bold text-yellow-300">
                      {opsPoSiteItems.length} Site
                      {opsPoSiteItems.length > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
                <select
                  value=""
                  onChange={(e) => {
                    const selectedId = e.target.value;
                    if (!selectedId) return;
                    const foundSite = db.inventory.find((s) => s.id === selectedId);
                    if (!foundSite) return;
                    setOpsPoFormError(null);
                    setOpsPoSiteItems((prev) => {
                      if (prev.some((r) => r.siteId === selectedId)) return prev;
                      return [
                        ...prev,
                        {
                          siteId: selectedId,
                          totalSqFt: String(foundSite.totalSqFt || 0),
                          isFixedRate: false,
                          rate: '4.5',
                          fixedAmount: '',
                        },
                      ];
                    });
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                >
                  <option value="">
                    + Select Hoarding Site to Add (Multiple Allowed)...
                  </option>
                  {db.inventory.map((s) => {
                    const alreadyAdded = opsPoSiteItems.some(
                      (r) => r.siteId === s.id
                    );
                    return (
                      <option key={s.id} value={s.id} disabled={alreadyAdded}>
                        {alreadyAdded ? '✓ ' : ''}
                        {s.code} — {s.location} ({s.widthFt}×{s.heightFt} ft ·{' '}
                        {s.totalSqFt} Sq Ft · {s.type})
                      </option>
                    );
                  })}
                </select>

                {opsPoSiteItems.length > 0 && (
                  <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/80 p-2">
                    {opsPoSiteItems.map((row) => {
                      const site = db.inventory.find((s) => s.id === row.siteId);
                      if (!site) return null;
                      const sqFt = Number(row.totalSqFt || 0);
                      const rateNum = Number(row.rate || 0);
                      const lineAmt = row.isFixedRate
                        ? Number(row.fixedAmount || 0)
                        : Math.round(sqFt * rateNum);
                      return (
                        <div
                          key={row.siteId}
                          className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs"
                        >
                          {/* Site Header Strip */}
                          <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/90 px-2.5 py-1.5">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                <span className="font-mono font-bold text-slate-900">
                                  {site.code}
                                </span>
                                <span className="font-mono text-[10px] font-medium text-slate-500">
                                  {site.widthFt}×{site.heightFt} ft
                                </span>
                                <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200/70">
                                  {site.type}
                                </span>
                              </div>
                              <p className="truncate text-[11px] text-slate-500">
                                {site.location}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-[10px] font-bold">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpsPoSiteItems((prev) =>
                                      prev.map((r) =>
                                        r.siteId === row.siteId
                                          ? { ...r, isFixedRate: false }
                                          : r
                                      )
                                    )
                                  }
                                  className={`rounded px-1.5 py-0.5 transition-colors ${
                                    !row.isFixedRate
                                      ? 'bg-slate-900 text-white'
                                      : 'text-slate-500 hover:text-slate-800'
                                  }`}
                                >
                                  Sq Ft
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpsPoSiteItems((prev) =>
                                      prev.map((r) =>
                                        r.siteId === row.siteId
                                          ? {
                                              ...r,
                                              isFixedRate: true,
                                              fixedAmount:
                                                r.fixedAmount ||
                                                String(
                                                  Math.round(
                                                    Number(r.totalSqFt || 0) *
                                                      Number(r.rate || 0)
                                                  ) || ''
                                                ),
                                            }
                                          : r
                                      )
                                    )
                                  }
                                  className={`rounded px-1.5 py-0.5 transition-colors ${
                                    row.isFixedRate
                                      ? 'bg-blue-700 text-white'
                                      : 'text-slate-500 hover:text-slate-800'
                                  }`}
                                >
                                  Fix Rate
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setOpsPoSiteItems((prev) =>
                                    prev.filter((r) => r.siteId !== row.siteId)
                                  )
                                }
                                title="Remove site"
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* 3-Column Total Sq Ft · Rate · Amount Metric Row */}
                          <div className="grid grid-cols-3 gap-2 p-2.5">
                            <div className="rounded-md border border-slate-200 bg-slate-50/70 px-2 py-1.5">
                              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                                Total Sq Ft
                              </div>
                              <div className="mt-0.5 flex items-baseline gap-1">
                                <input
                                  type="number"
                                  min={0}
                                  required
                                  value={row.totalSqFt}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setOpsPoSiteItems((prev) =>
                                      prev.map((r) =>
                                        r.siteId === row.siteId
                                          ? { ...r, totalSqFt: val }
                                          : r
                                      )
                                    );
                                  }}
                                  className="w-full bg-transparent font-mono text-xs font-bold text-slate-900 tabular-nums focus:outline-none"
                                />
                                <span className="text-[10px] font-medium text-slate-400 shrink-0">
                                  ft²
                                </span>
                              </div>
                            </div>

                            <div
                              className={`rounded-md border px-2 py-1.5 ${
                                row.isFixedRate
                                  ? 'border-blue-200 bg-blue-50/70'
                                  : 'border-slate-200 bg-white'
                              }`}
                            >
                              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                                {row.isFixedRate ? 'Rate Mode' : 'Rate (₹/ft²)'}
                              </div>
                              {row.isFixedRate ? (
                                <div className="mt-0.5 font-mono text-xs font-bold text-blue-800">
                                  Fix Rate
                                </div>
                              ) : (
                                <div className="mt-0.5 flex items-baseline gap-0.5">
                                  <span className="font-mono text-[11px] font-semibold text-slate-400">
                                    ₹
                                  </span>
                                  <input
                                    type="number"
                                    min={0}
                                    step="0.5"
                                    required
                                    value={row.rate}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setOpsPoSiteItems((prev) =>
                                        prev.map((r) =>
                                          r.siteId === row.siteId
                                            ? { ...r, rate: val }
                                            : r
                                        )
                                      );
                                    }}
                                    className="w-full bg-transparent font-mono text-xs font-bold text-slate-900 tabular-nums focus:outline-none"
                                  />
                                </div>
                              )}
                            </div>

                            <div
                              className={`rounded-md border px-2 py-1.5 ${
                                row.isFixedRate
                                  ? 'border-emerald-300 bg-emerald-50/70'
                                  : 'border-emerald-200/80 bg-emerald-50/40'
                              }`}
                            >
                              <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                                Amount (₹)
                              </div>
                              {row.isFixedRate ? (
                                <div className="mt-0.5 flex items-baseline gap-0.5">
                                  <span className="font-mono text-[11px] font-bold text-emerald-700">
                                    ₹
                                  </span>
                                  <input
                                    type="number"
                                    min={0}
                                    required
                                    value={row.fixedAmount}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setOpsPoSiteItems((prev) =>
                                        prev.map((r) =>
                                          r.siteId === row.siteId
                                            ? { ...r, fixedAmount: val }
                                            : r
                                        )
                                      );
                                    }}
                                    placeholder="0"
                                    className="w-full bg-transparent font-mono text-xs font-bold text-emerald-900 tabular-nums focus:outline-none"
                                  />
                                </div>
                              ) : (
                                <div className="mt-0.5 font-mono text-xs font-bold text-emerald-900 tabular-nums">
                                  ₹{lineAmt.toLocaleString('en-IN')}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Sleek Grand Total Summary Bar */}
                <div className="grid grid-cols-3 items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2.5 text-white">
                  <div>
                    <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      Sites / Budget Rows
                    </div>
                    <div className="font-mono text-xs font-bold text-white tabular-nums">
                      {opsPoComputedLineItems.length} Site
                      {opsPoComputedLineItems.length === 1 ? '' : 's'}
                      {opsPoActiveBudgetItems.length > 0
                        ? ` · ${opsPoActiveBudgetItems.length} Item${
                            opsPoActiveBudgetItems.length === 1 ? '' : 's'
                          }`
                        : ''}
                    </div>
                  </div>
                  <div className="border-x border-slate-700 px-2.5">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      Total Sq Ft
                    </div>
                    <div className="font-mono text-xs font-bold text-white tabular-nums">
                      {opsPoComputedTotalSqFt.toLocaleString('en-IN')} ft²
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      Grand Total
                    </div>
                    <div className="font-mono text-sm font-bold text-yellow-300 tabular-nums">
                      ₹{opsPoComputedTotalAmount.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Work Order Amount (INR){' '}
                  {opsPoActiveBudgetItems.length > 0
                    ? '(Auto-summed from Budget Line Items)'
                    : '*'}
                </label>
                <input
                  type="number"
                  required={opsPoActiveBudgetItems.length === 0}
                  disabled={opsPoActiveBudgetItems.length > 0}
                  value={
                    opsPoActiveBudgetItems.length > 0
                      ? opsPoBudgetTotalAmount
                      : opsPoAmount
                  }
                  onChange={(e) => setOpsPoAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs disabled:bg-slate-50 disabled:font-bold disabled:text-slate-900"
                />
              </div>
            )}

            {/* Budget Line Items (Optional · Multiple Lines Supported) */}
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-800">
                    Budget Line Items (Optional)
                  </span>
                  {opsPoBudgetItems.length > 0 && (
                    <span className="font-mono text-[10px] font-semibold text-slate-500 tabular-nums">
                      {opsPoBudgetItems.length} line
                      {opsPoBudgetItems.length === 1 ? '' : 's'}
                    </span>
                  )}
                  {opsPoBudgetTotalAmount > 0 && (
                    <span className="font-mono text-[11px] font-bold text-emerald-800 tabular-nums">
                      · ₹{opsPoBudgetTotalAmount.toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setOpsPoBudgetItems((prev) => [
                        ...prev,
                        {
                          id: `po-bgt-${Date.now()}-${prev.length}`,
                          head: 'Operations',
                          particulars: '',
                          amountMode: 'calculated',
                          qty: 1,
                          unitRate: 0,
                          amount: 0,
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
                  >
                    <Plus className="h-3 w-3" />
                    Add Qty × Rate
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setOpsPoBudgetItems((prev) => [
                        ...prev,
                        {
                          id: `po-bgt-${Date.now()}-${prev.length}`,
                          head: 'Operations',
                          particulars: '',
                          amountMode: 'direct',
                          qty: 1,
                          unitRate: 0,
                          amount: 0,
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 whitespace-nowrap"
                  >
                    <Plus className="h-3 w-3" />
                    Add Direct Amount
                  </button>
                  {opsPoBudgetItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setOpsPoBudgetItems([])}
                      className="rounded-md px-1.5 py-1 text-[11px] font-medium text-slate-500 hover:bg-red-50 hover:text-red-600 whitespace-nowrap"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {opsPoBudgetItems.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-3 py-2.5 text-[11px] text-slate-500">
                  No budget lines added (optional). Click <strong>+ Add Qty × Rate</strong> or{' '}
                  <strong>+ Add Direct Amount</strong> to add one or multiple budget lines.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-[11px]">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-2 py-1.5 font-semibold">Head</th>
                        <th className="px-2 py-1.5 font-semibold">Particulars</th>
                        <th className="px-2 py-1.5 font-semibold">Entry</th>
                        <th className="px-2 py-1.5 text-right font-semibold">Qty</th>
                        <th className="px-2 py-1.5 text-right font-semibold">Rate (₹)</th>
                        <th className="px-2 py-1.5 text-right font-semibold">Amount (₹)</th>
                        <th className="w-7 px-1 py-1.5" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {opsPoBudgetItems.map((li, idx) => {
                        const isDirect = li.amountMode === 'direct';
                        const itemAmount = isDirect
                          ? li.amount
                          : li.amount > 0
                          ? li.amount
                          : Math.max(1, li.qty) * Math.max(0, li.unitRate);
                        return (
                          <tr key={li.id} className="bg-white">
                            <td className="p-1.5">
                              <input
                                type="text"
                                value={li.head}
                                onChange={(e) =>
                                  setOpsPoBudgetItems((prev) =>
                                    prev.map((row, i) =>
                                      i === idx ? { ...row, head: e.target.value } : row
                                    )
                                  )
                                }
                                placeholder="Head"
                                className="w-full min-w-[70px] rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px]"
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                type="text"
                                value={li.particulars}
                                onChange={(e) => {
                                  setOpsPoFormError(null);
                                  setOpsPoBudgetItems((prev) =>
                                    prev.map((row, i) =>
                                      i === idx
                                        ? { ...row, particulars: e.target.value }
                                        : row
                                    )
                                  );
                                }}
                                placeholder="Particulars"
                                className="w-full min-w-[105px] rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px]"
                              />
                            </td>
                            <td className="p-1.5">
                              <select
                                value={isDirect ? 'direct' : 'calculated'}
                                onChange={(e) => {
                                  const nextMode = e.target.value as
                                    | 'calculated'
                                    | 'direct';
                                  setOpsPoBudgetItems((prev) =>
                                    prev.map((row, i) => {
                                      if (i !== idx) return row;
                                      if (nextMode === 'direct') {
                                        return {
                                          ...row,
                                          amountMode: 'direct',
                                          qty: 1,
                                          unitRate: 0,
                                          amount:
                                            row.amount > 0
                                              ? row.amount
                                              : row.qty * row.unitRate,
                                        };
                                      }
                                      return {
                                        ...row,
                                        amountMode: 'calculated',
                                        amount: row.qty * row.unitRate,
                                      };
                                    })
                                  );
                                }}
                                className="rounded border border-slate-300 bg-white px-1 py-1 text-[10px] font-medium text-slate-700"
                              >
                                <option value="calculated">Qty × Rate</option>
                                <option value="direct">Direct Amt</option>
                              </select>
                            </td>
                            <td className="p-1.5 text-right">
                              {isDirect ? (
                                <span className="inline-block w-12 text-center font-mono text-slate-400">
                                  —
                                </span>
                              ) : (
                                <input
                                  type="number"
                                  min="1"
                                  value={li.qty}
                                  onChange={(e) =>
                                    setOpsPoBudgetItems((prev) =>
                                      prev.map((row, i) => {
                                        if (i !== idx) return row;
                                        const qty = Math.max(
                                          1,
                                          Number(e.target.value || 1)
                                        );
                                        return {
                                          ...row,
                                          qty,
                                          amount: qty * row.unitRate,
                                        };
                                      })
                                    )
                                  }
                                  placeholder="Qty"
                                  className="w-12 rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px] font-mono text-right"
                                />
                              )}
                            </td>
                            <td className="p-1.5 text-right">
                              {isDirect ? (
                                <span className="inline-block w-16 text-center font-mono text-slate-400">
                                  —
                                </span>
                              ) : (
                                <input
                                  type="number"
                                  min="0"
                                  value={li.unitRate || ''}
                                  onChange={(e) => {
                                    setOpsPoFormError(null);
                                    setOpsPoBudgetItems((prev) =>
                                      prev.map((row, i) => {
                                        if (i !== idx) return row;
                                        const unitRate = Math.max(
                                          0,
                                          Number(e.target.value || 0)
                                        );
                                        return {
                                          ...row,
                                          unitRate,
                                          amount: row.qty * unitRate,
                                        };
                                      })
                                    );
                                  }}
                                  placeholder="0"
                                  className="w-16 rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px] font-mono text-right"
                                />
                              )}
                            </td>
                            <td className="p-1.5">
                              <input
                                type="number"
                                min="0"
                                value={itemAmount || ''}
                                onChange={(e) => {
                                  setOpsPoFormError(null);
                                  setOpsPoBudgetItems((prev) =>
                                    prev.map((row, i) => {
                                      if (i !== idx) return row;
                                      const amount = Math.max(
                                        0,
                                        Number(e.target.value || 0)
                                      );
                                      return {
                                        ...row,
                                        amountMode: 'direct',
                                        qty: 1,
                                        unitRate: 0,
                                        amount,
                                      };
                                    })
                                  );
                                }}
                                placeholder={isDirect ? 'Enter ₹' : '0'}
                                className={`w-20 rounded border px-1.5 py-1 text-[11px] font-mono font-semibold text-slate-900 text-right tabular-nums ${
                                  isDirect
                                    ? 'border-blue-400 bg-white'
                                    : 'border-slate-300 bg-slate-50'
                                }`}
                              />
                            </td>
                            <td className="p-1 text-center">
                              <button
                                type="button"
                                title="Remove budget line"
                                onClick={() =>
                                  setOpsPoBudgetItems((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                className="text-slate-400 hover:text-red-600"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="border-t border-slate-200 bg-slate-50">
                      <tr>
                        <td colSpan={5} className="px-2 py-1.5">
                          <div className="flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                setOpsPoBudgetItems((prev) => [
                                  ...prev,
                                  {
                                    id: `po-bgt-${Date.now()}-${prev.length}`,
                                    head: 'Operations',
                                    particulars: '',
                                    amountMode: 'calculated',
                                    qty: 1,
                                    unitRate: 0,
                                    amount: 0,
                                  },
                                ])
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                            >
                              <Plus className="h-3 w-3" />
                              Add Another Line (Qty × Rate)
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setOpsPoBudgetItems((prev) => [
                                  ...prev,
                                  {
                                    id: `po-bgt-${Date.now()}-${prev.length}`,
                                    head: 'Operations',
                                    particulars: '',
                                    amountMode: 'direct',
                                    qty: 1,
                                    unitRate: 0,
                                    amount: 0,
                                  },
                                ])
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                            >
                              <Plus className="h-3 w-3" />
                              Add Direct Amount Line
                            </button>
                          </div>
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono text-[11px] font-bold text-slate-900 tabular-nums whitespace-nowrap">
                          ₹{opsPoBudgetTotalAmount.toLocaleString('en-IN')}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Job Book Ref. No (Optional)
                </label>
                <input
                  type="text"
                  value={opsPoJobBookRefNo}
                  onChange={(e) => setOpsPoJobBookRefNo(e.target.value)}
                  placeholder="e.g. JB-2026-104"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Remove Book Ref. No (Optional)
                </label>
                <input
                  type="text"
                  value={opsPoRemoveBookRefNo}
                  onChange={(e) => setOpsPoRemoveBookRefNo(e.target.value)}
                  placeholder="e.g. RB-2026-042"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                />
              </div>
            </div>
            {opsPoFormError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {opsPoFormError}
              </div>
            )}
            <button
              type="submit"
              className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Create Work Order
            </button>
          </form>

          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Operations Work Orders (A4 PDF)
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={woPrintClientName}
                    onChange={(e) => setWoPrintClientName(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                  />
                  <span>Print Client Name (Optional)</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={woPrintCampaignName}
                    onChange={(e) => setWoPrintCampaignName(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                  />
                  <span>Print Campaign Name (Optional)</span>
                </label>
              </div>
            </div>
            {(() => {
              const allOpsPos = db.purchaseOrders
                .filter((p) => p.department === 'Operations')
                .map((po) => ({
                  po,
                  status: resolveWorkOrderStatus(po, db.mountingJobs),
                }));
              const statusCounts: Record<'All' | WorkOrderStatus, number> = {
                All: allOpsPos.length,
                Pending: allOpsPos.filter((x) => x.status === 'Pending').length,
                'In-Progress': allOpsPos.filter((x) => x.status === 'In-Progress').length,
                Completed: allOpsPos.filter((x) => x.status === 'Completed').length,
              };
              const visibleOpsPos =
                woStatusFilter === 'All'
                  ? allOpsPos
                  : allOpsPos.filter((x) => x.status === woStatusFilter);

              return (
                <>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
                      {(['All', 'Pending', 'In-Progress', 'Completed'] as const).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setWoStatusFilter(st)}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                              woStatusFilter === st
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {st}{' '}
                            <span className="font-mono tabular-nums text-slate-500">
                              ({statusCounts[st]})
                            </span>
                          </button>
                        )
                      )}
                    </div>
                  </div>
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2.5">Work Order No</th>
                          <th className="px-3 py-2.5">Category &amp; Site(s)</th>
                          <th className="px-3 py-2.5">Vendor / Worker</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5 text-right">Amount</th>
                          <th className="px-3 py-2.5 text-right">View / Modify / A4 PDF</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {visibleOpsPos.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-3 py-6 text-center text-xs text-slate-500"
                            >
                              No Operations Work Orders match the{' '}
                              <strong className="text-slate-900">{woStatusFilter}</strong>{' '}
                              status filter.
                            </td>
                          </tr>
                        ) : (
                          visibleOpsPos.map(({ po, status }) => {
                            const isWo =
                              po.documentType === 'Work Order' ||
                              po.poNumber.includes('-WO-');
                            const jobsCount =
                              po.items && po.items.length > 0
                                ? po.items.length
                                : po.mountingJobIds?.length || 1;
                            return (
                              <tr key={po.id} className="hover:bg-slate-50">
                                <td className="px-3 py-3 font-mono font-semibold">
                                  <div>{po.poNumber}</div>
                                  {isWo && (
                                    <div className="mt-0.5 text-[10px] font-semibold text-emerald-700">
                                      WO Issued{jobsCount > 1 ? ` · ${jobsCount} Jobs` : ''}
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-3">
                                  <div className="font-medium text-slate-900">
                                    {po.poCategory}
                                  </div>
                                  <div className="font-mono text-[11px] text-slate-500">
                                    {po.siteCode}
                                  </div>
                                  {(po.clientName || po.campaignName) && (
                                    <div className="text-[10px] text-slate-500">
                                      {[po.clientName, po.campaignName]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-3">{po.vendorOrWorkerName}</td>
                                <td className="px-3 py-3">
                                  <select
                                    aria-label={`Status for ${po.poNumber}`}
                                    disabled={updatingWoStatusId === po.id}
                                    value={status}
                                    onChange={(e) =>
                                      handleUpdateWorkOrderStatus(
                                        po.id,
                                        e.target.value as WorkOrderStatus
                                      )
                                    }
                                    className={`rounded-md border px-2 py-1 text-[11px] font-semibold focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:opacity-50 ${
                                      status === 'Completed'
                                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                        : status === 'In-Progress'
                                        ? 'border-blue-300 bg-blue-50 text-blue-800'
                                        : 'border-amber-300 bg-amber-50 text-amber-800'
                                    }`}
                                  >
                                    <option value="Pending">Pending</option>
                                    <option value="In-Progress">In-Progress</option>
                                    <option value="Completed">Completed</option>
                                  </select>
                                </td>
                                <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums">
                                  ₹{po.amount.toLocaleString('en-IN')}
                                </td>
                                <td className="px-3 py-3 text-right">
                                  <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setActiveWorkOrderModal({
                                          poId: po.id,
                                          mode: 'view',
                                        })
                                      }
                                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                                    >
                                      <Eye className="h-3 w-3" />
                                      View
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openAdminModifyWorkOrder(po.id)}
                                      className="inline-flex items-center gap-1 rounded bg-slate-900 px-2 py-1 text-xs font-bold text-white hover:bg-slate-700 whitespace-nowrap"
                                    >
                                      <ShieldCheck className="h-3 w-3 text-yellow-300" />
                                      Modify (Admin)
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        exportPurchaseOrderPdf(po, {
                                          printClientName: woPrintClientName,
                                          printCampaignName: woPrintCampaignName,
                                          inventory: db.inventory,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                                    >
                                      <FileText className="h-3 w-3" />
                                      A4 PDF
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()}
          </div>
          </div>
        </div>
      )}

      {/* 4. Add Expenses (Assigned to Hoarding Site Inventory) */}
      {tab === 'expenses' && (() => {
        // Compute preview of next sequential Expense Number (BNAS-EXP-YYYY-NNN)
        const expYearPreview = (expDate || new Date().toISOString().slice(0, 10)).slice(0, 4) || '2026';
        let maxExpSeqPreview = 0;
        for (const existingExp of db.expenses) {
          const m = String(existingExp.expenseNo || '').match(/^BNAS-EXP-(\d{4})-(\d+)$/);
          if (m && m[1] === expYearPreview) {
            maxExpSeqPreview = Math.max(maxExpSeqPreview, parseInt(m[2], 10) || 0);
          }
        }
        const nextOpsExpenseNo = `BNAS-EXP-${expYearPreview}-${String(maxExpSeqPreview + 1).padStart(3, '0')}`;

        const buildDraftSiteExpensePreview = (
          strictValidation: boolean
        ): SiteExpenseVoucherPreviewData | null => {
          if (expSplitPreview.length === 0) {
            setExpFormError('Please select at least one hoarding site first.');
            return null;
          }
          if (strictValidation && isTransportExpenseHead && !resolvedExpTransportMode) {
            setExpFormError(
              'Mode of Transport is required when Transportation / Courier is selected.'
            );
            return null;
          }
          const totalAmt = Number(expAmount || 0);
          if (strictValidation && (!Number.isFinite(totalAmt) || totalAmt <= 0)) {
            setExpFormError('Please enter a valid Total Amount (INR) greater than 0.');
            return null;
          }
          setExpFormError(null);
          return {
            isDraft: true,
            expenseNo: nextOpsExpenseNo,
            journalNo: nextOpsExpenseNo,
            department: 'Operations',
            expenseDate: expDate,
            expenseHead: expHead,
            modeOfTransport: isTransportExpenseHead
              ? resolvedExpTransportMode || undefined
              : undefined,
            totalAmount: Number.isFinite(totalAmt) && totalAmt > 0 ? totalAmt : 0,
            remarks: expRemarks.trim(),
            createdBy: currentUser.name,
            sites: expSplitPreview.map((row) => ({
              siteCode: row.site.code,
              siteLocation: row.site.location,
              sqFt: row.sqFt,
              sharePct: row.sharePct,
              amount: row.amount,
              expenseNo: nextOpsExpenseNo,
            })),
          };
        };

        const mapExpenseRecordToVoucher = (ex: ExpenseRecord): SiteExpenseVoucherPreviewData => ({
          isDraft: false,
          expenseNo: ex.expenseNo || ex.journalNo || `EXP-${ex.expenseDate}`,
          journalNo: ex.journalNo,
          department: ex.department,
          expenseDate: ex.expenseDate,
          expenseHead: ex.expenseHead,
          modeOfTransport: ex.modeOfTransport,
          totalAmount: ex.amount,
          remarks: ex.remarks,
          createdBy: ex.createdBy || 'Operations',
          sites: [
            {
              siteCode: ex.siteCode || 'General',
              siteLocation: ex.siteLocation,
              amount: ex.amount,
              expenseNo: ex.expenseNo,
              journalNo: ex.journalNo,
            },
          ],
        });

        return (
          <div className="space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (expSplitPreview.length === 0) {
                setExpFormError('Please select at least one hoarding site.');
                return;
              }
              if (isTransportExpenseHead && !resolvedExpTransportMode) {
                setExpFormError(
                  'Mode of Transport is required when Transportation / Courier is selected.'
                );
                return;
              }
              const totalAmt = Number(expAmount || 0);
              if (!Number.isFinite(totalAmt) || totalAmt <= 0) {
                setExpFormError('Please enter a valid expense amount greater than 0.');
                return;
              }
              setExpFormError(null);

              const isMulti = expSplitPreview.length > 1;
              try {
                const savedRecords: ExpenseRecord[] = [];
                for (const row of expSplitPreview) {
                  const splitNote = isMulti
                    ? `Sq Ft split: ${row.sqFt}/${row.totalSqFt} sf (${row.sharePct.toFixed(1)}%) of ₹${totalAmt.toLocaleString('en-IN')}`
                    : '';
                  const finalRemarks = [expRemarks.trim(), splitNote]
                    .filter(Boolean)
                    .join(' · ');

                  const saved = await apiRequest<ExpenseRecord>('/api/expenses', 'POST', {
                    department: 'Operations',
                    siteId: row.site.id,
                    siteCode: row.site.code,
                    siteLocation: row.site.location,
                    expenseHead: expHead,
                    modeOfTransport: isTransportExpenseHead
                      ? resolvedExpTransportMode
                      : undefined,
                    amount: row.amount,
                    expenseDate: expDate,
                    remarks: finalRemarks,
                    createdBy: currentUser.name,
                  });
                  savedRecords.push(saved);
                }

                const firstExpNo =
                  savedRecords[0]?.expenseNo || savedRecords[0]?.journalNo || nextOpsExpenseNo;
                const lastExpNo =
                  savedRecords[savedRecords.length - 1]?.expenseNo ||
                  savedRecords[savedRecords.length - 1]?.journalNo;
                const batchExpNoLabel =
                  savedRecords.length > 1 && lastExpNo && lastExpNo !== firstExpNo
                    ? `${firstExpNo} to ${lastExpNo}`
                    : firstExpNo;

                setPreviewSiteExpense({
                  isDraft: false,
                  expenseNo: batchExpNoLabel,
                  journalNo: savedRecords[0]?.journalNo,
                  department: 'Operations',
                  expenseDate: expDate,
                  expenseHead: expHead,
                  modeOfTransport: isTransportExpenseHead
                    ? resolvedExpTransportMode
                    : undefined,
                  totalAmount: totalAmt,
                  remarks: expRemarks.trim(),
                  createdBy: currentUser.name,
                  sites: expSplitPreview.map((row, idx) => ({
                    siteCode: row.site.code,
                    siteLocation: row.site.location,
                    sqFt: row.sqFt,
                    sharePct: row.sharePct,
                    amount: row.amount,
                    expenseNo: savedRecords[idx]?.expenseNo,
                    journalNo: savedRecords[idx]?.journalNo,
                  })),
                });

                const modeTag =
                  isTransportExpenseHead && resolvedExpTransportMode
                    ? ` via ${resolvedExpTransportMode}`
                    : '';
                setExpAmount('');
                setExpRemarks('');
                setExpTransportMode('');
                setExpCustomTransportMode('');
                if (isMulti) {
                  setNotice(
                    `Issued ${batchExpNoLabel} — ${expHead}${modeTag} (₹${totalAmt.toLocaleString('en-IN')}) divided by Sq Ft across ${expSplitPreview.length} sites.`
                  );
                } else {
                  setNotice(
                    `Issued ${firstExpNo} — ${expHead}${modeTag} (₹${expSplitPreview[0].amount.toLocaleString('en-IN')}) for ${expSplitPreview[0].site.code}.`
                  );
                }
              } catch (err) {
                const msg =
                  err instanceof Error ? err.message : 'Failed to save site expense.';
                setExpFormError(msg);
                setNotice(msg);
              }
            }}
            className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-900">
                Assign Expense to Hoarding Site{expSelectedSites.length > 1 ? 's' : ''}
              </h2>
              <div className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-right">
                <div className="text-[9px] font-semibold uppercase tracking-wide text-blue-700">
                  Auto Expense No
                </div>
                <div className="font-mono text-[11px] font-bold text-blue-950">
                  {nextOpsExpenseNo}
                </div>
              </div>
            </div>
            <div>
              <label className="mb-1 flex items-center justify-between gap-2 text-xs font-medium text-slate-700">
                <span>Search Hoarding Site Inventory (Multi-Select)</span>
                <span className="font-mono text-[10px] font-semibold text-blue-700">
                  {expSelectedSites.length} selected ·{' '}
                  {expSelectedSites
                    .reduce((sum, s) => sum + (s.totalSqFt || 0), 0)
                    .toLocaleString('en-IN')}{' '}
                  Sq Ft
                </span>
              </label>
              <input
                value={expSiteSearch}
                onChange={(e) => setExpSiteSearch(e.target.value)}
                placeholder="Type site code or location..."
                className="mb-2 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />

              {(() => {
                const filteredExpSites = db.inventory.filter(
                  (s) =>
                    !expSiteSearch ||
                    s.code.toLowerCase().includes(expSiteSearch.toLowerCase()) ||
                    s.location.toLowerCase().includes(expSiteSearch.toLowerCase())
                );
                return (
                  <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                    <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-2.5 py-1.5 text-[10px]">
                      <span className="font-medium text-slate-500">
                        Select one or multiple sites (amount divides by Sq Ft)
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpSiteIds(
                              Array.from(
                                new Set([
                                  ...expSiteIds,
                                  ...filteredExpSites.map((s) => s.id),
                                ])
                              )
                            )
                          }
                          className="font-semibold text-blue-700 hover:underline"
                        >
                          Select All ({filteredExpSites.length})
                        </button>
                        {expSiteIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setExpSiteIds([])}
                            className="font-medium text-slate-500 hover:text-red-600"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="max-h-44 overflow-y-auto divide-y divide-slate-100">
                      {filteredExpSites.length === 0 ? (
                        <div className="px-3 py-3 text-center text-[11px] text-slate-400">
                          No matching hoarding sites found.
                        </div>
                      ) : (
                        filteredExpSites.map((s) => {
                          const checked = expSiteIds.includes(s.id);
                          return (
                            <label
                              key={s.id}
                              className={`flex cursor-pointer items-center justify-between gap-2 px-2.5 py-1.5 text-xs hover:bg-slate-50 ${
                                checked ? 'bg-blue-50/70' : ''
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleExpSiteId(s.id)}
                                  className="h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-blue-700 focus:ring-blue-500"
                                />
                                <div className="min-w-0">
                                  <span className="font-mono font-semibold text-slate-900">
                                    {s.code}
                                  </span>
                                  <span className="ml-1.5 text-[11px] text-slate-600 truncate">
                                    — {s.location}
                                  </span>
                                </div>
                              </div>
                              <span className="shrink-0 font-mono text-[11px] font-medium text-slate-600 tabular-nums">
                                {s.totalSqFt} Sq Ft
                              </span>
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })()}

              {expSelectedSites.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {expSelectedSites.map((s) => (
                    <span
                      key={s.id}
                      className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-800"
                    >
                      {s.code} ({s.totalSqFt}sf)
                      <button
                        type="button"
                        onClick={() => toggleExpSiteId(s.id)}
                        className="text-blue-600 hover:text-blue-950"
                        aria-label={`Remove ${s.code}`}
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Expense Head (Master)
              </label>
              <select
                value={expHead}
                onChange={(e) => {
                  const nextHead = e.target.value;
                  setExpHead(nextHead);
                  if (
                    !/\b(transport|transportation|courier|freight|logistics|cargo)\b/i.test(
                      nextHead
                    )
                  ) {
                    setExpTransportMode('');
                    setExpCustomTransportMode('');
                  }
                }}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              >
                {db.masters.expenseHeads.map((eh) => (
                  <option key={eh} value={eh}>
                    {eh}
                  </option>
                ))}
              </select>
            </div>
            {isTransportExpenseHead && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 space-y-2">
                <label className="block text-xs font-semibold text-amber-950">
                  Mode of Transport *
                </label>
                <select
                  required
                  value={expTransportMode}
                  onChange={(e) => {
                    setExpTransportMode(e.target.value);
                    if (e.target.value !== 'Other') {
                      setExpCustomTransportMode('');
                    }
                  }}
                  className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
                >
                  <option value="">-- Select Mode of Transport (Required) --</option>
                  <option value="Company / Own Vehicle">Company / Own Vehicle</option>
                  <option value="Hired Tempo / Pick-up / Truck">Hired Tempo / Pick-up / Truck</option>
                  <option value="Bus / Night Super Parcel">Bus / Night Super Parcel</option>
                  <option value="Train / Railway Parcel">Train / Railway Parcel</option>
                  <option value="Courier (DTDC / BlueDart / Speed Post)">
                    Courier (DTDC / BlueDart / Speed Post)
                  </option>
                  <option value="Auto / E-Rickshaw / Two-Wheeler">
                    Auto / E-Rickshaw / Two-Wheeler
                  </option>
                  <option value="Air Cargo">Air Cargo</option>
                  <option value="Other">Other (Specify)</option>
                </select>
                {expTransportMode === 'Other' && (
                  <input
                    type="text"
                    required
                    value={expCustomTransportMode}
                    onChange={(e) => setExpCustomTransportMode(e.target.value)}
                    placeholder="Specify mode of transport / courier name..."
                    className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs"
                  />
                )}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Total Amount (INR) *
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Date
                </label>
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                />
              </div>
            </div>

            {/* Live Sq Ft Proportional Split Preview */}
            {expSplitPreview.length > 1 && Number(expAmount || 0) > 0 && (
              <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold text-blue-900">
                  <span>Auto Division by Sq Ft ({expSplitPreview.length} Sites)</span>
                  <span className="font-mono tabular-nums">
                    Total:{' '}
                    {expSplitPreview[0].totalSqFt.toLocaleString('en-IN')} Sq Ft
                  </span>
                </div>
                <div className="max-h-36 overflow-y-auto rounded border border-blue-100 bg-white">
                  <table className="w-full text-left text-[11px]">
                    <thead className="border-b border-slate-100 bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-2 py-1 font-medium">Site Code</th>
                        <th className="px-2 py-1 text-right font-medium">Sq Ft (%)</th>
                        <th className="px-2 py-1 text-right font-medium">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {expSplitPreview.map((row) => (
                        <tr key={row.site.id}>
                          <td className="px-2 py-1 font-mono font-semibold text-slate-800">
                            {row.site.code}
                          </td>
                          <td className="px-2 py-1 text-right font-mono text-slate-600 tabular-nums">
                            {row.sqFt.toLocaleString('en-IN')} ({row.sharePct.toFixed(1)}%)
                          </td>
                          <td className="px-2 py-1 text-right font-mono font-semibold text-blue-800 tabular-nums">
                            ₹{row.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Remarks
              </label>
              <input
                value={expRemarks}
                onChange={(e) => setExpRemarks(e.target.value)}
                placeholder="Branch trimming, courier slip no..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            {expFormError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
                {expFormError}
              </div>
            )}
            <div className="space-y-2">
              <button
                type="submit"
                disabled={expSelectedSites.length === 0}
                className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {expSelectedSites.length > 1
                  ? `Save Divided Expense (${nextOpsExpenseNo}+) Across ${expSelectedSites.length} Sites`
                  : `Save Site Expense (${nextOpsExpenseNo})`}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const draft = buildDraftSiteExpensePreview(false);
                    if (draft) setPreviewSiteExpense(draft);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Preview Voucher
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const draft = buildDraftSiteExpensePreview(true);
                    if (draft) {
                      setPreviewSiteExpense(draft);
                      exportSiteExpenseVoucherPdf(draft);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </button>
              </div>
            </div>
          </form>

          <div className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Site Expense Ledger ({db.expenses.length})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Preview individual vouchers or download the ledger in PDF / Excel
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={db.expenses.length === 0}
                  onClick={() => exportSiteExpenseLedger(db.expenses, 'pdf')}
                  className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  Ledger PDF
                </button>
                <button
                  type="button"
                  disabled={db.expenses.length === 0}
                  onClick={() => exportSiteExpenseLedger(db.expenses, 'excel')}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-40"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Excel
                </button>
              </div>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Expense No &amp; Date</th>
                    <th className="px-3 py-2.5">Site Code</th>
                    <th className="px-3 py-2.5">Expense Head</th>
                    <th className="px-3 py-2.5">Remarks</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.expenses.map((ex) => (
                    <tr key={ex.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                        <div className="text-[11px] font-bold text-blue-800">
                          {ex.expenseNo || ex.journalNo || '—'}
                        </div>
                        <div className="text-[10px] text-slate-600">
                          {formatLedgerDdMmYyyy(ex.expenseDate)}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {ex.siteCode}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-900">{ex.expenseHead}</div>
                        {ex.modeOfTransport && (
                          <div className="mt-0.5 inline-block rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                            Mode: {ex.modeOfTransport}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{ex.remarks}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                        ₹{ex.amount.toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewSiteExpense(mapExpenseRecordToVoucher(ex))
                            }
                            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Eye className="h-3 w-3" />
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              exportSiteExpenseVoucherPdf(mapExpenseRecordToVoucher(ex))
                            }
                            className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100"
                          >
                            <Download className="h-3 w-3" />
                            PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {previewSiteExpense && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
            onClick={() => setPreviewSiteExpense(null)}
          >
            <div
              className="max-h-[92vh] w-full max-w-4xl overflow-hidden rounded-xl border-2 border-blue-300 bg-white shadow-2xl flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200 bg-blue-50 px-5 py-3 shrink-0">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-blue-800" />
                  <span className="font-display text-sm font-bold text-blue-950">
                    A4 Site Expense Voucher Preview — {previewSiteExpense.expenseNo}
                  </span>
                  {previewSiteExpense.isDraft && (
                    <span className="rounded border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                      Unsaved Draft
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => exportSiteExpenseVoucherPdf(previewSiteExpense)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download A4 PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewSiteExpense(null)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    Close
                  </button>
                </div>
              </div>

              <div className="overflow-y-auto p-6 bg-blue-50/40">
                {previewSiteExpense.isDraft &&
                  (previewSiteExpense.totalAmount <= 0 ||
                    (/\b(transport|transportation|courier|freight|logistics|cargo)\b/i.test(
                      previewSiteExpense.expenseHead
                    ) &&
                      !previewSiteExpense.modeOfTransport)) && (
                    <div className="mx-auto mb-4 max-w-3xl rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950">
                      Draft Notice:{' '}
                      {previewSiteExpense.totalAmount <= 0
                        ? 'Enter a Total Amount (INR) in the form before saving. '
                        : ''}
                      {/\b(transport|transportation|courier|freight|logistics|cargo)\b/i.test(
                        previewSiteExpense.expenseHead
                      ) && !previewSiteExpense.modeOfTransport
                        ? 'Select a Mode of Transport before saving.'
                        : ''}
                    </div>
                  )}

                <div className="mx-auto max-w-3xl rounded-lg border-2 border-blue-800 bg-white p-6 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-900 px-5 py-4 text-white border-b-4 border-blue-500">
                    <div>
                      <div className="font-display text-base font-bold tracking-wide">
                        BNAS PRIVATE LIMITED
                      </div>
                      <div className="text-[11px] text-slate-300">
                        4th Floor, Maa Kamakhya Tower, Christian Basti, G.S. Road, Guwahati-781005
                      </div>
                      <div className="mt-1 text-[10px] font-bold tracking-wider text-blue-300">
                        OPERATIONS SITE EXPENSE VOUCHER
                      </div>
                    </div>
                    <div className="rounded border border-blue-400 bg-blue-950/80 px-3 py-2 text-center">
                      <div className="text-xs font-bold tracking-wide">SITE EXPENSE</div>
                      <div className="text-[10px] text-blue-200">
                        {previewSiteExpense.isDraft ? 'DRAFT PREVIEW' : 'EXPENSE VOUCHER'}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs">
                    <div>
                      <span className="font-bold text-blue-800">EXPENSE NO : </span>
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {previewSiteExpense.expenseNo}
                      </span>
                    </div>
                    <div>
                      <span className="font-bold text-blue-800">EXPENSE DATE : </span>
                      <span className="font-mono font-bold text-slate-900">
                        {formatLedgerDdMmYyyy(previewSiteExpense.expenseDate)}
                      </span>
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-lg border border-blue-200">
                    <table className="w-full text-left text-xs">
                      <tbody className="divide-y divide-blue-100">
                        <tr>
                          <th className="w-56 bg-blue-50/80 px-3 py-2 font-bold text-blue-900">
                            EXPENSE NUMBER
                          </th>
                          <td className="px-3 py-2 font-mono font-bold text-blue-900">
                            {previewSiteExpense.expenseNo}
                          </td>
                        </tr>
                        <tr>
                          <th className="w-56 bg-blue-50/80 px-3 py-2 font-bold text-blue-900">
                            EXPENSE HEAD (MASTER)
                          </th>
                          <td className="px-3 py-2 font-bold text-slate-900">
                            {previewSiteExpense.expenseHead}
                          </td>
                        </tr>
                        {previewSiteExpense.modeOfTransport && (
                          <tr className="bg-amber-50/60">
                            <th className="bg-blue-50/80 px-3 py-2 font-bold text-blue-900">
                              MODE OF TRANSPORT
                            </th>
                            <td className="px-3 py-2 font-bold text-amber-900">
                              {previewSiteExpense.modeOfTransport}
                            </td>
                          </tr>
                        )}
                        <tr className="bg-blue-50/40">
                          <th className="bg-blue-50/80 px-3 py-2 font-bold text-blue-900">
                            TOTAL EXPENSE AMOUNT
                          </th>
                          <td className="px-3 py-2">
                            <div className="font-mono text-sm font-bold text-blue-900">
                              ₹
                              {previewSiteExpense.totalAmount.toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </div>
                            <div className="text-[11px] font-medium text-slate-600">
                              ({numberToIndianWords(Math.round(previewSiteExpense.totalAmount))})
                            </div>
                          </td>
                        </tr>
                        <tr>
                          <th className="bg-blue-50/80 px-3 py-2 font-bold text-blue-900">
                            REMARKS / SLIP REF
                          </th>
                          <td className="px-3 py-2 text-slate-800">
                            {previewSiteExpense.remarks || '—'}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="overflow-hidden rounded-lg border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-900 text-white">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">Site Code</th>
                          <th className="px-3 py-2">Location</th>
                          {previewSiteExpense.sites.some((s) => (s.sqFt || 0) > 0) && (
                            <th className="px-3 py-2 text-right">Sq Ft (Share %)</th>
                          )}
                          <th className="px-3 py-2 text-right">Amount (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {previewSiteExpense.sites.map((row, idx) => (
                          <tr key={`${row.siteCode}-${idx}`}>
                            <td className="px-3 py-2 font-mono text-slate-500">{idx + 1}</td>
                            <td className="px-3 py-2 font-mono font-bold text-slate-900">
                              {row.siteCode}
                            </td>
                            <td className="px-3 py-2 text-slate-700">
                              {row.siteLocation || '—'}
                            </td>
                            {previewSiteExpense.sites.some((s) => (s.sqFt || 0) > 0) && (
                              <td className="px-3 py-2 text-right font-mono text-slate-600">
                                {row.sqFt
                                  ? `${row.sqFt.toLocaleString('en-IN')} sf (${(row.sharePct ?? 100).toFixed(1)}%)`
                                  : '—'}
                              </td>
                            )}
                            <td className="px-3 py-2 text-right font-mono font-bold text-emerald-700">
                              ₹
                              {row.amount.toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="grid grid-cols-3 gap-4 pt-6 text-center text-[11px] text-slate-600">
                    <div className="border-t border-slate-300 pt-1">
                      Prepared By ({previewSiteExpense.createdBy || 'Operations'})
                    </div>
                    <div className="border-t border-slate-300 pt-1">Checked By (Accounts)</div>
                    <div className="border-t border-slate-300 pt-1">Approved By (Management)</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
          </div>
        );
      })()}

      {/* 5. Add Actual Billing */}
      {tab === 'actual-billing' && (
        <ActualBillingSheet onNotice={setNotice} showRegister={true} />
      )}

      {/* 6. Landlord Details — Cool & Simple Tabbed Workspace */}
      {tab === 'landlords' && (
        <div className="space-y-5">
          {/* Top Sub-Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setLandlordSubTab('list')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  landlordSubTab === 'list'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MapPin className="h-3.5 w-3.5 text-blue-700" />
                Zone-Wise Agreements ({landlordStats.total})
              </button>
              <button
                type="button"
                onClick={() => {
                  setRenewingFromId(null);
                  const lnd = db.masters.landlords.find((l) => l.id === selectedLandlordId);
                  if (lnd && !agrFileNo) setAgrFileNo(lnd.officeFileNo || '');
                  setAgrStatus('Active');
                  setLandlordSubTab('add');
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  landlordSubTab === 'add'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Plus className="h-3.5 w-3.5 text-slate-700" />
                {renewingFromId
                  ? 'Renew Agreement'
                  : 'Add Existing Agreement (Auto-Frozen)'}
              </button>
            </div>

            {/* Highlighted CTA: Record Payment & Issue Landlord Money Receipt */}
            <button
              type="button"
              onClick={() => {
                if (!payAgreementId && db.landlordAgreements[0]) {
                  setPayAgreementId(db.landlordAgreements[0].id);
                  setPayAmount(String(db.landlordAgreements[0].monthlyAmount));
                }
                setLandlordSubTab('receipts');
              }}
              className={`inline-flex items-center gap-2 rounded-lg border-2 px-4 py-2 text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
                landlordSubTab === 'receipts'
                  ? 'border-yellow-400 bg-blue-800 text-white shadow-md ring-2 ring-blue-300'
                  : 'border-yellow-400 bg-blue-700 text-white shadow-sm hover:bg-blue-800'
              }`}
            >
              <Receipt className="h-4 w-4 text-yellow-300" />
              Issue Landlord Money Receipt ({landlordStats.receiptsCount})
            </button>
          </div>

          {/* Summary Metrics Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
              <div className="text-[11px] font-medium text-slate-500">Agreements</div>
              <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {landlordStats.total}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-600 tabular-nums">
                <span className="font-semibold text-emerald-700">
                  {landlordStats.activeCount} Active
                </span>
                <span aria-hidden="true"> · </span>
                <span className="font-semibold text-red-600">
                  {landlordStats.expiredCount} Expired
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
              <div className="text-[11px] font-medium text-slate-500">Zones Covered</div>
              <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {landlordStats.zoneCount}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Organized zone-wise
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
              <div className="text-[11px] font-medium text-slate-500">
                Active Monthly Hoarding Site
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                ₹{landlordStats.monthlyTotal.toLocaleString('en-IN')}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">Per month total</div>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3">
              <div className="text-[11px] font-semibold text-blue-800">
                Landlord Receipts Issued
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-blue-900 tabular-nums">
                ₹{landlordStats.receiptsTotal.toLocaleString('en-IN')}
              </div>
              <div className="mt-0.5 text-[11px] text-blue-700 tabular-nums">
                {landlordStats.receiptsCount} receipt(s) recorded
              </div>
            </div>
          </div>

          {/* SUB-TAB 1: ZONE-WISE AGREEMENTS LIST */}
          {landlordSubTab === 'list' && (
            <div className="space-y-4">
              {/* Search, Zone Filter, As On Date Picker & Status Filter Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-300 bg-white p-3.5 shadow-sm">
                <div className="relative flex-1 min-w-[240px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={landlordSearch}
                    onChange={(e) => setLandlordSearch(e.target.value)}
                    placeholder="Search landlord name, file no, site code, zone or bank..."
                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-8 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                  {landlordSearch && (
                    <button
                      type="button"
                      onClick={() => setLandlordSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      aria-label="Clear search"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-blue-900 whitespace-nowrap">
                      As On Date
                    </span>
                    <input
                      type="date"
                      value={landlordAsOnDate}
                      onChange={(e) => setLandlordAsOnDate(e.target.value)}
                      className="rounded border border-blue-200 bg-white px-2 py-1 font-mono text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>

                  <select
                    value={landlordZoneFilter}
                    onChange={(e) => setLandlordZoneFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="ALL">All Zones</option>
                    {landlordZoneOptions.map((z) => (
                      <option key={z} value={z}>
                        Zone: {z}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                    {(
                      [
                        { id: 'all', label: `All (${landlordStats.total})` },
                        { id: 'active', label: `Active (${landlordStats.activeCount})` },
                        { id: 'expired', label: `Expired (${landlordStats.expiredCount})` },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setLandlordStatusFilter(st.id)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          landlordStatusFilter === st.id
                            ? st.id === 'expired'
                              ? 'bg-red-600 text-white shadow-sm'
                              : 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Zone-Wise Strong Executive Agreement Dossiers */}
              {groupedLandlordZones.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
                  No landlord agreements match your search or zone filter.
                </div>
              ) : (
                groupedLandlordZones.map(([zoneName, zoneAgreements]) => {
                  const zoneActiveCount = zoneAgreements.filter((a) =>
                    isAgreementActive(a)
                  ).length;
                  const zoneExpiredCount = zoneAgreements.length - zoneActiveCount;
                  const zoneMonthlyTotal = zoneAgreements.reduce(
                    (sum, a) => sum + (isAgreementActive(a) ? a.monthlyAmount : 0),
                    0
                  );
                  const zoneAsOnDueTotal = zoneAgreements.reduce(
                    (sum, a) => sum + calcAsOnDateDue(a, landlordAsOnDate),
                    0
                  );
                  return (
                    <section key={zoneName} className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-300 bg-slate-900 px-4 py-2.5 text-white">
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-yellow-400" />
                          <h3 className="font-display text-sm font-bold tracking-wide uppercase">
                            Zone: {zoneName}
                          </h3>
                          <span className="text-xs text-slate-300 tabular-nums">
                            · {zoneAgreements.length} Agreement(s)
                            {zoneActiveCount > 0 ? ` · ${zoneActiveCount} Active` : ''}
                            {zoneExpiredCount > 0 ? ` · ${zoneExpiredCount} Expired` : ''}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums">
                          <span className="text-slate-200">
                            Monthly Hoarding Site:{' '}
                            <strong className="text-white">
                              ₹{zoneMonthlyTotal.toLocaleString('en-IN')}/mo
                            </strong>
                          </span>
                          <span className="text-yellow-300">
                            As On {formatLedgerDdMmYyyy(landlordAsOnDate)} Due:{' '}
                            <strong>₹{zoneAsOnDueTotal.toLocaleString('en-IN')}</strong>
                          </span>
                        </div>
                      </div>

                      <div className="space-y-4">
                        {zoneAgreements.map((agr) => {
                          const active = isAgreementActive(agr);
                          const paidUpto = getEffectivePaidUpto(agr);
                          const nextDueIso = getNextDueIso(agr);
                          const asOnDue = calcAsOnDateDue(agr, landlordAsOnDate);
                          const today = new Date().toISOString().slice(0, 10);
                          const dateExpired = agr.periodTo < today;
                          const agrPayments = db.landlordPayments
                            .filter((p) => p.agreementId === agr.id)
                            .sort((a, b) =>
                              (b.periodTo || b.paymentDate || '').localeCompare(
                                a.periodTo || a.paymentDate || ''
                              )
                            );
                          const latestPayment = agrPayments[0] || null;
                          const totalPaidAll = agrPayments.reduce(
                            (sum, p) => sum + Number(p.amountPaid || 0),
                            0
                          );
                          const trackedPays = agrPayments.filter(
                            (p) => p.periodFrom && p.periodTo
                          );
                          const trackedMonths =
                            trackedPays.length > 0
                              ? calcMonthsInclusive(
                                  trackedPays.reduce(
                                    (min, p) =>
                                      p.periodFrom! < min ? p.periodFrom! : min,
                                    trackedPays[0].periodFrom!
                                  ),
                                  trackedPays.reduce(
                                    (max, p) =>
                                      p.periodTo! > max ? p.periodTo! : max,
                                    trackedPays[0].periodTo!
                                  )
                                )
                              : 0;
                          const trackedVariance =
                            trackedMonths > 0
                              ? totalPaidAll - trackedMonths * agr.monthlyAmount
                              : 0;
                          const landlordMaster = db.masters.landlords.find(
                            (l) => l.id === agr.landlordId
                          );
                          const parentAgr = agr.renewedFromId
                            ? db.landlordAgreements.find((p) => p.id === agr.renewedFromId)
                            : undefined;
                          const childRenewals = db.landlordAgreements.filter(
                            (c) => c.renewedFromId === agr.id
                          );
                          const historyOpen = Boolean(expandedHistoryIds[agr.id]);
                          const noteValue =
                            noteDrafts[agr.id] !== undefined
                              ? noteDrafts[agr.id]
                              : agr.importantNotes || '';
                          const totalMonths = calcMonths(agr.periodFrom, agr.periodTo);

                          return (
                            <article
                              key={agr.id}
                              className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm"
                            >
                              {/* 6-Column Strong Executive Header + Data Grid */}
                              <div className="grid grid-cols-1 divide-y divide-slate-200 md:grid-cols-2 md:divide-y-0 lg:grid-cols-6 lg:divide-x">
                                {/* Col 1: NAME OF THE LANDLORD */}
                                <div className="p-3.5">
                                  <div className="border-b border-slate-200 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    Name of the Landlord
                                  </div>
                                  <div className="mt-2 text-sm font-bold text-slate-900">
                                    {agr.landlordName}
                                  </div>
                                  <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] font-semibold text-blue-800">
                                    <Lock className="h-3 w-3 text-slate-400 shrink-0" />
                                    {agr.fileNo}
                                  </div>
                                  {landlordMaster?.contactNo && (
                                    <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                                      Ph: {landlordMaster.contactNo}
                                    </div>
                                  )}
                                </div>

                                {/* Col 2: SITES */}
                                <div className="p-3.5">
                                  <div className="border-b border-slate-200 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    Sites
                                  </div>
                                  <div className="mt-2 font-mono text-xs font-bold text-slate-900">
                                    {agr.siteCodes.join(', ') || 'None Linked'}
                                  </div>
                                  <div className="mt-1 text-[11px] font-medium text-slate-500">
                                    Zone: {zoneName}
                                  </div>
                                </div>

                                {/* Col 3: AGREEMENT PERIOD */}
                                <div className="p-3.5">
                                  <div className="border-b border-slate-200 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    Agreement Period
                                  </div>
                                  <div className="mt-2 font-mono text-xs font-bold text-slate-900 tabular-nums">
                                    {formatLedgerDdMmYyyy(agr.periodFrom)}
                                  </div>
                                  <div className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                                    to {formatLedgerDdMmYyyy(agr.periodTo)}
                                  </div>
                                  <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                                    {totalMonths} month(s) · Auto-Frozen
                                  </div>
                                </div>

                                {/* Col 4: AGREEMENT AMOUNT */}
                                <div className="p-3.5">
                                  <div className="border-b border-slate-200 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    Agreement Amount
                                  </div>
                                  <div className="mt-2 font-mono text-base font-bold text-slate-900 tabular-nums">
                                    ₹{agr.agreementAmount.toLocaleString('en-IN')}
                                  </div>
                                  <div className="mt-1 text-[11px] text-slate-500">
                                    Total Contract Value
                                  </div>
                                </div>

                                {/* Col 5: PAID UPTO (AUTO-FROZEN · VIEW / MODIFY ADMIN) */}
                                <div className="bg-blue-50/40 p-3.5">
                                  <div className="flex items-center justify-between gap-1 border-b border-blue-200 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-blue-900">
                                    <span>Paid Upto (Auto-Frozen)</span>
                                    <Lock className="h-3 w-3 text-blue-700 shrink-0" />
                                  </div>
                                  <div className="mt-2">
                                    <input
                                      type="date"
                                      aria-label={`Paid Upto Date for ${agr.fileNo}`}
                                      value={paidUpto}
                                      disabled={agr.isLocked !== false}
                                      title="Auto-Frozen: Use Modify (Admin) to change Paid Upto date or record a payment"
                                      readOnly={agr.isLocked !== false}
                                      className="w-full cursor-not-allowed rounded border border-slate-300 bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-700"
                                    />
                                  </div>
                                  <div className="mt-1.5 space-y-1.5">
                                    <div className="flex items-center gap-1 font-mono text-[11px] font-semibold text-blue-900 tabular-nums">
                                      <Lock className="h-3 w-3 text-slate-500 shrink-0" />
                                      <span>
                                        {paidUpto
                                          ? `Frozen · Paid Upto: ${formatLedgerDdMmYyyy(paidUpto)}`
                                          : 'Auto-Frozen · Not yet paid'}
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setViewingAgreement(agr)}
                                        className="inline-flex items-center gap-1 rounded border border-blue-300 bg-white px-2 py-1 text-[10px] font-bold text-blue-800 hover:bg-blue-50 whitespace-nowrap"
                                      >
                                        <Eye className="h-3 w-3" />
                                        View
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openAdminModifyAgreement(agr)}
                                        className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-900 px-2 py-1 text-[10px] font-bold text-white hover:bg-slate-800 whitespace-nowrap"
                                      >
                                        <ShieldCheck className="h-3 w-3 text-yellow-300" />
                                        Modify (Admin)
                                      </button>
                                    </div>
                                  </div>
                                  {latestPayment && (
                                    <div className="mt-1 space-y-0.5 border-t border-blue-200/70 pt-1 text-[10px] text-slate-700">
                                      <div className="font-mono font-semibold text-slate-900 tabular-nums">
                                        Last: ₹{latestPayment.amountPaid.toLocaleString('en-IN')} ·{' '}
                                        {latestPayment.paymentMode}
                                      </div>
                                      {latestPayment.referenceNo && (
                                        <div className="truncate font-mono text-slate-600">
                                          Ref: {latestPayment.referenceNo}
                                        </div>
                                      )}
                                      {trackedVariance < 0 && (
                                        <div className="font-mono font-semibold text-amber-700 tabular-nums">
                                          Short Paid: ₹
                                          {Math.abs(trackedVariance).toLocaleString('en-IN')}
                                        </div>
                                      )}
                                      {trackedVariance > 0 && (
                                        <div className="font-mono font-semibold text-emerald-700 tabular-nums">
                                          Advance Credit: ₹
                                          {trackedVariance.toLocaleString('en-IN')}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>

                                {/* Col 6: LANDLORD BANK DETAILS */}
                                <div className="p-3.5">
                                  <div className="border-b border-slate-200 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    Landlord Bank Details
                                  </div>
                                  <div className="mt-2 text-xs font-semibold text-slate-900">
                                    {agr.bankName || 'Bank not set'}
                                  </div>
                                  <div className="mt-0.5 font-mono text-[11px] text-slate-700">
                                    A/C: {agr.accountNumber || '—'}
                                  </div>
                                  <div className="font-mono text-[11px] text-slate-500">
                                    IFSC: {agr.ifscCode || '—'}
                                    {agr.upiId ? ` · UPI: ${agr.upiId}` : ''}
                                  </div>
                                  {agr.proofFileName && (
                                    <div className="mt-0.5 truncate text-[10px] font-medium text-blue-700">
                                      Proof: {agr.proofFileName}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Row 2: MONTHLY AMOUNT | NEXT DUE (DD-MM-YYYY) | AS ON DATE DUE | STATUS & RENEWAL */}
                              <div className="grid grid-cols-1 divide-y divide-slate-200 border-t border-slate-200 bg-slate-50 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
                                <div className="px-4 py-3">
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    Monthly Amount
                                  </div>
                                  <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                                    ₹{agr.monthlyAmount.toLocaleString('en-IN')}
                                    <span className="text-xs font-medium text-slate-500">
                                      {' '}
                                      / month
                                    </span>
                                  </div>
                                </div>

                                <div className="px-4 py-3">
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    Next Due (DD-MM-YYYY)
                                  </div>
                                  <div className="mt-1 font-mono text-lg font-bold text-blue-900 tabular-nums">
                                    {nextDueIso
                                      ? formatLedgerDdMmYyyy(nextDueIso)
                                      : 'Term Completed'}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {paidUpto
                                      ? `After Paid Upto ${formatLedgerDdMmYyyy(paidUpto)}`
                                      : 'Initial agreement cycle'}
                                  </div>
                                </div>

                                <div className="px-4 py-3">
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    As On Date Due ({formatLedgerDdMmYyyy(landlordAsOnDate)})
                                  </div>
                                  <div
                                    className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                                      asOnDue > 0 ? 'text-red-700' : 'text-emerald-700'
                                    }`}
                                  >
                                    ₹{asOnDue.toLocaleString('en-IN')}
                                  </div>
                                  <div className="text-[11px] text-slate-500 tabular-nums">
                                    {latestPayment
                                      ? trackedVariance < 0
                                        ? `Includes ₹${Math.abs(trackedVariance).toLocaleString('en-IN')} short bal.`
                                        : trackedVariance > 0
                                        ? `After ₹${trackedVariance.toLocaleString('en-IN')} advance credit`
                                        : `Based on last pay ${formatLedgerDdMmYyyy(latestPayment.paymentDate)}`
                                      : `As on ${formatLedgerDdMmYyyy(landlordAsOnDate)}`}{' '}
                                    {asOnDue === 0 ? '· Settled' : '· Payable'}
                                  </div>
                                </div>

                                <div className="flex flex-col justify-between gap-2 px-4 py-3">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                      Status
                                    </span>
                                    <span
                                      className={`text-xs font-bold uppercase tracking-wide ${
                                        active ? 'text-emerald-700' : 'text-red-600'
                                      }`}
                                    >
                                      {active ? 'Active Agreement' : 'Expired'}
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPayAgreementId(agr.id);
                                        setPayAmount(String(agr.monthlyAmount));
                                        setLastIssuedLandlordReceipt(null);
                                        setLandlordSubTab('receipts');
                                      }}
                                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-800 whitespace-nowrap"
                                    >
                                      <Receipt className="h-3.5 w-3.5 text-yellow-300" />
                                      Record Payment &amp; Receipt
                                    </button>

                                    {!active ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setSelectedLandlordId(agr.landlordId);
                                            setRenewingFromId(agr.id);
                                            setAgrFileNo(`${agr.fileNo}-R1`);
                                            setAgrStatus('Active');
                                            setAgrPaidUpto('');
                                            setRecordLastPayment('No');
                                            setLastPayAmount('');
                                            setLastPayRef('');
                                            setLastPayRemarks('');
                                            setAgrNotes(agr.importantNotes || '');
                                            setAgrBankAccName(agr.bankAccountName);
                                            setAgrBankName(agr.bankName);
                                            setAgrAccNo(agr.accountNumber);
                                            setAgrIfsc(agr.ifscCode);
                                            setAgrUpi(agr.upiId);
                                            setLandlordSubTab('add');
                                          }}
                                          className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700 whitespace-nowrap"
                                        >
                                          <RefreshCw className="h-3.5 w-3.5" />
                                          Renew Agreement
                                        </button>
                                        {!dateExpired && (
                                          <button
                                            type="button"
                                            onClick={async () => {
                                              await apiRequest(
                                                `/api/landlord-agreements/${agr.id}/status`,
                                                'PATCH',
                                                { status: 'Active' }
                                              );
                                              setNotice(
                                                `Agreement ${agr.fileNo} restored to Active status.`
                                              );
                                            }}
                                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                                          >
                                            Set Active
                                          </button>
                                        )}
                                      </>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          await apiRequest(
                                            `/api/landlord-agreements/${agr.id}/status`,
                                            'PATCH',
                                            { status: 'Expired' }
                                          );
                                          setNotice(
                                            `Agreement ${agr.fileNo} marked as Expired. Renewal option is now active.`
                                          );
                                        }}
                                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-red-400 hover:bg-red-50 hover:text-red-700 whitespace-nowrap"
                                      >
                                        Mark Expired
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Row 3: HISTORY (Agreement Renewal / Payment) + IMPORTANT NOTES */}
                              <div className="grid grid-cols-1 divide-y divide-slate-200 border-t border-slate-200 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
                                {/* HISTORY */}
                                <div className="p-3.5 space-y-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                                      History (Agreement Renewal / Payments ·{' '}
                                      {agrPayments.length} Receipt(s))
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedHistoryIds((prev) => ({
                                          ...prev,
                                          [agr.id]: !prev[agr.id],
                                        }))
                                      }
                                      className="text-[11px] font-semibold text-blue-700 hover:underline"
                                    >
                                      {historyOpen ? 'Collapse History' : 'View Full History'}
                                    </button>
                                  </div>

                                  <div className="space-y-1.5 text-xs">
                                    {parentAgr && (
                                      <div className="flex flex-wrap items-center justify-between gap-1 rounded border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px] text-amber-900">
                                        <span>
                                          <strong>Renewed From:</strong> {parentAgr.fileNo} (
                                          {formatLedgerDdMmYyyy(parentAgr.periodFrom)} →{' '}
                                          {formatLedgerDdMmYyyy(parentAgr.periodTo)})
                                        </span>
                                      </div>
                                    )}
                                    {childRenewals.map((cr) => (
                                      <div
                                        key={cr.id}
                                        className="flex flex-wrap items-center justify-between gap-1 rounded border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] text-blue-900"
                                      >
                                        <span>
                                          <strong>Renewed Into:</strong> {cr.fileNo} (
                                          {formatLedgerDdMmYyyy(cr.periodFrom)} →{' '}
                                          {formatLedgerDdMmYyyy(cr.periodTo)})
                                        </span>
                                      </div>
                                    ))}
                                    {agrPayments.length === 0 ? (
                                      <div className="text-[11px] text-slate-500">
                                        No payment receipts recorded under this agreement yet.
                                      </div>
                                    ) : (
                                      (historyOpen ? agrPayments : agrPayments.slice(0, 2)).map(
                                        (lp) => (
                                          <div
                                            key={lp.id}
                                            className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-[11px]"
                                          >
                                            <div className="min-w-0">
                                              <span className="font-mono font-bold text-blue-800">
                                                {lp.receiptNo}
                                              </span>
                                              <span className="text-slate-600">
                                                {' '}
                                                · {formatLedgerDdMmYyyy(lp.paymentDate)} ·{' '}
                                                {lp.periodCovered} · {lp.paymentMode}
                                              </span>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                              <span className="font-mono font-bold text-slate-900 tabular-nums">
                                                ₹{lp.amountPaid.toLocaleString('en-IN')}
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() => setPreviewLandlordReceipt(lp)}
                                                className="font-semibold text-blue-700 hover:underline"
                                              >
                                                View A4
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  exportLandlordPaymentReceiptPdf(
                                                    lp,
                                                    agr,
                                                    landlordMaster
                                                  )
                                                }
                                                className="font-semibold text-slate-700 hover:underline"
                                              >
                                                PDF
                                              </button>
                                            </div>
                                          </div>
                                        )
                                      )
                                    )}
                                  </div>
                                </div>

                                {/* IMPORTANT NOTES */}
                                <div className="p-3.5 space-y-2">
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                                    Important Notes
                                  </div>
                                  <div className="flex items-start gap-2">
                                    <input
                                      type="text"
                                      value={noteValue}
                                      onChange={(e) =>
                                        setNoteDrafts((prev) => ({
                                          ...prev,
                                          [agr.id]: e.target.value,
                                        }))
                                      }
                                      placeholder="Add landlord instructions, TDS terms, escalation notes..."
                                      className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await apiRequest(
                                          `/api/landlord-agreements/${agr.id}/details`,
                                          'PATCH',
                                          { importantNotes: noteValue }
                                        );
                                        setNotice(
                                          `Saved Important Notes for ${agr.fileNo}.`
                                        );
                                      }}
                                      className="rounded-lg border border-slate-300 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                                    >
                                      Save Note
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  );
                })
              )}
            </div>
          )}

          {/* SUB-TAB 2: ADD EXISTING LANDLORD AGREEMENT (AUTO-FROZEN) / RENEW */}
          {landlordSubTab === 'add' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (recordLastPayment === 'Yes') {
                  if (!lastPayPeriodFrom || !lastPayPeriodTo || lastPayPeriodFrom > lastPayPeriodTo) {
                    setNotice('Please select a valid Last Payment Period (From date must be on or before To date).');
                    return;
                  }
                  if (Number(lastPayAmount || 0) <= 0) {
                    setNotice('Please enter a Last Payment Amount greater than ₹0.');
                    return;
                  }
                }
                const primaryZone =
                  landlordSites[0]?.zone ||
                  db.inventory.find((s) => s.landlordId === selectedLandlordId)?.zone ||
                  'Guwahati';
                const effectivePaidUpto =
                  recordLastPayment === 'Yes'
                    ? lastPayPeriodTo
                    : agrPaidUpto || undefined;
                await apiRequest('/api/landlord-agreements', 'POST', {
                  landlordId: selectedLandlordId,
                  landlordName: selectedLandlord?.name || '',
                  siteIds: landlordSites.map((s) => s.id),
                  siteCodes: landlordSites.map((s) => s.code),
                  zone: primaryZone,
                  fileNo: agrFileNo,
                  periodFrom: agrFrom,
                  periodTo: agrTo,
                  agreementAmount: Number(agrAmount || 0),
                  monthlyAmount: monthlyAgrAmount,
                  paidUptoDate: effectivePaidUpto,
                  importantNotes: agrNotes.trim() || undefined,
                  status: agrStatus,
                  bankAccountName: agrBankAccName,
                  bankName: agrBankName,
                  accountNumber: agrAccNo,
                  ifscCode: agrIfsc,
                  upiId: agrUpi,
                  proofFileName: agrProofName || undefined,
                  proofDataUrl: agrProofUrl || undefined,
                  renewedFromId: renewingFromId || undefined,
                  ...(recordLastPayment === 'Yes'
                    ? {
                        lastPayment: {
                          paymentDate: lastPayDate,
                          periodFrom: lastPayPeriodFrom,
                          periodTo: lastPayPeriodTo,
                          periodCovered: `${formatLedgerDdMmYyyy(lastPayPeriodFrom)} to ${formatLedgerDdMmYyyy(lastPayPeriodTo)}`,
                          amountPaid: Number(lastPayAmount || 0),
                          paymentMode: lastPayMode,
                          referenceNo: lastPayRef.trim(),
                          remarks:
                            lastPayRemarks.trim() ||
                            `Last payment recorded (${lastPayMode}) against ${agrFileNo}`,
                        },
                      }
                    : {}),
                });
                const wasLastPayRecorded = recordLastPayment === 'Yes';
                const savedPaidUpto = lastPayPeriodTo;
                setAgrFileNo('');
                setAgrPaidUpto('');
                setAgrNotes('');
                setAgrStatus('Active');
                setRenewingFromId(null);
                setRecordLastPayment('No');
                setLastPayAmount('');
                setLastPayRef('');
                setLastPayRemarks('');
                setLandlordSubTab('list');
                setNotice(
                  wasLastPayRecorded
                    ? `Landlord agreement saved & auto-frozen with last payment recorded (Paid Upto ${formatLedgerDdMmYyyy(savedPaidUpto)}). Due amount calculated automatically.`
                    : 'Landlord agreement saved and auto-frozen against modification.'
                );
              }}
              className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    {renewingFromId
                      ? 'Renew Expired Landlord Agreement'
                      : 'Add Existing Landlord Agreement (Auto-Frozen)'}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Saved agreements are locked automatically against edits. Expired agreements can be renewed cleanly as a linked version.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRenewingFromId(null);
                    setLandlordSubTab('list');
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Back to Zone-Wise List
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Name of Landlord *
                  </label>
                  <select
                    value={selectedLandlordId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedLandlordId(nextId);
                      if (!renewingFromId) {
                        const nextLnd = db.masters.landlords.find((l) => l.id === nextId);
                        setAgrFileNo(nextLnd?.officeFileNo || '');
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    {db.masters.landlords.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name} ({l.contactNo})
                        {l.officeFileNo ? ` · File: ${l.officeFileNo}` : ''}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 font-mono text-[11px] text-slate-500">
                    Zone: {landlordSites[0]?.zone || 'Unassigned'} · Linked Sites:{' '}
                    {landlordSites.map((s) => s.code).join(', ') || 'None'}
                  </p>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Office File No *
                  </label>
                  <input
                    required
                    value={agrFileNo}
                    onChange={(e) => setAgrFileNo(e.target.value)}
                    placeholder="LND-FILE-0034"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Agreement Status
                  </label>
                  <select
                    value={agrStatus}
                    onChange={(e) =>
                      setAgrStatus(e.target.value === 'Expired' ? 'Expired' : 'Active')
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold"
                  >
                    <option value="Active">Active</option>
                    <option value="Expired">Expired (Historical / Closed)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Period From *
                  </label>
                  <input
                    type="date"
                    required
                    value={agrFrom}
                    onChange={(e) => setAgrFrom(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Period To *
                  </label>
                  <input
                    type="date"
                    required
                    value={agrTo}
                    onChange={(e) => setAgrTo(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Total Agreement Amount (INR) *
                  </label>
                  <input
                    type="number"
                    required
                    value={agrAmount}
                    onChange={(e) => setAgrAmount(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>

                <div className="flex items-end">
                  <div className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700 tabular-nums">
                    Auto Monthly Hoarding Site:{' '}
                    <strong className="text-slate-900">
                      ₹{monthlyAgrAmount.toLocaleString('en-IN')}/mo
                    </strong>{' '}
                    ({calcMonths(agrFrom, agrTo)} mos)
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4 space-y-3">
                <p className="text-xs font-semibold text-slate-800">
                  Bank Details &amp; Cancelled Cheque / Passbook / UPI
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    placeholder="Account Holder Name"
                    value={agrBankAccName}
                    onChange={(e) => setAgrBankAccName(e.target.value)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Bank & Branch"
                    value={agrBankName}
                    onChange={(e) => setAgrBankName(e.target.value)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Account No"
                    value={agrAccNo}
                    onChange={(e) => setAgrAccNo(e.target.value)}
                    className="rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                  <input
                    placeholder="IFSC Code"
                    value={agrIfsc}
                    onChange={(e) => setAgrIfsc(e.target.value)}
                    className="rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    placeholder="UPI ID (optional)"
                    value={agrUpi}
                    onChange={(e) => setAgrUpi(e.target.value)}
                    className="flex-1 min-w-[200px] rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50">
                    <Upload className="h-3.5 w-3.5" />
                    {agrProofName ? `Uploaded: ${agrProofName}` : 'Upload Cheque / Passbook'}
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setAgrProofName(f.name);
                        const r = new FileReader();
                        r.onload = () => setAgrProofUrl(String(r.result || ''));
                        r.readAsDataURL(f);
                      }}
                    />
                  </label>
                </div>

                {/* Record Last Payment Details: YES / NO */}
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide text-slate-900">
                        Record Last Payment Details
                      </p>
                      <p className="text-[11px] text-slate-500">
                        If Yes, enter the last paid period, amount, and cheque/cash details — Due Amount will calculate automatically based on this payment.
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
                      <button
                        type="button"
                        onClick={() => setRecordLastPayment('No')}
                        className={`rounded-md px-3.5 py-1.5 text-xs font-bold transition-colors ${
                          recordLastPayment === 'No'
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        No
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRecordLastPayment('Yes');
                          if (!lastPayAmount && monthlyAgrAmount > 0) {
                            const mos = calcMonthsInclusive(lastPayPeriodFrom, lastPayPeriodTo) || 1;
                            setLastPayAmount(String(monthlyAgrAmount * mos));
                          }
                        }}
                        className={`rounded-md px-3.5 py-1.5 text-xs font-bold transition-colors ${
                          recordLastPayment === 'Yes'
                            ? 'bg-blue-700 text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        Yes
                      </button>
                    </div>
                  </div>

                  {recordLastPayment === 'Yes' ? (
                    <div className="space-y-3 rounded-lg border border-blue-200 bg-white p-4">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-700">
                            Last Payment Date *
                          </label>
                          <input
                            type="date"
                            required
                            value={lastPayDate}
                            onChange={(e) => setLastPayDate(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-700">
                            Last Paid Period From *
                          </label>
                          <input
                            type="date"
                            required
                            value={lastPayPeriodFrom}
                            onChange={(e) => setLastPayPeriodFrom(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-700">
                            Last Paid Period To *
                          </label>
                          <input
                            type="date"
                            required
                            value={lastPayPeriodTo}
                            onChange={(e) => setLastPayPeriodTo(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                          />
                        </div>

                        <div>
                          <div className="mb-1 flex items-center justify-between gap-1">
                            <label className="text-xs font-medium text-slate-700">
                              Last Payment Amount (INR) *
                            </label>
                            {monthlyAgrAmount > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const mos =
                                    calcMonthsInclusive(lastPayPeriodFrom, lastPayPeriodTo) || 1;
                                  setLastPayAmount(String(monthlyAgrAmount * mos));
                                }}
                                className="text-[10px] font-semibold text-blue-700 hover:underline"
                              >
                                Fill ₹
                                {(
                                  monthlyAgrAmount *
                                  (calcMonthsInclusive(lastPayPeriodFrom, lastPayPeriodTo) || 1)
                                ).toLocaleString('en-IN')}
                              </button>
                            )}
                          </div>
                          <input
                            type="number"
                            min={1}
                            required
                            placeholder="e.g. 20000"
                            value={lastPayAmount}
                            onChange={(e) => setLastPayAmount(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs font-semibold text-slate-900"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-700">
                            Payment Mode *
                          </label>
                          <select
                            value={lastPayMode}
                            onChange={(e) =>
                              setLastPayMode(
                                e.target.value as
                                  | 'Cheque'
                                  | 'Cash'
                                  | 'NEFT'
                                  | 'RTGS'
                                  | 'IMPS'
                                  | 'UPI'
                              )
                            }
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold"
                          >
                            <option value="Cheque">Cheque</option>
                            <option value="Cash">Cash</option>
                            <option value="NEFT">NEFT</option>
                            <option value="RTGS">RTGS</option>
                            <option value="IMPS">IMPS</option>
                            <option value="UPI">UPI</option>
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-700">
                            {lastPayMode === 'Cheque'
                              ? 'Cheque No. & Bank Details *'
                              : lastPayMode === 'Cash'
                              ? 'Cash Voucher / Handed-By Details *'
                              : `${lastPayMode} UTR / Reference Details *`}
                          </label>
                          <input
                            required
                            placeholder={
                              lastPayMode === 'Cheque'
                                ? 'Chq #451029 · SBI Guwahati'
                                : lastPayMode === 'Cash'
                                ? 'Cash Voucher #CV-104 · Paid to Landlord'
                                : 'UTR / Transaction Reference No.'
                            }
                            value={lastPayRef}
                            onChange={(e) => setLastPayRef(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Last Payment Remarks (optional)
                        </label>
                        <input
                          placeholder="e.g. Paid via SBI Cheque less 10% TDS / Part payment..."
                          value={lastPayRemarks}
                          onChange={(e) => setLastPayRemarks(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                        />
                      </div>

                      {(() => {
                        const periodMos = calcMonthsInclusive(
                          lastPayPeriodFrom,
                          lastPayPeriodTo
                        );
                        const expectedForPeriod = periodMos * monthlyAgrAmount;
                        const enteredPaid = Number(lastPayAmount || 0);
                        const diff = enteredPaid - expectedForPeriod;
                        const nextDuePreview = lastPayPeriodTo
                          ? addDaysIso(lastPayPeriodTo, 1)
                          : '';
                        const previewEndIso =
                          landlordAsOnDate < agrTo ? landlordAsOnDate : agrTo;
                        const monthsFromPayStartToAsOn =
                          lastPayPeriodFrom && previewEndIso >= lastPayPeriodFrom
                            ? calcMonthsInclusive(lastPayPeriodFrom, previewEndIso)
                            : 0;
                        const previewAsOnDue = Math.max(
                          0,
                          monthsFromPayStartToAsOn * monthlyAgrAmount - enteredPaid
                        );
                        return (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-[11px] tabular-nums">
                            <div className="space-x-3 font-mono text-slate-800">
                              <span>
                                Paid Upto:{' '}
                                <strong>
                                  {lastPayPeriodTo
                                    ? formatLedgerDdMmYyyy(lastPayPeriodTo)
                                    : '—'}
                                </strong>
                              </span>
                              <span>
                                Next Due:{' '}
                                <strong>
                                  {nextDuePreview && nextDuePreview <= agrTo
                                    ? formatLedgerDdMmYyyy(nextDuePreview)
                                    : 'Term Completed'}
                                </strong>
                              </span>
                              {periodMos > 0 && enteredPaid > 0 && (
                                <span
                                  className={
                                    diff < 0
                                      ? 'font-semibold text-amber-700'
                                      : diff > 0
                                      ? 'font-semibold text-emerald-700'
                                      : 'font-semibold text-blue-800'
                                  }
                                >
                                  {diff === 0
                                    ? `Exact Match (${periodMos} mo)`
                                    : diff < 0
                                    ? `Short Paid: ₹${Math.abs(diff).toLocaleString('en-IN')} carried`
                                    : `Advance Credit: ₹${diff.toLocaleString('en-IN')}`}
                                </span>
                              )}
                            </div>
                            <div className="font-mono font-bold text-slate-900">
                              Calculated Due (As on {formatLedgerDdMmYyyy(landlordAsOnDate)}):{' '}
                              <span
                                className={
                                  previewAsOnDue > 0 ? 'text-red-700' : 'text-emerald-700'
                                }
                              >
                                ₹{previewAsOnDue.toLocaleString('en-IN')}
                              </span>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Paid Upto (Selection of Date — optional)
                        </label>
                        <input
                          type="date"
                          value={agrPaidUpto}
                          onChange={(e) => setAgrPaidUpto(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs"
                        />
                      </div>
                      <div className="flex items-end">
                        <div className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-500">
                          No last payment entered — due amount accrues from Agreement Period From ({formatLedgerDdMmYyyy(agrFrom)}) unless Paid Upto is set.
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Important Notes
                  </label>
                  <input
                    placeholder="TDS %, escalation terms, contact note..."
                    value={agrNotes}
                    onChange={(e) => setAgrNotes(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setRenewingFromId(null);
                    setRecordLastPayment('No');
                    setLandlordSubTab('list');
                  }}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Lock className="h-3.5 w-3.5" />
                  {renewingFromId
                    ? 'Save & Freeze Renewed Agreement'
                    : 'Save & Freeze Landlord Agreement'}
                </button>
              </div>
            </form>
          )}

          {/* SUB-TAB 3 (HIGHLIGHTED): RECORD PAYMENT & ISSUE LANDLORD MONEY RECEIPT */}
          {landlordSubTab === 'receipts' && (() => {
            const activeReceiptAgreement =
              db.landlordAgreements.find((a) => a.id === payAgreementId) ||
              db.landlordAgreements[0];
            const activeReceiptZone = activeReceiptAgreement
              ? getAgreementZone(activeReceiptAgreement)
              : '—';
            const activeReceiptDue = activeReceiptAgreement
              ? calcAmountDueEndOfMonth(activeReceiptAgreement)
              : 0;
            const rq = landlordReceiptSearch.trim().toLowerCase();
            const filteredPayments = db.landlordPayments.filter((lp) => {
              if (!rq) return true;
              return (
                lp.receiptNo.toLowerCase().includes(rq) ||
                lp.landlordName.toLowerCase().includes(rq) ||
                lp.siteCode.toLowerCase().includes(rq) ||
                (lp.zone || '').toLowerCase().includes(rq) ||
                (lp.referenceNo || '').toLowerCase().includes(rq)
              );
            });

            return (
              <div className="space-y-5">
                {/* Highlighted Issue Landlord Money Receipt Card */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const agr = activeReceiptAgreement;
                    if (!agr) return;
                    const zone = getAgreementZone(agr);
                    const bankDetails = [
                      agr.bankName ? `Bank: ${agr.bankName}` : '',
                      agr.accountNumber ? `A/C: ${agr.accountNumber}` : '',
                      agr.ifscCode ? `IFSC: ${agr.ifscCode}` : '',
                      agr.upiId ? `UPI: ${agr.upiId}` : '',
                    ]
                      .filter(Boolean)
                      .join(' | ');
                    const created = await apiRequest<LandlordPaymentRecord>(
                      '/api/landlord-payments',
                      'POST',
                      {
                        agreementId: agr.id,
                        landlordName: agr.landlordName,
                        siteCode: agr.siteCodes.join(', '),
                        zone,
                        fileNo: agr.fileNo,
                        paymentDate: payDate,
                        periodFrom: payPeriodFrom,
                        periodTo: payPeriodTo,
                        periodCovered: `${formatLedgerDdMmYyyy(payPeriodFrom)} to ${formatLedgerDdMmYyyy(payPeriodTo)}`,
                        amountPaid: Number(payAmount || 0),
                        paymentMode: payMode,
                        referenceNo: payRef,
                        bankDetails,
                        remarks: payRemarks.trim() || `Hoarding Site against ${agr.fileNo}`,
                      }
                    );
                    setPayRef('');
                    setPayRemarks('');
                    setLastIssuedLandlordReceipt(created);
                    setNotice(
                      `Landlord Money Receipt ${created.receiptNo} issued & ready for A4 PDF.`
                    );
                  }}
                  className="overflow-hidden rounded-xl border-2 border-blue-700 bg-white shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b-4 border-yellow-400 bg-blue-700 px-5 py-3 text-white">
                    <div className="flex items-center gap-2.5">
                      <Receipt className="h-5 w-5 text-yellow-300" />
                      <div>
                        <h2 className="font-display text-sm font-bold tracking-wide">
                          Record Payment &amp; Issue Landlord Money Receipt
                        </h2>
                        <p className="text-[11px] text-blue-100">
                          Select a landlord agreement, record hoarding site settlement, and generate an official BNAS A4 Landlord Receipt PDF
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLandlordSubTab('list')}
                      className="rounded-md border border-blue-400/50 bg-blue-800 px-3 py-1 text-xs font-medium text-white hover:bg-blue-900"
                    >
                      Back to Zone-Wise List
                    </button>
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                      <div className="lg:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Select Landlord Agreement *
                        </label>
                        <select
                          required
                          value={activeReceiptAgreement?.id || ''}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            setPayAgreementId(nextId);
                            const nextAgr = db.landlordAgreements.find(
                              (a) => a.id === nextId
                            );
                            if (nextAgr) setPayAmount(String(nextAgr.monthlyAmount));
                          }}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-900"
                        >
                          {db.landlordAgreements.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.fileNo} · {a.landlordName} · {getAgreementZone(a)} (
                              {isAgreementActive(a) ? 'Active' : 'Expired'}) · ₹
                              {a.monthlyAmount.toLocaleString('en-IN')}/mo
                            </option>
                          ))}
                        </select>
                      </div>

                      {activeReceiptAgreement && (
                        <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-[11px]">
                          <div className="flex items-center justify-between font-semibold text-blue-900">
                            <span>Zone: {activeReceiptZone}</span>
                            <span className="font-mono tabular-nums text-red-700">
                              Due: ₹{activeReceiptDue.toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="mt-1 font-mono text-slate-700 truncate">
                            Sites: {activeReceiptAgreement.siteCodes.join(', ') || '—'}
                          </div>
                          <div className="mt-0.5 text-slate-600 truncate">
                            Bank: {activeReceiptAgreement.bankName || '—'} · A/C{' '}
                            {activeReceiptAgreement.accountNumber || '—'}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Payment Date *
                        </label>
                        <input
                          type="date"
                          required
                          value={payDate}
                          onChange={(e) => setPayDate(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
                        />
                      </div>
                      <div className="sm:col-span-2 lg:col-span-2">
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Period (From — To) *
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="date"
                            required
                            aria-label="Period From"
                            value={payPeriodFrom}
                            onChange={(e) => setPayPeriodFrom(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 px-2 py-2 font-mono text-xs"
                          />
                          <input
                            type="date"
                            required
                            aria-label="Period To"
                            min={payPeriodFrom}
                            value={payPeriodTo}
                            onChange={(e) => setPayPeriodTo(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 px-2 py-2 font-mono text-xs"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Amount Paid (INR) *
                        </label>
                        <input
                          type="number"
                          required
                          placeholder="30000"
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Payment Mode
                        </label>
                        <select
                          value={payMode}
                          onChange={(e) => setPayMode(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                        >
                          <option value="NEFT">NEFT</option>
                          <option value="RTGS">RTGS</option>
                          <option value="IMPS">IMPS</option>
                          <option value="UPI">UPI</option>
                          <option value="Cheque">Cheque</option>
                          <option value="Cash">Cash</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          UTR / Cheque Ref *
                        </label>
                        <input
                          required
                          placeholder="SBIN2630..."
                          value={payRef}
                          onChange={(e) => setPayRef(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Remarks
                        </label>
                        <input
                          placeholder="Optional note..."
                          value={payRemarks}
                          onChange={(e) => setPayRemarks(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <span className="text-xs text-slate-500">
                        Receipt will be issued with BNAS-LR serial and ready in A4 PDF format.
                      </span>
                      <button
                        type="submit"
                        disabled={!activeReceiptAgreement}
                        className="inline-flex items-center gap-2 rounded-lg border border-yellow-400 bg-blue-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-800 disabled:opacity-50"
                      >
                        <Receipt className="h-4 w-4 text-yellow-300" />
                        Record Payment &amp; Issue Landlord Money Receipt
                      </button>
                    </div>
                  </div>
                </form>

                {/* Instant Confirmation Highlight After Issuance */}
                {lastIssuedLandlordReceipt && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-yellow-400 bg-yellow-50 px-4 py-3">
                    <div className="flex items-center gap-2.5 text-xs">
                      <CheckCircle2 className="h-4 w-4 text-blue-700 shrink-0" />
                      <div>
                        <span className="font-bold text-blue-900">
                          Issued Receipt {lastIssuedLandlordReceipt.receiptNo}
                        </span>
                        <span className="text-slate-700">
                          {' '}
                          · {lastIssuedLandlordReceipt.landlordName} · ₹
                          {lastIssuedLandlordReceipt.amountPaid.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewLandlordReceipt(lastIssuedLandlordReceipt)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View A4 Receipt
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const agr = db.landlordAgreements.find(
                            (a) => a.id === lastIssuedLandlordReceipt.agreementId
                          );
                          const lnd = agr
                            ? db.masters.landlords.find((l) => l.id === agr.landlordId)
                            : undefined;
                          exportLandlordPaymentReceiptPdf(
                            lastIssuedLandlordReceipt,
                            agr,
                            lnd
                          );
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download A4 PDF
                      </button>
                    </div>
                  </div>
                )}

                {/* Issued Landlord Money Receipts Register */}
                <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Issued Landlord Money Receipts ({filteredPayments.length})
                    </h3>
                    <div className="relative w-full sm:w-64">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={landlordReceiptSearch}
                        onChange={(e) => setLandlordReceiptSearch(e.target.value)}
                        placeholder="Search receipt no, landlord..."
                        className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs"
                      />
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-4 py-2.5">Receipt No &amp; Date</th>
                          <th className="px-4 py-2.5">Landlord &amp; Sites</th>
                          <th className="px-4 py-2.5">Period</th>
                          <th className="px-4 py-2.5">Mode &amp; Ref</th>
                          <th className="px-4 py-2.5 text-right">Amount Paid</th>
                          <th className="px-4 py-2.5 text-right">A4 Receipt</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredPayments.map((lp) => {
                          const agr = db.landlordAgreements.find(
                            (a) => a.id === lp.agreementId
                          );
                          const lnd = agr
                            ? db.masters.landlords.find((l) => l.id === agr.landlordId)
                            : db.masters.landlords.find(
                                (l) => l.name === lp.landlordName
                              );
                          const rowZone = lp.zone || (agr ? getAgreementZone(agr) : '');
                          return (
                            <tr key={lp.id} className="hover:bg-slate-50/70">
                              <td className="px-4 py-2.5 font-mono whitespace-nowrap">
                                <div className="font-bold text-blue-800">{lp.receiptNo}</div>
                                <div className="text-[11px] text-slate-500">
                                  {formatLedgerDdMmYyyy(lp.paymentDate)}
                                </div>
                              </td>
                              <td className="px-4 py-2.5">
                                <div className="font-semibold text-slate-900">
                                  {lp.landlordName}
                                </div>
                                <div className="font-mono text-[11px] text-slate-500">
                                  {rowZone ? `${rowZone} · ` : ''}
                                  {lp.siteCode}
                                </div>
                              </td>
                              <td className="px-4 py-2.5 font-medium text-slate-700">
                                {lp.periodCovered}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600">
                                <div className="font-semibold text-slate-800">
                                  {lp.paymentMode}
                                </div>
                                <div>{lp.referenceNo}</div>
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                                ₹{lp.amountPaid.toLocaleString('en-IN')}
                              </td>
                              <td className="px-4 py-2.5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setPreviewLandlordReceipt(lp)}
                                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                                  >
                                    <Eye className="h-3 w-3" />
                                    View A4
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      exportLandlordPaymentReceiptPdf(lp, agr, lnd)
                                    }
                                    className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100"
                                  >
                                    <FileText className="h-3 w-3" />
                                    A4 PDF
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* A4 Landlord Money Receipt Preview Modal (BNAS Logo Color Look) */}
          {previewLandlordReceipt && (() => {
            const pAgr = db.landlordAgreements.find(
              (a) => a.id === previewLandlordReceipt.agreementId
            );
            const pLnd = pAgr
              ? db.masters.landlords.find((l) => l.id === pAgr.landlordId)
              : db.masters.landlords.find(
                  (l) => l.name === previewLandlordReceipt.landlordName
                );
            const pZone =
              previewLandlordReceipt.zone ||
              (pAgr ? getAgreementZone(pAgr) : '—');
            const pFile = previewLandlordReceipt.fileNo || pAgr?.fileNo || '—';
            const pBank =
              previewLandlordReceipt.bankDetails ||
              (pAgr
                ? [
                    pAgr.bankName ? `Bank: ${pAgr.bankName}` : '',
                    pAgr.accountNumber ? `A/C: ${pAgr.accountNumber}` : '',
                    pAgr.ifscCode ? `IFSC: ${pAgr.ifscCode}` : '',
                    pAgr.upiId ? `UPI: ${pAgr.upiId}` : '',
                  ]
                    .filter(Boolean)
                    .join(' | ')
                : '');

            return (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4">
                <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-300 bg-slate-100 p-4 shadow-2xl">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
                      A4 Landlord Money Receipt — {previewLandlordReceipt.receiptNo}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          exportLandlordPaymentReceiptPdf(
                            previewLandlordReceipt,
                            pAgr,
                            pLnd
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download A4 PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewLandlordReceipt(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        Close
                      </button>
                    </div>
                  </div>

                  <div className="mx-auto rounded border-2 border-blue-700 bg-white p-6 shadow-md space-y-4">
                    <div className="border-b-4 border-yellow-400 bg-blue-700 p-4 text-white flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <img
                          src="/assets/aistudio/Screenshot__390__ce486e42.png"
                          alt="BNAS Total Outdoor Solutions"
                          className="h-12 w-auto rounded object-contain shadow-sm shrink-0"
                        />
                        <div>
                          <div className="font-display text-lg font-bold">
                            BNAS PRIVATE LIMITED
                          </div>
                          <div className="text-[11px] text-blue-100">
                            Total Outdoor Solutions · OOH Media, Hoardings &amp; Billboards
                          </div>
                        </div>
                      </div>
                      <div className="rounded border border-yellow-400 bg-blue-900 px-3 py-1.5 text-center">
                        <div className="text-xs font-bold tracking-wider text-white">
                          LANDLORD RECEIPT
                        </div>
                        <div className="text-[10px] text-yellow-300">
                          HOARDING SITE VOUCHER
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-blue-200 bg-blue-50 px-3 py-2 text-xs">
                      <div>
                        <span className="font-bold text-blue-800">
                          LANDLORD RECEIPT NO :{' '}
                        </span>
                        <span className="font-mono font-bold text-slate-900">
                          {previewLandlordReceipt.receiptNo}
                        </span>
                      </div>
                      <div>
                        <span className="font-bold text-blue-800">PAYMENT DATE : </span>
                        <span className="font-mono font-bold text-slate-900">
                          {formatLedgerDdMmYyyy(previewLandlordReceipt.paymentDate)}
                        </span>
                      </div>
                    </div>

                    <div className="rounded border border-yellow-400 bg-yellow-50 px-4 py-2.5 text-center">
                      <div className="text-sm font-bold text-blue-900">
                        Landlord Hoarding Site Payment Acknowledgement
                      </div>
                      <div className="text-[11px] italic text-blue-700">
                        Thank you for your valued property partnership with BNAS Private Limited.
                      </div>
                    </div>

                    <table className="w-full border-collapse border border-blue-200 text-xs">
                      <tbody>
                        <tr className="border-b border-blue-100">
                          <td className="w-2/5 bg-blue-50/70 px-3 py-2.5 font-bold text-blue-900 border-r border-blue-200">
                            PAID WITH THANKS TO LANDLORD
                          </td>
                          <td className="px-3 py-2.5 font-bold text-slate-900">
                            {previewLandlordReceipt.landlordName}
                            {pLnd?.contactNo && (
                              <div className="text-[11px] font-normal text-slate-500">
                                Ph: {pLnd.contactNo}
                                {pLnd.address ? ` · ${pLnd.address}` : ''}
                              </div>
                            )}
                          </td>
                        </tr>
                        <tr className="border-b border-blue-100">
                          <td className="bg-blue-50/70 px-3 py-2.5 font-bold text-blue-900 border-r border-blue-200">
                            AMOUNT PAID (INR)
                          </td>
                          <td className="bg-blue-50 px-3 py-2.5 font-mono font-bold text-blue-900">
                            ₹{previewLandlordReceipt.amountPaid.toLocaleString('en-IN')}.00
                            <div className="font-sans text-[11px] font-medium text-blue-700">
                              ({numberToIndianWords(previewLandlordReceipt.amountPaid)})
                            </div>
                          </td>
                        </tr>
                        <tr className="border-b border-blue-100">
                          <td className="bg-blue-50/70 px-3 py-2.5 font-bold text-blue-900 border-r border-blue-200">
                            AGREEMENT FILE NO &amp; ZONE
                          </td>
                          <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                            File: {pFile} · Zone: {pZone}
                          </td>
                        </tr>
                        <tr className="border-b border-blue-100">
                          <td className="bg-blue-50/70 px-3 py-2.5 font-bold text-blue-900 border-r border-blue-200">
                            LINKED SITE CODE(S)
                          </td>
                          <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                            {previewLandlordReceipt.siteCode || '—'}
                          </td>
                        </tr>
                        <tr className="border-b border-blue-100">
                          <td className="bg-blue-50/70 px-3 py-2.5 font-bold text-blue-900 border-r border-blue-200">
                            HOARDING SITE PERIOD COVERED
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-slate-900">
                            {previewLandlordReceipt.periodCovered}
                          </td>
                        </tr>
                        <tr className="border-b border-blue-100">
                          <td className="bg-blue-50/70 px-3 py-2.5 font-bold text-blue-900 border-r border-blue-200">
                            MODE OF PAYMENT
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-slate-900">
                            {previewLandlordReceipt.paymentMode.toUpperCase()}
                          </td>
                        </tr>
                        <tr className="border-b border-blue-100">
                          <td className="bg-blue-50/70 px-3 py-2.5 font-bold text-blue-900 border-r border-blue-200">
                            PAYMENT DETAILS
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-slate-800">
                            <div>
                              Ref / UTR / Cheque:{' '}
                              {previewLandlordReceipt.referenceNo || '—'}
                            </div>
                          </td>
                        </tr>
                        <tr className="border-b border-blue-100">
                          <td className="bg-blue-50/70 px-3 py-2.5 font-bold text-blue-900 border-r border-blue-200">
                            LANDLORD BANK DETAILS
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-slate-700">
                            {pBank || '—'}
                          </td>
                        </tr>
                        <tr>
                          <td className="bg-blue-50/70 px-3 py-2.5 font-bold text-blue-900 border-r border-blue-200">
                            RECEIPT NO &amp; REMARKS
                          </td>
                          <td className="px-3 py-2.5 font-mono font-bold text-slate-900">
                            {previewLandlordReceipt.receiptNo}
                            {previewLandlordReceipt.remarks && (
                              <div className="font-sans text-[11px] font-normal text-slate-500">
                                Remarks: {previewLandlordReceipt.remarks}
                              </div>
                            )}
                          </td>
                        </tr>
                      </tbody>
                    </table>

                    <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2.5 text-center">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-blue-700">
                        This is a computer-generated receipt and does not require any signature.
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-500">
                        Issued electronically by BNAS PRIVATE LIMITED · Accounts &amp; Finance Department
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* VIEW AUTO-FROZEN LANDLORD AGREEMENT MODAL */}
          {viewingAgreement && (() => {
            const vAgr =
              db.landlordAgreements.find((a) => a.id === viewingAgreement.id) ||
              viewingAgreement;
            const vLnd = db.masters.landlords.find(
              (l) => l.id === vAgr.landlordId
            );
            const vZone = getAgreementZone(vAgr);
            const vPaidUpto = getEffectivePaidUpto(vAgr);
            const vNextDue = getNextDueIso(vAgr);
            const vAsOnDue = calcAsOnDateDue(vAgr, landlordAsOnDate);
            const vActive = isAgreementActive(vAgr);
            const vPayments = db.landlordPayments
              .filter((p) => p.agreementId === vAgr.id)
              .sort((a, b) =>
                (b.periodTo || b.paymentDate || '').localeCompare(
                  a.periodTo || a.paymentDate || ''
                )
              );
            const isImageProof = Boolean(
              vAgr.proofDataUrl && vAgr.proofDataUrl.startsWith('data:image/')
            );

            return (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4">
                <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-300 bg-white shadow-2xl">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-5 py-3.5 text-white">
                    <div className="flex items-center gap-2.5">
                      <Lock className="h-4 w-4 text-yellow-400 shrink-0" />
                      <div>
                        <h3 className="font-display text-sm font-bold tracking-wide">
                          Auto-Frozen Agreement Dossier — {vAgr.fileNo}
                        </h3>
                        <p className="text-[11px] text-slate-300">
                          {vAgr.landlordName} · Zone: {vZone} · Status:{' '}
                          {vActive ? 'Active' : 'Expired'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setViewingAgreement(null);
                          openAdminModifyAgreement(vAgr);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-yellow-400 bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
                      >
                        <ShieldCheck className="h-3.5 w-3.5 text-yellow-300" />
                        Modify (Admin)
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewingAgreement(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                        Close
                      </button>
                    </div>
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Landlord &amp; Contact
                        </div>
                        <div className="mt-1 text-xs font-bold text-slate-900">
                          {vAgr.landlordName}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-600">
                          {vLnd?.contactNo || 'Contact not listed'}
                        </div>
                        {vLnd?.address && (
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {vLnd.address}
                          </div>
                        )}
                      </div>

                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Hoarding Sites &amp; Zone
                        </div>
                        <div className="mt-1 font-mono text-xs font-bold text-slate-900">
                          {vAgr.siteCodes.join(', ') || 'None Linked'}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-600">
                          Zone: {vZone} · File: {vAgr.fileNo}
                        </div>
                      </div>

                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Agreement Period
                        </div>
                        <div className="mt-1 font-mono text-xs font-bold text-slate-900 tabular-nums">
                          {formatLedgerDdMmYyyy(vAgr.periodFrom)} →{' '}
                          {formatLedgerDdMmYyyy(vAgr.periodTo)}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-600 tabular-nums">
                          {calcMonths(vAgr.periodFrom, vAgr.periodTo)} month(s) · Locked
                        </div>
                      </div>

                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Contract &amp; Monthly Amount
                        </div>
                        <div className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
                          ₹{vAgr.agreementAmount.toLocaleString('en-IN')}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-600 tabular-nums">
                          Monthly: ₹{vAgr.monthlyAmount.toLocaleString('en-IN')}/mo
                        </div>
                      </div>

                      <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-blue-900">
                          Paid Upto &amp; Next Due
                        </div>
                        <div className="mt-1 font-mono text-xs font-bold text-blue-900 tabular-nums">
                          {vPaidUpto
                            ? `Paid Upto: ${formatLedgerDdMmYyyy(vPaidUpto)}`
                            : 'Not yet paid'}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-700 tabular-nums">
                          Next Due:{' '}
                          {vNextDue ? formatLedgerDdMmYyyy(vNextDue) : 'Term Completed'}
                        </div>
                      </div>

                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Due As On {formatLedgerDdMmYyyy(landlordAsOnDate)}
                        </div>
                        <div
                          className={`mt-1 font-mono text-base font-bold tabular-nums ${
                            vAsOnDue > 0 ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          ₹{vAsOnDue.toLocaleString('en-IN')}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {vAsOnDue === 0 ? 'Settled' : 'Payable Balance'}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-200 p-3.5 space-y-2">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Landlord Bank Details &amp; Uploaded Cheque / Passbook
                      </div>
                      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                        <div>
                          <span className="text-slate-500">Account Holder:</span>{' '}
                          <strong className="text-slate-900">
                            {vAgr.bankAccountName || '—'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Bank &amp; Branch:</span>{' '}
                          <strong className="text-slate-900">
                            {vAgr.bankName || '—'}
                          </strong>
                        </div>
                        <div className="font-mono">
                          <span className="font-sans text-slate-500">A/C No:</span>{' '}
                          <strong>{vAgr.accountNumber || '—'}</strong>
                        </div>
                        <div className="font-mono">
                          <span className="font-sans text-slate-500">IFSC / UPI:</span>{' '}
                          <strong>
                            {vAgr.ifscCode || '—'}
                            {vAgr.upiId ? ` · ${vAgr.upiId}` : ''}
                          </strong>
                        </div>
                      </div>

                      {vAgr.proofFileName && (
                        <div className="mt-2 rounded border border-slate-200 bg-slate-50 p-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-mono font-semibold text-slate-700">
                              Uploaded Proof: {vAgr.proofFileName}
                            </span>
                            {vAgr.proofDataUrl && (
                              <a
                                href={sanitizeDownloadHref(vAgr.proofDataUrl)}
                                download={vAgr.proofFileName}
                                className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                              >
                                <Download className="h-3.5 w-3.5" />
                                Download Proof
                              </a>
                            )}
                          </div>
                          {isImageProof && vAgr.proofDataUrl && (
                            <img
                              src={sanitizeImageSrc(vAgr.proofDataUrl)}
                              alt={vAgr.proofFileName}
                              className="mt-2 max-h-48 rounded border border-slate-200 object-contain bg-white"
                            />
                          )}
                        </div>
                      )}
                    </div>

                    {vAgr.importantNotes && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-slate-800">
                        <strong className="uppercase text-[10px] tracking-wider text-amber-900 block mb-0.5">
                          Important Notes
                        </strong>
                        {vAgr.importantNotes}
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Recorded Payments ({vPayments.length})
                      </div>
                      {vPayments.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No payments recorded under this agreement yet.
                        </p>
                      ) : (
                        <div className="overflow-x-auto rounded-lg border border-slate-200">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                              <tr>
                                <th className="px-3 py-2">Receipt No</th>
                                <th className="px-3 py-2">Date</th>
                                <th className="px-3 py-2">Period</th>
                                <th className="px-3 py-2">Mode &amp; Ref</th>
                                <th className="px-3 py-2 text-right">Amount</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {vPayments.map((lp) => (
                                <tr key={lp.id}>
                                  <td className="px-3 py-2 font-mono font-bold text-blue-800">
                                    {lp.receiptNo}
                                  </td>
                                  <td className="px-3 py-2 font-mono text-slate-600">
                                    {formatLedgerDdMmYyyy(lp.paymentDate)}
                                  </td>
                                  <td className="px-3 py-2 text-slate-700">
                                    {lp.periodCovered}
                                  </td>
                                  <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                                    {lp.paymentMode}
                                    {lp.referenceNo ? ` · ${lp.referenceNo}` : ''}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 tabular-nums">
                                    ₹{lp.amountPaid.toLocaleString('en-IN')}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ADMIN MODIFY AUTO-FROZEN LANDLORD AGREEMENT MODAL */}
          {editingAgreement && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const computedMonthly = Math.round(
                    Number(editAmount || 0) / calcMonths(editFrom, editTo)
                  );
                  await apiRequest(
                    `/api/landlord-agreements/${editingAgreement.id}`,
                    'PUT',
                    {
                      fileNo: editFileNo,
                      status: editStatus,
                      periodFrom: editFrom,
                      periodTo: editTo,
                      agreementAmount: Number(editAmount || 0),
                      monthlyAmount: computedMonthly,
                      paidUptoDate: editPaidUpto,
                      bankAccountName: editBankAccName,
                      bankName: editBankName,
                      accountNumber: editAccNo,
                      ifscCode: editIfsc,
                      upiId: editUpi,
                      proofFileName: editProofName,
                      proofDataUrl: editProofUrl,
                      importantNotes: editNotes,
                    },
                    editAdminAuth
                  );
                  const savedFileNo = editFileNo;
                  setEditingAgreement(null);
                  setEditAdminAuth(undefined);
                  setNotice(
                    `Super Admin modified & re-froze agreement ${savedFileNo}.`
                  );
                }}
                className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-300 bg-white shadow-2xl"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-5 py-3.5 text-white">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-yellow-300" />
                    <div>
                      <h3 className="font-display text-sm font-bold">
                        Modify Auto-Frozen Agreement (Admin)
                      </h3>
                      <p className="text-[11px] text-slate-300">
                        {editingAgreement.landlordName} · Re-locks automatically after saving
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAgreement(null);
                      setEditAdminAuth(undefined);
                    }}
                    className="rounded-lg border border-slate-600 p-1.5 text-slate-300 hover:bg-slate-800"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Office File No *
                      </label>
                      <input
                        required
                        value={editFileNo}
                        onChange={(e) => setEditFileNo(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Agreement Status
                      </label>
                      <select
                        value={editStatus}
                        onChange={(e) =>
                          setEditStatus(
                            e.target.value === 'Expired' ? 'Expired' : 'Active'
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold"
                      >
                        <option value="Active">Active</option>
                        <option value="Expired">Expired</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Period From *
                      </label>
                      <input
                        type="date"
                        required
                        value={editFrom}
                        onChange={(e) => setEditFrom(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Period To *
                      </label>
                      <input
                        type="date"
                        required
                        value={editTo}
                        onChange={(e) => setEditTo(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Total Agreement Amount (INR) *
                      </label>
                      <input
                        type="number"
                        required
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                      />
                      <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                        Auto Monthly: ₹
                        {Math.round(
                          Number(editAmount || 0) / calcMonths(editFrom, editTo)
                        ).toLocaleString('en-IN')}
                        /mo ({calcMonths(editFrom, editTo)} mos)
                      </p>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Paid Upto Date (Admin Override)
                      </label>
                      <input
                        type="date"
                        value={editPaidUpto}
                        onChange={(e) => setEditPaidUpto(e.target.value)}
                        className="w-full rounded-lg border border-blue-300 bg-blue-50/40 px-3 py-2 font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div className="border-t border-slate-200 pt-3 space-y-2.5">
                    <p className="text-xs font-semibold text-slate-800">
                      Landlord Bank Details &amp; Proof
                    </p>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        placeholder="Account Holder Name"
                        value={editBankAccName}
                        onChange={(e) => setEditBankAccName(e.target.value)}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                      />
                      <input
                        placeholder="Bank & Branch"
                        value={editBankName}
                        onChange={(e) => setEditBankName(e.target.value)}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                      />
                      <input
                        placeholder="Account No"
                        value={editAccNo}
                        onChange={(e) => setEditAccNo(e.target.value)}
                        className="rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                      />
                      <input
                        placeholder="IFSC Code"
                        value={editIfsc}
                        onChange={(e) => setEditIfsc(e.target.value)}
                        className="rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        placeholder="UPI ID (optional)"
                        value={editUpi}
                        onChange={(e) => setEditUpi(e.target.value)}
                        className="flex-1 min-w-[180px] rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                      />
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50">
                        <Upload className="h-3.5 w-3.5" />
                        {editProofName ? `Proof: ${editProofName}` : 'Upload Cheque / Passbook'}
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            setEditProofName(f.name);
                            const r = new FileReader();
                            r.onload = () => setEditProofUrl(String(r.result || ''));
                            r.readAsDataURL(f);
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Important Notes
                    </label>
                    <input
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      placeholder="TDS %, escalation terms, contact note..."
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAgreement(null);
                      setEditAdminAuth(undefined);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    <Lock className="h-3.5 w-3.5 text-yellow-300" />
                    Save &amp; Re-Freeze Agreement
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* 7. Add Campaign Photo (4 stages × 7 photo options) */}
      {tab === 'campaign-photos' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setCpFormError(null);
              const missingDates = CAMPAIGN_PHOTO_FIELDS.filter(
                (pf) => !/^\d{4}-\d{2}-\d{2}$/.test(cpPhotoDates[pf.key] || '')
              );
              if (missingDates.length > 0) {
                setCpFormError(
                  `Individual Photo Date is required for all 7 photos. Missing: ${missingDates
                    .map((m) => m.label)
                    .join(', ')}.`
                );
                return;
              }
              const booking = db.bookings.find((b) => b.id === cpBookingId);
              const site = db.inventory.find((s) => s.id === cpSiteId);
              try {
                await apiRequest('/api/campaign-photos', 'POST', {
                  bookingId: booking?.id || '',
                  bookingNo: booking?.bookingNo || '',
                  siteId: site?.id || '',
                  siteCode: site?.code || '',
                  campaignName: booking?.campaignName || '',
                  stage: cpStage,
                  mountingDate: cpMountingDate,
                  remountReason:
                    cpStage === 'Remounting' ? cpRemountReason : undefined,
                  ...cpPhotos,
                  photoDates: cpPhotoDates,
                  uploadedBy: currentUser.name,
                });
                await refreshState();
                setCpPhotoDates({
                  gpsShortView: '',
                  gpsLongView: '',
                  paperDatedShortView: '',
                  paperDatedLongView: '',
                  viewAppsPhoto: '',
                  highResShortView: '',
                  highResLongView: '',
                });
                setCpPhotoDateFrozen({
                  gpsShortView: false,
                  gpsLongView: false,
                  paperDatedShortView: false,
                  paperDatedLongView: false,
                  viewAppsPhoto: false,
                  highResShortView: false,
                  highResLongView: false,
                });
                setCpPhotoDateAdminUnlocked({
                  gpsShortView: false,
                  gpsLongView: false,
                  paperDatedShortView: false,
                  paperDatedLongView: false,
                  viewAppsPhoto: false,
                  highResShortView: false,
                  highResLongView: false,
                });
                setNotice(
                  cpStage === 'First Mounting'
                    ? `Uploaded 7-view First Mounting photo set for ${site?.code} (${cpMountingDate}) with frozen individual photo dates and connected Mounting Date to Mounting Job.`
                    : `Uploaded 7-view ${cpStage} photo set for ${site?.code} with frozen individual photo dates.`
                );
              } catch (err) {
                setCpFormError(
                  err instanceof Error
                    ? err.message
                    : 'Failed to save campaign photo set.'
                );
              }
            }}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-slate-900">
              Upload Campaign Mounting & Monitoring Photos (7 Views per Stage)
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Booking / Campaign
                </label>
                <select
                  value={cpBookingId}
                  onChange={(e) => setCpBookingId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  {db.bookings
                    .filter((b) => b.status !== 'Cancelled')
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.bookingNo} — {b.campaignName}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Hoarding Site
                </label>
                <select
                  value={cpSiteId}
                  onChange={(e) => setCpSiteId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  {db.inventory.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.location}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Monitoring Stage
                </label>
                <select
                  value={cpStage}
                  onChange={(e) => setCpStage(e.target.value as CampaignPhotoStage)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="First Mounting">First Mounting</option>
                  <option value="Middle Monitoring">Middle Monitoring</option>
                  <option value="End Date Monitoring">End Date Monitoring</option>
                  <option value="Remounting">Remounting</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {cpStage === 'First Mounting'
                    ? 'First Mounting Date (Syncs to Branch Job)'
                    : 'Monitoring / Photo Date'}
                </label>
                <input
                  type="date"
                  required
                  value={cpMountingDate}
                  onChange={(e) => setCpMountingDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                />
              </div>
              {cpStage === 'Remounting' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Remounting Reason
                  </label>
                  <select
                    value={cpRemountReason}
                    onChange={(e) =>
                      setCpRemountReason(e.target.value as typeof cpRemountReason)
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    <option value="For Damage">For Damage</option>
                    <option value="For Creative Change">For Creative Change</option>
                    <option value="Others">Others</option>
                  </select>
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-700">
                  7 Campaign Photo Views — Individual Photo Date Required &amp; Auto-Frozen After Entry <span className="text-red-600">*</span>
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(cpMountingDate)) return;
                    const unfrozenKeys = CAMPAIGN_PHOTO_FIELDS.filter(
                      (pf) => !cpPhotoDateFrozen[pf.key]
                    );
                    if (unfrozenKeys.length === 0) {
                      setCpFormError(
                        'All 7 photo dates are already frozen. Use "Modify Admin" on a photo to unlock and edit its date.'
                      );
                      return;
                    }
                    setCpPhotoDates((prev) => {
                      const next = { ...prev };
                      for (const pf of unfrozenKeys) {
                        next[pf.key] = cpMountingDate;
                      }
                      return next;
                    });
                    setCpPhotoDateFrozen((prev) => {
                      const next = { ...prev };
                      for (const pf of unfrozenKeys) {
                        next[pf.key] = true;
                      }
                      return next;
                    });
                    setCpPhotoDateAdminUnlocked((prev) => {
                      const next = { ...prev };
                      for (const pf of unfrozenKeys) {
                        next[pf.key] = false;
                      }
                      return next;
                    });
                    setCpFormError(null);
                  }}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Apply Stage Date ({formatLedgerDdMmYyyy(cpMountingDate)}) &amp; Freeze Unfilled
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7">
                {CAMPAIGN_PHOTO_FIELDS.map((pf) => {
                  const dateVal = cpPhotoDates[pf.key];
                  const isFrozen = cpPhotoDateFrozen[pf.key] && Boolean(dateVal);
                  const isAdminUnlocked = cpPhotoDateAdminUnlocked[pf.key];
                  return (
                    <div
                      key={pf.key}
                      className="rounded-lg border border-slate-200 p-2 flex flex-col justify-between gap-1.5"
                    >
                      <div>
                        {resolveSiteImage(cpPhotos[pf.key]) ? (
                          <img
                            src={resolveSiteImage(cpPhotos[pf.key])}
                            alt={pf.label}
                            referrerPolicy="no-referrer"
                            className="h-20 w-full rounded object-cover border border-slate-200"
                          />
                        ) : (
                          <div className="flex h-20 w-full items-center justify-center rounded border border-dashed border-slate-300 bg-slate-50 text-[10px] font-medium text-slate-400">
                            No photo
                          </div>
                        )}
                        {isFrozen && (
                          <div className="mt-1 flex items-center justify-end gap-1">
                            <span
                              title="Photo Date Frozen — Admin required to modify"
                              className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800"
                            >
                              <Lock className="h-2.5 w-2.5 shrink-0" />
                              {formatLedgerDdMmYyyy(dateVal)}
                            </span>
                          </div>
                        )}
                        <div className="mt-1 flex items-center justify-between gap-1">
                          <p
                            className="text-[11px] font-medium text-slate-700 truncate"
                            title={pf.label}
                          >
                            {pf.label}
                          </p>
                          <label className="shrink-0 cursor-pointer text-[11px] font-semibold text-blue-700 hover:underline">
                            Upload
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                const r = new FileReader();
                                r.onload = () =>
                                  setCpPhotos((prev) => ({
                                    ...prev,
                                    [pf.key]: String(r.result || ''),
                                  }));
                                r.readAsDataURL(f);
                              }}
                            />
                          </label>
                        </div>
                      </div>
                      <div className="border-t border-slate-100 pt-1.5">
                        {isFrozen ? (
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-semibold text-emerald-700">
                              Frozen
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                requestSuperAdmin(() => {
                                  setCpFormError(null);
                                  setCpPhotoDateFrozen((prev) => ({
                                    ...prev,
                                    [pf.key]: false,
                                  }));
                                  setCpPhotoDateAdminUnlocked((prev) => ({
                                    ...prev,
                                    [pf.key]: true,
                                  }));
                                });
                              }}
                              className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 hover:bg-amber-100"
                            >
                              <ShieldCheck className="h-2.5 w-2.5 shrink-0" />
                              Modify Admin
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-1 text-left">
                            <label className="block text-[10px] font-semibold text-slate-600">
                              {isAdminUnlocked ? 'Admin Edit Date' : 'Photo Date'}{' '}
                              <span className="text-red-600">*</span>
                            </label>
                            <input
                              type="date"
                              required
                              aria-label={`${pf.label} Photo Date`}
                              value={dateVal}
                              onChange={(e) => {
                                const val = e.target.value;
                                setCpFormError(null);
                                setCpPhotoDates((prev) => ({
                                  ...prev,
                                  [pf.key]: val,
                                }));
                                if (
                                  !isAdminUnlocked &&
                                  /^(19|20)\d{2}-\d{2}-\d{2}$/.test(val)
                                ) {
                                  setCpPhotoDateFrozen((prev) => ({
                                    ...prev,
                                    [pf.key]: true,
                                  }));
                                }
                              }}
                              className="w-full rounded border border-slate-200 px-1.5 py-1 font-mono text-[11px] text-slate-800 focus:border-blue-500 focus:outline-none"
                            />
                            {isAdminUnlocked && (
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  disabled={!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(dateVal)}
                                  onClick={() => {
                                    if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(dateVal)) return;
                                    setCpPhotoDateFrozen((prev) => ({
                                      ...prev,
                                      [pf.key]: true,
                                    }));
                                    setCpPhotoDateAdminUnlocked((prev) => ({
                                      ...prev,
                                      [pf.key]: false,
                                    }));
                                  }}
                                  className="inline-flex items-center gap-1 rounded bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
                                >
                                  <Lock className="h-2.5 w-2.5" />
                                  Save &amp; Freeze
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {cpFormError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {cpFormError}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Camera className="h-3.5 w-3.5" />
                Save 7-Photo Campaign Proof Set
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Uploaded Campaign Proof Gallery
            </h3>
            {db.campaignPhotos.map((set) => (
              <div
                key={set.id}
                className="rounded-lg border border-slate-200 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between text-xs">
                  <span className="font-mono font-bold text-slate-900">
                    {set.siteCode} · {set.stage}
                    {set.remountReason ? ` (${set.remountReason})` : ''}
                    {(set.mountingDate || set.uploadedAt) && (
                      <span className="ml-2 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                        Date: {formatLedgerDdMmYyyy(set.mountingDate || set.uploadedAt.slice(0, 10))}
                      </span>
                    )}
                  </span>
                  <span className="text-slate-500">
                    {set.campaignName} · Uploaded by {set.uploadedBy}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                  {CAMPAIGN_PHOTO_FIELDS.map((pf) => {
                    const photoDate =
                      set.photoDates?.[pf.key] ||
                      set.mountingDate ||
                      set.uploadedAt.slice(0, 10);
                    return (
                      <div key={pf.key} className="space-y-1">
                        {resolveSiteImage(set[pf.key]) ? (
                          <img
                            src={resolveSiteImage(set[pf.key])}
                            alt={pf.label}
                            referrerPolicy="no-referrer"
                            className="h-20 w-full rounded object-cover border border-slate-200"
                          />
                        ) : (
                          <div className="flex h-20 w-full items-center justify-center rounded border border-dashed border-slate-300 bg-slate-50 text-[10px] font-medium text-slate-400">
                            No photo
                          </div>
                        )}
                        <div className="flex items-center justify-end">
                          <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                            <Lock className="h-2.5 w-2.5 shrink-0" />
                            {formatLedgerDdMmYyyy(photoDate)}
                          </span>
                        </div>
                        <p className="text-[10px] font-medium text-slate-600 truncate" title={pf.label}>
                          {pf.label}
                        </p>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              requestSuperAdmin((auth) => {
                                setAdminEditPhotoDateError(null);
                                setAdminEditPhotoDateModal({
                                  set,
                                  photoKey: pf.key,
                                  photoLabel: pf.label,
                                  nextDate: photoDate,
                                  adminAuth: auth,
                                });
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 hover:bg-amber-100"
                          >
                            <ShieldCheck className="h-2.5 w-2.5 shrink-0" />
                            Modify Admin
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Operations Department To-Do Tasks (Synced with Management) */}
      {tab === 'dept-tasks' && (
        <DepartmentTasksPanel department="Operations" onNotice={setNotice} />
      )}

      {/* Frozen Execution Branch View Dossier Modal */}
      {viewingBranchAssignJob && (() => {
        const vJob =
          db.mountingJobs.find((j) => j.id === viewingBranchAssignJob.id) ||
          viewingBranchAssignJob;
        const vBranch = getJobMountingBranch(vJob);
        const vPartIdx = MOUNTING_BRANCH_PARTS.indexOf(vBranch) + 1;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-300 bg-white shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-5 py-3.5 text-white">
                <div className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4 text-yellow-400 shrink-0" />
                  <div>
                    <h3 className="font-display text-sm font-bold tracking-wide">
                      Frozen Execution Branch Dossier — {vJob.siteCode}
                    </h3>
                    <p className="text-[11px] text-slate-300">
                      {vJob.bookingNo} · {vJob.clientName}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setViewingBranchAssignJob(null);
                      openSuperAdminModifyBranch(vJob);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-yellow-400 bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-yellow-300" />
                    Modify (Super Admin)
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewingBranchAssignJob(null)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                    Close
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-4 text-xs">
                <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-emerald-700 shrink-0" />
                    <div>
                      <div className="font-mono text-[10px] font-bold uppercase text-emerald-800">
                        Confirmed &amp; Auto-Frozen Execution Branch
                      </div>
                      <div className="text-sm font-bold text-emerald-950">
                        Part {vPartIdx} — {vBranch}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setViewingBranchAssignJob(null);
                      openBranchSubTab(vBranch);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                  >
                    Open in {MOUNTING_BRANCH_SHORT_LABEL[vBranch]} Tab →
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Hoarding Site &amp; Area
                    </div>
                    <div className="font-mono font-bold text-blue-800">{vJob.siteCode}</div>
                    <div className="font-medium text-slate-900">{vJob.siteLocation}</div>
                    <div className="font-mono text-slate-600">
                      {Number(vJob.totalSqFt || 0).toLocaleString('en-IN')} Sq Ft ·{' '}
                      {vJob.mountingOption || 'Mounting Execution'}
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Booking &amp; Campaign
                    </div>
                    <div className="font-mono font-bold text-slate-900">{vJob.bookingNo}</div>
                    <div className="font-semibold text-slate-900">{vJob.clientName}</div>
                    <div className="text-slate-600">{vJob.campaignName}</div>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Branch Confirmation Audit
                    </div>
                    <div className="font-semibold text-slate-900">
                      Confirmed By: {vJob.branchAssignedBy || vJob.confirmedBy || 'Operations'}
                    </div>
                    <div className="font-mono text-[11px] text-slate-600">
                      Confirmed At:{' '}
                      {formatIsoDateTime(vJob.branchAssignedAt || vJob.updatedAt) || '—'}
                    </div>
                    <div className="text-slate-600">
                      Scheduled Date: <span className="font-mono">{vJob.scheduledDate || '—'}</span>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {vBranch === GUWAHATI_HO_BRANCH
                        ? 'Mounting Job Status'
                        : 'Branch Dates & First Mounting Photo'}
                    </div>
                    {vBranch === GUWAHATI_HO_BRANCH ? (
                      <>
                        <div className="font-bold text-slate-900">
                          {vJob.status === 'Queued for Execution'
                            ? `Sent to Branch (${MOUNTING_BRANCH_SHORT_LABEL[vBranch]})`
                            : vJob.status}
                        </div>
                        <div className="text-slate-600">
                          Flex Status: <strong>{vJob.flexReceivedStatus}</strong>
                          {vJob.flexReceiptNo ? ` (${vJob.flexReceiptNo})` : ''}
                        </div>
                        <div className="text-slate-600">
                          Worker: <strong>{vJob.workerName || 'Not assigned yet'}</strong>
                          {vJob.poNumber ? ` · PO: ${vJob.poNumber}` : ''}
                        </div>
                      </>
                    ) : (() => {
                      const vPhoto = getFirstMountingPhotoForJob(vJob);
                      const vMountDate =
                        vPhoto?.mountingDate ||
                        (vPhoto?.uploadedAt ? vPhoto.uploadedAt.slice(0, 10) : undefined) ||
                        vJob.firstMountingDate;
                      return (
                        <>
                          <div className="text-slate-700">
                            Flex Despatched DATE:{' '}
                            <strong className="font-mono">
                              {vJob.flexDespatchDate
                                ? formatDateAndTime(vJob.flexDespatchDate, vJob.flexDespatchTime)
                                : 'Pending'}
                            </strong>
                          </div>
                          <div className="text-slate-700">
                            FLEX RECEIVED DATE:{' '}
                            <strong className="font-mono">
                              {vJob.flexReceivedDate
                                ? formatDateAndTime(vJob.flexReceivedDate, vJob.flexReceivedTime)
                                : 'Pending'}
                            </strong>
                          </div>
                          <div className="text-slate-700">
                            DATE OF MOUNTING (Campaign Photo First Mounting):{' '}
                            <strong className="font-mono text-emerald-800">
                              {vMountDate ? formatLedgerDdMmYyyy(vMountDate) : 'Awaiting Photo'}
                            </strong>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>

                {(vJob.branchAssignmentRemarks || vJob.marketingRemarks) && (
                  <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Remarks
                    </div>
                    {vJob.branchAssignmentRemarks && (
                      <div className="text-slate-800">
                        <strong>Branch Assignment:</strong> {vJob.branchAssignmentRemarks}
                      </div>
                    )}
                    {vJob.marketingRemarks && (
                      <div className="text-slate-600">
                        <strong>Execution / Marketing:</strong> {vJob.marketingRemarks}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Connected First Mounting Photo Preview Modal */}
      {viewingFirstMountingPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-slate-300 bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-5 py-3.5 text-white">
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-emerald-400 shrink-0" />
                <div>
                  <h3 className="font-display text-sm font-bold">
                    Connected First Mounting Proof — {viewingFirstMountingPhoto.siteCode}
                  </h3>
                  <p className="font-mono text-[11px] text-slate-300">
                    {viewingFirstMountingPhoto.bookingNo} · Mounting Date:{' '}
                    {formatLedgerDdMmYyyy(
                      viewingFirstMountingPhoto.mountingDate ||
                        viewingFirstMountingPhoto.uploadedAt.slice(0, 10)
                    )}{' '}
                    · By {viewingFirstMountingPhoto.uploadedBy}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingFirstMountingPhoto(null)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                <X className="h-3.5 w-3.5" />
                Close
              </button>
            </div>
            <div className="p-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {CAMPAIGN_PHOTO_FIELDS.map((pf) => {
                const photoDate =
                  viewingFirstMountingPhoto.photoDates?.[pf.key] ||
                  viewingFirstMountingPhoto.mountingDate ||
                  viewingFirstMountingPhoto.uploadedAt.slice(0, 10);
                return (
                  <div key={pf.key} className="space-y-1">
                    {resolveSiteImage(viewingFirstMountingPhoto[pf.key]) ? (
                      <img
                        src={resolveSiteImage(viewingFirstMountingPhoto[pf.key])}
                        alt={pf.label}
                        referrerPolicy="no-referrer"
                        className="h-28 w-full rounded-lg border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-28 w-full items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-[11px] font-medium text-slate-400">
                        No photo uploaded
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-[11px] font-medium text-slate-700 truncate">
                        {pf.label}
                      </p>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                        <Lock className="h-2.5 w-2.5 shrink-0" />
                        {formatLedgerDdMmYyyy(photoDate)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Admin Modify Frozen Campaign Photo Date Modal */}
      {adminEditPhotoDateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-300 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-5 py-3.5 text-white">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-yellow-400 shrink-0" />
                <div>
                  <h3 className="font-display text-sm font-bold">
                    Admin — Modify Frozen Photo Date
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    {adminEditPhotoDateModal.set.siteCode} · {adminEditPhotoDateModal.set.stage}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAdminEditPhotoDateModal(null)}
                className="rounded-lg border border-slate-600 bg-slate-800 p-1 text-slate-200 hover:bg-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!adminEditPhotoDateModal || adminEditPhotoDateBusy) return;
                if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(adminEditPhotoDateModal.nextDate)) {
                  setAdminEditPhotoDateError('Please enter a valid Photo Date (YYYY-MM-DD).');
                  return;
                }
                setAdminEditPhotoDateBusy(true);
                setAdminEditPhotoDateError(null);
                try {
                  await apiRequest(
                    `/api/campaign-photos/${adminEditPhotoDateModal.set.id}/photo-date`,
                    'PATCH',
                    {
                      photoKey: adminEditPhotoDateModal.photoKey,
                      photoDate: adminEditPhotoDateModal.nextDate,
                      actor: currentUser.name,
                    },
                    adminEditPhotoDateModal.adminAuth
                  );
                  await refreshState();
                  setNotice(
                    `Admin updated frozen photo date for ${adminEditPhotoDateModal.set.siteCode} (${adminEditPhotoDateModal.photoLabel}) to ${formatLedgerDdMmYyyy(adminEditPhotoDateModal.nextDate)}.`
                  );
                  setAdminEditPhotoDateModal(null);
                } catch (err) {
                  setAdminEditPhotoDateError(
                    err instanceof Error
                      ? err.message
                      : 'Failed to update frozen photo date.'
                  );
                } finally {
                  setAdminEditPhotoDateBusy(false);
                }
              }}
              className="p-5 space-y-4 text-xs"
            >
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 space-y-1">
                <p className="text-[11px] font-bold text-amber-900">
                  {adminEditPhotoDateModal.photoLabel}
                </p>
                <p className="font-mono text-[11px] text-amber-800">
                  Current Frozen Date:{' '}
                  {formatLedgerDdMmYyyy(
                    adminEditPhotoDateModal.set.photoDates?.[
                      adminEditPhotoDateModal.photoKey
                    ] ||
                      adminEditPhotoDateModal.set.mountingDate ||
                      adminEditPhotoDateModal.set.uploadedAt.slice(0, 10)
                  )}
                </p>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  New Photo Date <span className="text-red-600">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={adminEditPhotoDateModal.nextDate}
                  disabled={adminEditPhotoDateBusy}
                  onChange={(e) =>
                    setAdminEditPhotoDateModal((prev) =>
                      prev ? { ...prev, nextDate: e.target.value } : null
                    )
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
              {adminEditPhotoDateError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {adminEditPhotoDateError}
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={adminEditPhotoDateBusy}
                  onClick={() => setAdminEditPhotoDateModal(null)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adminEditPhotoDateBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <Lock className="h-3.5 w-3.5" />
                  {adminEditPhotoDateBusy ? 'Saving...' : 'Save & Re-Freeze Date'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Super Admin Modify / Unlock Frozen Execution Branch Modal */}
      {superAdminBranchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-300 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-5 py-3.5 text-white">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-yellow-400 shrink-0" />
                <div>
                  <h3 className="font-display text-sm font-bold">
                    Super Admin — Modify Frozen Execution Branch
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    {superAdminBranchModal.job.siteCode} · {superAdminBranchModal.job.bookingNo}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSuperAdminBranchModal(null)}
                className="rounded border border-slate-700 bg-slate-800 p-1 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const target = superAdminBranchModal;
                if (!target || superAdminBranchBusy) return;
                requestSuperAdmin(async (auth) => {
                  setSuperAdminBranchError(null);
                  setSuperAdminBranchBusy(true);
                  try {
                    await apiRequest(
                      `/api/operations/mounting-jobs/${target.job.id}`,
                      'PATCH',
                      {
                        mountingBranch: target.nextBranch,
                        scheduledDate: target.scheduledDate,
                        branchAssignmentRemarks: target.remarks,
                        actor: currentUser.name,
                      },
                      auth
                    );
                    await refreshState();
                    const nextIdx = MOUNTING_BRANCH_PARTS.indexOf(target.nextBranch) + 1;
                    setSuperAdminBranchModal(null);
                    setNotice(
                      `Super Admin updated frozen branch for ${target.job.siteCode} (${target.job.bookingNo}) to Part ${nextIdx} — ${target.nextBranch}.`
                    );
                  } catch (err) {
                    setSuperAdminBranchError(
                      err instanceof Error
                        ? err.message
                        : 'Failed to update frozen execution branch.'
                    );
                  } finally {
                    setSuperAdminBranchBusy(false);
                  }
                });
              }}
              className="p-5 space-y-4 text-xs"
            >
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 space-y-1">
                <div className="font-mono text-[10px] font-bold uppercase text-amber-900">
                  Currently Frozen Branch
                </div>
                <div className="font-bold text-slate-900">
                  {superAdminBranchModal.job.siteLocation} — {superAdminBranchModal.job.clientName}
                </div>
                <div className="font-mono text-[11px] font-semibold text-emerald-800">
                  Part {MOUNTING_BRANCH_PARTS.indexOf(getJobMountingBranch(superAdminBranchModal.job)) + 1} —{' '}
                  {getJobMountingBranch(superAdminBranchModal.job)}
                </div>
              </div>

              {superAdminBranchError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                  {superAdminBranchError}
                </div>
              )}

              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Re-Assign Execution Branch (4 Parts) *
                </label>
                <select
                  value={superAdminBranchModal.nextBranch}
                  disabled={superAdminBranchBusy}
                  onChange={(e) =>
                    setSuperAdminBranchModal((prev) =>
                      prev
                        ? { ...prev, nextBranch: e.target.value as MountingBranchPart }
                        : null
                    )
                  }
                  className="w-full rounded-lg border border-blue-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 disabled:bg-slate-100"
                >
                  {MOUNTING_BRANCH_PARTS.map((bPart, idx) => (
                    <option key={bPart} value={bPart}>
                      Part {idx + 1} — {MOUNTING_BRANCH_SHORT_LABEL[bPart]} ({bPart})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Scheduled Mounting Date
                  </label>
                  <input
                    type="date"
                    value={superAdminBranchModal.scheduledDate}
                    disabled={superAdminBranchBusy}
                    onChange={(e) =>
                      setSuperAdminBranchModal((prev) =>
                        prev ? { ...prev, scheduledDate: e.target.value } : null
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Super Admin Modification Remarks
                  </label>
                  <input
                    type="text"
                    value={superAdminBranchModal.remarks}
                    disabled={superAdminBranchBusy}
                    onChange={(e) =>
                      setSuperAdminBranchModal((prev) =>
                        prev ? { ...prev, remarks: e.target.value } : null
                      )
                    }
                    placeholder="Reason for changing or unlocking branch..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  disabled={superAdminBranchBusy}
                  onClick={() => {
                    const target = superAdminBranchModal;
                    if (!target || superAdminBranchBusy) return;
                    requestSuperAdmin(async (auth) => {
                      setSuperAdminBranchError(null);
                      setSuperAdminBranchBusy(true);
                      try {
                        await apiRequest(
                          `/api/operations/mounting-jobs/${target.job.id}/unassign-branch`,
                          'POST',
                          {
                            actor: currentUser.name,
                            remarks: target.remarks,
                          },
                          auth
                        );
                        await refreshState();
                        setSuperAdminBranchModal(null);
                        setNotice(
                          `Super Admin unlocked & unassigned branch for ${target.job.siteCode} (${target.job.bookingNo}). Returned to Assign Mounting Job for fresh branch confirmation.`
                        );
                      } catch (err) {
                        setSuperAdminBranchError(
                          err instanceof Error
                            ? err.message
                            : 'Failed to unlock & unassign branch.'
                        );
                      } finally {
                        setSuperAdminBranchBusy(false);
                      }
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950 hover:bg-amber-100 disabled:opacity-60"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Unlock &amp; Unassign Branch
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={superAdminBranchBusy}
                    onClick={() => setSuperAdminBranchModal(null)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={superAdminBranchBusy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-yellow-300" />
                    {superAdminBranchBusy ? 'Saving...' : 'Save & Re-Freeze Branch'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View & Modify Work Order (A4 Preview + Optional Client/Campaign Print) Modal */}
      {activeWorkOrderModal &&
        (() => {
          const modalPo = db.purchaseOrders.find(
            (p) => p.id === activeWorkOrderModal.poId
          );
          if (!modalPo) return null;
          const guwahatiConfirmedJobs = db.mountingJobs.filter(
            (j) =>
              j.mountingBranch === GUWAHATI_HO_BRANCH &&
              Boolean(j.branchAssignedBy || j.branchAssignedAt)
          );
          return (
            <WorkOrderModal
              po={modalPo}
              initialMode={activeWorkOrderModal.mode}
              workers={db.masters.workers}
              guwahatiJobs={guwahatiConfirmedJobs}
              inventory={db.inventory}
              actorName={currentUser.name}
              adminAuth={activeWorkOrderModal.adminAuth || superAdminAuth}
              onRequestAdminModify={requestSuperAdmin}
              onClose={() => setActiveWorkOrderModal(null)}
              onSaved={async (updated) => {
                await refreshState();
                setNotice(`Work Order ${updated.poNumber} updated successfully.`);
              }}
              apiRequest={apiRequest}
            />
          );
        })()}
    </div>
  );
};
