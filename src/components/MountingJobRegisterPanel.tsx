import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import {
  BookingLineItem,
  BookingRecord,
  InventorySite,
  MountingBranchPart,
  MountingExecutionJob,
} from '../types';
import {
  exportMountingJobRegister,
  MountingRegisterExportBranchRow,
  MountingRegisterExportClientRow,
} from '../utils/exporters';
import { getOwnershipTheme } from '../utils/ownershipColors';

const BRANCH_LIST: MountingBranchPart[] = [
  'Sent to Silchar Branch FOR MOUNTING',
  'Sent to Meghalaya Branch FOR MOUNTING',
  'Sent to Tripura Branch FOR MOUNTING',
  'Sent to Guwahati HO FOR MOUNTING',
];

const BRANCH_SHORT: Record<MountingBranchPart, string> = {
  'Sent to Silchar Branch FOR MOUNTING': 'Silchar Branch',
  'Sent to Meghalaya Branch FOR MOUNTING': 'Meghalaya Branch',
  'Sent to Tripura Branch FOR MOUNTING': 'Tripura Branch',
  'Sent to Guwahati HO FOR MOUNTING': 'Guwahati HO',
};

interface ClientDirectRow {
  rowKey: string;
  job?: MountingExecutionJob;
  booking?: BookingRecord;
  lineItem?: BookingLineItem;
  site?: InventorySite;
  bookingNo: string;
  siteId: string;
  siteCode: string;
  siteLocation: string;
  zone: string;
  state: string;
  totalSqFt: number;
  clientName: string;
  campaignName: string;
  periodLabel: string;
  firstMountingDate: string;
  status: MountingExecutionJob['status'];
  remarks: string;
  inferredBranch: MountingBranchPart;
}

interface BranchRegisterRow {
  job: MountingExecutionJob;
  site?: InventorySite;
  branch: MountingBranchPart;
  branchLabel: string;
  zone: string;
  state: string;
}

interface MountingJobRegisterPanelProps {
  inventory: InventorySite[];
  bookings: BookingRecord[];
  mountingJobs: MountingExecutionJob[];
  currentUserName: string;
  apiRequest: <T = unknown>(
    url: string,
    method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    body?: unknown
  ) => Promise<T>;
  onOpenBranchTab: (branch: MountingBranchPart) => void;
  onNotice: (message: string) => void;
}

