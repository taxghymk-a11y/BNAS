import React from 'react';

export interface DashboardHeaderMetric {
  label: string;
  value: string;
  tone?: 'default' | 'emerald' | 'blue' | 'amber';
}

export interface DashboardHeaderTab {
  id: string;
  label: string;
  meta?: string | number;
}

interface DashboardHeaderProps {
  title: string;
  subtitle: string;
  metrics?: DashboardHeaderMetric[];
  tabs?: DashboardHeaderTab[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  rightSlot?: React.ReactNode;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  title,
  subtitle,
  metrics,
  tabs,
  activeTab,
  onTabChange,
  rightSlot,
}) => {
  const toneClass = (tone?: DashboardHeaderMetric['tone']) => {
    switch (tone) {
      case 'emerald':
        return 'text-emerald-700';
      case 'blue':
        return 'text-blue-700';
      case 'amber':
        return 'text-amber-700';
      default:
        return 'text-slate-900';
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-6 px-6 py-5">
        <div className="min-w-0 max-w-2xl">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-slate-500">
            {subtitle}
          </p>
        </div>

        {(metrics && metrics.length > 0) || rightSlot ? (
          <div className="flex flex-wrap items-center gap-5">
            {metrics && metrics.length > 0 && (
              <div className="flex flex-wrap items-center divide-x divide-slate-200">
                {metrics.map((m) => (
                  <div
                    key={m.label}
                    className="px-4 text-left first:pl-0 last:pr-0"
                  >
                    <p className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                      {m.label}
                    </p>
                    <p
                      className={`mt-0.5 font-mono text-base font-bold tabular-nums whitespace-nowrap ${toneClass(
                        m.tone
                      )}`}
                    >
                      {m.value}
                    </p>
                  </div>
                ))}
              </div>
            )}
            {rightSlot}
          </div>
        ) : null}
      </div>

      {tabs && tabs.length > 0 && onTabChange && (
        <div
          role="tablist"
          aria-label={`${title} sections`}
          className="flex items-center gap-1 overflow-x-auto border-t border-slate-200/90 bg-slate-50/75 px-4 sm:px-6"
        >
          {tabs.map((t) => {
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onTabChange(t.id)}
                className={`relative -mb-px inline-flex items-center gap-1.5 border-b-2 px-3.5 py-3 text-xs transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                  isActive
                    ? 'border-blue-600 bg-white font-semibold text-slate-950'
                    : 'border-transparent font-medium text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                <span>{t.label}</span>
                {t.meta !== undefined && t.meta !== '' && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      isActive ? 'font-semibold text-blue-600' : 'text-slate-400'
                    }`}
                  >
                    {t.meta}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
