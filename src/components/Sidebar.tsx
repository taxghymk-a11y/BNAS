import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Database,
  IndianRupee,
  LayoutGrid,
  Lock,
  LogOut,
  Megaphone,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  DEFAULT_SECTION_TABS,
  useApp,
  WorkspaceSection,
} from '../context/AppContext';
import { FIRM_INFO } from '../utils/seedData';

export interface SidebarSubItem {
  id: string;
  label: string;
}

export interface SidebarNavItem {
  id: WorkspaceSection;
  label: string;
  sublabel: string;
  icon: React.FC<{ className?: string }>;
  subItems?: SidebarSubItem[];
}

export interface SidebarNavGroup {
  groupLabel: string;
  items: SidebarNavItem[];
}

export const SIDEBAR_NAV_GROUPS: SidebarNavGroup[] = [
  {
    groupLabel: 'Operations & Sales',
    items: [
      {
        id: 'inventory',
        label: 'Inventory Base',
        sublabel: 'Sites & Map View',
        icon: LayoutGrid,
      },
      {
        id: 'marketing',
        label: 'Marketing',
        sublabel: 'Bookings, PO & Proposals',
        icon: Megaphone,
        subItems: [
          { id: 'booking', label: 'Add Booking' },
          { id: 'billing-advice', label: 'Billing Advice' },
          { id: 'issue-po', label: 'Issue PO' },
          { id: 'ppt-proposal', label: 'PPT Proposal' },
          { id: 'client-proposal', label: 'Client Proposal' },
          { id: 'billing-despatched', label: 'Billing Despatched' },
          { id: 'dept-tasks', label: 'To-Do Tasks' },
        ],
      },
      {
        id: 'operations',
        label: 'Operations',
        sublabel: 'Execution, Landlords & Photos',
        icon: Wrench,
        subItems: [
          { id: 'booking-confirmation', label: 'Booking Confirm*' },
          { id: 'flex-receipt', label: 'Flex Receipt Register' },
          { id: 'assign-mounting', label: 'Assign Mounting Job' },
          { id: 'mounting-register', label: 'Mounting Job Register' },
          { id: 'ops-po', label: 'Work Orders' },
          { id: 'expenses', label: 'Expenses' },
          { id: 'hoarding-electricity', label: 'Hoarding Electricity' },
          { id: 'actual-billing', label: 'Actual Billing' },
          { id: 'landlords', label: 'Landlord Details' },
          { id: 'campaign-photos', label: 'Campaign Photos' },
          { id: 'dept-tasks', label: 'To-Do Tasks' },
        ],
      },
    ],
  },
  {
    groupLabel: 'Finance & Leadership',
    items: [
      {
        id: 'finance',
        label: 'Finance',
        sublabel: 'Billing, Receipts & Liabilities',
        icon: IndianRupee,
        subItems: [
          { id: 'po-billing', label: 'PO & Actual Billing' },
          { id: 'tax-expenses', label: 'Tax & Expenses' },
          { id: 'important-docs', label: 'Important Documents' },
          { id: 'money-receipt', label: 'Money Receipt' },
          { id: 'tds-adjustment', label: 'TDS & Adjustments' },
          { id: 'outstanding', label: 'Client Outstanding' },
          { id: 'total-liability', label: 'Total Liability List' },
          { id: 'bank-balance', label: 'Bank Balance Report' },
          { id: 'voucher-summary', label: 'Voucher Summary' },
          { id: 'gps-photo-tool', label: 'GPS Photo Tool' },
          { id: 'dept-tasks', label: 'To-Do Tasks' },
        ],
      },
      {
        id: 'management',
        label: 'Management',
        sublabel: 'P&L, Daily Reports & Tasks',
        icon: ClipboardCheck,
        subItems: [
          { id: 'overview', label: 'Overview & Reports' },
          { id: 'director-todo', label: 'Director To-Do' },
          { id: 'calculation-sheet', label: 'Calculation Sheet' },
          { id: 'total-liability', label: 'Total Liability List' },
          { id: 'bank-balance', label: 'Bank Balance Report' },
        ],
      },
    ],
  },
  {
    groupLabel: 'People & Masters',
    items: [
      {
        id: 'hr',
        label: 'HR Dashboard',
        sublabel: 'Staff, Attendance & Payroll',
        icon: Users,
        subItems: [
          { id: 'directory', label: 'Staff Directory' },
          { id: 'attendance', label: 'Daily Attendance' },
          { id: 'leaves', label: 'Leave Requests' },
          { id: 'payroll', label: 'Monthly Payroll' },
          { id: 'dept-tasks', label: 'To-Do Tasks' },
        ],
      },
      {
        id: 'all-employees',
        label: 'All Employees',
        sublabel: 'Vouchers, Tour, Budget & Leave',
        icon: Briefcase,
        subItems: [
          { id: 'voucher-printing', label: 'Voucher Printing' },
          { id: 'tour-report', label: 'Tour Report' },
          { id: 'budget-prep', label: 'Budget Preparation' },
          { id: 'leave-app', label: 'Leave Application' },
          { id: 'daily-conveyance', label: 'Daily Conveyance' },
        ],
      },
      {
        id: 'masters',
        label: 'Master Registry',
        sublabel: '15 Core Masters & Users',
        icon: Database,
      },
    ],
  },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  mobileOpen,
  onCloseMobile,
  collapsed,
  onToggleCollapsed,
}) => {
  const {
    activeSection,
    sectionTabs,
    navigateTo,
    db,
    currentUser,
    setCurrentUser,
    logoutSession,
    wsConnected,
    onlineMembers,
    superAdminAuth,
    setSuperAdminAuth,
    requestSuperAdmin,
  } = useApp();

  const [expandedSections, setExpandedSections] = useState<
    Partial<Record<WorkspaceSection, boolean>>
  >({
    marketing: true,
  });

  // Always auto-expand the currently active parent section if it has sub-menus
  useEffect(() => {
    const hasSubs = SIDEBAR_NAV_GROUPS.some((g) =>
      g.items.some((it) => it.id === activeSection && it.subItems?.length)
    );
    if (hasSubs) {
      setExpandedSections((prev) =>
        prev[activeSection] ? prev : { ...prev, [activeSection]: true }
      );
    }
  }, [activeSection]);

  const getSubItemBadge = (
    sectionId: WorkspaceSection,
    subId: string
  ): number | undefined => {
    if (subId === 'dept-tasks') {
      const deptMap: Partial<Record<WorkspaceSection, string>> = {
        marketing: 'Marketing',
        operations: 'Operations',
        finance: 'Finance',
        hr: 'HR',
      };
      const dept = deptMap[sectionId];
      if (!dept) return undefined;
      const open = db.tasks.filter(
        (tk) => tk.department === dept && tk.status !== 'Done'
      ).length;
      return open > 0 ? open : undefined;
    }
    if (sectionId === 'operations' && subId === 'ops-po') {
      const count = db.purchaseOrders.filter(
        (po) => po.department === 'Operations'
      ).length;
      return count > 0 ? count : undefined;
    }
    if (sectionId === 'hr' && subId === 'leaves') {
      const pending = db.hrLeaves.filter((l) => l.status === 'Pending').length;
      return pending > 0 ? pending : undefined;
    }
    return undefined;
  };

  const sectionCounts: Partial<Record<WorkspaceSection, number>> = {
    inventory: db.inventory.length,
    masters: db.masters.clients.length,
  };

  const userInitials = currentUser.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleParentClick = (item: SidebarNavItem) => {
    const hasSubItems = Boolean(item.subItems && item.subItems.length > 0);
    if (!hasSubItems) {
      navigateTo(item.id);
      onCloseMobile();
      return;
    }

    // If desktop sidebar is collapsed, expand it or navigate straight to section
    if (collapsed) {
      navigateTo(item.id);
      onCloseMobile();
      return;
    }

    if (activeSection === item.id) {
      setExpandedSections((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
    } else {
      navigateTo(item.id);
      setExpandedSections((prev) => ({ ...prev, [item.id]: true }));
    }
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-[2px] lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        aria-label="Primary workspace navigation"
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-800/80 bg-[#0B1120] text-slate-200 transition-[transform,width] duration-200 ease-out lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 print:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'w-68 lg:w-[76px]' : 'w-68 lg:w-[272px]'}`}
      >
        {/* Brand Header */}
        <div
          className={`flex items-center border-b border-slate-800/80 ${
            collapsed
              ? 'justify-center px-3 py-4'
              : 'justify-between gap-3 px-4 py-4'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white p-1.5 shadow-sm ring-1 ring-white/10">
              <img
                src="/assets/aistudio/Screenshot__390__ce486e42.png"
                alt="BNAS Logo"
                className="h-full w-full object-contain"
              />
            </div>

            <div className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
              <p className="truncate font-display text-sm font-bold tracking-tight text-white">
                BNAS Private Ltd.
              </p>
              <p className="truncate text-[11px] font-medium text-slate-400">
                Outdoor Media ERP
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapsed}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-800 bg-slate-900/70 text-slate-400 transition-colors hover:border-slate-700 hover:bg-slate-800 hover:text-white lg:inline-flex"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Expand button when collapsed on desktop */}
        {collapsed && (
          <div className="hidden justify-center border-b border-slate-800/60 py-2 lg:flex">
            <button
              type="button"
              onClick={onToggleCollapsed}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-800 bg-slate-900/70 text-slate-400 transition-colors hover:border-slate-700 hover:bg-slate-800 hover:text-white"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Grouped Navigation Rail with Expandable Sub-Menus */}
        <nav className="sidebar-scroll flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {SIDEBAR_NAV_GROUPS.map((group) => (
            <div key={group.groupLabel} className="space-y-1">
              <p
                className={`px-2.5 pb-1 text-[11px] font-medium text-slate-500 ${
                  collapsed ? 'lg:hidden' : ''
                }`}
              >
                {group.groupLabel}
              </p>

              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                const hasSubs = Boolean(item.subItems && item.subItems.length > 0);
                const isExpanded = hasSubs && Boolean(expandedSections[item.id]);
                const activeSubTab =
                  sectionTabs[item.id] || DEFAULT_SECTION_TABS[item.id];
                const count = sectionCounts[item.id];

                return (
                  <div key={item.id} className="space-y-0.5">
                    <button
                      type="button"
                      aria-expanded={hasSubs ? isExpanded : undefined}
                      title={
                        collapsed
                          ? `${item.label} — ${item.sublabel}`
                          : undefined
                      }
                      onClick={() => handleParentClick(item)}
                      className={`group flex w-full items-center rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        collapsed
                          ? 'justify-center px-2.5 py-2.5 lg:justify-center'
                          : 'gap-3 px-3 py-2 text-left'
                      } ${
                        active && !hasSubs
                          ? 'bg-blue-600 text-white shadow-sm'
                          : active && hasSubs
                          ? 'bg-white/[0.09] text-white'
                          : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                          active
                            ? hasSubs
                              ? 'text-blue-400'
                              : 'text-white'
                            : 'text-slate-400 group-hover:text-slate-200'
                        }`}
                      />

                      <div
                        className={`min-w-0 flex-1 ${
                          collapsed ? 'lg:hidden' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[13px] font-semibold tracking-[0.01em] whitespace-nowrap">
                            {item.label}
                          </span>
                          {hasSubs ? (
                            <ChevronDown
                              className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-150 ${
                                isExpanded ? 'rotate-180 text-slate-200' : ''
                              }`}
                            />
                          ) : (
                            count !== undefined && (
                              <span
                                className={`font-mono text-[11px] tabular-nums ${
                                  active
                                    ? 'font-semibold text-blue-100'
                                    : 'text-slate-500 group-hover:text-slate-300'
                                }`}
                              >
                                {count}
                              </span>
                            )
                          )}
                        </div>
                      </div>
                    </button>

                    {/* Nested Sub-Menu List */}
                    {hasSubs && isExpanded && item.subItems && (
                      <div
                        className={`ml-5 border-l border-slate-800/90 pl-2.5 py-1 space-y-0.5 ${
                          collapsed ? 'lg:hidden' : ''
                        }`}
                      >
                        {item.subItems.map((sub) => {
                          const subActive = active && activeSubTab === sub.id;
                          const badgeCount = getSubItemBadge(item.id, sub.id);
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => {
                                navigateTo(item.id, sub.id);
                                onCloseMobile();
                              }}
                              className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                                subActive
                                  ? 'bg-blue-600 font-semibold text-white shadow-xs'
                                  : 'font-medium text-slate-400 hover:bg-white/[0.06] hover:text-slate-100'
                              }`}
                            >
                              <span className="truncate">{sub.label}</span>
                              {badgeCount !== undefined && (
                                <span
                                  className={`font-mono text-[10px] tabular-nums shrink-0 ${
                                    subActive
                                      ? 'font-semibold text-blue-100'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  {badgeCount}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer: Staff Session, Admin Access & Company Info */}
        <div
          className={`border-t border-slate-800/80 bg-[#080D1A] ${
            collapsed ? 'p-2.5 space-y-2' : 'p-3.5 space-y-3'
          }`}
        >
          {/* Compact collapsed icons on desktop */}
          {collapsed && (
            <div className="hidden flex-col items-center gap-2 lg:flex">
              <div
                title={`${currentUser.name} · ${currentUser.department} (${currentUser.role})`}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600/20 font-display text-xs font-bold text-blue-300 ring-1 ring-blue-500/30"
              >
                {userInitials}
              </div>
              <button
                type="button"
                onClick={() =>
                  superAdminAuth
                    ? setSuperAdminAuth(null)
                    : requestSuperAdmin(() => {})
                }
                title={
                  superAdminAuth
                    ? 'Super Admin Unlocked — click to Lock'
                    : 'Super Admin Locked — click to Unlock'
                }
                className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                  superAdminAuth
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700 hover:text-white'
                }`}
              >
                {superAdminAuth ? (
                  <ShieldCheck className="h-4 w-4" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => logoutSession()}
                title="Sign Out"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400 transition-colors hover:border-slate-700 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Full footer (mobile always + desktop when expanded) */}
          <div className={collapsed ? 'space-y-3 lg:hidden' : 'space-y-3'}>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600/20 font-display text-xs font-bold text-blue-300 ring-1 ring-blue-500/30">
                {userInitials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <label
                    htmlFor="active-user-select"
                    className="text-[11px] font-medium text-slate-400"
                  >
                    Signed In
                  </label>
                  <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                    {wsConnected
                      ? `${onlineMembers.length || 1} online`
                      : 'Syncing'}
                  </span>
                </div>
                {currentUser.role === 'Super Admin' || superAdminAuth ? (
                  <select
                    id="active-user-select"
                    value={currentUser.id}
                    onChange={(e) => {
                      const found = db.masters.users.find(
                        (u) => u.id === e.target.value
                      );
                      if (found) setCurrentUser(found);
                    }}
                    className="mt-0.5 w-full rounded-md border border-slate-800 bg-slate-900/90 px-2 py-1 text-xs font-medium text-slate-100 focus:border-blue-500 focus:outline-none"
                  >
                    {db.masters.users.map((u) => (
                      <option
                        key={u.id}
                        value={u.id}
                        className="bg-slate-900 text-slate-100"
                      >
                        {u.name} · {u.department}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="mt-0.5 truncate text-xs font-medium text-slate-100">
                    {currentUser.name} · {currentUser.department}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-800/80 pt-2.5">
              <div className="flex items-center gap-1.5 text-xs">
                {superAdminAuth ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-slate-500" />
                )}
                <span
                  className={
                    superAdminAuth
                      ? 'font-medium text-emerald-300'
                      : 'font-medium text-slate-400'
                  }
                >
                  {superAdminAuth ? 'Admin Unlocked' : 'Admin Locked'}
                </span>
              </div>
              {superAdminAuth ? (
                <button
                  type="button"
                  onClick={() => setSuperAdminAuth(null)}
                  className="rounded-md px-2 py-1 text-[11px] font-semibold text-slate-300 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0"
                >
                  Lock
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => requestSuperAdmin(() => {})}
                  className="rounded-md bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-blue-300 transition-colors hover:bg-blue-600 hover:text-white whitespace-nowrap shrink-0"
                >
                  Unlock
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-800/70 pt-2 text-[10px] leading-relaxed text-slate-500">
              <div className="min-w-0">
                <p className="truncate font-mono">GSTIN {FIRM_INFO.gstin}</p>
                <p className="truncate">Guwahati · Sales {FIRM_INFO.salesPhone}</p>
              </div>
              <button
                type="button"
                onClick={() => logoutSession()}
                className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3 w-3" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