function inferBranch(
  site?: InventorySite,
  siteCode = '',
  siteLocation = ''
): MountingBranchPart {
  const hay = [
    site?.state || '',
    site?.zone || '',
    site?.location || '',
    siteCode,
    siteLocation,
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
  if (hay.includes('tripura') || hay.includes('agartala') || hay.includes('agt')) {
    return 'Sent to Tripura Branch FOR MOUNTING';
  }
  return 'Sent to Guwahati HO FOR MOUNTING';
}

export const MountingJobRegisterPanel: React.FC<MountingJobRegisterPanelProps> = ({
  inventory,
  bookings,
  mountingJobs,
  currentUserName,
  apiRequest,
  onOpenBranchTab,
  onNotice,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [partView, setPartView] = useState<'all' | 'client' | 'branch'>('all');
  const [branchFilter, setBranchFilter] = useState<'ALL' | MountingBranchPart>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | MountingExecutionJob['status']>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick-add Client Direct Mounting form state
  const [showAddClientForm, setShowAddClientForm] = useState(false);
  const [addClientBookingId, setAddClientBookingId] = useState('');
  const [addClientSiteId, setAddClientSiteId] = useState('');
  const [addClientDate, setAddClientDate] = useState(todayIso);
  const [addClientStatus, setAddClientStatus] =
    useState<MountingExecutionJob['status']>('Mounted');
  const [addClientRemarks, setAddClientRemarks] = useState('');
  const [savingRowKey, setSavingRowKey] = useState<string | null>(null);
  const [clientDateDrafts, setClientDateDrafts] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const siteByIdOrCode = useMemo(() => {
    const byId = new Map<string, InventorySite>();
    const byCode = new Map<string, InventorySite>();
    inventory.forEach((s) => {
      byId.set(s.id, s);
      byCode.set(s.code, s);
    });
    return { byId, byCode };
  }, [inventory]);

  const activeBookings = useMemo(
    () => bookings.filter((b) => b.status !== 'Draft' && b.status !== 'Cancelled'),
    [bookings]
  );

  // PART 1: Mounting Done by Client Directly (merges MountingJobs + Booking line items with 'Mounting by Client')
  const part1AllRows = useMemo<ClientDirectRow[]>(() => {
    const rows: ClientDirectRow[] = [];
    const seenKeys = new Set<string>();

    // 1. Existing MountingExecutionJobs marked as Mounting by Client
    mountingJobs
      .filter((j) => j.mountingOption === 'Mounting by Client')
      .forEach((j) => {
        const site =
          siteByIdOrCode.byId.get(j.siteId) ||
          siteByIdOrCode.byCode.get(j.siteCode);
        const booking = bookings.find((b) => b.id === j.bookingId);
        const lineItem = booking?.lineItems.find(
          (li) => li.id === j.lineItemId || li.siteId === j.siteId
        );
        const dedupKey = `${j.bookingId}::${j.lineItemId || j.siteId}`;
        seenKeys.add(dedupKey);
        rows.push({
          rowKey: `job-${j.id}`,
          job: j,
          booking,
          lineItem,
          site,
          bookingNo: j.bookingNo || booking?.bookingNo || 'Direct Entry',
          siteId: j.siteId,
          siteCode: j.siteCode,
          siteLocation: j.siteLocation || site?.location || '',
          zone: site?.zone || 'Unassigned',
          state: site?.state || 'Unassigned',
          totalSqFt: j.totalSqFt || site?.totalSqFt || 0,
          clientName: j.clientName || booking?.clientName || 'Client Direct',
          campaignName: j.campaignName || booking?.campaignName || '—',
          periodLabel:
            lineItem?.periodFrom && lineItem?.periodTo
              ? `${lineItem.periodFrom} to ${lineItem.periodTo}`
              : j.scheduledDate || '—',
          firstMountingDate: j.firstMountingDate || '',
          status: j.status,
          remarks: j.marketingRemarks || '',
          inferredBranch:
            j.mountingBranch && BRANCH_LIST.includes(j.mountingBranch)
              ? j.mountingBranch
              : inferBranch(site, j.siteCode, j.siteLocation),
        });
      });

    // 2. Confirmed / Active booking line items marked 'Mounting by Client' not yet in mountingJobs
    activeBookings.forEach((b) => {
      b.lineItems
        .filter((li) => li.mountingOption === 'Mounting by Client')
        .forEach((li) => {
          const dedupKey = `${b.id}::${li.id}`;
          const altKey = `${b.id}::${li.siteId}`;
          if (seenKeys.has(dedupKey) || seenKeys.has(altKey)) return;
          seenKeys.add(dedupKey);
          const site =
            siteByIdOrCode.byId.get(li.siteId) ||
            siteByIdOrCode.byCode.get(li.siteCode);
          rows.push({
            rowKey: `bk-${b.id}-${li.id}`,
            booking: b,
            lineItem: li,
            site,
            bookingNo: b.bookingNo,
            siteId: li.siteId,
            siteCode: li.siteCode,
            siteLocation: li.siteLocation || site?.location || '',
            zone: site?.zone || 'Unassigned',
            state: site?.state || 'Unassigned',
            totalSqFt: li.totalSqFt || site?.totalSqFt || 0,
            clientName: b.clientName,
            campaignName: b.campaignName,
            periodLabel:
              li.periodFrom && li.periodTo
                ? `${li.periodFrom} to ${li.periodTo}`
                : '—',
            firstMountingDate: '',
            status:
              li.mountingStatus === 'Completed'
                ? 'Mounted'
                : 'Queued for Execution',
            remarks: b.remarks || '',
            inferredBranch: inferBranch(site, li.siteCode, li.siteLocation),
          });
        });
    });

    return rows;
  }, [mountingJobs, bookings, activeBookings, siteByIdOrCode]);

  // PART 2: Mounting Done by Branch (Silchar, Meghalaya, Tripura, Guwahati HO)
  const part2AllRows = useMemo<BranchRegisterRow[]>(() => {
    return mountingJobs
      .filter(
        (j) =>
          j.mountingOption !== 'Mounting by Client' &&
          j.mountingOption !== 'Mounting Not Applicable'
      )
      .map((j) => {
        const site =
          siteByIdOrCode.byId.get(j.siteId) ||
          siteByIdOrCode.byCode.get(j.siteCode);
        const branch: MountingBranchPart =
          j.mountingBranch && BRANCH_LIST.includes(j.mountingBranch)
            ? j.mountingBranch
            : inferBranch(site, j.siteCode, j.siteLocation);
        return {
          job: j,
          site,
          branch,
          branchLabel: BRANCH_SHORT[branch],
          zone: site?.zone || 'Unassigned',
          state: site?.state || 'Unassigned',
        };
      });
  }, [mountingJobs, siteByIdOrCode]);

  // Search & Status Filtering
  const q = searchQuery.trim().toLowerCase();

  const filteredPart1 = useMemo(() => {
    return part1AllRows.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.bookingNo.toLowerCase().includes(q) ||
        r.siteCode.toLowerCase().includes(q) ||
        r.siteLocation.toLowerCase().includes(q) ||
        r.zone.toLowerCase().includes(q) ||
        r.state.toLowerCase().includes(q) ||
        r.clientName.toLowerCase().includes(q) ||
        r.campaignName.toLowerCase().includes(q) ||
        r.remarks.toLowerCase().includes(q)
      );
    });
  }, [part1AllRows, statusFilter, q]);

  const filteredPart2Base = useMemo(() => {
    return part2AllRows.filter((r) => {
      if (statusFilter !== 'ALL' && r.job.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.branchLabel.toLowerCase().includes(q) ||
        r.job.bookingNo.toLowerCase().includes(q) ||
        r.job.siteCode.toLowerCase().includes(q) ||
        r.job.siteLocation.toLowerCase().includes(q) ||
        r.zone.toLowerCase().includes(q) ||
        r.state.toLowerCase().includes(q) ||
        r.job.clientName.toLowerCase().includes(q) ||
        r.job.campaignName.toLowerCase().includes(q) ||
        (r.job.workerName || '').toLowerCase().includes(q) ||
        (r.job.poNumber || '').toLowerCase().includes(q)
      );
    });
  }, [part2AllRows, statusFilter, q]);

  const branchCards = useMemo(() => {
    return BRANCH_LIST.map((branch) => {
      const rows = filteredPart2Base.filter((r) => r.branch === branch);
      return {
        branch,
        label: BRANCH_SHORT[branch],
        count: rows.length,
        mountedCount: rows.filter((r) => r.job.status === 'Mounted').length,
        totalSqFt: rows.reduce((s, r) => s + (r.job.totalSqFt || 0), 0),
        totalAmount: rows.reduce((s, r) => s + (r.job.jobAmount || 0), 0),
        rows,
      };
    });
  }, [filteredPart2Base]);

  const filteredPart2 = useMemo(
    () =>
      branchFilter === 'ALL'
        ? filteredPart2Base
        : filteredPart2Base.filter((r) => r.branch === branchFilter),
    [filteredPart2Base, branchFilter]
  );

  const visibleBranchGroups = useMemo(() => {
    if (branchFilter !== 'ALL') {
      const card = branchCards.find((c) => c.branch === branchFilter);
      return card ? [card] : [];
    }
    return branchCards.filter((c) => c.rows.length > 0);
  }, [branchCards, branchFilter]);

  const totals = useMemo(() => {
    const p1SqFt = filteredPart1.reduce((s, r) => s + r.totalSqFt, 0);
    const p2SqFt = filteredPart2.reduce((s, r) => s + (r.job.totalSqFt || 0), 0);
    const p1Mounted = filteredPart1.filter((r) => r.status === 'Mounted').length;
    const p2Mounted = filteredPart2.filter(
      (r) => r.job.status === 'Mounted'
    ).length;
    const p2Amount = filteredPart2.reduce(
      (s, r) => s + (r.job.jobAmount || 0),
      0
    );
    return {
      totalCount: filteredPart1.length + filteredPart2.length,
      totalSqFt: p1SqFt + p2SqFt,
      p1Count: filteredPart1.length,
      p1SqFt,
      p1Mounted,
      p2Count: filteredPart2.length,
      p2SqFt,
      p2Mounted,
      p2Amount,
    };
  }, [filteredPart1, filteredPart2]);

  // Quick update / mark mounted for Part 1 (Client Direct)
  const handleUpdateClientDirectRow = async (
    row: ClientDirectRow,
    nextStatus: MountingExecutionJob['status'],
    mountingDateValue?: string
  ) => {
    setErrorMsg(null);
    setSavingRowKey(row.rowKey);
    const resolvedDate =
      mountingDateValue !== undefined
        ? mountingDateValue
        : clientDateDrafts[row.rowKey] ?? row.firstMountingDate ?? todayIso;
    try {
      if (row.job) {
        await apiRequest(`/api/operations/mounting-jobs/${row.job.id}`, 'PATCH', {
          mountingBranch: row.inferredBranch,
          status: nextStatus,
          firstMountingDate:
            nextStatus === 'Mounted'
              ? resolvedDate || todayIso
              : resolvedDate || row.firstMountingDate || '',
          actor: currentUserName,
        });
      } else {
        await apiRequest('/api/operations/mounting-jobs', 'POST', {
          bookingId: row.booking?.id,
          lineItemId: row.lineItem?.id,
          siteId: row.siteId,
          siteCode: row.siteCode,
          siteLocation: row.siteLocation,
          clientName: row.clientName,
          campaignName: row.campaignName,
          totalSqFt: row.totalSqFt,
          mountingOption: 'Mounting by Client',
          mountingBranch: row.inferredBranch,
          scheduledDate: resolvedDate || todayIso,
          firstMountingDate: nextStatus === 'Mounted' ? resolvedDate || todayIso : '',
          status: nextStatus,
          marketingRemarks: row.remarks || 'Mounted directly by client',
          actor: currentUserName,
        });
      }
      onNotice(
        `Part 1 (Client Direct) updated for ${row.siteCode} (${nextStatus}).`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to update client mounting entry.'
      );
    } finally {
      setSavingRowKey(null);
    }
  };

  // Manual Log Client Direct Mounting entry
  const handleAddClientDirectEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const selectedBooking = activeBookings.find((b) => b.id === addClientBookingId);
    const selectedLine = selectedBooking?.lineItems.find(
      (li) => li.siteId === addClientSiteId
    );
    const selectedSite = siteByIdOrCode.byId.get(addClientSiteId);
    if (!selectedSite && !selectedLine) {
      setErrorMsg('Please select a hoarding site.');
      return;
    }

    setSavingRowKey('new-client-direct');
    try {
      const targetSiteCode = selectedLine?.siteCode || selectedSite?.code || '';
      const targetLocation =
        selectedLine?.siteLocation || selectedSite?.location || '';
      await apiRequest('/api/operations/mounting-jobs', 'POST', {
        bookingId: selectedBooking?.id,
        lineItemId: selectedLine?.id,
        siteId: selectedLine?.siteId || selectedSite?.id,
        siteCode: targetSiteCode,
        siteLocation: targetLocation,
        clientName: selectedBooking?.clientName || 'Direct Client',
        campaignName: selectedBooking?.campaignName || 'Client Self-Mounting',
        totalSqFt: selectedLine?.totalSqFt || selectedSite?.totalSqFt || 0,
        mountingOption: 'Mounting by Client',
        mountingBranch: inferBranch(selectedSite, targetSiteCode, targetLocation),
        scheduledDate: addClientDate || todayIso,
        firstMountingDate:
          addClientStatus === 'Mounted' ? addClientDate || todayIso : '',
        status: addClientStatus,
        marketingRemarks: addClientRemarks.trim() || 'Mounting done by client directly',
        actor: currentUserName,
      });
      setShowAddClientForm(false);
      setAddClientBookingId('');
      setAddClientSiteId('');
      setAddClientRemarks('');
      onNotice(
        `Logged Part 1 (Mounting Done by Client Directly) for ${targetSiteCode}.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not log client mounting entry.'
      );
    } finally {
      setSavingRowKey(null);
    }
  };

  const handleExport = (format: 'pdf' | 'excel') => {
    const p1Export: MountingRegisterExportClientRow[] =
      partView === 'branch'
        ? []
        : filteredPart1.map((r) => ({
            bookingNo: r.bookingNo,
            siteCode: r.siteCode,
            siteLocation: r.siteLocation,
            zone: r.zone,
            state: r.state,
            totalSqFt: r.totalSqFt,
            clientName: r.clientName,
            campaignName: r.campaignName,
            periodLabel: r.periodLabel,
            firstMountingDate: r.firstMountingDate,
            status: r.status,
            remarks: r.remarks,
          }));

    const p2Export: MountingRegisterExportBranchRow[] =
      partView === 'client'
        ? []
        : filteredPart2.map((r) => ({
            branchLabel: r.branchLabel,
            bookingNo: r.job.bookingNo,
            siteCode: r.job.siteCode,
            siteLocation: r.job.siteLocation,
            zone: r.zone,
            state: r.state,
            totalSqFt: r.job.totalSqFt || 0,
            clientName: r.job.clientName,
            campaignName: r.job.campaignName,
            workerName: r.job.workerName || '',
            executionMode: r.job.executionMode || 'Direct from HO',
            flexStatus: r.job.flexReceivedStatus,
            mountingStatus: r.job.status,
            scheduledDate: r.job.scheduledDate || '',
            firstMountingDate: r.job.firstMountingDate || '',
            poNumber: r.job.poNumber || '',
            jobAmount: r.job.jobAmount || 0,
          }));

    const scopeLabel =
      partView === 'client'
        ? 'Part 1 - Client Direct'
        : partView === 'branch'
        ? branchFilter === 'ALL'
          ? 'Part 2 - All Branches'
          : `Part 2 - ${BRANCH_SHORT[branchFilter]}`
        : 'Part 1 & Part 2';

    exportMountingJobRegister(p1Export, p2Export, format, scopeLabel);
  };

  const selectedAddBooking = activeBookings.find(
    (b) => b.id === addClientBookingId
  );
  const availableSitesForAdd = selectedAddBooking
    ? selectedAddBooking.lineItems
        .map((li) => ({
          id: li.siteId,
          label: `${li.siteCode} — ${li.siteLocation} (${li.totalSqFt} Sq Ft)`,
        }))
    : inventory.map((s) => ({
        id: s.id,
        label: `${s.code} — ${s.location} (${s.zone} · ${s.totalSqFt} Sq Ft)`,
      }));

  return (
    <div className="space-y-6">
      {/* Register Overview & Toolbar Card */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Mounting Job Register (Two Parts)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Part 1 tracks Mounting Done by Client Directly · Part 2 tracks Mounting Done by Branch (Silchar, Meghalaya, Tripura &amp; Guwahati HO)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleExport('pdf')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export PDF
            </button>
            <button
              type="button"
              onClick={() => handleExport('excel')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
              Export Excel
            </button>
          </div>
        </div>

        {/* Hairline KPI Strip */}
        <div className="grid grid-cols-2 divide-y divide-slate-200 bg-slate-50/70 sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
          <div className="px-6 py-3.5">
            <p className="text-[11px] font-medium text-slate-500">
              Total Register Entries
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {totals.totalCount}
            </p>
            <p className="font-mono text-[11px] text-slate-500 tabular-nums">
              {totals.totalSqFt.toLocaleString('en-IN')} Sq Ft
            </p>
          </div>
          <div className="px-6 py-3.5">
            <p className="text-[11px] font-medium text-slate-500">
              Part 1 · By Client Directly
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold text-indigo-700 tabular-nums">
              {totals.p1Count}
            </p>
            <p className="font-mono text-[11px] text-slate-500 tabular-nums">
              {totals.p1Mounted} mounted · {totals.p1SqFt.toLocaleString('en-IN')} Sq Ft
            </p>
          </div>
          <div className="px-6 py-3.5">
            <p className="text-[11px] font-medium text-slate-500">
              Part 2 · By Branch
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold text-blue-700 tabular-nums">
              {totals.p2Count}
            </p>
            <p className="font-mono text-[11px] text-slate-500 tabular-nums">
              {totals.p2Mounted} mounted · {totals.p2SqFt.toLocaleString('en-IN')} Sq Ft
            </p>
          </div>
          <div className="px-6 py-3.5">
            <p className="text-[11px] font-medium text-slate-500">
              Branch Mounting Value
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold text-emerald-700 tabular-nums">
              ₹{totals.p2Amount.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-500">
              Silchar · Meghalaya · Tripura · Guwahati HO
            </p>
          </div>
        </div>

        {/* Part View Switcher + Search + Status Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-3.5">
          <div
            role="tablist"
            aria-label="Mounting Job Register Parts"
            className="inline-flex flex-wrap items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={partView === 'all'}
              onClick={() => setPartView('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                partView === 'all'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Both Parts ({totals.totalCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={partView === 'client'}
              onClick={() => setPartView('client')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                partView === 'client'
                  ? 'bg-indigo-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" />
              Part 1 · By Client Directly ({filteredPart1.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={partView === 'branch'}
              onClick={() => setPartView('branch')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                partView === 'branch'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Part 2 · By Branch ({filteredPart2.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 justify-end min-w-[240px]">
            <div className="relative flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search site, booking, client, worker, branch..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <select
              aria-label="Filter by mounting status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as 'ALL' | MountingExecutionJob['status']
                )
              }
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="Queued for Execution">Queued for Execution</option>
              <option value="Worker Assigned">Worker Assigned</option>
              <option value="Mounted">Mounted</option>
              <option value="Remounting Required">Remounting Required</option>
            </select>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-900">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ==================== PART 1: MOUNTING DONE BY CLIENT DIRECTLY ==================== */}
      {(partView === 'all' || partView === 'client') && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
            <div>
              <p className="text-[11px] font-semibold text-indigo-700">
                Part 1 · Direct Client Execution
              </p>
              <h3 className="font-display text-base font-bold text-slate-900">
                Mounting Done by Client Directly
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Sites booked with Client Direct Mounting — track client mounting confirmation date &amp; status without issuing a worker Work Order
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right font-mono text-xs tabular-nums">
                <p className="font-bold text-slate-900">
                  {filteredPart1.length} Site{filteredPart1.length === 1 ? '' : 's'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {totals.p1SqFt.toLocaleString('en-IN')} Sq Ft
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddClientForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-800 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                {showAddClientForm ? 'Close Form' : 'Log Client Mounting'}
              </button>
            </div>
          </div>

          {showAddClientForm && (
            <form
              onSubmit={handleAddClientDirectEntry}
              className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50 px-6 py-4 md:grid-cols-12"
            >
              <div className="md:col-span-3">
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Booking (Optional)
                </label>
                <select
                  value={addClientBookingId}
                  onChange={(e) => {
                    setAddClientBookingId(e.target.value);
                    setAddClientSiteId('');
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="">Direct / Select from All Sites</option>
                  {activeBookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bookingNo} — {b.clientName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Hoarding Site *
                </label>
                <select
                  required
                  value={addClientSiteId}
                  onChange={(e) => setAddClientSiteId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                >
                  <option value="">Select Hoarding Site</option>
                  {availableSitesForAdd.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Mounting Date
                </label>
                <input
                  type="date"
                  value={addClientDate}
                  onChange={(e) => setAddClientDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Status
                </label>
                <select
                  value={addClientStatus}
                  onChange={(e) =>
                    setAddClientStatus(
                      e.target.value as MountingExecutionJob['status']
                    )
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="Mounted">Mounted</option>
                  <option value="Queued for Execution">Queued for Execution</option>
                  <option value="Remounting Required">Remounting Required</option>
                </select>
              </div>
              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={savingRowKey === 'new-client-direct'}
                  className="w-full rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {savingRowKey === 'new-client-direct' ? 'Saving...' : 'Save Entry'}
                </button>
              </div>
              <div className="md:col-span-12">
                <input
                  type="text"
                  value={addClientRemarks}
                  onChange={(e) => setAddClientRemarks(e.target.value)}
                  placeholder="Optional remarks (e.g., Client agency mounted flex directly on site, photo verified)..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800"
                />
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 text-center">SL</th>
                  <th className="px-3 py-2.5">Booking No</th>
                  <th className="px-3 py-2.5">Site Code &amp; Location</th>
                  <th className="px-3 py-2.5 text-right">Sq Ft</th>
                  <th className="px-3 py-2.5">Client &amp; Campaign</th>
                  <th className="px-3 py-2.5">Display Period</th>
                  <th className="px-3 py-2.5">Mounting Date</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {filteredPart1.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-6 py-8 text-center text-xs text-slate-500"
                    >
                      No sites currently under Part 1 (Mounting Done by Client Directly). Bookings marked &ldquo;Mounting by Client&rdquo; appear here automatically, or click{' '}
                      <strong className="text-slate-800">Log Client Mounting</strong> above to add one.
                    </td>
                  </tr>
                ) : (
                  filteredPart1.map((row, idx) => {
                    const isSaving = savingRowKey === row.rowKey;
                    const ownTheme = getOwnershipTheme(row.site?.ownership);
                    const dateVal =
                      clientDateDrafts[row.rowKey] ??
                      row.firstMountingDate ??
                      '';
                    return (
                      <tr key={row.rowKey} className={ownTheme.rowClass}>
                        <td className="px-4 py-3 text-center font-mono text-slate-600 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {row.bookingNo}
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-mono font-semibold text-slate-900">
                            {row.siteCode}
                            {row.site?.ownership && (
                              <span className={`ml-1.5 text-[10px] font-semibold ${ownTheme.textClass}`}>
                                {row.site.ownership}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-700">
                            {row.siteLocation}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {row.zone} · {row.state}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {row.totalSqFt.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-slate-900">
                            {row.clientName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {row.campaignName}
                          </div>
                          {row.remarks && (
                            <div className="mt-0.5 text-[10px] text-slate-400">
                              {row.remarks}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {row.periodLabel}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <input
                            type="date"
                            value={dateVal}
                            onChange={(e) =>
                              setClientDateDrafts((prev) => ({
                                ...prev,
                                [row.rowKey]: e.target.value,
                              }))
                            }
                            className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] text-slate-800 focus:border-indigo-600 focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              row.status === 'Mounted'
                                ? 'text-emerald-700'
                                : row.status === 'Remounting Required'
                                ? 'text-red-600'
                                : 'text-amber-700'
                            }`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {row.status === 'Mounted' ? (
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() =>
                                handleUpdateClientDirectRow(
                                  row,
                                  'Mounted',
                                  dateVal || todayIso
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                            >
                              {isSaving ? 'Saving...' : 'Update Date'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() =>
                                handleUpdateClientDirectRow(
                                  row,
                                  'Mounted',
                                  dateVal || todayIso
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              {isSaving ? 'Saving...' : 'Mark Mounted'}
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
        </div>
      )}

      {/* ==================== PART 2: MOUNTING DONE BY BRANCH ==================== */}
      {(partView === 'all' || partView === 'branch') && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
            <div>
              <p className="text-[11px] font-semibold text-blue-700">
                Part 2 · Branch-Wise Execution Register
              </p>
              <h3 className="font-display text-base font-bold text-slate-900">
                Mounting Done by Branch (Silchar, Meghalaya, Tripura &amp; Guwahati HO)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Filter by any branch below or view all branches grouped with subtotals, flex status, worker assignment &amp; Work Order amount
              </p>
            </div>

            <div className="text-right font-mono text-xs tabular-nums shrink-0">
              <p className="font-bold text-slate-900">
                {filteredPart2.length} Job{filteredPart2.length === 1 ? '' : 's'}
              </p>
              <p className="text-[11px] text-slate-500">
                {totals.p2SqFt.toLocaleString('en-IN')} Sq Ft · ₹
                {totals.p2Amount.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {/* Interactive Branch Selector Strip */}
          <div className="grid grid-cols-2 divide-y divide-slate-200 border-b border-slate-200 bg-slate-50/70 sm:grid-cols-5 sm:divide-y-0 sm:divide-x">
            <button
              type="button"
              onClick={() => setBranchFilter('ALL')}
              className={`px-4 py-3 text-left transition-colors ${
                branchFilter === 'ALL'
                  ? 'bg-slate-900 text-white'
                  : 'hover:bg-white text-slate-800'
              }`}
            >
              <p
                className={`text-[11px] font-medium ${
                  branchFilter === 'ALL' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                All Branches
              </p>
              <p className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                {filteredPart2Base.length} Jobs
              </p>
              <p
                className={`font-mono text-[10px] tabular-nums ${
                  branchFilter === 'ALL' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {filteredPart2Base
                  .reduce((s, r) => s + (r.job.totalSqFt || 0), 0)
                  .toLocaleString('en-IN')}{' '}
                Sq Ft
              </p>
            </button>

            {branchCards.map((card) => {
              const active = branchFilter === card.branch;
              return (
                <button
                  key={card.branch}
                  type="button"
                  onClick={() =>
                    setBranchFilter(active ? 'ALL' : card.branch)
                  }
                  className={`px-4 py-3 text-left transition-colors ${
                    active
                      ? 'bg-blue-700 text-white'
                      : 'hover:bg-white text-slate-800'
                  }`}
                >
                  <p
                    className={`truncate text-[11px] font-semibold ${
                      active ? 'text-blue-100' : 'text-slate-600'
                    }`}
                  >
                    {card.label}
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                    {card.count} Job{card.count === 1 ? '' : 's'}
                  </p>
                  <p
                    className={`font-mono text-[10px] tabular-nums ${
                      active ? 'text-blue-100' : 'text-slate-500'
                    }`}
                  >
                    {card.mountedCount} mounted ·{' '}
                    {card.totalSqFt.toLocaleString('en-IN')} Sq Ft
                  </p>
                </button>
              );
            })}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 text-center">SL</th>
                  <th className="px-3 py-2.5">Booking &amp; Site</th>
                  <th className="px-3 py-2.5">Location &amp; Zone</th>
                  <th className="px-3 py-2.5 text-right">Sq Ft</th>
                  <th className="px-3 py-2.5">Client &amp; Campaign</th>
                  <th className="px-3 py-2.5">Worker / Execution</th>
                  <th className="px-3 py-2.5">Flex &amp; Status</th>
                  <th className="px-3 py-2.5">Scheduled / Mounted</th>
                  <th className="px-4 py-2.5 text-right">WO / Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleBranchGroups.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-6 py-8 text-center text-xs text-slate-500"
                    >
                      No branch mounting jobs match your current branch or search filter.
                    </td>
                  </tr>
                ) : (
                  visibleBranchGroups.map((group) => (
                    <React.Fragment key={group.branch}>
                      {/* Branch Group Header Row */}
                      <tr className="bg-slate-100/90">
                        <td colSpan={9} className="px-4 py-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-display text-xs font-bold text-slate-900">
                                {group.label}
                              </span>
                              <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                                · {group.count} job{group.count === 1 ? '' : 's'} ·{' '}
                                {group.mountedCount} mounted ·{' '}
                                {group.totalSqFt.toLocaleString('en-IN')} Sq Ft
                                {group.totalAmount > 0
                                  ? ` · ₹${group.totalAmount.toLocaleString('en-IN')}`
                                  : ''}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenBranchTab(group.branch)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline whitespace-nowrap"
                            >
                              Manage in {group.label}
                              <ArrowUpRight className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {group.rows.map((r, idx) => {
                        const ownTheme = getOwnershipTheme(r.site?.ownership);
                        return (
                        <tr key={r.job.id} className={ownTheme.rowClass}>
                          <td className="px-4 py-2.5 text-center font-mono text-slate-600 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div className="font-mono font-semibold text-slate-900">
                              {r.job.siteCode}
                              {r.site?.ownership && (
                                <span className={`ml-1.5 text-[10px] font-semibold ${ownTheme.textClass}`}>
                                  {r.site.ownership}
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-[11px] text-slate-600">
                              {r.job.bookingNo}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-slate-900">
                              {r.job.siteLocation}
                            </div>
                            <div className="text-[11px] text-slate-600">
                              {r.zone} · {r.state}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                            {(r.job.totalSqFt || 0).toLocaleString('en-IN')}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-slate-900">
                              {r.job.clientName}
                            </div>
                            <div className="text-[11px] text-slate-600">
                              {r.job.campaignName}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-slate-900">
                              {r.job.workerName ||
                                (group.branch ===
                                'Sent to Guwahati HO FOR MOUNTING'
                                  ? 'Unassigned'
                                  : group.label)}
                            </div>
                            <div className="text-[11px] text-slate-600">
                              {group.branch === 'Sent to Guwahati HO FOR MOUNTING'
                                ? r.job.executionMode || 'Direct from HO'
                                : 'Branch Execution'}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div
                              className={`font-semibold ${
                                r.job.status === 'Mounted'
                                  ? 'text-emerald-700'
                                  : r.job.status === 'Remounting Required'
                                  ? 'text-red-600'
                                  : r.job.status === 'Worker Assigned'
                                  ? 'text-blue-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {r.job.status}
                            </div>
                            <div className="text-[11px] text-slate-600">
                              {r.job.flexReceivedStatus}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            <div>Sch: {r.job.scheduledDate || '—'}</div>
                            {r.job.firstMountingDate && (
                              <div className="text-emerald-700 font-semibold">
                                Mtd: {r.job.firstMountingDate}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            <div className="font-semibold text-slate-900">
                              {r.job.jobAmount
                                ? `₹${r.job.jobAmount.toLocaleString('en-IN')}`
                                : '—'}
                            </div>
                            {r.job.poNumber && (
                              <div className="text-[10px] text-blue-700">
                                {r.job.poNumber}
                              </div>
                            )}
                          </td>
                        </tr>
                        );
                      })}
                    </React.Fragment>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
