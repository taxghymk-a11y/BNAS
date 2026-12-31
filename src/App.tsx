import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { InventoryModule } from './components/InventoryModule';
import { MarketingModule } from './components/MarketingModule';
import { OperationsModule } from './components/OperationsModule';
import { FinanceModule } from './components/FinanceModule';
import { ManagementModule } from './components/ManagementModule';
import { HRModule } from './components/HRModule';
import { AllEmployeeModule } from './components/AllEmployeeModule';
import { MastersModule } from './components/MastersModule';
import { CollabDrawer } from './components/CollabDrawer';
import { SuperAdminModal } from './components/SuperAdminModal';
import { LoginPage } from './components/LoginPage';
import { TwoFactorModal } from './components/TwoFactorModal';

const WorkspaceShell: React.FC = () => {
  const { activeSection, loading, toasts, dismissToast, isAuthenticated } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collabOpen, setCollabOpen] = useState(false);
  const [twoFactorOpen, setTwoFactorOpen] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('bnas_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });

  const handleToggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('bnas_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  };

  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-slate-900">
      {mapsQuotaExceeded && (
        <div className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 shadow-sm md:text-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-amber-950 underline hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <div className="flex min-h-screen">
        <Sidebar
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          collapsed={sidebarCollapsed}
          onToggleCollapsed={handleToggleSidebar}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onToggleCollab={() => setCollabOpen(true)}
            onOpenTwoFactor={() => setTwoFactorOpen(true)}
            sidebarCollapsed={sidebarCollapsed}
            onToggleSidebar={handleToggleSidebar}
          />

          <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 sm:py-6">
            {loading ? (
              <div className="space-y-5">
                <div className="h-24 animate-pulse rounded-xl border border-slate-200/80 bg-white" />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="h-28 animate-pulse rounded-xl border border-slate-200/80 bg-white"
                    />
                  ))}
                </div>
                <div className="h-96 animate-pulse rounded-xl border border-slate-200/80 bg-white" />
              </div>
            ) : (
              <>
                {activeSection === 'inventory' && <InventoryModule />}
                {activeSection === 'marketing' && <MarketingModule />}
                {activeSection === 'operations' && <OperationsModule />}
                {activeSection === 'finance' && <FinanceModule />}
                {activeSection === 'management' && <ManagementModule />}
                {activeSection === 'hr' && <HRModule />}
                {activeSection === 'all-employees' && <AllEmployeeModule />}
                {activeSection === 'masters' && <MastersModule />}
              </>
            )}
          </main>
        </div>
      </div>

      {/* Real-time WebSocket Activity & Error Toasts */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-[60] flex w-80 flex-col gap-2 print:hidden">
          {toasts.map((t) => {
            const isError = t.tone === 'error';
            return (
              <div
                key={t.id}
                className={`flex items-start justify-between gap-2 rounded-xl border px-4 py-3 text-xs shadow-lg ${
                  isError
                    ? 'border-red-300 bg-red-50 text-red-900'
                    : 'border-slate-200 bg-white text-slate-900'
                }`}
              >
                <div>
                  <p className={`font-semibold ${isError ? 'text-red-900' : 'text-slate-900'}`}>
                    {t.text}
                  </p>
                  {t.actor && (
                    <p
                      className={`mt-0.5 text-[11px] ${
                        isError ? 'text-red-700' : 'text-slate-500'
                      }`}
                    >
                      {isError ? t.actor : `By ${t.actor}`}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  className={`rounded p-0.5 ${
                    isError
                      ? 'text-red-500 hover:bg-red-100 hover:text-red-800'
                      : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                  }`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <CollabDrawer open={collabOpen} onClose={() => setCollabOpen(false)} />
      <TwoFactorModal open={twoFactorOpen} onClose={() => setTwoFactorOpen(false)} />
      <SuperAdminModal />
    </div>
  );
};

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('Unhandled application render error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F4F6FA] p-6">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <h1 className="font-display text-lg font-bold text-slate-900">
              Something went wrong
            </h1>
            <p className="mt-2 text-xs text-slate-600">
              The page ran into an unexpected display error. Your saved records are safe on the server.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <WorkspaceShell />
      </AppProvider>
    </AppErrorBoundary>
  );
}
