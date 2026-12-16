import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  Plus,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Department, TaskItem } from '../types';
import {
  computeBankAccountSummary,
  exportBankBalanceReport,
  exportDailyBlankHoardingReport,
  exportDailyMountingReport,
  exportTotalLiabilityList,
  formatBankBalanceAmount,
  formatLedgerDdMmYyyy,
} from '../utils/exporters';
import { TotalLiabilityListPanel } from './TotalLiabilityListPanel';
import { BankBalanceReportPanel } from './BankBalanceReportPanel';
import { DirectorTodoPanel } from './DirectorTodoPanel';
import { DirectorCalculationSheetPanel } from './DirectorCalculationSheetPanel';
import { DashboardHeader } from './DashboardHeader';
import { SiteComparisonPanel } from './SiteComparisonPanel';

type ManagementTab =
  | 'overview'
  | 'director-todo'
  | 'calculation-sheet'
  | 'total-liability'
  | 'bank-balance';

export const ManagementModule: React.FC = () => {
  const { db, currentUser, apiRequest, sectionTabs, setSectionTab } = useApp();
  const activeTab =
    (sectionTabs.management as ManagementTab) || 'overview';
  const setActiveTab = (next: ManagementTab) =>
    setSectionTab('management', next);
  const [reportDate, setReportDate] = useState('2026-11-12');
  const [blankZoneFilter, setBlankZoneFilter] = useState<string>('ALL');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDept, setTaskDept] = useState<Department>('Operations');
  const [taskAssignee, setTaskAssignee] = useState('Dipankar Kalita');
  const [taskPriority, setTaskPriority] = useState<'High' | 'Medium' | 'Low'>('High');
  const [taskDueDate, setTaskDueDate] = useState('2026-11-14');
  const [taskSiteCode, setTaskSiteCode] = useState('');
  const [deptFilter, setDeptFilter] = useState<'ALL' | Department>('ALL');
  const [taskUpdateDrafts, setTaskUpdateDrafts] = useState<Record<string, string>>({});
  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({});
  const [savingTaskId, setSavingTaskId] = useState<string | null>(null);

  const latestLiabilitySheet = useMemo(() => {
    const list = [...(db.liabilitySheets || [])].sort((a, b) =>
      (b.asOnDate || '').localeCompare(a.asOnDate || '')
    );
    return list[0] || null;
  }, [db.liabilitySheets]);

  const latestLiabilityStats = useMemo(() => {
    if (!latestLiabilitySheet) return null;
    const totalPayable = latestLiabilitySheet.items.reduce(
      (s, it) => s + (Number(it.amountPayable) || 0),
      0
    );
    const totalApproved = latestLiabilitySheet.items.reduce(
      (s, it) =>
        s +
        (it.amountApproved !== null && it.amountApproved !== undefined
          ? Number(it.amountApproved) || 0
          : 0),
      0
    );
    return {
      totalPayable,
      totalApproved,
      pending: totalPayable - totalApproved,
      parties: latestLiabilitySheet.items.length,
    };
  }, [latestLiabilitySheet]);

  const latestBankBalanceReport = useMemo(() => {
    const list = [...(db.bankBalanceReports || [])].sort((a, b) =>
      (b.asOnDate || '').localeCompare(a.asOnDate || '')
    );
    return list[0] || null;
  }, [db.bankBalanceReports]);

  const latestBankSummaries = useMemo(() => {
    if (!latestBankBalanceReport) return [];
    return latestBankBalanceReport.accounts.map((acc) => ({
      acc,
      totals: computeBankAccountSummary(acc),
    }));
  }, [latestBankBalanceReport]);

  const filteredTasks = useMemo(
    () =>
      deptFilter === 'ALL'
        ? db.tasks
        : db.tasks.filter((t) => t.department === deptFilter),
    [db.tasks, deptFilter]
  );

  const formatTaskTime = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const blankSites = useMemo(
    () => db.inventory.filter((s) => s.status === 'Available'),
    [db.inventory]
  );

  const blankZoneBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { zone: string; state: string; count: number; sqFt: number }
    >();
    blankSites.forEach((s) => {
      const zone = s.zone || 'Unassigned';
      const state = s.state || 'Unassigned';
      const existing = map.get(zone);
      if (existing) {
        existing.count += 1;
        existing.sqFt += s.totalSqFt;
      } else {
        map.set(zone, { zone, state, count: 1, sqFt: s.totalSqFt });
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      a.state === b.state
        ? a.zone.localeCompare(b.zone)
        : a.state.localeCompare(b.state)
    );
  }, [blankSites]);

  const filteredBlankSites = useMemo(
    () =>
      blankZoneFilter === 'ALL'
        ? blankSites
        : blankSites.filter((s) => (s.zone || 'Unassigned') === blankZoneFilter),
    [blankSites, blankZoneFilter]
  );

  const filteredBlankSqFt = useMemo(
    () => filteredBlankSites.reduce((a, b) => a + b.totalSqFt, 0),
    [filteredBlankSites]
  );

  const dailyMountingList = useMemo(
    () => db.mountingJobs,
    [db.mountingJobs]
  );

  const flexReceivedList = useMemo(
    () =>
      db.mountingJobs.filter(
        (j) =>
          j.flexReceivedStatus === 'Flex Received' ||
          j.flexReceivedStatus === 'Dispatched to Site'
      ),
    [db.mountingJobs]
  );

  const mgmtOpenTasksCount = db.tasks.filter((tk) => tk.status !== 'Done').length;

  return (
    <div className="space-y-6">
      <DashboardHeader
        title="Management Dashboard & Automated Reports"
        subtitle="Site P&L comparison, automated daily operational reports, Finance-synced Total Liability List approvals & real-time team To-Do board"
        metrics={[
          {
            label: 'Blank Sites',
            value: String(blankSites.length),
          },
          {
            label: 'Mounting Jobs',
            value: String(dailyMountingList.length),
            tone: 'blue',
          },
          ...(latestLiabilityStats
            ? [
                {
                  label: 'Total Liabilities',
                  value: `₹${latestLiabilityStats.totalPayable.toLocaleString('en-IN', {
                    maximumFractionDigits: 0,
                  })}`,
                  tone: 'emerald' as const,
                },
              ]
            : []),
          {
            label: 'Open Tasks',
            value: String(mgmtOpenTasksCount),
            tone: mgmtOpenTasksCount > 0 ? 'amber' : 'default',
          },
        ]}
        rightSlot={
          activeTab === 'overview' ? (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
              <span className="font-medium text-slate-500">Report Date</span>
              <input
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                className="bg-transparent font-mono font-semibold text-slate-900 focus:outline-none"
              />
            </div>
          ) : undefined
        }
        activeTab={activeTab}
        onTabChange={(id) => setActiveTab(id as ManagementTab)}
        tabs={[
          { id: 'overview', label: 'Overview & Automated Reports' },
          {
            id: 'director-todo',
            label: 'Director To-Do',
            meta: mgmtOpenTasksCount > 0 ? mgmtOpenTasksCount : undefined,
          },
          {
            id: 'calculation-sheet',
            label: 'Calculation Sheet',
            meta:
              (db.directorCalculationSheets || []).length > 0
                ? (db.directorCalculationSheets || []).length
                : undefined,
          },
          {
            id: 'total-liability',
            label: 'Total Liability List',
            meta: latestLiabilitySheet
              ? formatLedgerDdMmYyyy(latestLiabilitySheet.asOnDate).replace(/-/g, '.')
              : undefined,
          },
          {
            id: 'bank-balance',
            label: 'Bank Balance Report',
            meta: latestBankBalanceReport
              ? formatLedgerDdMmYyyy(latestBankBalanceReport.asOnDate).replace(/-/g, '.')
              : undefined,
          },
        ]}
      />

      {activeTab === 'director-todo' ? (
        <DirectorTodoPanel />
      ) : activeTab === 'calculation-sheet' ? (
        <DirectorCalculationSheetPanel />
      ) : activeTab === 'total-liability' ? (
        <TotalLiabilityListPanel mode="management" />
      ) : activeTab === 'bank-balance' ? (
        <BankBalanceReportPanel mode="management" />
      ) : (
        <>
          {/* Director Executive To-Do Focus Strip */}
          {(() => {
            const focusTasks = (db.tasks || []).filter(
              (t) => t.directorFocus && t.status !== 'Done'
            );
            const reviewTasksCount = (db.tasks || []).filter(
              (t) => t.status === 'Review'
            ).length;
            return (
              <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900 text-white">
                <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-bold text-white">
                      Director&apos;s Executive To-Do &amp; Directives
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-300">
                      <span className="font-mono font-semibold text-amber-400 tabular-nums">
                        {focusTasks.length}
                      </span>{' '}
                      Priority Focus ·{' '}
                      <span className="font-mono font-semibold text-sky-400 tabular-nums">
                        {reviewTasksCount}
                      </span>{' '}
                      Awaiting Review ·{' '}
                      <span className="font-mono font-semibold text-white tabular-nums">
                        {mgmtOpenTasksCount}
                      </span>{' '}
                      Total Open across all departments
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('director-todo')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-slate-950 hover:bg-slate-100 whitespace-nowrap shrink-0 transition-colors"
                  >
                    Open Director To-Do Desk
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {focusTasks.length > 0 && (
                  <div className="grid grid-cols-1 divide-y divide-slate-800 border-t border-slate-800 bg-slate-950/50 md:grid-cols-3 md:divide-y-0 md:divide-x">
                    {focusTasks.slice(0, 3).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveTab('director-todo')}
                        className="px-6 py-3.5 text-left transition-colors hover:bg-slate-800/60"
                      >
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-400">
                          <Star className="h-3 w-3 fill-amber-400 shrink-0" />
                          <span>{t.category || t.department}</span>
                          <span aria-hidden="true" className="text-slate-600">
                            ·
                          </span>
                          <span className="font-mono text-slate-400 tabular-nums">
                            {formatLedgerDdMmYyyy(t.dueDate).replace(/-/g, '.')}
                            {t.reminderTime ? ` ${t.reminderTime}` : ''}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-1 text-xs font-semibold text-white">
                          {t.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {t.department} — {t.assigneeName} · {t.status}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Live Finance-Synced Total Liability List Banner */}
          {latestLiabilitySheet && latestLiabilityStats && (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Total Liability List — Synced with Finance Dashboard
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-700">
                      {latestLiabilitySheet.sheetNo}
                    </span>
                    <span aria-hidden="true"> · </span>
                    Updated As On{' '}
                    <strong className="font-mono text-slate-800">
                      {formatLedgerDdMmYyyy(latestLiabilitySheet.asOnDate).replace(/-/g, '.')}
                    </strong>
                    <span aria-hidden="true"> · </span>
                    {latestLiabilityStats.parties} parties
                    <span aria-hidden="true"> · </span>
                    <span
                      className={
                        latestLiabilitySheet.status === 'Management Approved'
                          ? 'font-semibold text-emerald-700'
                          : 'font-semibold text-blue-700'
                      }
                    >
                      {latestLiabilitySheet.status}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                    <button
                      type="button"
                      onClick={() => exportTotalLiabilityList(latestLiabilitySheet, 'pdf')}
                      className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-white whitespace-nowrap shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" />
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => exportTotalLiabilityList(latestLiabilitySheet, 'excel')}
                      className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-white whitespace-nowrap shrink-0"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      Excel
                    </button>
                    <button
                      type="button"
                      onClick={() => exportTotalLiabilityList(latestLiabilitySheet, 'csv')}
                      className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white whitespace-nowrap shrink-0"
                    >
                      CSV
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('total-liability')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    Review &amp; Approve Liabilities
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-3 sm:divide-y-0 sm:divide-x bg-slate-50/50">
                <div className="px-6 py-3.5">
                  <p className="text-xs text-slate-500">Grand Total Payable</p>
                  <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    ₹
                    {latestLiabilityStats.totalPayable.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </p>
                </div>
                <div className="px-6 py-3.5">
                  <p className="text-xs text-slate-500">Management Approved</p>
                  <p className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">
                    ₹
                    {latestLiabilityStats.totalApproved.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </p>
                </div>
                <div className="px-6 py-3.5">
                  <p className="text-xs text-slate-500">Pending Approval</p>
                  <p className="mt-1 font-mono text-lg font-bold text-blue-700 tabular-nums">
                    ₹
                    {latestLiabilityStats.pending.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Live Finance-Synced Bank Balance Report Banner */}
          {latestBankBalanceReport && (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Bank Balance Report — Synced with Finance Dashboard
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-700">
                      {latestBankBalanceReport.reportNo}
                    </span>
                    <span aria-hidden="true"> · </span>
                    AS ON{' '}
                    <strong className="font-mono text-slate-900">
                      {formatLedgerDdMmYyyy(latestBankBalanceReport.asOnDate).replace(/-/g, '.')}
                    </strong>
                    <span aria-hidden="true"> · </span>
                    {latestBankBalanceReport.accounts.length} bank account
                    {latestBankBalanceReport.accounts.length === 1 ? '' : 's'}
                    <span aria-hidden="true"> · </span>
                    <span
                      className={
                        latestBankBalanceReport.status === 'Management Reviewed'
                          ? 'font-semibold text-emerald-700'
                          : 'font-semibold text-blue-700'
                      }
                    >
                      {latestBankBalanceReport.status}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        exportBankBalanceReport(latestBankBalanceReport, 'pdf')
                      }
                      className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-white whitespace-nowrap shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" />
                      PDF (
                      {formatLedgerDdMmYyyy(
                        latestBankBalanceReport.asOnDate
                      ).replace(/-/g, '.')}
                      )
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        exportBankBalanceReport(
                          latestBankBalanceReport,
                          'excel'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-white whitespace-nowrap shrink-0"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      Excel
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('bank-balance')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    View &amp; Review Bank Balances
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-3 sm:divide-y-0 sm:divide-x bg-slate-50/50">
                {latestBankSummaries.slice(0, 3).map(({ acc, totals }) => (
                  <div key={acc.id} className="px-6 py-3.5">
                    <p className="text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">
                        {acc.bankTitle}
                      </span>{' '}
                      · <span className="font-mono text-[11px]">{acc.accountNo}</span>
                    </p>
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
                      Available as on{' '}
                      {formatLedgerDdMmYyyy(
                        latestBankBalanceReport.asOnDate
                      ).replace(/-/g, '.')}
                      {totals.chequesIssuedTotal > 0
                        ? ` · Issued ₹${formatBankBalanceAmount(
                            totals.chequesIssuedTotal
                          )}`
                        : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Automated Daily Reporting Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Automated Daily Report 01 · Zonewise
            </p>
            <h2 className="mt-0.5 font-display text-base font-bold text-slate-900">
              Blank Hoarding Report (Zonewise · Daily Basis)
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
              {filteredBlankSites.length} unbooked sites ·{' '}
              {filteredBlankSqFt.toLocaleString('en-IN')} Sq Ft ·{' '}
              {blankZoneFilter === 'ALL'
                ? `${blankZoneBreakdown.length} zone${blankZoneBreakdown.length === 1 ? '' : 's'}`
                : blankZoneFilter}
            </p>
          </div>

          <div className="space-y-2">
            <select
              aria-label="Filter Blank Hoarding Report by Zone"
              value={blankZoneFilter}
              onChange={(e) => setBlankZoneFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="ALL">
                All Zones — Grouped Zonewise ({blankSites.length} sites)
              </option>
              {blankZoneBreakdown.map((z) => (
                <option key={z.zone} value={z.zone}>
                  {z.zone} ({z.state}) — {z.count} site{z.count === 1 ? '' : 's'} ·{' '}
                  {z.sqFt.toLocaleString('en-IN')} Sq Ft
                </option>
              ))}
            </select>

            {blankZoneBreakdown.length > 0 && (
              <div className="max-h-28 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100 text-[11px]">
                {blankZoneBreakdown.map((z) => {
                  const isSelected = blankZoneFilter === z.zone;
                  return (
                    <button
                      key={z.zone}
                      type="button"
                      onClick={() =>
                        setBlankZoneFilter(isSelected ? 'ALL' : z.zone)
                      }
                      className={`flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left transition-colors ${
                        isSelected
                          ? 'bg-blue-50 text-blue-800 font-semibold'
                          : 'bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate font-medium">
                        {z.zone}
                        <span className="ml-1 text-[10px] font-normal text-slate-400">
                          {z.state}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono tabular-nums text-slate-600">
                        {z.count} · {z.sqFt.toLocaleString('en-IN')} Sq Ft
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                exportDailyBlankHoardingReport(
                  db.inventory,
                  reportDate,
                  'pdf',
                  blankZoneFilter
                )
              }
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Export PDF
            </button>
            <button
              type="button"
              onClick={() =>
                exportDailyBlankHoardingReport(
                  db.inventory,
                  reportDate,
                  'excel',
                  blankZoneFilter
                )
              }
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export Excel
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Automated Daily Report 02
            </p>
            <h2 className="mt-0.5 font-display text-base font-bold text-slate-900">
              Mounting List (Daily Basis)
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
              {dailyMountingList.length} mounting job(s) ·{' '}
              {dailyMountingList.filter((j) => j.status === 'Mounted').length} mounted
            </p>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                exportDailyMountingReport(
                  dailyMountingList,
                  reportDate,
                  'mounting',
                  'pdf'
                )
              }
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Export PDF
            </button>
            <button
              type="button"
              onClick={() =>
                exportDailyMountingReport(
                  dailyMountingList,
                  reportDate,
                  'mounting',
                  'excel'
                )
              }
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export Excel
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Automated Daily Report 03
            </p>
            <h2 className="mt-0.5 font-display text-base font-bold text-slate-900">
              Flex Received List (Daily Basis)
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
              {flexReceivedList.length} print batch(es) received / dispatched
            </p>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                exportDailyMountingReport(
                  flexReceivedList,
                  reportDate,
                  'flex',
                  'pdf'
                )
              }
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Export PDF
            </button>
            <button
              type="button"
              onClick={() =>
                exportDailyMountingReport(
                  flexReceivedList,
                  reportDate,
                  'flex',
                  'excel'
                )
              }
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export Excel
            </button>
          </div>
        </div>
      </div>

      {/* Real-Time Collaborative To-Do List */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Cross-Department To-Do List (Real-Time Synced)
            </h2>
            <p className="text-xs text-slate-500">
              Assign tasks to Marketing, Operations, Finance, HR or Management — automatically shown in each respective department dashboard with live two-way updates
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              ['ALL', 'Marketing', 'Operations', 'Finance', 'HR', 'Management'] as const
            ).map((dept) => {
              const count =
                dept === 'ALL'
                  ? db.tasks.length
                  : db.tasks.filter((t) => t.department === dept).length;
              return (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setDeptFilter(dept)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    deptFilter === dept
                      ? 'bg-white text-slate-900 shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {dept === 'ALL' ? `All (${count})` : `${dept} (${count})`}
                </button>
              );
            })}
          </div>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!taskTitle.trim()) return;
            await apiRequest('/api/tasks', 'POST', {
              title: taskTitle.trim(),
              department: taskDept,
              assigneeName: taskAssignee,
              priority: taskPriority,
              status: 'To Do',
              dueDate: taskDueDate,
              linkedSiteCode: taskSiteCode.trim() || undefined,
              assignedBy: currentUser.name,
            });
            setTaskTitle('');
            setTaskSiteCode('');
          }}
          className="grid grid-cols-1 gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-6"
        >
          <input
            required
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            placeholder="New task description..."
            className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
          />
          <select
            value={taskDept}
            onChange={(e) => setTaskDept(e.target.value as Department)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
          >
            <option value="Marketing">Marketing</option>
            <option value="Operations">Operations</option>
            <option value="Finance">Finance</option>
            <option value="HR">HR</option>
            <option value="Management">Management</option>
          </select>
          <input
            value={taskAssignee}
            onChange={(e) => setTaskAssignee(e.target.value)}
            placeholder="Assignee"
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
          />
          <div className="flex gap-1.5">
            <select
              value={taskPriority}
              onChange={(e) =>
                setTaskPriority(e.target.value as TaskItem['priority'])
              }
              className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs"
            >
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            <input
              type="date"
              value={taskDueDate}
              onChange={(e) => setTaskDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Task
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Task</th>
                <th className="px-3 py-2.5">Department / Assignee</th>
                <th className="px-3 py-2.5">Priority</th>
                <th className="px-3 py-2.5">Due Date</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 min-w-[270px]">Department Update</th>
                <th className="px-3 py-2.5 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTasks.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-3 py-8 text-center text-xs text-slate-500"
                  >
                    No tasks assigned to {deptFilter === 'ALL' ? 'any department' : deptFilter} yet.
                  </td>
                </tr>
              ) : (
                filteredTasks.map((t) => {
                  const history = t.updates || [];
                  const isExpanded = Boolean(expandedTaskIds[t.id]);
                  const draftNote = taskUpdateDrafts[t.id] || '';
                  const isSaving = savingTaskId === t.id;

                  return (
                    <tr key={t.id} className="align-top hover:bg-slate-50">
                      <td className="px-3 py-3">
                        <div className="flex items-start gap-2 font-medium text-slate-900">
                          <CheckSquare className="mt-0.5 h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>{t.title}</span>
                        </div>
                        {(t.linkedSiteCode || t.linkedBookingNo) && (
                          <div className="mt-0.5 pl-5 font-mono text-[11px] text-blue-700">
                            {[t.linkedSiteCode, t.linkedBookingNo].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-semibold text-slate-800">{t.department}</div>
                        <div className="text-[11px] text-slate-500">{t.assigneeName}</div>
                      </td>
                      <td className="px-3 py-3 font-semibold whitespace-nowrap">
                        <span
                          className={
                            t.priority === 'High'
                              ? 'text-red-600'
                              : t.priority === 'Medium'
                              ? 'text-amber-700'
                              : 'text-slate-600'
                          }
                        >
                          {t.priority}
                        </span>
                      </td>
                      <td className="px-3 py-3 font-mono whitespace-nowrap">{t.dueDate}</td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <select
                          value={t.status}
                          onChange={(e) =>
                            apiRequest(`/api/tasks/${t.id}`, 'PATCH', {
                              status: e.target.value,
                              actor: currentUser.name,
                              actorDepartment: 'Management',
                            })
                          }
                          className="rounded border border-slate-200 px-2 py-1 text-xs font-medium"
                        >
                          <option value="To Do">To Do</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Review">Review</option>
                          <option value="Done">Done</option>
                        </select>
                      </td>
                      <td className="px-3 py-3 space-y-1.5">
                        {t.latestUpdate ? (
                          <div className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                            <p className="text-xs text-slate-800">{t.latestUpdate}</p>
                            <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-slate-500">
                              <span>
                                {t.updatedBy || t.assigneeName} · {formatTaskTime(t.updatedAt)}
                              </span>
                              {history.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedTaskIds((prev) => ({
                                      ...prev,
                                      [t.id]: !prev[t.id],
                                    }))
                                  }
                                  className="inline-flex items-center gap-0.5 font-semibold text-blue-700 hover:underline"
                                >
                                  {isExpanded ? (
                                    <>
                                      Hide
                                      <ChevronUp className="h-3 w-3" />
                                    </>
                                  ) : (
                                    <>
                                      History ({history.length})
                                      <ChevronDown className="h-3 w-3" />
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
                          <p className="text-[11px] italic text-slate-400">
                            Awaiting update from {t.department}
                          </p>
                        )}

                        {isExpanded && history.length > 1 && (
                          <div className="space-y-1 border-l-2 border-blue-200 pl-2">
                            {history.slice(1).map((u) => (
                              <div key={u.id} className="text-[11px] text-slate-600">
                                <span className="font-semibold text-slate-800">
                                  [{u.status}]
                                </span>{' '}
                                {u.note}
                                <span className="ml-1 text-[10px] text-slate-400">
                                  — {u.updatedBy} ({formatTaskTime(u.createdAt)})
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!draftNote.trim()) return;
                            setSavingTaskId(t.id);
                            try {
                              await apiRequest(`/api/tasks/${t.id}`, 'PATCH', {
                                updateNote: draftNote.trim(),
                                actor: currentUser.name,
                                actorDepartment: 'Management',
                              });
                              setTaskUpdateDrafts((prev) => ({ ...prev, [t.id]: '' }));
                            } finally {
                              setSavingTaskId(null);
                            }
                          }}
                          className="flex items-center gap-1"
                        >
                          <input
                            value={draftNote}
                            onChange={(e) =>
                              setTaskUpdateDrafts((prev) => ({
                                ...prev,
                                [t.id]: e.target.value,
                              }))
                            }
                            placeholder="Add note / follow-up..."
                            className="min-w-0 flex-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] focus:border-blue-500 focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={isSaving || !draftNote.trim()}
                            className="inline-flex shrink-0 items-center gap-1 rounded bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
                          >
                            <Send className="h-3 w-3" />
                            Post
                          </button>
                        </form>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => apiRequest(`/api/tasks/${t.id}`, 'DELETE')}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Compare Hoarding Inventory with Booking, Billing and Expenses */}
      <SiteComparisonPanel
        inventory={db.inventory}
        bookings={db.bookings}
        actualBillings={db.actualBillings}
        expenses={db.expenses}
        mountingJobs={db.mountingJobs}
        landlordAgreements={db.landlordAgreements}
      />
        </>
      )}
    </div>
  );
};
