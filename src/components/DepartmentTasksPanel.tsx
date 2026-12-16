import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clock,
  MessageSquarePlus,
  Search,
  Send,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Department, TaskItem } from '../types';

function formatUpdateTimestamp(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getStatusClasses(status: TaskItem['status']): string {
  switch (status) {
    case 'Done':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    case 'In Progress':
      return 'border-blue-200 bg-blue-50 text-blue-800';
    case 'Review':
      return 'border-amber-200 bg-amber-50 text-amber-800';
    default:
      return 'border-slate-200 bg-slate-50 text-slate-700';
  }
}

interface DepartmentTasksBannerProps {
  department: Department;
  onOpenTasks: () => void;
}

export const DepartmentTasksBanner: React.FC<DepartmentTasksBannerProps> = ({
  department,
  onOpenTasks,
}) => {
  const { db } = useApp();

  const deptTasks = useMemo(
    () => db.tasks.filter((t) => t.department === department),
    [db.tasks, department]
  );

  const openTasks = useMemo(
    () => deptTasks.filter((t) => t.status !== 'Done'),
    [deptTasks]
  );

  if (openTasks.length === 0) return null;

  const highCount = openTasks.filter((t) => t.priority === 'High').length;
  const topTask = openTasks[0];

  return (
    <div className="print:hidden flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs">
      <div className="flex min-w-0 items-center gap-2.5">
        <CheckSquare className="h-4 w-4 shrink-0 text-blue-700" />
        <div className="min-w-0">
          <span className="font-semibold text-slate-900">
            {openTasks.length} Management To-Do{' '}
            {openTasks.length === 1 ? 'Task' : 'Tasks'} Assigned to {department}
          </span>
          {highCount > 0 && (
            <span className="ml-2 font-semibold text-red-600">
              · {highCount} High Priority
            </span>
          )}
          <span className="hidden text-slate-600 md:inline">
            {' '}
            — Latest: <span className="font-medium text-slate-800">{topTask.title}</span>
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenTasks}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
      >
        View &amp; Post Update
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

interface DepartmentTasksPanelProps {
  department: Department;
  onNotice?: (message: string) => void;
}

export const DepartmentTasksPanel: React.FC<DepartmentTasksPanelProps> = ({
  department,
  onNotice,
}) => {
  const { db, currentUser, apiRequest } = useApp();
  const [statusFilter, setStatusFilter] = useState<'ALL' | TaskItem['status']>('ALL');
  const [search, setSearch] = useState('');
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [draftStatuses, setDraftStatuses] = useState<
    Record<string, TaskItem['status']>
  >({});
  const [savingTaskId, setSavingTaskId] = useState<string | null>(null);
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>(
    {}
  );

  const deptTasks = useMemo(
    () => db.tasks.filter((t) => t.department === department),
    [db.tasks, department]
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deptTasks.filter((t) => {
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.assigneeName.toLowerCase().includes(q) ||
        (t.linkedSiteCode || '').toLowerCase().includes(q) ||
        (t.linkedBookingNo || '').toLowerCase().includes(q) ||
        (t.latestUpdate || '').toLowerCase().includes(q)
      );
    });
  }, [deptTasks, statusFilter, search]);

  const counts = useMemo(() => {
    const open = deptTasks.filter((t) => t.status !== 'Done').length;
    const high = deptTasks.filter(
      (t) => t.status !== 'Done' && t.priority === 'High'
    ).length;
    const done = deptTasks.filter((t) => t.status === 'Done').length;
    return { total: deptTasks.length, open, high, done };
  }, [deptTasks]);

  const handleStatusChange = async (
    task: TaskItem,
    nextStatus: TaskItem['status']
  ) => {
    setSavingTaskId(task.id);
    try {
      await apiRequest(`/api/tasks/${task.id}`, 'PATCH', {
        status: nextStatus,
        actor: currentUser.name,
        actorDepartment: department,
      });
      setDraftStatuses((prev) => {
        const next = { ...prev };
        delete next[task.id];
        return next;
      });
      onNotice?.(
        `Updated "${task.title}" status to ${nextStatus} — synced with Management Dashboard.`
      );
    } finally {
      setSavingTaskId(null);
    }
  };

  const handlePostUpdate = async (task: TaskItem) => {
    const note = (draftNotes[task.id] || '').trim();
    const nextStatus = draftStatuses[task.id] || task.status;
    if (!note && nextStatus === task.status) return;

    setSavingTaskId(task.id);
    try {
      await apiRequest(`/api/tasks/${task.id}`, 'PATCH', {
        status: nextStatus,
        updateNote: note,
        actor: currentUser.name,
        actorDepartment: department,
      });
      setDraftNotes((prev) => ({ ...prev, [task.id]: '' }));
      setDraftStatuses((prev) => {
        const next = { ...prev };
        delete next[task.id];
        return next;
      });
      onNotice?.(
        `Posted progress update for "${task.title}" — visible in Management To-Do List.`
      );
    } finally {
      setSavingTaskId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Assigned</span>
            <CheckSquare className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {counts.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Assigned to {department} Dept
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Open / Pending</span>
            <Clock className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-blue-700 tabular-nums">
            {counts.open}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Awaiting action or review
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>High Priority Open</span>
            <MessageSquarePlus className="h-4 w-4 text-red-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-red-600 tabular-nums">
            {counts.high}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Immediate department focus
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Completed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {counts.done}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Synced back to Management
          </p>
        </div>
      </div>

      {/* Main Assigned Tasks Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              {department} Department — Assigned To-Do List &amp; Live Updates
            </h2>
            <p className="text-xs text-slate-500">
              Tasks assigned from Management Dashboard appear here automatically. Update status or post progress remarks to sync back in real time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search task, assignee, site..."
                className="w-56 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['ALL', 'To Do', 'In Progress', 'Review', 'Done'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                      statusFilter === st
                        ? 'bg-white text-slate-900 shadow-sm font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'ALL' ? `All (${deptTasks.length})` : st}
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Task &amp; Reference</th>
                <th className="px-3 py-2.5">Assignee &amp; Priority</th>
                <th className="px-3 py-2.5">Due Date</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 min-w-[300px]">
                  Department Progress Update
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTasks.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-3 py-10 text-center text-xs text-slate-500"
                  >
                    {deptTasks.length === 0
                      ? `No Management To-Do tasks are currently assigned to ${department}.`
                      : 'No tasks match your current status filter or search query.'}
                  </td>
                </tr>
              ) : (
                filteredTasks.map((t) => {
                  const history = t.updates || [];
                  const isExpanded = Boolean(expandedHistoryIds[t.id]);
                  const isSaving = savingTaskId === t.id;
                  const noteValue = draftNotes[t.id] || '';
                  const selectedStatus = draftStatuses[t.id] || t.status;

                  return (
                    <tr key={t.id} className="align-top hover:bg-slate-50/70">
                      <td className="px-3 py-3">
                        <div className="flex items-start gap-2 font-medium text-slate-900">
                          <CheckSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                          <span>{t.title}</span>
                        </div>
                        {(t.linkedSiteCode || t.linkedBookingNo) && (
                          <div className="mt-1 pl-5 font-mono text-[11px] text-blue-700">
                            {[t.linkedSiteCode, t.linkedBookingNo]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        )}
                        <div className="mt-1 pl-5 text-[11px] text-slate-400">
                          Assigned by {t.assignedBy || 'Management'} · Updated{' '}
                          {formatUpdateTimestamp(t.updatedAt)}
                        </div>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-medium text-slate-800">
                          {t.assigneeName || department}
                        </div>
                        <div
                          className={`mt-0.5 text-[11px] font-semibold ${
                            t.priority === 'High'
                              ? 'text-red-600'
                              : t.priority === 'Medium'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {t.priority} Priority
                        </div>
                      </td>

                      <td className="px-3 py-3 font-mono whitespace-nowrap text-slate-700 tabular-nums">
                        {t.dueDate}
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <select
                          disabled={isSaving}
                          value={selectedStatus}
                          onChange={(e) => {
                            const val = e.target.value as TaskItem['status'];
                            if (noteValue.trim()) {
                              setDraftStatuses((prev) => ({
                                ...prev,
                                [t.id]: val,
                              }));
                            } else {
                              void handleStatusChange(t, val);
                            }
                          }}
                          className={`rounded-md border px-2 py-1 text-xs font-semibold focus:outline-none ${getStatusClasses(
                            selectedStatus
                          )}`}
                        >
                          <option value="To Do">To Do</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Review">Review</option>
                          <option value="Done">Done</option>
                        </select>
                      </td>

                      <td className="px-3 py-3 space-y-2">
                        {t.latestUpdate ? (
                          <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
                            <p className="text-xs text-slate-800">
                              {t.latestUpdate}
                            </p>
                            <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-slate-500">
                              <span>
                                By {t.updatedBy || t.assigneeName} ·{' '}
                                {formatUpdateTimestamp(t.updatedAt)}
                              </span>
                              {history.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedHistoryIds((prev) => ({
                                      ...prev,
                                      [t.id]: !prev[t.id],
                                    }))
                                  }
                                  className="inline-flex items-center gap-0.5 font-semibold text-blue-700 hover:underline"
                                >
                                  {isExpanded ? (
                                    <>
                                      Hide History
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
                            No department update posted yet.
                          </p>
                        )}

                        {isExpanded && history.length > 1 && (
                          <div className="space-y-1.5 border-l-2 border-blue-200 pl-2.5">
                            {history.slice(1).map((u) => (
                              <div key={u.id} className="text-[11px] text-slate-600">
                                <span className="font-semibold text-slate-800">
                                  [{u.status}]
                                </span>{' '}
                                {u.note}
                                <span className="ml-1.5 text-[10px] text-slate-400">
                                  — {u.updatedBy} ({formatUpdateTimestamp(u.createdAt)})
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handlePostUpdate(t);
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            value={noteValue}
                            onChange={(e) =>
                              setDraftNotes((prev) => ({
                                ...prev,
                                [t.id]: e.target.value,
                              }))
                            }
                            placeholder="Write progress update for Management..."
                            className="min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={
                              isSaving ||
                              (!noteValue.trim() && selectedStatus === t.status)
                            }
                            className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                          >
                            <Send className="h-3 w-3" />
                            {isSaving ? 'Saving...' : 'Update'}
                          </button>
                        </form>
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
  );
};
