import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Download,
  Kanban,
  List,
  ListChecks,
  MessageSquare,
  Plus,
  Search,
  Send,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  Department,
  DirectorTaskCategory,
  TaskItem,
  TaskSubtask,
} from '../types';
import {
  exportDirectorTodoPdf,
  formatLedgerDdMmYyyy,
} from '../utils/exporters';

type ScopeFilter =
  | 'all'
  | 'focus'
  | 'today'
  | 'review'
  | 'delegated'
  | 'done';

type ViewMode = 'board' | 'list';

const CATEGORIES: DirectorTaskCategory[] = [
  'Strategic',
  'Approval',
  'Finance',
  'Client',
  'Operations',
  'HR',
  'Personal',
];

const DEPARTMENTS: Department[] = [
  'Management',
  'Finance',
  'Marketing',
  'Operations',
  'HR',
];

const PRIORITY_RANK: Record<TaskItem['priority'], number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

function formatShortTime(iso?: string): string {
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

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getExecutiveDateHeading(): string {
  const now = new Date();
  return now.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good Morning';
  if (hr < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export const DirectorTodoPanel: React.FC = () => {
  const { db, currentUser, apiRequest, refreshState } = useApp();
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const todayIso = getTodayIso();

  // Workspace view & filters
  const [viewMode, setViewMode] = useState<ViewMode>('board');
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [deptFilter, setDeptFilter] = useState<'ALL' | Department>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<
    'ALL' | TaskItem['priority']
  >('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick-capture composer state
  const [composerOpen, setComposerOpen] = useState(true);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DirectorTaskCategory>('Strategic');
  const [department, setDepartment] = useState<Department>('Management');
  const [assigneeName, setAssigneeName] = useState('Managing Director');
  const [priority, setPriority] = useState<TaskItem['priority']>('High');
  const [dueDate, setDueDate] = useState(todayIso);
  const [reminderTime, setReminderTime] = useState('');
  const [linkedSiteCode, setLinkedSiteCode] = useState('');
  const [initialNote, setInitialNote] = useState('');
  const [directorFocus, setDirectorFocus] = useState(true);
  const [draftSubtasks, setDraftSubtasks] = useState<string[]>([]);
  const [subtaskInput, setSubtaskInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Per-task interactive state
  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [newSubtaskDrafts, setNewSubtaskDrafts] = useState<Record<string, string>>({});
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const allTasks = useMemo(() => {
    return [...(db.tasks || [])].sort((a, b) => {
      // Done items drop to bottom
      if (a.status === 'Done' && b.status !== 'Done') return 1;
      if (a.status !== 'Done' && b.status === 'Done') return -1;
      // Pinned Director Focus first
      if (Boolean(a.directorFocus) !== Boolean(b.directorFocus)) {
        return a.directorFocus ? -1 : 1;
      }
      // Priority next
      if (PRIORITY_RANK[a.priority] !== PRIORITY_RANK[b.priority]) {
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      }
      // Earlier due date first
      return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
    });
  }, [db.tasks]);

  // Executive KPI telemetry
  const metrics = useMemo(() => {
    const total = allTasks.length;
    const done = allTasks.filter((t) => t.status === 'Done').length;
    const open = total - done;
    const focusOpen = allTasks.filter(
      (t) => t.directorFocus && t.status !== 'Done'
    ).length;
    const overdue = allTasks.filter(
      (t) => t.status !== 'Done' && t.dueDate && t.dueDate < todayIso
    ).length;
    const dueToday = allTasks.filter(
      (t) => t.status !== 'Done' && t.dueDate === todayIso
    ).length;
    const awaitingReview = allTasks.filter((t) => t.status === 'Review').length;
    const delegated = allTasks.filter(
      (t) => t.status !== 'Done' && t.department !== 'Management'
    ).length;
    const completionPct = total > 0 ? Math.round((done / total) * 100) : 0;

    return {
      total,
      done,
      open,
      focusOpen,
      overdue,
      dueToday,
      awaitingReview,
      delegated,
      completionPct,
    };
  }, [allTasks, todayIso]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTasks.filter((t) => {
      if (scope === 'focus' && (!t.directorFocus || t.status === 'Done'))
        return false;
      if (scope === 'today') {
        if (t.status === 'Done') return false;
        if (!t.dueDate || t.dueDate > todayIso) return false;
      }
      if (scope === 'review' && t.status !== 'Review') return false;
      if (
        scope === 'delegated' &&
        (t.department === 'Management' || t.status === 'Done')
      )
        return false;
      if (scope === 'done' && t.status !== 'Done') return false;

      if (deptFilter !== 'ALL' && t.department !== deptFilter) return false;
      if (priorityFilter !== 'ALL' && t.priority !== priorityFilter)
        return false;

      if (q) {
        const hay = [
          t.title,
          t.department,
          t.assigneeName,
          t.category || '',
          t.linkedSiteCode || '',
          t.linkedBookingNo || '',
          t.latestUpdate || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allTasks, scope, deptFilter, priorityFilter, searchQuery, todayIso]);

  const boardColumns = useMemo(() => {
    const todo = filteredTasks.filter((t) => t.status === 'To Do');
    const inProgress = filteredTasks.filter((t) => t.status === 'In Progress');
    const reviewDone = filteredTasks.filter(
      (t) => t.status === 'Review' || t.status === 'Done'
    );
    return { todo, inProgress, reviewDone };
  }, [filteredTasks]);

  const employeeSuggestions = useMemo(() => {
    const names = new Set<string>(['Managing Director']);
    (db.hrEmployees || []).forEach((e) => {
      if (e.name) names.add(e.name);
    });
    return Array.from(names);
  }, [db.hrEmployees]);

  const handleAddDraftSubtask = () => {
    const trimmed = subtaskInput.trim();
    if (!trimmed) return;
    setDraftSubtasks((prev) => [...prev, trimmed]);
    setSubtaskInput('');
  };

  const handleCreateDirective = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      const subtasks: TaskSubtask[] = draftSubtasks.map((text, idx) => ({
        id: `st-${Date.now()}-${idx}`,
        text,
        done: false,
      }));
      await apiRequest('/api/tasks', 'POST', {
        title: title.trim(),
        category,
        department,
        assigneeName: assigneeName.trim() || department,
        priority,
        status: 'To Do',
        dueDate: dueDate || todayIso,
        reminderTime: reminderTime.trim() || undefined,
        linkedSiteCode: linkedSiteCode.trim() || undefined,
        initialNote: initialNote.trim() || undefined,
        directorFocus,
        subtasks,
        assignedBy: currentUser.name || 'Managing Director',
      });
      await refreshState();
      setTitle('');
      setLinkedSiteCode('');
      setInitialNote('');
      setReminderTime('');
      setDraftSubtasks([]);
      setSubtaskInput('');
      setFeedback(
        department === 'Management'
          ? 'Executive directive added to Director To-Do.'
          : `Directive assigned to ${department} (${assigneeName || department}) and synced live.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const patchTask = async (
    taskId: string,
    payload: Record<string, unknown>,
    noticeText?: string
  ) => {
    setBusyTaskId(taskId);
    try {
      await apiRequest(`/api/tasks/${taskId}`, 'PATCH', {
        ...payload,
        actor: currentUser.name || 'Managing Director',
        actorDepartment: 'Management',
      });
      await refreshState();
      if (noticeText) setFeedback(noticeText);
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleToggleDone = (task: TaskItem) => {
    const nextStatus: TaskItem['status'] =
      task.status === 'Done' ? 'To Do' : 'Done';
    patchTask(
      task.id,
      { status: nextStatus },
      nextStatus === 'Done'
        ? `Marked "${task.title}" as completed.`
        : `Reopened "${task.title}".`
    );
  };

  const handleToggleFocus = (task: TaskItem) => {
    patchTask(task.id, { directorFocus: !task.directorFocus });
  };

  const handleToggleSubtask = (task: TaskItem, subId: string) => {
    const nextSubs = (task.subtasks || []).map((s) =>
      s.id === subId ? { ...s, done: !s.done } : s
    );
    patchTask(task.id, { subtasks: nextSubs });
  };

  const handleAddInlineSubtask = async (task: TaskItem) => {
    const text = (newSubtaskDrafts[task.id] || '').trim();
    if (!text) return;
    const nextSubs: TaskSubtask[] = [
      ...(task.subtasks || []),
      { id: `st-${Date.now()}`, text, done: false },
    ];
    setNewSubtaskDrafts((prev) => ({ ...prev, [task.id]: '' }));
    await patchTask(task.id, { subtasks: nextSubs });
  };

  const handleRemoveSubtask = (task: TaskItem, subId: string) => {
    const nextSubs = (task.subtasks || []).filter((s) => s.id !== subId);
    patchTask(task.id, { subtasks: nextSubs });
  };

  const handlePostReply = async (task: TaskItem, e: React.FormEvent) => {
    e.preventDefault();
    const note = (replyDrafts[task.id] || '').trim();
    if (!note) return;
    setReplyDrafts((prev) => ({ ...prev, [task.id]: '' }));
    await patchTask(
      task.id,
      { updateNote: note },
      `Follow-up note sent to ${task.department}.`
    );
  };

  const handleDeleteTask = async (task: TaskItem) => {
    setBusyTaskId(task.id);
    try {
      await apiRequest(`/api/tasks/${task.id}`, 'DELETE');
      await refreshState();
      setFeedback(`Removed "${task.title}".`);
    } finally {
      setBusyTaskId(null);
    }
  };

  const scopeLabels: Record<ScopeFilter, string> = {
    all: 'All Directives',
    focus: 'Director Focus',
    today: 'Today & Overdue',
    review: 'Awaiting Review',
    delegated: 'Delegated to Teams',
    done: 'Completed',
  };

  const renderTaskCard = (task: TaskItem, compact = false) => {
    const isDone = task.status === 'Done';
    const isOverdue = !isDone && Boolean(task.dueDate && task.dueDate < todayIso);
    const isToday = !isDone && task.dueDate === todayIso;
    const subs = task.subtasks || [];
    const subsDone = subs.filter((s) => s.done).length;
    const isExpanded = Boolean(expandedTaskIds[task.id]);
    const history = task.updates || [];
    const isBusy = busyTaskId === task.id;
    const replyDraft = replyDrafts[task.id] || '';
    const subDraft = newSubtaskDrafts[task.id] || '';

    const priorityTextClass =
      task.priority === 'High'
        ? 'text-red-700 font-semibold'
        : task.priority === 'Medium'
        ? 'text-amber-700 font-semibold'
        : 'text-slate-500 font-medium';

    const statusTextClass =
      task.status === 'Done'
        ? 'text-emerald-700'
        : task.status === 'Review'
        ? 'text-amber-700'
        : task.status === 'In Progress'
        ? 'text-blue-700'
        : 'text-slate-600';

    const nextStage: TaskItem['status'] | null =
      task.status === 'To Do'
        ? 'In Progress'
        : task.status === 'In Progress'
        ? 'Review'
        : task.status === 'Review'
        ? 'Done'
        : null;

    return (
      <div
        key={task.id}
        className={`rounded-xl border transition-colors ${
          isDone
            ? 'border-slate-200/80 bg-slate-50/70'
            : task.directorFocus
            ? 'border-slate-300 bg-white hover:border-slate-400'
            : 'border-slate-200 bg-white hover:border-slate-300'
        } ${compact ? 'p-4' : 'px-5 py-4'}`}
      >
        <div className="flex items-start gap-3">
          {/* One-click Complete Toggle */}
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleToggleDone(task)}
            title={isDone ? 'Reopen directive' : 'Mark completed'}
            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors ${
              isDone
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'border border-slate-300 text-transparent hover:border-emerald-600 hover:text-emerald-600'
            }`}
          >
            {isDone ? (
              <Check className="h-3 w-3 stroke-[3]" />
            ) : (
              <Circle className="h-3 w-3" />
            )}
          </button>

          {/* Main Content */}
          <div className="min-w-0 flex-1 space-y-2">
            {/* Title Row + Actions */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3
                  className={`text-sm font-semibold leading-snug ${
                    isDone
                      ? 'text-slate-400 line-through'
                      : 'text-slate-900'
                  }`}
                >
                  {task.title}
                </h3>

                {/* Zero-Pill Unboxed Metadata Line */}
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                  <span className={priorityTextClass}>
                    {task.priority} Priority
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-slate-700">
                    {task.category || task.department}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {task.department} — {task.assigneeName}
                  </span>
                  {task.linkedSiteCode && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[11px] font-semibold text-blue-700">
                        {task.linkedSiteCode}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Pin to Focus + Expand + Delete */}
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleToggleFocus(task)}
                  title={
                    task.directorFocus
                      ? 'Remove from Director Focus'
                      : 'Pin to Director Focus'
                  }
                  className={`rounded-md p-1.5 transition-colors ${
                    task.directorFocus
                      ? 'text-amber-500 hover:bg-amber-50'
                      : 'text-slate-300 hover:bg-slate-100 hover:text-amber-500'
                  }`}
                >
                  <Star
                    className={`h-4 w-4 ${
                      task.directorFocus ? 'fill-amber-400' : ''
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedTaskIds((prev) => ({
                      ...prev,
                      [task.id]: !prev[task.id],
                    }))
                  }
                  title={isExpanded ? 'Collapse details' : 'Open checklist & updates'}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleDeleteTask(task)}
                  title="Delete directive"
                  className="rounded-md p-1.5 text-slate-300 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Due Date, Reminder Time, Subtask Progress & Quick Stage Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums">
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    isOverdue
                      ? 'text-red-700'
                      : isToday
                      ? 'text-amber-700'
                      : 'text-slate-600'
                  }`}
                >
                  <Calendar className="h-3 w-3" />
                  {formatLedgerDdMmYyyy(task.dueDate).replace(/-/g, '.')}
                  {isOverdue && ' (Overdue)'}
                  {isToday && ' (Today)'}
                </span>

                {task.reminderTime && (
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <Clock className="h-3 w-3" />
                    {task.reminderTime}
                  </span>
                )}

                {subs.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedTaskIds((prev) => ({
                        ...prev,
                        [task.id]: !prev[task.id],
                      }))
                    }
                    className="inline-flex items-center gap-1 font-sans text-[11px] font-medium text-slate-600 hover:text-blue-700"
                  >
                    <ListChecks className="h-3.5 w-3.5" />
                    <span className="font-mono tabular-nums">
                      {subsDone}/{subs.length}
                    </span>{' '}
                    steps
                  </button>
                )}

                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedTaskIds((prev) => ({
                        ...prev,
                        [task.id]: !prev[task.id],
                      }))
                    }
                    className="inline-flex items-center gap-1 font-sans text-[11px] font-medium text-slate-500 hover:text-blue-700"
                  >
                    <MessageSquare className="h-3 w-3" />
                    {history.length} update{history.length === 1 ? '' : 's'}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Update status"
                  disabled={isBusy}
                  value={task.status}
                  onChange={(e) =>
                    patchTask(task.id, { status: e.target.value })
                  }
                  className={`rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold focus:border-blue-600 focus:bg-white focus:outline-none ${statusTextClass}`}
                >
                  <option value="To Do">To Do</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Review">Review</option>
                  <option value="Done">Done</option>
                </select>

                {nextStage && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => patchTask(task.id, { status: nextStage })}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-slate-900 hover:bg-slate-900 hover:text-white whitespace-nowrap transition-colors"
                  >
                    <span>{nextStage === 'Done' ? 'Complete' : nextStage}</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Latest Update Preview (always visible concisely when present) */}
            {task.latestUpdate && !isExpanded && (
              <p className="truncate border-t border-slate-100 pt-2 text-xs text-slate-600">
                <span className="font-semibold text-slate-700">
                  {task.updatedBy || task.assigneeName}:
                </span>{' '}
                {task.latestUpdate}
              </p>
            )}

            {/* Expanded Executive Details: Subtask Checklist + Live Department Thread */}
            {isExpanded && (
              <div className="mt-3 space-y-4 border-t border-slate-200 pt-3">
                {/* Interactive Subtasks Checklist */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                    <span>Action Checklist</span>
                    {subs.length > 0 && (
                      <span className="font-mono tabular-nums text-slate-500">
                        {subsDone} of {subs.length} done
                      </span>
                    )}
                  </div>

                  {subs.length > 0 && (
                    <div className="space-y-1.5">
                      {subs.map((st) => (
                        <div
                          key={st.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                            <input
                              type="checkbox"
                              checked={st.done}
                              onChange={() => handleToggleSubtask(task, st.id)}
                              className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                            />
                            <span
                              className={
                                st.done
                                  ? 'text-slate-400 line-through'
                                  : 'text-slate-800'
                              }
                            >
                              {st.text}
                            </span>
                          </label>
                          <button
                            type="button"
                            onClick={() => handleRemoveSubtask(task, st.id)}
                            className="rounded p-0.5 text-slate-300 hover:text-red-600"
                            title="Remove step"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={subDraft}
                      onChange={(e) =>
                        setNewSubtaskDrafts((prev) => ({
                          ...prev,
                          [task.id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddInlineSubtask(task);
                        }
                      }}
                      placeholder="Add action step and press Enter..."
                      className="min-w-0 flex-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isBusy || !subDraft.trim()}
                      onClick={() => handleAddInlineSubtask(task)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-900 hover:text-slate-900 disabled:opacity-40"
                    >
                      <Plus className="h-3 w-3" />
                      Step
                    </button>
                  </div>
                </div>

                {/* Live Two-Way Department Updates */}
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <p className="text-[11px] font-semibold text-slate-600">
                    Live Updates ({task.department} ↔ Director)
                  </p>

                  {history.length === 0 ? (
                    <p className="text-xs italic text-slate-400">
                      No updates logged yet.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {history.slice(0, 4).map((u) => (
                        <div
                          key={u.id}
                          className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700"
                        >
                          <p>{u.note}</p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {u.updatedBy} · {u.department} · {u.status} ·{' '}
                            <span className="font-mono">
                              {formatShortTime(u.createdAt)}
                            </span>
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => handlePostReply(task, e)}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={replyDraft}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [task.id]: e.target.value,
                        }))
                      }
                      placeholder={`Send Director follow-up to ${task.department}...`}
                      className="min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isBusy || !replyDraft.trim()}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
                    >
                      <Send className="h-3 w-3" />
                      Send
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Executive Command Hero Banner (Deep Slate #0F172A, Single Elevation) */}
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900 text-white">
        <div className="flex flex-wrap items-start justify-between gap-6 px-6 py-6">
          <div className="min-w-0 max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-slate-400">
              {getGreeting()}, Director · {getExecutiveDateHeading()}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white [text-wrap:balance]">
              Director&apos;s Executive To-Do &amp; Directives
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              Pin strategic priorities, track action checklists, and delegate live directives across Finance, Marketing, Operations, and HR with instant two-way updates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                exportDirectorTodoPdf(filteredTasks, scopeLabels[scope])
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-slate-500 hover:bg-slate-700 whitespace-nowrap transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Export Agenda PDF
            </button>
            <button
              type="button"
              onClick={() => {
                setComposerOpen(true);
                setTimeout(() => titleInputRef.current?.focus(), 50);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-slate-950 hover:bg-slate-100 whitespace-nowrap transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              New Directive
            </button>
          </div>
        </div>

        {/* Hairline 4-Column Executive KPI Strip */}
        <div className="grid grid-cols-2 divide-y divide-slate-800 border-t border-slate-800 bg-slate-950/50 sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
          <button
            type="button"
            onClick={() => setScope('focus')}
            className="px-6 py-4 text-left transition-colors hover:bg-slate-800/60"
          >
            <p className="text-xs font-medium text-slate-400">
              Director Priority Focus
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-amber-400 tabular-nums">
              {metrics.focusOpen}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Starred executive actions
            </p>
          </button>

          <button
            type="button"
            onClick={() => setScope('today')}
            className="px-6 py-4 text-left transition-colors hover:bg-slate-800/60"
          >
            <p className="text-xs font-medium text-slate-400">
              Due Today &amp; Overdue
            </p>
            <p
              className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                metrics.overdue > 0 ? 'text-red-400' : 'text-white'
              }`}
            >
              {metrics.dueToday + metrics.overdue}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
              {metrics.dueToday} today · {metrics.overdue} overdue
            </p>
          </button>

          <button
            type="button"
            onClick={() => setScope('review')}
            className="px-6 py-4 text-left transition-colors hover:bg-slate-800/60"
          >
            <p className="text-xs font-medium text-slate-400">
              Awaiting Director Review
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-sky-400 tabular-nums">
              {metrics.awaitingReview}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {metrics.delegated} delegated open
            </p>
          </button>

          <button
            type="button"
            onClick={() => setScope('done')}
            className="px-6 py-4 text-left transition-colors hover:bg-slate-800/60"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-400">
                Completion Rate
              </p>
              <span className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                {metrics.completionPct}%
              </span>
            </div>
            <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
              {metrics.done}
              <span className="text-sm font-normal text-slate-400">
                /{metrics.total}
              </span>
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${metrics.completionPct}%` }}
              />
            </div>
          </button>
        </div>
      </div>

      {/* Live Feedback Notice */}
      {feedback && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-700 hover:text-emerald-950"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Quick-Capture Director Directive Composer */}
      {composerOpen && (
        <form
          onSubmit={handleCreateDirective}
          className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Capture Director Action or Delegate Directive
              </h3>
              <p className="text-xs text-slate-500">
                Personal items stay in Management; delegated items appear live in the target department&apos;s To-Do dashboard.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDirectorFocus((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                directorFocus
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Star
                className={`h-3.5 w-3.5 ${
                  directorFocus ? 'fill-amber-400 text-amber-500' : ''
                }`}
              />
              {directorFocus ? 'Pinned to Focus' : 'Pin to Focus'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-5">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Directive / Task Title *
              </label>
              <input
                ref={titleInputRef}
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Approve Silchar branch Q1 mounting rate card..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Workstream
              </label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as DirectorTaskCategory)
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Assign Department
              </label>
              <select
                value={department}
                onChange={(e) => {
                  const nextDept = e.target.value as Department;
                  setDepartment(nextDept);
                  if (nextDept === 'Management') {
                    setAssigneeName('Managing Director');
                  } else {
                    const match = (db.hrEmployees || []).find(
                      (emp) => emp.department === nextDept
                    );
                    if (match) setAssigneeName(match.name);
                  }
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d === 'Management' ? 'Management (Self)' : d}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Responsible Owner
              </label>
              <input
                type="text"
                list="director-assignee-suggestions"
                value={assigneeName}
                onChange={(e) => setAssigneeName(e.target.value)}
                placeholder="Assignee name"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              <datalist id="director-assignee-suggestions">
                {employeeSuggestions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as TaskItem['priority'])
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
              >
                <option value="High">High Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="Low">Low Priority</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Time Slot (Optional)
              </label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Site Code (Optional)
              </label>
              <input
                type="text"
                list="director-site-suggestions"
                value={linkedSiteCode}
                onChange={(e) => setLinkedSiteCode(e.target.value)}
                placeholder="e.g. BNAS-GHY-001"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              <datalist id="director-site-suggestions">
                {(db.inventory || []).slice(0, 60).map((s) => (
                  <option key={s.id} value={s.code}>
                    {s.location} ({s.zone})
                  </option>
                ))}
              </datalist>
            </div>

            <div className="md:col-span-4">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Initial Briefing Note (Optional)
              </label>
              <input
                type="text"
                value={initialNote}
                onChange={(e) => setInitialNote(e.target.value)}
                placeholder="Context or instruction for department..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Optional Subtask Builder + Submit Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <div className="flex min-w-[260px] flex-1 flex-wrap items-center gap-2">
              <input
                type="text"
                value={subtaskInput}
                onChange={(e) => setSubtaskInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddDraftSubtask();
                  }
                }}
                placeholder="Add checklist step before saving (optional)..."
                className="min-w-[220px] flex-1 max-w-md rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddDraftSubtask}
                disabled={!subtaskInput.trim()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Step
              </button>
              {draftSubtasks.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  {draftSubtasks.map((st, idx) => (
                    <span
                      key={`${st}-${idx}`}
                      className="inline-flex items-center gap-1 border-b border-slate-300 pb-0.5 text-[11px]"
                    >
                      <span className="font-mono text-slate-400">
                        {idx + 1}.
                      </span>
                      <span>{st}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftSubtasks((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="text-slate-400 hover:text-red-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap"
              >
                Hide Form
              </button>
              <button
                type="submit"
                disabled={submitting || !title.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                {submitting ? 'Adding...' : 'Add Directive'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Workspace Filter & View Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Smart Scope Segmented Control */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'all', label: 'All', count: metrics.total },
                { id: 'focus', label: 'Director Focus', count: metrics.focusOpen },
                {
                  id: 'today',
                  label: 'Today & Overdue',
                  count: metrics.dueToday + metrics.overdue,
                },
                {
                  id: 'review',
                  label: 'Review',
                  count: metrics.awaitingReview,
                },
                {
                  id: 'delegated',
                  label: 'Delegated',
                  count: metrics.delegated,
                },
                { id: 'done', label: 'Completed', count: metrics.done },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setScope(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  scope === item.id
                    ? 'bg-white font-semibold text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{item.label}</span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {item.count}
                </span>
              </button>
            ))}
          </div>

          {/* View Switcher (Focus Board vs Executive List) */}
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                viewMode === 'board'
                  ? 'bg-white font-semibold text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              Focus Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                viewMode === 'list'
                  ? 'bg-white font-semibold text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Executive List
            </button>
          </div>
        </div>

        {/* Search + Department + Priority Filters */}
        <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search directive, owner, site code, or update..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by department"
            value={deptFilter}
            onChange={(e) =>
              setDeptFilter(e.target.value as 'ALL' | Department)
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">All Departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(
                e.target.value as 'ALL' | TaskItem['priority']
              )
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">All Priorities</option>
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Low">Low Priority</option>
          </select>

          {(scope !== 'all' ||
            deptFilter !== 'ALL' ||
            priorityFilter !== 'ALL' ||
            searchQuery.trim() !== '') && (
            <button
              type="button"
              onClick={() => {
                setScope('all');
                setDeptFilter('ALL');
                setPriorityFilter('ALL');
                setSearchQuery('');
              }}
              className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Main Workspace Surface: 3-Column Focus Board OR Executive List */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center space-y-3">
          <CheckCircle2 className="mx-auto h-8 w-8 text-slate-300" />
          <h3 className="font-display text-base font-bold text-slate-900">
            No directives match this view
          </h3>
          <p className="mx-auto max-w-md text-xs text-slate-500">
            Adjust your filter criteria or add a new executive directive to track action steps and department progress.
          </p>
          <button
            type="button"
            onClick={() => {
              setScope('all');
              setDeptFilter('ALL');
              setPriorityFilter('ALL');
              setSearchQuery('');
              setComposerOpen(true);
              setTimeout(() => titleInputRef.current?.focus(), 50);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add First Directive
          </button>
        </div>
      ) : viewMode === 'board' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 items-start">
          {/* Column 1: To Do / Action Queue */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Action Queue
              </h3>
              <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                {boardColumns.todo.length}
              </span>
            </div>
            {boardColumns.todo.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-8 text-center text-xs text-slate-400">
                No queued directives.
              </p>
            ) : (
              <div className="space-y-3">
                {boardColumns.todo.map((t) => renderTaskCard(t, true))}
              </div>
            )}
          </div>

          {/* Column 2: In Progress / Active Execution */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-blue-200 pb-2.5">
              <h3 className="font-display text-sm font-bold text-slate-900">
                In Execution
              </h3>
              <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                {boardColumns.inProgress.length}
              </span>
            </div>
            {boardColumns.inProgress.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-8 text-center text-xs text-slate-400">
                Nothing currently in progress.
              </p>
            ) : (
              <div className="space-y-3">
                {boardColumns.inProgress.map((t) => renderTaskCard(t, true))}
              </div>
            )}
          </div>

          {/* Column 3: Review & Completed */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-emerald-200 pb-2.5">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Review &amp; Completed
              </h3>
              <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                {boardColumns.reviewDone.length}
              </span>
            </div>
            {boardColumns.reviewDone.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-8 text-center text-xs text-slate-400">
                No items awaiting review or completed.
              </p>
            ) : (
              <div className="space-y-3">
                {boardColumns.reviewDone.map((t) => renderTaskCard(t, true))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((t) => renderTaskCard(t, false))}
        </div>
      )}
    </div>
  );
};
