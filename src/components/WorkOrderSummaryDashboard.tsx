import React, { useMemo } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Wrench,
} from 'lucide-react';
import {
  MountingExecutionJob,
  PurchaseOrderRecord,
  WorkOrderStatus,
} from '../types';

export function resolveWorkOrderStatus(
  po: PurchaseOrderRecord,
  mountingJobs: MountingExecutionJob[]
): WorkOrderStatus {
  if (
    po.workOrderStatus === 'Pending' ||
    po.workOrderStatus === 'In-Progress' ||
    po.workOrderStatus === 'Completed'
  ) {
    return po.workOrderStatus;
  }

  const linkedIds = new Set<string>(
    [
      ...(po.mountingJobIds || []),
      ...(po.mountingJobId ? [po.mountingJobId] : []),
      ...((po.items || [])
        .map((it) => it.mountingJobId || '')
        .filter(Boolean)),
    ].filter(Boolean)
  );

  const matchedJobs = mountingJobs.filter(
    (j) =>
      linkedIds.has(j.id) ||
      (po.poNumber && j.poNumber && j.poNumber === po.poNumber)
  );

  if (matchedJobs.length > 0) {
    if (matchedJobs.every((j) => j.status === 'Mounted')) {
      return 'Completed';
    }
    if (
      matchedJobs.some(
        (j) =>
          j.status === 'Worker Assigned' ||
          j.status === 'Mounted' ||
          j.status === 'Remounting Required'
      )
    ) {
      return 'In-Progress';
    }
    return 'Pending';
  }

  return 'Pending';
}

interface WorkOrderSummaryDashboardProps {
  purchaseOrders: PurchaseOrderRecord[];
  mountingJobs: MountingExecutionJob[];
  selectedStatus: 'All' | WorkOrderStatus;
  onSelectStatus: (status: 'All' | WorkOrderStatus) => void;
  onUpdateStatus: (poId: string, nextStatus: WorkOrderStatus) => Promise<void>;
  updatingStatusId: string | null;
  onViewWorkOrder: (poId: string) => void;
  onExportPdf: (po: PurchaseOrderRecord) => void;
  onNavigateToOpsPo: () => void;
  isOnOpsPoTab: boolean;
}

const STATUS_META: {
  status: WorkOrderStatus;
  label: string;
  subtitle: string;
  icon: typeof Clock;
  activeRing: string;
  iconTone: string;
  countTone: string;
  barColor: string;
}[] = [
  {
    status: 'Pending',
    label: 'Pending',
    subtitle: 'Awaiting execution start',
    icon: Clock,
    activeRing: 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/40',
    iconTone: 'text-amber-700',
    countTone: 'text-amber-700',
    barColor: 'bg-amber-500',
  },
  {
    status: 'In-Progress',
    label: 'In-Progress',
    subtitle: 'Active field & vendor work',
    icon: Wrench,
    activeRing: 'border-blue-600 ring-2 ring-blue-600/20 bg-blue-50/40',
    iconTone: 'text-blue-700',
    countTone: 'text-blue-700',
    barColor: 'bg-blue-600',
  },
  {
    status: 'Completed',
    label: 'Completed',
    subtitle: 'Executed & closed orders',
    icon: CheckCircle2,
    activeRing: 'border-emerald-600 ring-2 ring-emerald-600/20 bg-emerald-50/40',
    iconTone: 'text-emerald-700',
    countTone: 'text-emerald-700',
    barColor: 'bg-emerald-600',
  },
];

