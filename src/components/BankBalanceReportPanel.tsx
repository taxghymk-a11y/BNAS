import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Landmark,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  BankAccountBalanceSheet,
  BankAccountCategory,
  BankBalanceReportRecord,
  BankReconciliationLineItem,
} from '../types';
import {
  computeBankAccountSummary,
  exportBankBalanceReport,
  formatBankBalanceAmount,
  formatLedgerDdMmYyyy,
} from '../utils/exporters';

interface BankBalanceReportPanelProps {
  mode: 'finance' | 'management';
  onNotice?: (msg: string) => void;
}

const toDotDate = (iso: string): string =>
  formatLedgerDdMmYyyy(iso).replace(/-/g, '.');

export const BankBalanceReportPanel: React.FC<BankBalanceReportPanelProps> = ({
  mode,
  onNotice,
}) => {
  const { db, currentUser, apiRequest, refreshState } = useApp();

  const sortedReports = useMemo(
    () =>
      [...(db.bankBalanceReports || [])].sort((a, b) =>
        (b.asOnDate || '').localeCompare(a.asOnDate || '')
      ),
    [db.bankBalanceReports]
  );

  const [selectedReportId, setSelectedReportId] = useState<string>(
    sortedReports[0]?.id || ''
  );
  const [pendingReportId, setPendingReportId] = useState<string | null>(null);

  useEffect(() => {
    if (pendingReportId && sortedReports.some((r) => r.id === pendingReportId)) {
      setPendingReportId(null);
      return;
    }
    if (
      !pendingReportId &&
      sortedReports.length > 0 &&
      !sortedReports.some((r) => r.id === selectedReportId)
    ) {
      setSelectedReportId(sortedReports[0].id);
    }
  }, [sortedReports, selectedReportId, pendingReportId]);

  const activeReport: BankBalanceReportRecord | undefined = useMemo(
    () =>
      sortedReports.find((r) => r.id === selectedReportId) || sortedReports[0],
    [sortedReports, selectedReportId]
  );

  // Local draft state for Prepare -> Save -> Submit workflow
  const [isPreparing, setIsPreparing] = useState<boolean>(false);
  const [draftSavedOnce, setDraftSavedOnce] = useState<boolean>(false);
  const [draftAsOnDate, setDraftAsOnDate] = useState<string>('');
  const [draftAccounts, setDraftAccounts] = useState<BankAccountBalanceSheet[]>(
    []
  );
  const [draftFinanceNotes, setDraftFinanceNotes] = useState<string>('');
  const [draftManagementNotes, setDraftManagementNotes] = useState<string>('');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const hydrateDraftFromReport = (rep: BankBalanceReportRecord) => {
    setDraftAsOnDate(rep.asOnDate);
    setDraftAccounts(
      rep.accounts.map((acc) => ({
        ...acc,
        chequesIssued: (acc.chequesIssued || []).map((c) => ({ ...c })),
        chequesDeposited: (acc.chequesDeposited || []).map((c) => ({ ...c })),
      }))
    );
    setDraftFinanceNotes(rep.financeNotes || '');
    setDraftManagementNotes(rep.managementNotes || '');
    setHasUnsavedChanges(false);
  };

  // Sync draft when switching selected report or receiving WebSocket updates
  useEffect(() => {
    if (!activeReport) return;
    hydrateDraftFromReport(activeReport);
  }, [activeReport?.id, activeReport?.updatedAt]);

  // Modals & UI feedback
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newReportDate, setNewReportDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [cloneFromLatest, setCloneFromLatest] = useState(true);
  const [keepPendingCheques, setKeepPendingCheques] = useState(true);

  const [showAddAccountModal, setShowAddAccountModal] = useState(false);
  const [newBankTitle, setNewBankTitle] = useState('');
  const [newAccountNo, setNewAccountNo] = useState('');
  const [newAccountType, setNewAccountType] =
    useState<BankAccountCategory>('OD');
  const [newOdLimit, setNewOdLimit] = useState('');
  const [newBankBal, setNewBankBal] = useState('');

  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewAccountId, setPreviewAccountId] = useState<string | 'ALL'>(
    'ALL'
  );

  const [saving, setSaving] = useState(false);
  const [localMsg, setLocalMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pushNotice = (msg: string) => {
    setLocalMsg(msg);
    setErrorMsg(null);
    onNotice?.(msg);
  };

  // Effective report object used for live calculations, PDF preview & downloads
  const effectiveReport: BankBalanceReportRecord | null = useMemo(() => {
    if (!activeReport) return null;
    if (isPreparing) {
      return {
        ...activeReport,
        asOnDate: draftAsOnDate || activeReport.asOnDate,
        accounts: draftAccounts,
        financeNotes: draftFinanceNotes,
        managementNotes:
          mode === 'management' ? draftManagementNotes : activeReport.managementNotes,
      };
    }
    return {
      ...activeReport,
      managementNotes:
        mode === 'management' ? draftManagementNotes : activeReport.managementNotes,
    };
  }, [
    activeReport,
    isPreparing,
    mode,
    draftAsOnDate,
    draftAccounts,
    draftFinanceNotes,
    draftManagementNotes,
  ]);

  const handleStartPrepare = () => {
    if (!activeReport) return;
    hydrateDraftFromReport(activeReport);
    setIsPreparing(true);
    setDraftSavedOnce(false);
    setErrorMsg(null);
    setLocalMsg(
      `Prepare mode enabled for ${activeReport.reportNo} (AS ON ${toDotDate(
        activeReport.asOnDate
      )}). Update balances & cheques, then Save and Submit.`
    );
  };

  const handleCancelPrepare = () => {
    if (activeReport) {
      hydrateDraftFromReport(activeReport);
    }
    setIsPreparing(false);
    setDraftSavedOnce(false);
    setErrorMsg(null);
  };

  const consolidatedMetrics = useMemo(() => {
    const accounts = effectiveReport?.accounts || [];
    let totalIssued = 0;
    let totalDeposited = 0;
    let totalAvailableSum = 0;
    let positiveCashTotal = 0;
    let odHeadroomTotal = 0;

    const perBank = accounts.map((acc) => {
      const t = computeBankAccountSummary(acc);
      totalIssued += t.chequesIssuedTotal;
      totalDeposited += t.chequesDepositedTotal;
      totalAvailableSum += t.availableBankBalance;
      if (acc.accountType === 'OD') {
        if (t.availableBankBalance < 0) {
          odHeadroomTotal += Math.abs(t.availableBankBalance);
        }
      } else {
        positiveCashTotal += t.availableBankBalance;
      }
      return { acc, totals: t };
    });

    return {
      perBank,
      totalIssued: Number(totalIssued.toFixed(2)),
      totalDeposited: Number(totalDeposited.toFixed(2)),
      totalAvailableSum: Number(totalAvailableSum.toFixed(2)),
      positiveCashTotal: Number(positiveCashTotal.toFixed(2)),
      odHeadroomTotal: Number(odHeadroomTotal.toFixed(2)),
    };
  }, [effectiveReport]);

  // Finance mutations on local draft
  const updateAccountField = (
    accId: string,
    patch: Partial<BankAccountBalanceSheet>
  ) => {
    setDraftAccounts((prev) =>
      prev.map((a) => (a.id === accId ? { ...a, ...patch } : a))
    );
    setHasUnsavedChanges(true);
  };

  const removeAccount = (accId: string) => {
    setDraftAccounts((prev) => prev.filter((a) => a.id !== accId));
    setHasUnsavedChanges(true);
  };

  const addReconRow = (
    accId: string,
    bucket: 'chequesIssued' | 'chequesDeposited'
  ) => {
    const newRow: BankReconciliationLineItem = {
      id: `${bucket === 'chequesIssued' ? 'ci' : 'cd'}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 6)}`,
      date: '',
      particulars: '',
      chequeNo: '',
      amount: 0,
      remarks: '',
      highlightBlue: false,
    };
    setDraftAccounts((prev) =>
      prev.map((a) =>
        a.id === accId ? { ...a, [bucket]: [...(a[bucket] || []), newRow] } : a
      )
    );
    setHasUnsavedChanges(true);
  };

  const updateReconRow = (
    accId: string,
    bucket: 'chequesIssued' | 'chequesDeposited',
    rowId: string,
    patch: Partial<BankReconciliationLineItem>
  ) => {
    setDraftAccounts((prev) =>
      prev.map((a) => {
        if (a.id !== accId) return a;
        return {
          ...a,
          [bucket]: (a[bucket] || []).map((r) =>
            r.id === rowId ? { ...r, ...patch } : r
          ),
        };
      })
    );
    setHasUnsavedChanges(true);
  };

  const removeReconRow = (
    accId: string,
    bucket: 'chequesIssued' | 'chequesDeposited',
    rowId: string
  ) => {
    setDraftAccounts((prev) =>
      prev.map((a) => {
        if (a.id !== accId) return a;
        return {
          ...a,
          [bucket]: (a[bucket] || []).filter((r) => r.id !== rowId),
        };
      })
    );
    setHasUnsavedChanges(true);
  };

  const handleAddAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBankTitle.trim()) return;
    const isOd = newAccountType === 'OD';
    const created: BankAccountBalanceSheet = {
      id: `ba-${Date.now()}`,
      bankTitle: newBankTitle.trim().toUpperCase(),
      accountNo: newAccountNo.trim(),
      accountType: newAccountType,
      odDateLabel: isOd ? 'BANK OD' : '',
      odParticulars: isOd ? 'OD BALANCE' : '',
      odLimitAmount: isOd ? Number(newOdLimit) || 0 : 0,
      odRemarks: '',
      bankParticulars: isOd ? 'BALANCE AS PER BANK = UTILIZE' : 'BALANCE',
      bankBalanceAmount: Number(newBankBal) || 0,
      bankRemarks: '',
      chequesIssued: [],
      chequesDeposited: [],
    };
    setDraftAccounts((prev) => [...prev, created]);
    setHasUnsavedChanges(true);
    setShowAddAccountModal(false);
    setNewBankTitle('');
    setNewAccountNo('');
    setNewOdLimit('');
    setNewBankBal('');
  };

  // Persist Save (Draft) or Save & Submit to Management
  const handleSaveFinance = async (
    nextStatus?: BankBalanceReportRecord['status']
  ) => {
    if (!activeReport) return;
    const effectiveDate = isPreparing ? draftAsOnDate : activeReport.asOnDate;
    if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(effectiveDate)) {
      setErrorMsg('Please select a valid As On Date.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await apiRequest(`/api/bank-balance-reports/${activeReport.id}`, 'PUT', {
        asOnDate: effectiveDate,
        accounts: isPreparing ? draftAccounts : activeReport.accounts,
        financeNotes: isPreparing ? draftFinanceNotes : activeReport.financeNotes,
        status: nextStatus || activeReport.status,
        actor: currentUser.name,
      });
      await refreshState();
      setHasUnsavedChanges(false);
      if (nextStatus === 'Submitted to Management') {
        setIsPreparing(false);
        setDraftSavedOnce(false);
        pushNotice(
          `Bank Balance Report AS ON ${toDotDate(
            effectiveDate
          )} saved and submitted to Management Dashboard.`
        );
      } else {
        setDraftSavedOnce(true);
        pushNotice(
          `Prepared draft saved for Bank Balance AS ON ${toDotDate(
            effectiveDate
          )}. Click Save & Submit when ready to sync to Management.`
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save Bank Balance Report.'
      );
    } finally {
      setSaving(false);
    }
  };

  // Create new dated report and immediately open in Prepare mode
  const handleCreateNewReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(newReportDate)) {
      setErrorMsg('Valid As On Date is required.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const created = (await apiRequest('/api/bank-balance-reports', 'POST', {
        asOnDate: newReportDate,
        cloneFromId: cloneFromLatest ? activeReport?.id : undefined,
        keepPendingCheques,
        status: 'Draft',
        actor: currentUser.name,
      })) as BankBalanceReportRecord;
      setPendingReportId(created.id);
      setSelectedReportId(created.id);
      hydrateDraftFromReport(created);
      setIsPreparing(true);
      setDraftSavedOnce(false);
      setShowCreateModal(false);
      await refreshState();
      pushNotice(
        `Preparing new Bank Balance Report ${created.reportNo} AS ON ${toDotDate(
          created.asOnDate
        )} — update balances & cheques below, then Save and Submit.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to create Bank Balance Report.'
      );
    } finally {
      setSaving(false);
    }
  };

  // Management Review & Sync back to Finance
  const handleManagementReview = async () => {
    if (!activeReport) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await apiRequest(
        `/api/bank-balance-reports/${activeReport.id}/management-review`,
        'PATCH',
        {
          managementNotes: draftManagementNotes,
          markReviewed: true,
          actor: currentUser.name,
        }
      );
      pushNotice(
        `Management review saved for Bank Balance AS ON ${toDotDate(
          activeReport.asOnDate
        )} and synced with Finance.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to save Management review.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteReport = async () => {
    if (!activeReport || sortedReports.length <= 1) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await apiRequest(
        `/api/bank-balance-reports/${activeReport.id}`,
        'DELETE',
        { actor: currentUser.name }
      );
      pushNotice(`Deleted Bank Balance Report ${activeReport.reportNo}.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to delete report.'
      );
    } finally {
      setSaving(false);
    }
  };

  const displayDotDate = effectiveReport
    ? toDotDate(effectiveReport.asOnDate)
    : '—';

  const previewAccounts = useMemo(() => {
    if (!effectiveReport) return [];
    if (previewAccountId === 'ALL') return effectiveReport.accounts;
    return effectiveReport.accounts.filter((a) => a.id === previewAccountId);
  }, [effectiveReport, previewAccountId]);

  if (!effectiveReport) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-3">
        <Landmark className="mx-auto h-8 w-8 text-slate-400" />
        <h3 className="font-display text-base font-bold text-slate-900">
          No Bank Balance Report Available
        </h3>
        <p className="text-xs text-slate-500">
          Create your first Bank Balance Report AS ON DD.MM.YYYY to track bank balances, OD utilization, and un-cleared cheques.
        </p>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
        >
          <Plus className="h-3.5 w-3.5" />
          Prepare New Bank Balance Report
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Feedback Banners */}
      {localMsg && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900 print:hidden">
          <span>{localMsg}</span>
          <button
            type="button"
            onClick={() => setLocalMsg(null)}
            className="text-emerald-700 hover:text-emerald-950"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-900 print:hidden">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-700 hover:text-red-950"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Top Control Bar & Report Date Selector */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-700">
              {mode === 'finance'
                ? 'Finance ↔ Management Live Sync'
                : 'Synced Live from Finance Dashboard'}
            </p>
            <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900">
              Bank Balance Reporting AS ON{' '}
              <span className="font-mono text-blue-700">{displayDotDate}</span>
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-700">
                {effectiveReport.reportNo}
              </span>
              <span aria-hidden="true"> · </span>
              {effectiveReport.accounts.length} Bank Account
              {effectiveReport.accounts.length === 1 ? '' : 's'}
              <span aria-hidden="true"> · </span>
              <span
                className={`font-semibold ${
                  effectiveReport.status === 'Management Reviewed'
                    ? 'text-emerald-700'
                    : effectiveReport.status === 'Submitted to Management'
                    ? 'text-blue-700'
                    : 'text-amber-700'
                }`}
              >
                {effectiveReport.status}
              </span>
              {hasUnsavedChanges && (
                <span className="ml-2 font-semibold text-amber-700">
                  · Unsaved edits
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
            {/* Switch saved dated reports */}
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
              <Calendar className="h-3.5 w-3.5 text-slate-500" />
              <select
                aria-label="Select Bank Balance Report Date"
                value={activeReport?.id || ''}
                onChange={(e) => {
                  setSelectedReportId(e.target.value);
                  setIsPreparing(false);
                  setDraftSavedOnce(false);
                }}
                className="bg-transparent font-mono text-xs font-semibold text-slate-800 focus:outline-none"
              >
                {sortedReports.map((r) => (
                  <option key={r.id} value={r.id}>
                    AS ON {toDotDate(r.asOnDate)} ({r.reportNo}) — {r.status}
                  </option>
                ))}
              </select>
            </div>

            {!isPreparing && (
              <>
                <button
                  type="button"
                  onClick={handleStartPrepare}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Prepare
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-700 hover:border-blue-700 hover:bg-blue-50 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Prepare New Date
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setPreviewAccountId('ALL');
                setShowPreviewModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-blue-700 hover:bg-blue-50 hover:text-blue-700 whitespace-nowrap"
            >
              <Eye className="h-3.5 w-3.5" />
              View PDF Statement
            </button>

            <button
              type="button"
              onClick={() => exportBankBalanceReport(effectiveReport, 'pdf')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Download PDF ({displayDotDate})
            </button>

            <button
              type="button"
              onClick={() => exportBankBalanceReport(effectiveReport, 'excel')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-emerald-700 hover:border-emerald-600 hover:bg-emerald-50 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Excel
            </button>
          </div>
        </div>

        {/* Hairline Consolidated Bank KPI Strip */}
        <div className="grid grid-cols-1 divide-y divide-slate-200 bg-slate-50/70 sm:grid-cols-2 lg:grid-cols-4 sm:divide-y-0 sm:divide-x">
          {consolidatedMetrics.perBank.slice(0, 3).map(({ acc, totals }) => (
            <div key={acc.id} className="px-5 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-slate-600 truncate">
                  {acc.bankTitle}
                </p>
                <span className="font-mono text-[10px] text-slate-400">
                  A/C {acc.accountNo}
                </span>
              </div>
              <p
                className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                  totals.availableBankBalance < 0
                    ? 'text-slate-900'
                    : 'text-emerald-700'
                }`}
              >
                ₹{formatBankBalanceAmount(totals.availableBankBalance)}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                {acc.accountType === 'OD'
                  ? `OD Limit ₹${formatBankBalanceAmount(
                      totals.odLimitAmount
                    )} · Issued ₹${formatBankBalanceAmount(
                      totals.chequesIssuedTotal
                    )}`
                  : `Issued ₹${formatBankBalanceAmount(
                      totals.chequesIssuedTotal
                    )} · Deposit ₹${formatBankBalanceAmount(
                      totals.chequesDepositedTotal
                    )}`}
              </p>
            </div>
          ))}

          <div className="px-5 py-3.5">
            <p className="text-[11px] font-semibold text-slate-600">
              Un-Cleared Cheques &amp; OD Headroom
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-blue-700 tabular-nums">
              ₹{formatBankBalanceAmount(consolidatedMetrics.totalIssued)}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
              Issued Not Cleared · Deposit ₹
              {formatBankBalanceAmount(consolidatedMetrics.totalDeposited)}
            </p>
          </div>
        </div>

        {/* Prepare -> Save -> Submit Workflow Bar */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 border-t px-6 py-3.5 print:hidden ${
            isPreparing
              ? 'border-blue-200 bg-blue-50/70'
              : 'border-slate-200 bg-white'
          }`}
        >
          {isPreparing ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-900">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-blue-700 font-mono text-[11px] font-bold text-white">
                    1
                  </span>
                  <span>Preparing</span>
                  <span className="text-slate-400">→</span>
                  <span
                    className={`inline-flex h-5 w-5 items-center justify-center rounded-md font-mono text-[11px] font-bold ${
                      draftSavedOnce
                        ? 'bg-emerald-700 text-white'
                        : 'bg-white border border-slate-300 text-slate-700'
                    }`}
                  >
                    2
                  </span>
                  <span
                    className={
                      draftSavedOnce ? 'text-emerald-800' : 'text-slate-600'
                    }
                  >
                    {draftSavedOnce ? 'Saved' : 'Save'}
                  </span>
                  <span className="text-slate-400">→</span>
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-md border border-slate-300 bg-white font-mono text-[11px] font-bold text-slate-700">
                    3
                  </span>
                  <span className="text-slate-600">Submit</span>
                </div>

                <span className="hidden h-4 w-px bg-blue-200 sm:inline-block" />

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <span>As On Date:</span>
                  <input
                    type="date"
                    value={draftAsOnDate}
                    onChange={(e) => {
                      setDraftAsOnDate(e.target.value);
                      setHasUnsavedChanges(true);
                    }}
                    className="rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setShowAddAccountModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-800 hover:border-blue-700 hover:bg-blue-100 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Bank Account
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {sortedReports.length > 1 && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleDeleteReport}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-500 hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleCancelPrepare}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveFinance('Draft')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-700 bg-white px-3.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50 whitespace-nowrap"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? 'Saving...' : 'Save'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveFinance('Submitted to Management')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
                >
                  <Send className="h-3.5 w-3.5" />
                  {saving ? 'Submitting...' : 'Save & Submit'}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">
                  Workflow: 1. Prepare → 2. Save → 3. Save &amp; Submit
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  |
                </span>
                <span>
                  Click <strong className="text-blue-700">Prepare</strong> to update bank balances &amp; un-cleared cheques, or{' '}
                  <strong className="text-slate-800">Prepare New Date</strong> for a new dated statement.
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleStartPrepare}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  {effectiveReport.status === 'Draft'
                    ? 'Continue Preparing'
                    : 'Prepare Report'}
                </button>
                {effectiveReport.status === 'Draft' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveFinance('Submitted to Management')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Submit to Management
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Individual Bank Account Balance & Reconciliation Cards */}
      <div className="space-y-5">
        {consolidatedMetrics.perBank.map(({ acc, totals }, accIndex) => (
          <div
            key={acc.id}
            className="rounded-xl border border-slate-200 bg-white overflow-hidden"
          >
            {/* Bank Card Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-6 py-4">
              <div className="flex flex-wrap items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700">
                  <Building2 className="h-4 w-4" />
                </div>
                {isPreparing ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={acc.bankTitle}
                      onChange={(e) =>
                        updateAccountField(acc.id, {
                          bankTitle: e.target.value,
                        })
                      }
                      aria-label="Bank Name"
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-display text-sm font-bold uppercase text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                    <div className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <span className="font-semibold">A/C NO:</span>
                      <input
                        type="text"
                        value={acc.accountNo}
                        onChange={(e) =>
                          updateAccountField(acc.id, {
                            accountNo: e.target.value,
                          })
                        }
                        aria-label="Account Number"
                        className="w-40 rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <select
                      value={acc.accountType}
                      onChange={(e) =>
                        updateAccountField(acc.id, {
                          accountType: e.target.value as BankAccountCategory,
                        })
                      }
                      aria-label="Account Type"
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700"
                    >
                      <option value="OD">OD Account</option>
                      <option value="CURRENT">Current / CC Account</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <h3 className="font-display text-sm font-bold uppercase tracking-wide text-slate-900">
                      {accIndex + 1}. {acc.bankTitle} BALANCE AS ON{' '}
                      <span className="font-mono text-blue-700">
                        {displayDotDate}
                      </span>
                    </h3>
                    <p className="font-mono text-xs text-slate-600">
                      A/C NO: <strong className="text-slate-900">{acc.accountNo}</strong>{' '}
                      · {acc.accountType === 'OD' ? 'Overdraft (OD)' : 'Current / CC'}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewAccountId(acc.id);
                    setShowPreviewModal(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-blue-700 hover:text-blue-700"
                >
                  <Eye className="h-3 w-3" />
                  View Page
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportBankBalanceReport(effectiveReport, 'pdf', acc.id)
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:border-slate-900 hover:bg-slate-900 hover:text-white"
                >
                  <Download className="h-3 w-3" />
                  PDF
                </button>
                {isPreparing && draftAccounts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeAccount(acc.id)}
                    title="Remove this bank account from report"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-500 hover:border-red-300 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Bank Statement Reconciliation Table (Matches Attached PDF Layout) */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="w-36 px-4 py-2.5 font-semibold">DATE</th>
                    <th className="px-4 py-2.5 font-semibold">PARTICULARS</th>
                    <th className="w-36 px-4 py-2.5 font-semibold">CHEQUE NO</th>
                    <th className="w-40 px-4 py-2.5 text-right font-semibold">
                      AMOUNT (₹)
                    </th>
                    <th className="w-48 px-4 py-2.5 font-semibold">REMARKS</th>
                    {isPreparing && (
                      <th className="w-24 px-3 py-2.5 text-right font-semibold print:hidden">
                        Action
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {/* OD Limit Row (OD accounts only) */}
                  {acc.accountType === 'OD' && (
                    <tr className="bg-white">
                      <td className="px-4 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                        {isPreparing ? (
                          <input
                            type="text"
                            value={acc.odDateLabel || ''}
                            placeholder={displayDotDate}
                            onChange={(e) =>
                              updateAccountField(acc.id, {
                                odDateLabel: e.target.value,
                              })
                            }
                            className="w-full rounded border border-slate-200 px-2 py-1 font-mono text-xs text-slate-800"
                          />
                        ) : (
                          acc.odDateLabel || displayDotDate
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {isPreparing ? (
                          <input
                            type="text"
                            value={acc.odParticulars || ''}
                            onChange={(e) =>
                              updateAccountField(acc.id, {
                                odParticulars: e.target.value,
                              })
                            }
                            placeholder="OD BALANCE / ADJUSTMENT"
                            className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-medium text-slate-900"
                          />
                        ) : (
                          acc.odParticulars || 'OD BALANCE'
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-slate-400">—</td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {isPreparing ? (
                          <input
                            type="number"
                            step="0.01"
                            value={acc.odLimitAmount}
                            onChange={(e) =>
                              updateAccountField(acc.id, {
                                odLimitAmount: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full rounded border border-slate-200 px-2 py-1 text-right font-mono text-xs font-semibold text-slate-900"
                          />
                        ) : (
                          formatBankBalanceAmount(totals.odLimitAmount)
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {isPreparing ? (
                          <input
                            type="text"
                            value={acc.odRemarks || ''}
                            onChange={(e) =>
                              updateAccountField(acc.id, {
                                odRemarks: e.target.value,
                              })
                            }
                            placeholder="Optional remarks"
                            className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-700"
                          />
                        ) : (
                          acc.odRemarks || ''
                        )}
                      </td>
                      {isPreparing && <td className="px-3 py-2.5 print:hidden" />}
                    </tr>
                  )}

                  {/* Bank Balance / Utilized Row */}
                  <tr className="bg-white">
                    <td className="px-4 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                      {acc.accountType === 'OD' && !acc.odDateLabel
                        ? ''
                        : displayDotDate}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      {isPreparing ? (
                        <input
                          type="text"
                          value={acc.bankParticulars}
                          onChange={(e) =>
                            updateAccountField(acc.id, {
                              bankParticulars: e.target.value,
                            })
                          }
                          className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-medium text-slate-900"
                        />
                      ) : (
                        acc.bankParticulars
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-400">—</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {isPreparing ? (
                        <input
                          type="number"
                          step="0.01"
                          value={acc.bankBalanceAmount}
                          onChange={(e) =>
                            updateAccountField(acc.id, {
                              bankBalanceAmount: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full rounded border border-slate-200 px-2 py-1 text-right font-mono text-xs font-semibold text-slate-900"
                        />
                      ) : (
                        formatBankBalanceAmount(totals.bankBalanceAmount)
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {isPreparing ? (
                        <input
                          type="text"
                          value={acc.bankRemarks || ''}
                          onChange={(e) =>
                            updateAccountField(acc.id, {
                              bankRemarks: e.target.value,
                            })
                          }
                          placeholder="Optional remarks"
                          className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-700"
                        />
                      ) : (
                        acc.bankRemarks || ''
                      )}
                    </td>
                    {isPreparing && <td className="px-3 py-2.5 print:hidden" />}
                  </tr>

                  {/* Subtotal: BALANCE AFTER OD */}
                  <tr className="bg-slate-50 font-semibold">
                    <td colSpan={3} className="px-4 py-2.5 text-slate-900">
                      {acc.accountType === 'OD'
                        ? 'BALANCE AFTER OD'
                        : 'BALANCE AS PER BANK SUBTOTAL'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatBankBalanceAmount(totals.balanceAfterOd)}
                    </td>
                    <td colSpan={isPreparing ? 2 : 1} className="px-4 py-2.5" />
                  </tr>

                  {/* CHEQUE ISSUED NOT YET CLEARED Section Header */}
                  <tr className="bg-amber-50/70">
                    <td
                      colSpan={3}
                      className="px-4 py-2.5 font-bold text-slate-900"
                    >
                      CHEQUE ISSUED NOT YET CLEARED
                      <span className="ml-2 font-mono text-[11px] font-normal text-slate-500">
                        ({(acc.chequesIssued || []).length} entr
                        {(acc.chequesIssued || []).length === 1 ? 'y' : 'ies'})
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatBankBalanceAmount(totals.chequesIssuedTotal, true)}
                    </td>
                    <td className="px-4 py-2.5" />
                    {isPreparing && (
                      <td className="px-3 py-2 text-right print:hidden">
                        <button
                          type="button"
                          onClick={() => addReconRow(acc.id, 'chequesIssued')}
                          className="inline-flex items-center gap-1 rounded border border-blue-200 bg-white px-2 py-1 text-[11px] font-semibold text-blue-700 hover:border-blue-700 hover:bg-blue-50 whitespace-nowrap"
                        >
                          <Plus className="h-3 w-3" />
                          Add Row
                        </button>
                      </td>
                    )}
                  </tr>

                  {(acc.chequesIssued || []).length === 0 ? (
                    <tr>
                      <td
                        colSpan={isPreparing ? 6 : 5}
                        className="px-4 py-2.5 text-[11px] italic text-slate-400"
                      >
                        No un-cleared issued cheques.
                      </td>
                    </tr>
                  ) : (
                    (acc.chequesIssued || []).map((row) => (
                      <tr
                        key={row.id}
                        className={
                          row.highlightBlue
                            ? 'bg-sky-50/60 text-blue-800'
                            : 'hover:bg-slate-50/70'
                        }
                      >
                        <td className="px-4 py-2 font-mono whitespace-nowrap">
                          {isPreparing ? (
                            <input
                              type="text"
                              value={row.date}
                              placeholder="15-Sep-26"
                              onChange={(e) =>
                                updateReconRow(acc.id, 'chequesIssued', row.id, {
                                  date: e.target.value,
                                })
                              }
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-800"
                            />
                          ) : (
                            row.date
                          )}
                        </td>
                        <td
                          className={`px-4 py-2 font-medium ${
                            row.highlightBlue ? 'text-blue-700' : 'text-slate-900'
                          }`}
                        >
                          {isPreparing ? (
                            <input
                              type="text"
                              value={row.particulars}
                              placeholder="Party / Expense Particulars"
                              onChange={(e) =>
                                updateReconRow(acc.id, 'chequesIssued', row.id, {
                                  particulars: e.target.value,
                                })
                              }
                              className={`w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs ${
                                row.highlightBlue
                                  ? 'font-semibold text-blue-700'
                                  : 'text-slate-900'
                              }`}
                            />
                          ) : (
                            row.particulars
                          )}
                        </td>
                        <td className="px-4 py-2 font-mono whitespace-nowrap">
                          {isPreparing ? (
                            <input
                              type="text"
                              value={row.chequeNo}
                              placeholder="006139"
                              onChange={(e) =>
                                updateReconRow(acc.id, 'chequesIssued', row.id, {
                                  chequeNo: e.target.value,
                                })
                              }
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-800"
                            />
                          ) : (
                            row.chequeNo
                          )}
                        </td>
                        <td
                          className={`px-4 py-2 text-right font-mono tabular-nums whitespace-nowrap ${
                            row.highlightBlue
                              ? 'font-semibold text-blue-700'
                              : 'text-slate-900'
                          }`}
                        >
                          {isPreparing ? (
                            <input
                              type="number"
                              step="0.01"
                              value={row.amount}
                              onChange={(e) =>
                                updateReconRow(acc.id, 'chequesIssued', row.id, {
                                  amount: Number(e.target.value) || 0,
                                })
                              }
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-right font-mono text-xs text-slate-900"
                            />
                          ) : (
                            formatBankBalanceAmount(row.amount)
                          )}
                        </td>
                        <td className="px-4 py-2 text-slate-600">
                          {isPreparing ? (
                            <input
                              type="text"
                              value={row.remarks}
                              placeholder="Remarks"
                              onChange={(e) =>
                                updateReconRow(acc.id, 'chequesIssued', row.id, {
                                  remarks: e.target.value,
                                })
                              }
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                            />
                          ) : (
                            row.remarks
                          )}
                        </td>
                        {isPreparing && (
                          <td className="px-3 py-2 text-right whitespace-nowrap print:hidden">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                title="Toggle blue highlight in statement & PDF"
                                onClick={() =>
                                  updateReconRow(
                                    acc.id,
                                    'chequesIssued',
                                    row.id,
                                    { highlightBlue: !row.highlightBlue }
                                  )
                                }
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                                  row.highlightBlue
                                    ? 'border-blue-600 bg-blue-600 text-white'
                                    : 'border-slate-200 bg-white text-slate-500 hover:border-blue-400 hover:text-blue-700'
                                }`}
                              >
                                Blue
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  removeReconRow(
                                    acc.id,
                                    'chequesIssued',
                                    row.id
                                  )
                                }
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                title="Delete row"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))
                  )}

                  {/* CHEQUE DEPOSIT NOT YET CLEARED Section Header */}
                  <tr className="bg-sky-50/70">
                    <td
                      colSpan={3}
                      className="px-4 py-2.5 font-bold text-slate-900"
                    >
                      CHEQUE DEPOSIT NOT YET CLEARED
                      <span className="ml-2 font-mono text-[11px] font-normal text-slate-500">
                        ({(acc.chequesDeposited || []).length} entr
                        {(acc.chequesDeposited || []).length === 1
                          ? 'y'
                          : 'ies'}
                        )
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatBankBalanceAmount(
                        totals.chequesDepositedTotal,
                        true
                      )}
                    </td>
                    <td className="px-4 py-2.5" />
                    {isPreparing && (
                      <td className="px-3 py-2 text-right print:hidden">
                        <button
                          type="button"
                          onClick={() =>
                            addReconRow(acc.id, 'chequesDeposited')
                          }
                          className="inline-flex items-center gap-1 rounded border border-blue-200 bg-white px-2 py-1 text-[11px] font-semibold text-blue-700 hover:border-blue-700 hover:bg-blue-50 whitespace-nowrap"
                        >
                          <Plus className="h-3 w-3" />
                          Add Row
                        </button>
                      </td>
                    )}
                  </tr>

                  {(acc.chequesDeposited || []).length === 0 ? (
                    <tr>
                      <td
                        colSpan={isPreparing ? 6 : 5}
                        className="px-4 py-2.5 text-[11px] italic text-slate-400"
                      >
                        No un-cleared cheque deposits.
                      </td>
                    </tr>
                  ) : (
                    (acc.chequesDeposited || []).map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2 font-mono whitespace-nowrap">
                          {isPreparing ? (
                            <input
                              type="text"
                              value={row.date}
                              placeholder="07-Dec-26"
                              onChange={(e) =>
                                updateReconRow(
                                  acc.id,
                                  'chequesDeposited',
                                  row.id,
                                  { date: e.target.value }
                                )
                              }
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-800"
                            />
                          ) : (
                            row.date
                          )}
                        </td>
                        <td className="px-4 py-2 font-medium text-slate-900">
                          {isPreparing ? (
                            <input
                              type="text"
                              value={row.particulars}
                              placeholder="Client / Deposit Particulars"
                              onChange={(e) =>
                                updateReconRow(
                                  acc.id,
                                  'chequesDeposited',
                                  row.id,
                                  { particulars: e.target.value }
                                )
                              }
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900"
                            />
                          ) : (
                            row.particulars
                          )}
                        </td>
                        <td className="px-4 py-2 font-mono whitespace-nowrap">
                          {isPreparing ? (
                            <input
                              type="text"
                              value={row.chequeNo}
                              placeholder="Cheque No"
                              onChange={(e) =>
                                updateReconRow(
                                  acc.id,
                                  'chequesDeposited',
                                  row.id,
                                  { chequeNo: e.target.value }
                                )
                              }
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-800"
                            />
                          ) : (
                            row.chequeNo
                          )}
                        </td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                          {isPreparing ? (
                            <input
                              type="number"
                              step="0.01"
                              value={row.amount}
                              onChange={(e) =>
                                updateReconRow(
                                  acc.id,
                                  'chequesDeposited',
                                  row.id,
                                  { amount: Number(e.target.value) || 0 }
                                )
                              }
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-right font-mono text-xs text-slate-900"
                            />
                          ) : (
                            formatBankBalanceAmount(row.amount)
                          )}
                        </td>
                        <td className="px-4 py-2 text-slate-600">
                          {isPreparing ? (
                            <input
                              type="text"
                              value={row.remarks}
                              placeholder="Remarks"
                              onChange={(e) =>
                                updateReconRow(
                                  acc.id,
                                  'chequesDeposited',
                                  row.id,
                                  { remarks: e.target.value }
                                )
                              }
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                            />
                          ) : (
                            row.remarks
                          )}
                        </td>
                        {isPreparing && (
                          <td className="px-3 py-2 text-right print:hidden">
                            <button
                              type="button"
                              onClick={() =>
                                removeReconRow(
                                  acc.id,
                                  'chequesDeposited',
                                  row.id
                                )
                              }
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                              title="Delete row"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}

                  {/* Green Highlighted AVAILABLE BANK BALANCE Row */}
                  <tr className="bg-lime-200/85 font-bold text-slate-950">
                    <td colSpan={2} className="px-4 py-3 text-xs tracking-wide">
                      AVAILABLE BANK BALANCE
                    </td>
                    <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                      {displayDotDate}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-bold tabular-nums whitespace-nowrap">
                      {formatBankBalanceAmount(totals.availableBankBalance)}
                    </td>
                    <td
                      colSpan={isPreparing ? 2 : 1}
                      className="px-4 py-3 text-[11px] font-medium text-slate-800"
                    >
                      {acc.accountType === 'OD' && totals.availableBankBalance < 0
                        ? `Unutilized OD Limit: ₹${formatBankBalanceAmount(
                            Math.abs(totals.availableBankBalance)
                          )}`
                        : ''}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      {/* Finance & Management Sync Notes / Sign-off Footer Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Finance Desk Remarks
            </label>
            {isPreparing ? (
              <textarea
                rows={2}
                value={draftFinanceNotes}
                onChange={(e) => {
                  setDraftFinanceNotes(e.target.value);
                  setHasUnsavedChanges(true);
                }}
                placeholder="Notes for Management regarding bank OD utilization, pending high-value cheques, or expected receipts..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            ) : (
              <div className="min-h-[54px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                {effectiveReport.financeNotes || 'No remarks added by Finance.'}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Management Review Remarks
            </label>
            {mode === 'management' ? (
              <textarea
                rows={2}
                value={draftManagementNotes}
                onChange={(e) => setDraftManagementNotes(e.target.value)}
                placeholder="Management directions on liquidity, cheque clearance, or OD adjustments..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            ) : (
              <div className="min-h-[54px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                {effectiveReport.managementNotes ||
                  'Awaiting Management review remarks.'}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 text-xs">
          <div className="text-slate-500">
            Last updated by{' '}
            <strong className="text-slate-800">
              {effectiveReport.updatedBy}
            </strong>
            {effectiveReport.managementReviewedBy && (
              <span>
                {' '}
                · Reviewed by{' '}
                <strong className="text-emerald-700">
                  {effectiveReport.managementReviewedBy}
                </strong>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {isPreparing && (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleCancelPrepare}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveFinance('Draft')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-700 bg-white px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? 'Saving...' : 'Save'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveFinance('Submitted to Management')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {saving ? 'Submitting...' : 'Save & Submit'}
                </button>
              </>
            )}

            {mode === 'management' && !isPreparing && (
              <button
                type="button"
                disabled={saving}
                onClick={handleManagementReview}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : 'Mark Reviewed & Sync to Finance'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ==================== CREATE NEW DATE REPORT MODAL ==================== */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  New Bank Balance Report (AS ON Date)
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Creates a dated snapshot synced between Finance &amp; Management.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateNewReport} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  As On Date (DD.MM.YYYY) *
                </label>
                <input
                  type="date"
                  required
                  value={newReportDate}
                  onChange={(e) => setNewReportDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={cloneFromLatest}
                  onChange={(e) => setCloneFromLatest(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Carry forward bank accounts &amp; OD limits from{' '}
                <strong className="font-mono">{displayDotDate}</strong>
              </label>

              {cloneFromLatest && (
                <label className="flex items-center gap-2 pl-5 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={keepPendingCheques}
                    onChange={(e) => setKeepPendingCheques(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Also carry forward un-cleared issued/deposited cheques
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {saving ? 'Preparing...' : 'Start Preparing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== ADD BANK ACCOUNT MODAL ==================== */}
      {showAddAccountModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setShowAddAccountModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Add Bank Account to Report
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Add another OD, CC, or Current account page to this statement.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddAccountModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddAccountSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Bank Title *
                </label>
                <input
                  type="text"
                  required
                  value={newBankTitle}
                  onChange={(e) => setNewBankTitle(e.target.value)}
                  placeholder="e.g. HDFC BANK / AXIS BANK OD"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Account Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={newAccountNo}
                    onChange={(e) => setNewAccountNo(e.target.value)}
                    placeholder="Account No"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Account Type
                  </label>
                  <select
                    value={newAccountType}
                    onChange={(e) =>
                      setNewAccountType(e.target.value as BankAccountCategory)
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    <option value="OD">OD Account</option>
                    <option value="CURRENT">Current / CC Account</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {newAccountType === 'OD' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      OD Limit / Balance (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={newOdLimit}
                      onChange={(e) => setNewOdLimit(e.target.value)}
                      placeholder="0.00"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                    />
                  </div>
                )}
                <div className={newAccountType === 'OD' ? '' : 'col-span-2'}>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {newAccountType === 'OD'
                      ? 'Balance As Per Bank = Utilize (₹)'
                      : 'Balance As Per Bank (₹)'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={newBankBal}
                    onChange={(e) => setNewBankBal(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddAccountModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Add Bank Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== VIEW STATEMENT / PDF PREVIEW MODAL ==================== */}
      {showPreviewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-5"
          onClick={() => setShowPreviewModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
          >
            {/* Preview Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5 print:hidden">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Bank Balance PDF Preview — AS ON {displayDotDate}
                </h3>
                <select
                  aria-label="Filter preview bank account"
                  value={previewAccountId}
                  onChange={(e) => setPreviewAccountId(e.target.value)}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                >
                  <option value="ALL">
                    All Banks ({effectiveReport.accounts.length} Pages)
                  </option>
                  {effectiveReport.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.bankTitle} (A/C {a.accountNo})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportBankBalanceReport(
                      effectiveReport,
                      'pdf',
                      previewAccountId === 'ALL' ? undefined : previewAccountId
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF ({displayDotDate})
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreviewModal(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Printable Exact-Format Statement Pages */}
            <div
              id="bnas-print-sheet"
              className="flex-1 overflow-y-auto bg-slate-100 p-5 space-y-6"
            >
              {previewAccounts.map((acc, idx) => {
                const t = computeBankAccountSummary(acc);
                const issuedPadCount = Math.max(
                  0,
                  3 - (acc.chequesIssued || []).length
                );
                const depositPadCount = Math.max(
                  0,
                  2 - (acc.chequesDeposited || []).length
                );
                return (
                  <div
                    key={acc.id}
                    className="mx-auto max-w-3xl rounded-md border border-slate-300 bg-white p-8 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h4 className="font-display text-base font-extrabold uppercase tracking-wide text-slate-950">
                          <span className="underline decoration-2 underline-offset-4">
                            {acc.bankTitle} BALANCE AS ON
                          </span>
                          <span className="ml-5 font-mono underline decoration-2 underline-offset-4">
                            {displayDotDate}
                          </span>
                        </h4>
                        <p className="mt-1.5 font-display text-base font-extrabold text-slate-950">
                          <span className="underline decoration-2 underline-offset-4">
                            A/C NO: {acc.accountNo}
                          </span>
                        </p>
                      </div>
                      <span className="font-mono text-[10px] text-slate-500">
                        Page {idx + 1} of {previewAccounts.length} ·{' '}
                        {effectiveReport.reportNo}
                      </span>
                    </div>

                    <div className="mt-5 overflow-x-auto">
                      <table className="w-full border-collapse border-2 border-slate-900 text-xs text-slate-950">
                        <thead>
                          <tr className="border-b-2 border-slate-900">
                            <th className="w-28 border border-slate-900 px-2.5 py-1.5 text-left font-bold">
                              DATE
                            </th>
                            <th className="border border-slate-900 px-2.5 py-1.5 text-left font-bold">
                              PARTICULARS
                            </th>
                            <th className="w-28 border border-slate-900 px-2.5 py-1.5 text-center font-bold">
                              CHEQUE NO
                            </th>
                            <th className="w-32 border border-slate-900 px-2.5 py-1.5 text-right font-bold">
                              AMOUNT
                            </th>
                            <th className="w-24 border border-slate-900 px-2.5 py-1.5 text-left font-bold">
                              REMARKS
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {acc.accountType === 'OD' ? (
                            <>
                              <tr>
                                <td className="border border-slate-900 px-2.5 py-1.5 font-mono">
                                  {acc.odDateLabel || displayDotDate}
                                </td>
                                <td className="border border-slate-900 px-2.5 py-1.5">
                                  {acc.odParticulars || 'OD BALANCE'}
                                </td>
                                <td className="border border-slate-900 px-2.5 py-1.5" />
                                <td className="border border-slate-900 px-2.5 py-1.5 text-right font-mono tabular-nums">
                                  {formatBankBalanceAmount(t.odLimitAmount)}
                                </td>
                                <td className="border border-slate-900 px-2.5 py-1.5">
                                  {acc.odRemarks || ''}
                                </td>
                              </tr>
                              <tr>
                                <td className="border border-slate-900 px-2.5 py-1.5 font-mono">
                                  {acc.odDateLabel ? displayDotDate : ''}
                                </td>
                                <td className="border border-slate-900 px-2.5 py-1.5">
                                  {acc.bankParticulars}
                                </td>
                                <td className="border border-slate-900 px-2.5 py-1.5" />
                                <td className="border border-slate-900 px-2.5 py-1.5 text-right font-mono tabular-nums">
                                  {formatBankBalanceAmount(t.bankBalanceAmount)}
                                </td>
                                <td className="border border-slate-900 px-2.5 py-1.5">
                                  {acc.bankRemarks || ''}
                                </td>
                              </tr>
                              <tr>
                                <td className="h-5 border border-slate-900" />
                                <td className="border border-slate-900" />
                                <td className="border border-slate-900" />
                                <td className="border border-slate-900" />
                                <td className="border border-slate-900" />
                              </tr>
                              <tr className="font-bold">
                                <td
                                  colSpan={2}
                                  className="border border-slate-900 px-2.5 py-1.5"
                                >
                                  BALANCE AFTER OD
                                </td>
                                <td className="border border-slate-900" />
                                <td className="border border-slate-900 px-2.5 py-1.5 text-right font-mono tabular-nums">
                                  {formatBankBalanceAmount(t.balanceAfterOd)}
                                </td>
                                <td className="border border-slate-900" />
                              </tr>
                            </>
                          ) : (
                            <>
                              <tr>
                                <td className="border border-slate-900 px-2.5 py-1.5 font-mono">
                                  {displayDotDate}
                                </td>
                                <td className="border border-slate-900 px-2.5 py-1.5">
                                  {acc.bankParticulars}
                                </td>
                                <td className="border border-slate-900" />
                                <td className="border border-slate-900 px-2.5 py-1.5 text-right font-mono font-bold tabular-nums">
                                  {formatBankBalanceAmount(t.bankBalanceAmount)}
                                </td>
                                <td className="border border-slate-900 px-2.5 py-1.5">
                                  {acc.bankRemarks || ''}
                                </td>
                              </tr>
                              <tr>
                                <td className="h-5 border border-slate-900" />
                                <td className="border border-slate-900" />
                                <td className="border border-slate-900" />
                                <td className="border border-slate-900" />
                                <td className="border border-slate-900" />
                              </tr>
                              <tr className="font-bold">
                                <td className="border border-slate-900" />
                                <td className="border border-slate-900" />
                                <td className="border border-slate-900" />
                                <td className="border border-slate-900 px-2.5 py-1.5 text-right font-mono tabular-nums">
                                  {formatBankBalanceAmount(t.balanceAfterOd)}
                                </td>
                                <td className="border border-slate-900" />
                              </tr>
                            </>
                          )}

                          <tr>
                            <td className="h-5 border border-slate-900" />
                            <td className="border border-slate-900" />
                            <td className="border border-slate-900" />
                            <td className="border border-slate-900" />
                            <td className="border border-slate-900" />
                          </tr>

                          <tr className="font-bold">
                            <td
                              colSpan={2}
                              className="border border-slate-900 px-2.5 py-1.5"
                            >
                              CHEQUE ISSUED NOT YET CLEARED
                            </td>
                            <td className="border border-slate-900" />
                            <td className="border border-slate-900 px-2.5 py-1.5 text-right font-mono tabular-nums">
                              {formatBankBalanceAmount(
                                t.chequesIssuedTotal,
                                true
                              )}
                            </td>
                            <td className="border border-slate-900" />
                          </tr>

                          {(acc.chequesIssued || []).map((ci) => (
                            <tr
                              key={ci.id}
                              className={
                                ci.highlightBlue ? 'text-blue-700 font-medium' : ''
                              }
                            >
                              <td className="border border-slate-900 px-2.5 py-1.5 text-right font-mono">
                                {ci.date}
                              </td>
                              <td className="border border-slate-900 px-2.5 py-1.5">
                                {ci.particulars}
                              </td>
                              <td className="border border-slate-900 px-2.5 py-1.5 text-center font-mono">
                                {ci.chequeNo}
                              </td>
                              <td className="border border-slate-900 px-2.5 py-1.5 text-right font-mono tabular-nums">
                                {formatBankBalanceAmount(ci.amount)}
                              </td>
                              <td className="border border-slate-900 px-2.5 py-1.5">
                                {ci.remarks}
                              </td>
                            </tr>
                          ))}

                          {Array.from({ length: issuedPadCount }).map((_, i) => (
                            <tr key={`pad-i-${i}`}>
                              <td className="h-6 border border-slate-900" />
                              <td className="border border-slate-900" />
                              <td className="border border-slate-900" />
                              <td className="border border-slate-900" />
                              <td className="border border-slate-900" />
                            </tr>
                          ))}

                          <tr>
                            <td className="h-5 border border-slate-900" />
                            <td className="border border-slate-900" />
                            <td className="border border-slate-900" />
                            <td className="border border-slate-900" />
                            <td className="border border-slate-900" />
                          </tr>

                          <tr className="font-bold">
                            <td
                              colSpan={2}
                              className="border border-slate-900 px-2.5 py-1.5"
                            >
                              CHEQUE DEPOSIT NOT YET CLEARED
                            </td>
                            <td className="border border-slate-900" />
                            <td className="border border-slate-900 px-2.5 py-1.5 text-right font-mono tabular-nums">
                              {formatBankBalanceAmount(
                                t.chequesDepositedTotal,
                                true
                              )}
                            </td>
                            <td className="border border-slate-900" />
                          </tr>

                          {(acc.chequesDeposited || []).map((cd) => (
                            <tr key={cd.id}>
                              <td className="border border-slate-900 px-2.5 py-1.5 text-right font-mono">
                                {cd.date}
                              </td>
                              <td className="border border-slate-900 px-2.5 py-1.5">
                                {cd.particulars}
                              </td>
                              <td className="border border-slate-900 px-2.5 py-1.5 text-center font-mono">
                                {cd.chequeNo}
                              </td>
                              <td className="border border-slate-900 px-2.5 py-1.5 text-right font-mono tabular-nums">
                                {formatBankBalanceAmount(cd.amount)}
                              </td>
                              <td className="border border-slate-900 px-2.5 py-1.5">
                                {cd.remarks}
                              </td>
                            </tr>
                          ))}

                          {Array.from({ length: depositPadCount }).map((_, i) => (
                            <tr key={`pad-d-${i}`}>
                              <td className="h-6 border border-slate-900" />
                              <td className="border border-slate-900" />
                              <td className="border border-slate-900" />
                              <td className="border border-slate-900" />
                              <td className="border border-slate-900" />
                            </tr>
                          ))}

                          <tr className="font-bold">
                            <td
                              colSpan={2}
                              className="border border-slate-900 bg-[#92d050] px-2.5 py-2 text-slate-950"
                            >
                              AVAILABLE BANK BALANCE
                            </td>
                            <td className="border border-slate-900 bg-[#92d050] px-2.5 py-2 text-center font-mono text-slate-950">
                              {displayDotDate}
                            </td>
                            <td className="border border-slate-900 bg-[#92d050] px-2.5 py-2 text-right font-mono text-slate-950 tabular-nums">
                              {formatBankBalanceAmount(t.availableBankBalance)}
                            </td>
                            <td className="border border-slate-900 bg-white" />
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
