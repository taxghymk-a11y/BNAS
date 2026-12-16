import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CopyPlus,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  LiabilityCategory,
  LiabilityPartyItem,
  LiabilityPaymentStatus,
  TotalLiabilitySheetRecord,
} from '../types';
import {
  exportTotalLiabilityList,
  formatLedgerDdMmYyyy,
} from '../utils/exporters';

const LIABILITY_CATEGORIES: LiabilityCategory[] = [
  'Other Creditors',
  'Payable Against Materials',
  'Payable Against Rent',
  'Worker (Jobs)',
  'VENDORS',
  'Operational & Other Payables',
];

const CATEGORY_BAR_COLORS: Record<LiabilityCategory, string> = {
  VENDORS: 'bg-slate-900',
  'Payable Against Materials': 'bg-blue-600',
  'Worker (Jobs)': 'bg-emerald-600',
  'Other Creditors': 'bg-amber-500',
  'Payable Against Rent': 'bg-indigo-500',
  'Operational & Other Payables': 'bg-slate-400',
};

const PAYMENT_STATUS_OPTIONS: LiabilityPaymentStatus[] = [
  'Pending',
  'Approved',
  'Part Approved',
  'Hold',
  'Paid',
];

const formatInrSigned = (val: number | null | undefined, showDashOnZero = true) => {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  if (showDashOnZero && val === 0) return '-';
  return val.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

interface TotalLiabilityListPanelProps {
  mode: 'finance' | 'management';
  onNotice?: (msg: string) => void;
}

export const TotalLiabilityListPanel: React.FC<TotalLiabilityListPanelProps> = ({
  mode,
  onNotice,
}) => {
  const { db, currentUser, apiRequest, refreshState } = useApp();
  const sheets = useMemo(
    () =>
      [...(db.liabilitySheets || [])].sort((a, b) =>
        (b.asOnDate || '').localeCompare(a.asOnDate || '')
      ),
    [db.liabilitySheets]
  );

  const [selectedSheetId, setSelectedSheetId] = useState<string>(sheets[0]?.id || '');
  const activeSheet: TotalLiabilitySheetRecord | undefined = useMemo(
    () => sheets.find((s) => s.id === selectedSheetId) || sheets[0],
    [sheets, selectedSheetId]
  );

  useEffect(() => {
    if (!selectedSheetId && sheets[0]?.id) {
      setSelectedSheetId(sheets[0].id);
    } else if (
      selectedSheetId &&
      !sheets.some((s) => s.id === selectedSheetId) &&
      sheets[0]?.id
    ) {
      setSelectedSheetId(sheets[0].id);
    }
  }, [sheets, selectedSheetId]);

  // Editable draft state
  const [draftDate, setDraftDate] = useState<string>(
    activeSheet?.asOnDate || new Date().toISOString().slice(0, 10)
  );
  const [draftItems, setDraftItems] = useState<LiabilityPartyItem[]>(activeSheet?.items || []);
  const [draftManagementNotes, setDraftManagementNotes] = useState<string>(
    activeSheet?.managementNotes || ''
  );
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localNotice, setLocalNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!activeSheet) return;
    setDraftDate(activeSheet.asOnDate);
    setDraftItems(activeSheet.items.map((it) => ({ ...it })));
    setDraftManagementNotes(activeSheet.managementNotes || '');
    setHasUnsavedChanges(false);
    setLocalError(null);
  }, [activeSheet?.id, activeSheet?.updatedAt]);

  // Filters & collapsible categories
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | LiabilityCategory>('ALL');
  const [nonZeroOnly, setNonZeroOnly] = useState(false);
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});
  const [showAddPartyRow, setShowAddPartyRow] = useState(false);

  // Finance: Add Party form
  const [newPartyCategory, setNewPartyCategory] = useState<LiabilityCategory>('VENDORS');
  const [newPartyName, setNewPartyName] = useState('');
  const [newPartyPayable, setNewPartyPayable] = useState('');
  const [newPartyRemarks, setNewPartyRemarks] = useState('');

  // Finance: Create New Dated Sheet modal
  const [showNewSheetModal, setShowNewSheetModal] = useState(false);
  const [newSheetDate, setNewSheetDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newSheetCloneLatest, setNewSheetCloneLatest] = useState(true);

  // A4 Print Preview Modal
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  const notify = (msg: string) => {
    if (onNotice) onNotice(msg);
    else setLocalNotice(msg);
  };

  // Autocomplete party suggestions from Masters
  const masterPartySuggestions = useMemo(() => {
    const names = new Set<string>();
    (db.masters.hiredAgencies || []).forEach((name) => name && names.add(name));
    (db.masters.hiredAgencyRecords || []).forEach((a) => a.name && names.add(a.name));
    (db.masters.landlords || []).forEach((l) => l.name && names.add(l.name));
    (db.masters.workers || []).forEach((w) => w.name && names.add(w.name));
    return Array.from(names).sort();
  }, [db.masters]);

  // Computed KPIs & category shares
  const summary = useMemo(() => {
    let totalPayable = 0;
    let totalPositive = 0;
    let totalCreditAdj = 0;
    let totalApproved = 0;
    let approvedPartiesCount = 0;
    let nonZeroCount = 0;

    const byCategory: Record<
      LiabilityCategory,
      { payable: number; approved: number; count: number }
    > = {
      'Other Creditors': { payable: 0, approved: 0, count: 0 },
      'Payable Against Materials': { payable: 0, approved: 0, count: 0 },
      'Payable Against Rent': { payable: 0, approved: 0, count: 0 },
      'Worker (Jobs)': { payable: 0, approved: 0, count: 0 },
      VENDORS: { payable: 0, approved: 0, count: 0 },
      'Operational & Other Payables': { payable: 0, approved: 0, count: 0 },
    };

    for (const it of draftItems) {
      const p = Number(it.amountPayable) || 0;
      const a =
        it.amountApproved !== null && it.amountApproved !== undefined
          ? Number(it.amountApproved) || 0
          : 0;
      totalPayable += p;
      if (p > 0) totalPositive += p;
      else if (p < 0) totalCreditAdj += p;
      totalApproved += a;
      if (it.amountApproved !== null && it.amountApproved !== undefined && a !== 0) {
        approvedPartiesCount += 1;
      }
      if (p !== 0) nonZeroCount += 1;
      if (byCategory[it.category]) {
        byCategory[it.category].payable += p;
        byCategory[it.category].approved += a;
        byCategory[it.category].count += 1;
      }
    }

    const approvalPct =
      totalPayable > 0
        ? Math.min(100, Math.max(0, (totalApproved / totalPayable) * 100))
        : 0;

    return {
      totalPayable,
      totalPositive,
      totalCreditAdj,
      totalApproved,
      pendingBalance: totalPayable - totalApproved,
      approvedPartiesCount,
      nonZeroCount,
      approvalPct,
      byCategory,
    };
  }, [draftItems]);

  const filteredGrouped = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return LIABILITY_CATEGORIES.map((category) => {
      if (categoryFilter !== 'ALL' && categoryFilter !== category) {
        return { category, items: [] as LiabilityPartyItem[] };
      }
      const items = draftItems.filter((it) => {
        if (it.category !== category) return false;
        if (nonZeroOnly && (Number(it.amountPayable) || 0) === 0 && !it.amountApproved) {
          return false;
        }
        if (q) {
          const hay =
            `${it.partyName} ${it.remarks} ${it.category} ${it.paymentStatus || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      return { category, items };
    }).filter((g) => g.items.length > 0);
  }, [draftItems, searchQuery, categoryFilter, nonZeroOnly]);

  const visibleRowCount = useMemo(
    () => filteredGrouped.reduce((s, g) => s + g.items.length, 0),
    [filteredGrouped]
  );

  const updateItemField = (itemId: string, patch: Partial<LiabilityPartyItem>) => {
    setDraftItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, ...patch } : it))
    );
    setHasUnsavedChanges(true);
    setLocalError(null);
  };

  const handleAddParty = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newPartyName.trim();
    if (!cleanName) {
      setLocalError('Please enter Name of the Party.');
      return;
    }
    const parsedPayable = newPartyPayable.trim() === '' ? 0 : Number(newPartyPayable);
    if (!Number.isFinite(parsedPayable)) {
      setLocalError('Please enter a valid Amount Payable.');
      return;
    }
    const newItem: LiabilityPartyItem = {
      id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      category: newPartyCategory,
      partyName: cleanName,
      amountPayable: Number(parsedPayable.toFixed(2)),
      amountApproved: null,
      remarks: newPartyRemarks.trim(),
      paymentStatus: 'Pending',
    };
    setDraftItems((prev) => [...prev, newItem]);
    setNewPartyName('');
    setNewPartyPayable('');
    setNewPartyRemarks('');
    setHasUnsavedChanges(true);
    setLocalError(null);
  };

  const handleRemoveParty = (itemId: string) => {
    setDraftItems((prev) => prev.filter((it) => it.id !== itemId));
    setHasUnsavedChanges(true);
  };

  const handleSaveFinanceSheet = async (
    nextStatus?: TotalLiabilitySheetRecord['status']
  ) => {
    if (!activeSheet || saving) return;
    if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(draftDate)) {
      setLocalError('Please select a valid Updated As On Date.');
      return;
    }
    setSaving(true);
    setLocalError(null);
    try {
      await apiRequest(`/api/liability-sheets/${activeSheet.id}`, 'PUT', {
        asOnDate: draftDate,
        items: draftItems,
        status: nextStatus || activeSheet.status,
        actor: currentUser.name,
      });
      await refreshState();
      setHasUnsavedChanges(false);
      notify(
        nextStatus === 'Submitted to Management'
          ? `Saved & synced Total Liabilities List (${activeSheet.sheetNo} as on ${formatLedgerDdMmYyyy(draftDate)}) to Management Dashboard.`
          : `Saved Total Liabilities List (${activeSheet.sheetNo} as on ${formatLedgerDdMmYyyy(draftDate)}).`
      );
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Failed to save Total Liability List.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveManagementApprovals = async (markApproved: boolean) => {
    if (!activeSheet || saving) return;
    setSaving(true);
    setLocalError(null);
    try {
      await apiRequest(
        `/api/liability-sheets/${activeSheet.id}/management-approval`,
        'PATCH',
        {
          approvals: draftItems.map((it) => ({
            id: it.id,
            amountApproved: it.amountApproved,
            paymentStatus: it.paymentStatus,
            remarks: it.remarks,
          })),
          managementNotes: draftManagementNotes,
          markApproved,
          actor: currentUser.name,
        }
      );
      await refreshState();
      setHasUnsavedChanges(false);
      notify(
        markApproved
          ? `Management approved Total Liabilities List (${activeSheet.sheetNo}) — synced back to Finance Dashboard.`
          : `Saved Management approval figures on ${activeSheet.sheetNo} — synced live with Finance Dashboard.`
      );
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Failed to save Management approvals.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCreateNewSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(newSheetDate)) {
      setLocalError('Please select a valid date for the new sheet.');
      return;
    }
    setSaving(true);
    setLocalError(null);
    try {
      const created = (await apiRequest('/api/liability-sheets', 'POST', {
        asOnDate: newSheetDate,
        cloneFromId: newSheetCloneLatest && activeSheet ? activeSheet.id : undefined,
        status: 'Submitted to Management',
        actor: currentUser.name,
      })) as TotalLiabilitySheetRecord;
      await refreshState();
      if (created?.id) setSelectedSheetId(created.id);
      setShowNewSheetModal(false);
      notify(
        `Created Total Liabilities List (${created?.sheetNo || ''}) Updated As On ${formatLedgerDdMmYyyy(newSheetDate)} and synced with Management Dashboard.`
      );
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Failed to create dated liability sheet.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleApproveCategory = (category: LiabilityCategory) => {
    setDraftItems((prev) =>
      prev.map((it) => {
        if (it.category !== category) return it;
        if ((Number(it.amountPayable) || 0) <= 0) return it;
        return {
          ...it,
          amountApproved: Number(it.amountPayable),
          paymentStatus: 'Approved',
        };
      })
    );
    setHasUnsavedChanges(true);
  };

  const effectiveSheetForExport: TotalLiabilitySheetRecord | null = activeSheet
    ? {
        ...activeSheet,
        asOnDate: draftDate,
        items: draftItems,
        managementNotes: draftManagementNotes,
      }
    : null;

  const dotFormattedDate = formatLedgerDdMmYyyy(draftDate).replace(/-/g, '.');

  const categoryShares = useMemo(() => {
    const positiveSum = LIABILITY_CATEGORIES.reduce(
      (s, cat) => s + Math.max(0, summary.byCategory[cat].payable),
      0
    );
    return LIABILITY_CATEGORIES.filter((cat) => summary.byCategory[cat].count > 0).map(
      (cat) => {
        const val = summary.byCategory[cat].payable;
        const pct = positiveSum > 0 && val > 0 ? (val / positiveSum) * 100 : 0;
        return {
          category: cat,
          payable: val,
          approved: summary.byCategory[cat].approved,
          count: summary.byCategory[cat].count,
          pct,
        };
      }
    );
  }, [summary]);

  return (
    <div className="space-y-6">
      {/* Unified Executive Statement Surface (Single-Elevation, Zero Nested Cards) */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {/* Top Executive Header Bar */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold tracking-tight text-slate-900">
              {mode === 'finance'
                ? 'Total Liability List'
                : 'Total Liability List — Management Approval'}
            </h2>
            {activeSheet && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-mono font-semibold text-slate-700">
                  {activeSheet.sheetNo}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Updated As On{' '}
                  <strong className="font-mono text-slate-800">{dotFormattedDate}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    activeSheet.status === 'Management Approved'
                      ? 'font-semibold text-emerald-700'
                      : activeSheet.status === 'Submitted to Management'
                      ? 'font-semibold text-blue-700'
                      : 'font-semibold text-amber-700'
                  }
                >
                  {activeSheet.status}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {mode === 'finance'
                    ? 'Synced with Management Dashboard'
                    : 'Synced from Finance Dashboard'}
                </span>
                {hasUnsavedChanges && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-amber-700">Unsaved edits</span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Primary Download & Sheet Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {sheets.length > 0 && (
              <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <Calendar className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                <select
                  aria-label="Select Liability List Date"
                  value={activeSheet?.id || ''}
                  onChange={(e) => setSelectedSheetId(e.target.value)}
                  className="bg-transparent font-mono font-semibold text-slate-900 focus:outline-none"
                >
                  {sheets.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatLedgerDdMmYyyy(s.asOnDate).replace(/-/g, '.')} — {s.sheetNo}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {mode === 'finance' && (
              <button
                type="button"
                onClick={() => {
                  setNewSheetDate(new Date().toISOString().slice(0, 10));
                  setShowNewSheetModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <CopyPlus className="h-3.5 w-3.5" />
                New Dated List
              </button>
            )}

            {effectiveSheetForExport && (
              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setShowPreviewModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Preview A4
                </button>
                <button
                  type="button"
                  onClick={() => exportTotalLiabilityList(effectiveSheetForExport, 'excel')}
                  className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() => exportTotalLiabilityList(effectiveSheetForExport, 'csv')}
                  className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  <FileText className="h-3.5 w-3.5" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => exportTotalLiabilityList(effectiveSheetForExport, 'pdf')}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Inline Notices */}
        {localNotice && (
          <div className="flex items-center justify-between border-b border-emerald-200 bg-emerald-50 px-6 py-2.5 text-xs font-medium text-emerald-900">
            <span>{localNotice}</span>
            <button
              type="button"
              onClick={() => setLocalNotice(null)}
              className="font-semibold text-emerald-800 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}
        {localError && (
          <div className="border-b border-red-200 bg-red-50 px-6 py-2.5 text-xs font-medium text-red-700">
            {localError}
          </div>
        )}

        {/* Hairline-Divided 4-Column Financial Summary Strip */}
        {activeSheet && (
          <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4">
            <div className="px-6 py-5">
              <p className="text-xs font-medium text-slate-500">Updated As On Date</p>
              {mode === 'finance' ? (
                <input
                  type="date"
                  aria-label="Updated As On Date"
                  value={draftDate}
                  onChange={(e) => {
                    setDraftDate(e.target.value);
                    setHasUnsavedChanges(true);
                  }}
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-base font-bold text-slate-900 tabular-nums focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              ) : (
                <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                  {dotFormattedDate}
                </p>
              )}
              <p className="mt-1.5 text-xs text-slate-500">
                {draftItems.length} total parties · {summary.nonZeroCount} active balances
              </p>
            </div>

            <div className="px-6 py-5">
              <p className="text-xs font-medium text-slate-500">Grand Total Payable</p>
              <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                ₹{formatInrSigned(summary.totalPayable, false)}
              </p>
              <p className="mt-1.5 font-mono text-xs text-slate-500 tabular-nums">
                Gross ₹{formatInrSigned(summary.totalPositive, false)}
                {summary.totalCreditAdj < 0
                  ? ` · Adj ₹${formatInrSigned(summary.totalCreditAdj, false)}`
                  : ''}
              </p>
            </div>

            <div className="px-6 py-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-500">Management Approved</span>
                <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                  {summary.approvalPct.toFixed(1)}%
                </span>
              </div>
              <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-emerald-700 tabular-nums">
                ₹{formatInrSigned(summary.totalApproved, false)}
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-200"
                  style={{ width: `${summary.approvalPct}%` }}
                />
              </div>
            </div>

            <div className="px-6 py-5">
              <p className="text-xs font-medium text-slate-500">Balance Pending Approval</p>
              <p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-blue-700 tabular-nums">
                ₹{formatInrSigned(summary.pendingBalance, false)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {summary.approvedPartiesCount} approved
                {activeSheet.managementReviewedBy
                  ? ` · Reviewed by ${activeSheet.managementReviewedBy}`
                  : ` · Last updated by ${activeSheet.updatedBy}`}
              </p>
            </div>
          </div>
        )}

        {/* Proportional Category Composition Bar + Interactive Category Filter Bar */}
        {activeSheet && categoryShares.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50/70 px-6 py-4 space-y-3">
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200">
              {categoryShares.map((cs) =>
                cs.pct > 0 ? (
                  <div
                    key={cs.category}
                    title={`${cs.category}: ₹${formatInrSigned(cs.payable, false)} (${cs.pct.toFixed(1)}%)`}
                    className={`${CATEGORY_BAR_COLORS[cs.category]} h-full transition-opacity ${
                      categoryFilter !== 'ALL' && categoryFilter !== cs.category
                        ? 'opacity-25'
                        : 'opacity-100'
                    }`}
                    style={{ width: `${Math.max(cs.pct, 0.8)}%` }}
                  />
                ) : null
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryFilter('ALL')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === 'ALL'
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                All Categories
                <span className="font-mono text-[11px] opacity-80 tabular-nums">
                  ({draftItems.length})
                </span>
              </button>
              {categoryShares.map((cs) => {
                const isSelected = categoryFilter === cs.category;
                return (
                  <button
                    key={cs.category}
                    type="button"
                    onClick={() => setCategoryFilter(isSelected ? 'ALL' : cs.category)}
                    className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-blue-700 text-white font-semibold'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>{cs.category}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        isSelected ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      ₹{formatInrSigned(cs.payable, false)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Main High-Density Liability Ledger Surface */}
      {activeSheet && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          {/* Search, Filter & Sync Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search party name or remark..."
                  className="w-64 rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer hover:bg-slate-50 whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={nonZeroOnly}
                  onChange={(e) => setNonZeroOnly(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700"
                />
                Non-zero balances only
              </label>

              {mode === 'finance' && (
                <button
                  type="button"
                  onClick={() => setShowAddPartyRow((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    showAddPartyRow
                      ? 'border-blue-600 bg-blue-50 text-blue-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Party
                </button>
              )}

              <span className="text-xs text-slate-500 font-mono tabular-nums">
                Showing {visibleRowCount} of {draftItems.length}
              </span>
            </div>

            {/* Save / Sync Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {hasUnsavedChanges && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setDraftDate(activeSheet.asOnDate);
                    setDraftItems(activeSheet.items.map((it) => ({ ...it })));
                    setDraftManagementNotes(activeSheet.managementNotes || '');
                    setHasUnsavedChanges(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Revert
                </button>
              )}

              {mode === 'finance' ? (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveFinanceSheet()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveFinanceSheet('Submitted to Management')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Sync to Management
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveManagementApprovals(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? 'Saving...' : 'Save Draft'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveManagementApprovals(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve &amp; Sync to Finance
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Expandable Add Party Form (Finance Mode) */}
          {mode === 'finance' && showAddPartyRow && (
            <form
              onSubmit={handleAddParty}
              className="border-b border-slate-200 bg-slate-50 px-5 py-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-800">
                  Add Party Entry ({dotFormattedDate})
                </span>
                <span className="text-slate-500">
                  Use negative values for credit or advance adjustments (e.g. -37884.00)
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <select
                  value={newPartyCategory}
                  onChange={(e) => setNewPartyCategory(e.target.value as LiabilityCategory)}
                  className="sm:col-span-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  {LIABILITY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <div className="sm:col-span-4">
                  <input
                    list="bnas-liability-party-suggestions"
                    value={newPartyName}
                    onChange={(e) => setNewPartyName(e.target.value)}
                    placeholder="Party name (or select from Masters)..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                  <datalist id="bnas-liability-party-suggestions">
                    {masterPartySuggestions.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>
                <input
                  type="number"
                  step="0.01"
                  value={newPartyPayable}
                  onChange={(e) => setNewPartyPayable(e.target.value)}
                  placeholder="Amount Payable (₹)"
                  className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
                />
                <input
                  value={newPartyRemarks}
                  onChange={(e) => setNewPartyRemarks(e.target.value)}
                  placeholder="Remarks (e.g. After Adjustment)"
                  className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="sm:col-span-1 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </form>
          )}

          {/* Management Direction Note Row */}
          {mode === 'management' ? (
            <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-emerald-50/40 px-5 py-3 text-xs">
              <label
                htmlFor="mgmt-liability-note"
                className="font-semibold text-emerald-900 whitespace-nowrap"
              >
                Management Release Note:
              </label>
              <input
                id="mgmt-liability-note"
                value={draftManagementNotes}
                onChange={(e) => {
                  setDraftManagementNotes(e.target.value);
                  setHasUnsavedChanges(true);
                }}
                placeholder="Enter payment release instruction or priority note (syncs directly to Finance)..."
                className="min-w-[260px] flex-1 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
          ) : (
            activeSheet.managementNotes && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 bg-emerald-50/50 px-5 py-2.5 text-xs text-emerald-900">
                <div>
                  <span className="font-semibold">Management Release Note:</span>{' '}
                  <span>{activeSheet.managementNotes}</span>
                </div>
                {activeSheet.managementReviewedBy && (
                  <span className="font-mono text-[11px] text-emerald-800">
                    — {activeSheet.managementReviewedBy}
                  </span>
                )}
              </div>
            )
          )}

          {/* Ledger Table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-900 text-slate-100">
                  <th className="px-5 py-3 font-semibold tracking-wide">Name of the Party</th>
                  <th className="px-4 py-3 text-right font-semibold tracking-wide whitespace-nowrap w-44">
                    Amount Payable (₹)
                  </th>
                  <th className="px-4 py-3 text-right font-semibold tracking-wide whitespace-nowrap w-48">
                    Amount Approved (₹)
                  </th>
                  <th className="px-4 py-3 font-semibold tracking-wide whitespace-nowrap w-32">
                    Status
                  </th>
                  <th className="px-4 py-3 font-semibold tracking-wide w-56">Remarks</th>
                  {mode === 'finance' && (
                    <th className="px-4 py-3 text-right font-semibold tracking-wide w-14">
                      Action
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredGrouped.length === 0 ? (
                  <tr>
                    <td
                      colSpan={mode === 'finance' ? 6 : 5}
                      className="px-6 py-12 text-center text-sm text-slate-500"
                    >
                      No parties match the active search or category filter.
                    </td>
                  </tr>
                ) : (
                  filteredGrouped.map((group) => {
                    const isCollapsed = Boolean(collapsedCats[group.category]);
                    const catPayable = group.items.reduce(
                      (s, it) => s + (Number(it.amountPayable) || 0),
                      0
                    );
                    const catApproved = group.items.reduce(
                      (s, it) =>
                        s +
                        (it.amountApproved !== null && it.amountApproved !== undefined
                          ? Number(it.amountApproved) || 0
                          : 0),
                      0
                    );
                    return (
                      <React.Fragment key={group.category}>
                        {/* Category Group Header */}
                        <tr className="bg-slate-100/90 border-y border-slate-200">
                          <td className="px-5 py-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setCollapsedCats((prev) => ({
                                  ...prev,
                                  [group.category]: !prev[group.category],
                                }))
                              }
                              className="inline-flex items-center gap-2 font-display text-xs font-bold text-slate-900 hover:text-blue-700"
                            >
                              {isCollapsed ? (
                                <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                              )}
                              <span>{group.category}</span>
                              <span className="font-mono text-[11px] font-medium text-slate-500">
                                {group.items.length}
                              </span>
                            </button>
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-xs font-bold text-slate-900 tabular-nums">
                            ₹{formatInrSigned(catPayable, false)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-xs font-bold text-emerald-700 tabular-nums">
                            {catApproved !== 0
                              ? `₹${formatInrSigned(catApproved, false)}`
                              : '—'}
                          </td>
                          <td
                            colSpan={mode === 'finance' ? 3 : 2}
                            className="px-4 py-2.5 text-right"
                          >
                            {mode === 'management' && (
                              <button
                                type="button"
                                onClick={() => handleApproveCategory(group.category)}
                                className="rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 whitespace-nowrap"
                              >
                                Approve All {group.category}
                              </button>
                            )}
                          </td>
                        </tr>

                        {/* Party Ledger Rows */}
                        {!isCollapsed &&
                          group.items.map((it) => {
                            const isCredit = (Number(it.amountPayable) || 0) < 0;
                            const isZero = (Number(it.amountPayable) || 0) === 0;
                            const status = it.paymentStatus || 'Pending';
                            return (
                              <tr
                                key={it.id}
                                className="transition-colors hover:bg-slate-50/90"
                              >
                                <td className="px-5 py-2.5 font-medium text-slate-900">
                                  {mode === 'finance' ? (
                                    <input
                                      aria-label={`Party name ${it.partyName}`}
                                      value={it.partyName}
                                      onChange={(e) =>
                                        updateItemField(it.id, {
                                          partyName: e.target.value,
                                        })
                                      }
                                      className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-xs font-medium text-slate-900 hover:border-slate-200 focus:border-blue-600 focus:bg-white focus:outline-none"
                                    />
                                  ) : (
                                    <span className="text-slate-900">{it.partyName}</span>
                                  )}
                                </td>

                                {/* Amount Payable */}
                                <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                                  {mode === 'finance' ? (
                                    <input
                                      type="number"
                                      step="0.01"
                                      aria-label={`Amount payable for ${it.partyName}`}
                                      value={it.amountPayable}
                                      onChange={(e) => {
                                        const v =
                                          e.target.value === ''
                                            ? 0
                                            : Number(e.target.value);
                                        updateItemField(it.id, {
                                          amountPayable: Number.isFinite(v) ? v : 0,
                                        });
                                      }}
                                      className={`w-36 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-right font-mono text-xs font-semibold tabular-nums focus:border-blue-600 focus:outline-none ${
                                        isCredit
                                          ? 'text-red-700'
                                          : isZero
                                          ? 'text-slate-400'
                                          : 'text-slate-900'
                                      }`}
                                    />
                                  ) : (
                                    <span
                                      className={`font-semibold ${
                                        isCredit
                                          ? 'text-red-700'
                                          : isZero
                                          ? 'text-slate-400'
                                          : 'text-slate-900'
                                      }`}
                                    >
                                      {formatInrSigned(it.amountPayable, true)}
                                    </span>
                                  )}
                                </td>

                                {/* Amount Approved */}
                                <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                                  {mode === 'management' ? (
                                    <div className="flex items-center justify-end gap-1.5">
                                      <input
                                        type="number"
                                        step="0.01"
                                        placeholder="0.00"
                                        aria-label={`Amount approved for ${it.partyName}`}
                                        value={
                                          it.amountApproved === null ||
                                          it.amountApproved === undefined
                                            ? ''
                                            : it.amountApproved
                                        }
                                        onChange={(e) => {
                                          const raw = e.target.value;
                                          if (raw === '') {
                                            updateItemField(it.id, {
                                              amountApproved: null,
                                              paymentStatus: 'Pending',
                                            });
                                            return;
                                          }
                                          const num = Number(raw);
                                          if (!Number.isFinite(num)) return;
                                          const autoStatus: LiabilityPaymentStatus =
                                            Math.abs(num - it.amountPayable) < 0.01 &&
                                            num !== 0
                                              ? 'Approved'
                                              : num > 0
                                              ? 'Part Approved'
                                              : 'Pending';
                                          updateItemField(it.id, {
                                            amountApproved: num,
                                            paymentStatus: autoStatus,
                                          });
                                        }}
                                        className="w-28 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-right font-mono text-xs font-bold text-emerald-800 tabular-nums focus:border-emerald-600 focus:outline-none"
                                      />
                                      {it.amountPayable > 0 && (
                                        <button
                                          type="button"
                                          title="Approve full payable amount"
                                          onClick={() =>
                                            updateItemField(it.id, {
                                              amountApproved: it.amountPayable,
                                              paymentStatus: 'Approved',
                                            })
                                          }
                                          className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                                        >
                                          Full
                                        </button>
                                      )}
                                    </div>
                                  ) : (
                                    <span
                                      className={`font-semibold ${
                                        it.amountApproved !== null &&
                                        it.amountApproved !== undefined &&
                                        it.amountApproved !== 0
                                          ? 'text-emerald-700'
                                          : 'text-slate-400'
                                      }`}
                                    >
                                      {it.amountApproved !== null &&
                                      it.amountApproved !== undefined
                                        ? formatInrSigned(it.amountApproved, true)
                                        : '—'}
                                    </span>
                                  )}
                                </td>

                                {/* Status — Clean Unboxed Semantic Typography */}
                                <td className="px-4 py-2.5 whitespace-nowrap">
                                  {mode === 'management' ? (
                                    <select
                                      aria-label={`Payment status for ${it.partyName}`}
                                      value={status}
                                      onChange={(e) =>
                                        updateItemField(it.id, {
                                          paymentStatus: e.target
                                            .value as LiabilityPaymentStatus,
                                        })
                                      }
                                      className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
                                    >
                                      {PAYMENT_STATUS_OPTIONS.map((st) => (
                                        <option key={st} value={st}>
                                          {st}
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <span
                                      className={`text-xs font-semibold ${
                                        status === 'Approved' || status === 'Paid'
                                          ? 'text-emerald-700'
                                          : status === 'Part Approved'
                                          ? 'text-blue-700'
                                          : status === 'Hold'
                                          ? 'text-amber-700'
                                          : 'text-slate-500'
                                      }`}
                                    >
                                      {status}
                                    </span>
                                  )}
                                </td>

                                {/* Remarks */}
                                <td className="px-4 py-2.5">
                                  <input
                                    aria-label={`Remarks for ${it.partyName}`}
                                    value={it.remarks}
                                    onChange={(e) =>
                                      updateItemField(it.id, { remarks: e.target.value })
                                    }
                                    placeholder="—"
                                    className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-xs text-slate-700 placeholder:text-slate-300 hover:border-slate-200 focus:border-blue-600 focus:bg-white focus:outline-none"
                                  />
                                </td>

                                {mode === 'finance' && (
                                  <td className="px-4 py-2.5 text-right">
                                    <button
                                      type="button"
                                      title="Remove party row"
                                      onClick={() => handleRemoveParty(it.id)}
                                      className="rounded p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-900 bg-slate-900 text-white">
                  <td className="px-5 py-3.5 font-display text-sm font-bold">
                    Grand Total — Updated As On {dotFormattedDate}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-sm font-bold tabular-nums">
                    ₹{formatInrSigned(summary.totalPayable, false)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-sm font-bold text-emerald-300 tabular-nums">
                    {summary.totalApproved !== 0
                      ? `₹${formatInrSigned(summary.totalApproved, false)}`
                      : '-'}
                  </td>
                  <td
                    colSpan={mode === 'finance' ? 3 : 2}
                    className="px-4 py-3.5 text-right font-mono text-xs text-slate-300 tabular-nums"
                  >
                    Pending Balance: ₹{formatInrSigned(summary.pendingBalance, false)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Create New Dated Total Liability List Modal */}
      {showNewSheetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  New Dated Total Liability List
                </h3>
                <p className="text-xs text-slate-500">
                  Creates a new date-stamped sheet synced with Management Dashboard
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewSheetModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateNewSheet} className="p-6 space-y-4 text-xs">
              <div>
                <label className="mb-1.5 block font-semibold text-slate-700">
                  Updated As On Date <span className="text-red-600">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={newSheetDate}
                  onChange={(e) => setNewSheetDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              {activeSheet && (
                <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newSheetCloneLatest}
                    onChange={(e) => setNewSheetCloneLatest(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-blue-700"
                  />
                  <span>
                    <span className="block font-semibold text-slate-900">
                      Carry forward parties from{' '}
                      {formatLedgerDdMmYyyy(activeSheet.asOnDate).replace(/-/g, '.')}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">
                      Copies all {activeSheet.items.length} parties and resets Management
                      Approved amounts for fresh approval on the new date.
                    </span>
                  </span>
                </label>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewSheetModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <CopyPlus className="h-3.5 w-3.5" />
                  {saving ? 'Creating...' : 'Create Dated List'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Executive A4 Letterhead Preview & Print Modal */}
      {showPreviewModal && effectiveSheetForExport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-900 px-6 py-3.5 text-white print:hidden">
              <div>
                <h3 className="font-display text-sm font-bold">
                  A4 Statement Preview — {effectiveSheetForExport.title}
                </h3>
                <p className="font-mono text-xs text-slate-300">
                  {effectiveSheetForExport.sheetNo} · Updated As On {dotFormattedDate} ·{' '}
                  {effectiveSheetForExport.status}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportTotalLiabilityList(effectiveSheetForExport, 'pdf')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => exportTotalLiabilityList(effectiveSheetForExport, 'excel')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() => exportTotalLiabilityList(effectiveSheetForExport, 'csv')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700 whitespace-nowrap"
                >
                  <FileText className="h-3.5 w-3.5" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700 whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreviewModal(false)}
                  className="rounded-lg border border-slate-600 bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto bg-slate-100 p-6">
              <div className="mx-auto max-w-[780px] rounded bg-white p-8 shadow-sm border border-slate-200 text-slate-900">
                <div className="border-b-2 border-slate-900 pb-4 space-y-4">
                  <div className="flex items-start justify-between gap-6">
                    <div className="space-y-0.5 text-xs">
                      <p className="font-display text-base font-bold tracking-tight text-slate-900">
                        B N A S Private Limited
                      </p>
                      <p className="text-slate-600">
                        52, Guha Complex, Ulubari, Kamrup Metro, Guwahati 781007
                      </p>
                      <p className="text-slate-600">
                        UDYAM : UDYAM-AS-16-0017194 (Micro/Services)
                      </p>
                      <p className="text-slate-600">
                        CIN : U74300AS1997PTC005257 · E-Mail : accounts@bnasindia.com
                      </p>
                    </div>
                    <div className="shrink-0 text-right text-xs space-y-0.5">
                      <p className="font-mono font-semibold text-slate-800">
                        {effectiveSheetForExport.sheetNo}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {effectiveSheetForExport.status}
                      </p>
                    </div>
                  </div>
                  <div className="border-t border-slate-200 pt-3 text-center">
                    <p className="font-display text-base font-bold uppercase tracking-wide text-slate-900">
                      {effectiveSheetForExport.title || 'TOTAL LIABILITIES LIST'}
                    </p>
                    <p className="mt-0.5 font-mono text-xs font-bold text-blue-700">
                      UPDATED AS ON {dotFormattedDate}
                    </p>
                  </div>
                </div>

                {/* Statement Summary Strip */}
                <div className="mt-4 grid grid-cols-3 divide-x divide-slate-200 border border-slate-200 bg-slate-50 text-xs">
                  <div className="px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase text-slate-500">
                      Grand Total Payable
                    </p>
                    <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      ₹{formatInrSigned(summary.totalPayable, false)}
                    </p>
                  </div>
                  <div className="px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase text-slate-500">
                      Management Approved
                    </p>
                    <p className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                      ₹{formatInrSigned(summary.totalApproved, false)}
                    </p>
                  </div>
                  <div className="px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase text-slate-500">
                      Pending Balance
                    </p>
                    <p className="font-mono text-sm font-bold text-blue-700 tabular-nums">
                      ₹{formatInrSigned(summary.pendingBalance, false)}
                    </p>
                  </div>
                </div>

                <table className="mt-4 w-full border-collapse border border-slate-800 text-[11px]">
                  <thead>
                    <tr className="bg-slate-900 text-white">
                      <th className="border border-slate-800 px-2.5 py-2 text-left font-bold">
                        NAME OF THE PARTY
                      </th>
                      <th className="border border-slate-800 px-2.5 py-2 text-right font-bold w-32">
                        AMOUNT PAYABLE
                      </th>
                      <th className="border border-slate-800 px-2.5 py-2 text-right font-bold w-32">
                        AMOUNT APPROVED
                      </th>
                      <th className="border border-slate-800 px-2.5 py-2 text-left font-bold w-36">
                        REMARKS
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {LIABILITY_CATEGORIES.map((cat) => {
                      const items = effectiveSheetForExport.items.filter(
                        (it) => it.category === cat
                      );
                      if (items.length === 0) return null;
                      const catPay = items.reduce(
                        (s, it) => s + (Number(it.amountPayable) || 0),
                        0
                      );
                      const catAppr = items.reduce(
                        (s, it) =>
                          s +
                          (it.amountApproved !== null && it.amountApproved !== undefined
                            ? Number(it.amountApproved) || 0
                            : 0),
                        0
                      );
                      return (
                        <React.Fragment key={cat}>
                          <tr className="bg-slate-100 font-bold text-slate-900">
                            <td className="border border-slate-800 px-2.5 py-1.5">
                              {cat}
                            </td>
                            <td className="border border-slate-800 px-2.5 py-1.5 text-right font-mono tabular-nums">
                              {formatInrSigned(catPay, false)}
                            </td>
                            <td className="border border-slate-800 px-2.5 py-1.5 text-right font-mono tabular-nums text-emerald-800">
                              {catAppr !== 0 ? formatInrSigned(catAppr, false) : ''}
                            </td>
                            <td className="border border-slate-800 px-2.5 py-1.5" />
                          </tr>
                          {items.map((it) => (
                            <tr key={it.id}>
                              <td className="border border-slate-800 px-2.5 py-1">
                                {it.partyName}
                              </td>
                              <td className="border border-slate-800 px-2.5 py-1 text-right font-mono tabular-nums">
                                {it.amountPayable === 0
                                  ? ''
                                  : formatInrSigned(it.amountPayable, false)}
                              </td>
                              <td className="border border-slate-800 px-2.5 py-1 text-right font-mono tabular-nums">
                                {it.amountApproved !== null &&
                                it.amountApproved !== undefined &&
                                it.amountApproved !== 0
                                  ? formatInrSigned(it.amountApproved, false)
                                  : ''}
                              </td>
                              <td className="border border-slate-800 px-2.5 py-1">
                                {it.remarks}
                              </td>
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    })}
                    <tr className="bg-slate-900 font-bold text-white">
                      <td className="border border-slate-800 px-2.5 py-2">
                        Grand Total
                      </td>
                      <td className="border border-slate-800 px-2.5 py-2 text-right font-mono tabular-nums">
                        {formatInrSigned(summary.totalPayable, false)}
                      </td>
                      <td className="border border-slate-800 px-2.5 py-2 text-right font-mono tabular-nums text-emerald-300">
                        {summary.totalApproved !== 0
                          ? formatInrSigned(summary.totalApproved, false)
                          : '-'}
                      </td>
                      <td className="border border-slate-800 px-2.5 py-2">
                        {effectiveSheetForExport.managementNotes || ''}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Sign-off Footer */}
                <div className="mt-10 flex items-end justify-between text-xs text-slate-600">
                  <div className="w-52 border-t border-slate-400 pt-1.5">
                    <p className="font-semibold text-slate-800">Prepared By (Accounts)</p>
                    <p className="text-[11px]">{effectiveSheetForExport.createdBy}</p>
                  </div>
                  <div className="w-56 border-t border-slate-400 pt-1.5 text-right">
                    <p className="font-semibold text-slate-800">Approved By (Management)</p>
                    <p className="text-[11px]">
                      {effectiveSheetForExport.managementReviewedBy || 'Pending Sign-Off'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
