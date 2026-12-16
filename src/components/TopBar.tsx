import React from 'react';
import {
  ChevronRight,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
} from 'lucide-react';
import { DEFAULT_SECTION_TABS, useApp } from '../context/AppContext';
import { SIDEBAR_NAV_GROUPS } from './Sidebar';

interface TopBarProps {
  onOpenMobileMenu: () => void;
  onToggleCollab: () => void;
  onOpenTwoFactor: () => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  onOpenMobileMenu,
  onToggleCollab,
  onOpenTwoFactor,
  sidebarCollapsed,
  onToggleSidebar,
}) => {
  const { activeSection, sectionTabs, db, currentUser, logoutSession } = useApp();

  let groupLabel = 'Workspace';
  let sectionLabel: string = activeSection;
  let subLabel: string | undefined;

  for (const group of SIDEBAR_NAV_GROUPS) {
    const found = group.items.find((it) => it.id === activeSection);
    if (found) {
      groupLabel = group.groupLabel;
      sectionLabel = found.label;
      if (found.subItems && found.subItems.length > 0) {
        const activeSubId =
          sectionTabs[activeSection] || DEFAULT_SECTION_TABS[activeSection];
        subLabel = found.subItems.find((s) => s.id === activeSubId)?.label;
      }
      break;
    }
  }

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-6 border-b border-slate-200/90 bg-white/95 px-4 backdrop-blur-sm sm:px-6 print:hidden">
      {/* Left Zone: Sidebar Toggle + Contextual Breadcrumb Trail */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleSidebar}
          className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 lg:inline-flex"
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>

        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-1.5 text-sm"
        >
          <span className="hidden font-medium text-slate-400 md:inline whitespace-nowrap">
            {groupLabel}
          </span>
          <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-slate-300 md:inline" />
          <span
            className={`whitespace-nowrap ${
              subLabel
                ? 'font-medium text-slate-500'
                : 'truncate font-display font-bold tracking-tight text-slate-900'
            }`}
          >
            {sectionLabel}
          </span>
          {subLabel && (
            <>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300" />
              <span className="truncate font-display font-bold tracking-tight text-slate-900 whitespace-nowrap">
                {subLabel}
              </span>
            </>
          )}
        </nav>
      </div>

      {/* Right Zone: Quiet Active Staff Context + 1 Primary Action */}
      <div className="flex items-center gap-5 shrink-0">
        <div className="hidden items-center gap-2 text-xs text-slate-500 md:flex">
          <span className="font-medium text-slate-700 whitespace-nowrap">
            {currentUser.name}
          </span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">{currentUser.department}</span>
        </div>

        <button
          type="button"
          onClick={onToggleCollab}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          <span>Team Feed</span>
          <span className="font-mono text-[11px] text-slate-300 tabular-nums">
            {db.comments.length}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenTwoFactor}
          title="Configure Two-Factor Authentication for your account"
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            currentUser.twoFactorEnabled
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <ShieldCheck
            className={`h-3.5 w-3.5 ${
              currentUser.twoFactorEnabled ? 'text-emerald-600' : 'text-slate-500'
            }`}
          />
          <span className="hidden sm:inline">
            {currentUser.twoFactorEnabled ? '2FA Active' : '2FA Setup'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => logoutSession()}
          title="Sign out of workspace"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
        >
          <LogOut className="h-3.5 w-3.5 text-slate-500" />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </header>
  );
};