export const WorkOrderSummaryDashboard: React.FC<WorkOrderSummaryDashboardProps> = ({
  purchaseOrders,
  mountingJobs,
  selectedStatus,
  onSelectStatus,
  onUpdateStatus,
  updatingStatusId,
  onViewWorkOrder,
  onExportPdf,
  onNavigateToOpsPo,
  isOnOpsPoTab,
}) => {
  const opsWorkOrders = useMemo(() => {
    return purchaseOrders
      .filter((po) => po.department === 'Operations')
      .map((po) => ({
        po,
        status: resolveWorkOrderStatus(po, mountingJobs),
      }));
  }, [purchaseOrders, mountingJobs]);

  const metrics = useMemo(() => {
    const grouped: Record<
      WorkOrderStatus,
      { count: number; amount: number; siteCount: number }
    > = {
      Pending: { count: 0, amount: 0, siteCount: 0 },
      'In-Progress': { count: 0, amount: 0, siteCount: 0 },
      Completed: { count: 0, amount: 0, siteCount: 0 },
    };

    let totalAmount = 0;

    for (const entry of opsWorkOrders) {
      const bucket = grouped[entry.status];
      bucket.count += 1;
      const amt = Number(entry.po.amount || 0);
      bucket.amount += amt;
      totalAmount += amt;
      const itemCount =
        entry.po.items && entry.po.items.length > 0
          ? entry.po.items.length
          : entry.po.budgetLineItems && entry.po.budgetLineItems.length > 0
          ? entry.po.budgetLineItems.length
          : 1;
      bucket.siteCount += itemCount;
    }

    return {
      total: opsWorkOrders.length,
      totalAmount,
      grouped,
    };
  }, [opsWorkOrders]);

  const filteredEntries = useMemo(() => {
    if (selectedStatus === 'All') return opsWorkOrders;
    return opsWorkOrders.filter((e) => e.status === selectedStatus);
  }, [opsWorkOrders, selectedStatus]);

  const handleCardToggle = (status: WorkOrderStatus) => {
    onSelectStatus(selectedStatus === status ? 'All' : status);
  };

  return (
    <section
      aria-label="Work Orders Status Summary"
      className="space-y-4"
    >
      {/* Header Row & Proportional Status Indicator */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-3">
        <div>
          <h2 className="font-display text-base font-bold tracking-tight text-slate-900">
            Work Orders Status Summary
          </h2>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span>Operations Work Order Tracker</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {metrics.total} Total Work Order{metrics.total === 1 ? '' : 's'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              ₹{metrics.totalAmount.toLocaleString('en-IN')} Total Value
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedStatus !== 'All' && (
            <button
              type="button"
              onClick={() => onSelectStatus('All')}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 whitespace-nowrap shrink-0"
            >
              Clear Filter ({selectedStatus})
            </button>
          )}
          {!isOnOpsPoTab && (
            <button
              type="button"
              onClick={onNavigateToOpsPo}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 whitespace-nowrap shrink-0"
            >
              <span>Manage Work Orders</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Three Status Cards with Count Indicators */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {STATUS_META.map((cfg) => {
          const stat = metrics.grouped[cfg.status];
          const pct =
            metrics.total > 0 ? Math.round((stat.count / metrics.total) * 100) : 0;
          const isSelected = selectedStatus === cfg.status;
          const Icon = cfg.icon;

          return (
            <button
              key={cfg.status}
              type="button"
              onClick={() => handleCardToggle(cfg.status)}
              aria-pressed={isSelected}
              className={`group flex w-full flex-col justify-between rounded-xl border p-5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                isSelected
                  ? cfg.activeRing
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Icon className={`h-4 w-4 shrink-0 ${cfg.iconTone}`} />
                    <span className="text-sm font-bold text-slate-900">
                      {cfg.label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{cfg.subtitle}</p>
                </div>

                {/* Count Indicator */}
                <div className="text-right shrink-0">
                  <div
                    className={`font-mono text-3xl font-bold leading-none tabular-nums ${cfg.countTone}`}
                  >
                    {stat.count}
                  </div>
                  <div className="mt-1 font-mono text-[11px] font-medium text-slate-500 tabular-nums">
                    {pct}% of {metrics.total}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                <div className="flex items-center gap-1.5 text-slate-600">
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    ₹{stat.amount.toLocaleString('en-IN')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {stat.siteCount} line{stat.siteCount === 1 ? '' : 's'}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-slate-500 group-hover:text-slate-900 whitespace-nowrap">
                  {isSelected ? 'Filtered · Click to reset' : 'Filter list'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Visual Proportional Distribution Bar */}
      <div className="space-y-1.5">
        <div
          className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100"
          role="img"
          aria-label={`Pending ${metrics.grouped.Pending.count}, In-Progress ${metrics.grouped['In-Progress'].count}, Completed ${metrics.grouped.Completed.count}`}
        >
          {metrics.total > 0 ? (
            STATUS_META.map((cfg) => {
              const widthPct = (metrics.grouped[cfg.status].count / metrics.total) * 100;
              if (widthPct <= 0) return null;
              return (
                <div
                  key={cfg.status}
                  style={{ width: `${widthPct}%` }}
                  className={`${cfg.barColor} transition-opacity duration-150 ${
                    selectedStatus !== 'All' && selectedStatus !== cfg.status
                      ? 'opacity-30'
                      : 'opacity-100'
                  }`}
                />
              );
            })
          ) : (
            <div className="h-full w-full bg-slate-200" />
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-amber-700 font-mono tabular-nums">
              Pending: {metrics.grouped.Pending.count}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-blue-700 font-mono tabular-nums">
              In-Progress: {metrics.grouped['In-Progress'].count}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-emerald-700 font-mono tabular-nums">
              Completed: {metrics.grouped.Completed.count}
            </span>
          </div>
          <span>Click any status card above to filter Work Orders</span>
        </div>
      </div>

      {/* Inline Quick-View Table when a Status Card is Selected outside Ops PO Tab */}
      {!isOnOpsPoTab && selectedStatus !== 'All' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-display font-bold text-slate-900">
                {selectedStatus} Work Orders
              </span>
              <span aria-hidden="true" className="text-slate-400">
                ·
              </span>
              <span className="font-mono font-semibold text-slate-700 tabular-nums">
                {filteredEntries.length} record{filteredEntries.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={onNavigateToOpsPo}
                className="font-semibold text-blue-700 hover:underline whitespace-nowrap"
              >
                Open Full Work Orders Register
              </button>
              <button
                type="button"
                onClick={() => onSelectStatus('All')}
                className="font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap"
              >
                Close
              </button>
            </div>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-6 text-xs text-slate-600">
              <span>
                No Operations Work Orders are currently marked as{' '}
                <strong className="text-slate-900">{selectedStatus}</strong>.
              </span>
              <button
                type="button"
                onClick={onNavigateToOpsPo}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
              >
                Create Work Order
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-white text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Work Order No</th>
                    <th className="px-4 py-2.5 font-semibold">Purpose &amp; Site</th>
                    <th className="px-4 py-2.5 font-semibold">Vendor / Worker</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Amount (₹)</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEntries.map(({ po, status }) => (
                    <tr key={po.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {po.poNumber}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900">{po.poCategory}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {po.siteCode || 'General'}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">
                        {po.vendorOrWorkerName}
                      </td>
                      <td className="px-4 py-2.5">
                        <select
                          aria-label={`Status for ${po.poNumber}`}
                          disabled={updatingStatusId === po.id}
                          value={status}
                          onChange={(e) =>
                            onUpdateStatus(po.id, e.target.value as WorkOrderStatus)
                          }
                          className={`rounded-md border px-2 py-1 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:opacity-50 ${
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
                      <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        ₹{Number(po.amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onViewWorkOrder(po.id)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                          >
                            <Eye className="h-3 w-3" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => onExportPdf(po)}
                            className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                          >
                            <FileText className="h-3 w-3" />
                            A4 PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
