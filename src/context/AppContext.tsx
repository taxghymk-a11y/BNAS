import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppDatabaseState, OnlineMember, UserAccount } from '../types';
import { createInitialDatabase } from '../utils/seedData';

export type WorkspaceSection =
  | 'inventory'
  | 'marketing'
  | 'operations'
  | 'finance'
  | 'management'
  | 'hr'
  | 'all-employees'
  | 'masters';

export const DEFAULT_SECTION_TABS: Partial<Record<WorkspaceSection, string>> = {
  marketing: 'booking',
  operations: 'booking-confirmation',
  finance: 'po-billing',
  management: 'overview',
  hr: 'directory',
  'all-employees': 'voucher-printing',
};

interface SuperAdminAuth {
  userId: string;
  password: string;
}

interface ToastMessage {
  id: string;
  text: string;
  actor?: string;
  tone?: 'info' | 'error';
}

export interface LoginStepResult {
  error?: string;
  requires2FA?: boolean;
  challengeToken?: string;
  userPreview?: {
    name: string;
    userId: string;
    department: string;
    role: string;
  };
}

interface AppContextValue {
  db: AppDatabaseState;
  loading: boolean;
  mapsApiKey: string;
  wsConnected: boolean;
  onlineMembers: OnlineMember[];
  activeSection: WorkspaceSection;
  setActiveSection: (section: WorkspaceSection) => void;
  sectionTabs: Partial<Record<WorkspaceSection, string>>;
  setSectionTab: (section: WorkspaceSection, tabId: string) => void;
  navigateTo: (section: WorkspaceSection, tabId?: string) => void;
  currentUser: UserAccount;
  setCurrentUser: (user: UserAccount) => void;
  setCurrentUserTwoFactor: (enabled: boolean) => void;
  isAuthenticated: boolean;
  authToken: string | null;
  loginWithCredentials: (userId: string, password: string) => Promise<LoginStepResult>;
  verifyTwoFactorLogin: (
    challengeToken: string,
    code: string,
    originalPassword?: string
  ) => Promise<string | null>;
  logoutSession: () => Promise<void>;
  superAdminAuth: SuperAdminAuth | null;
  setSuperAdminAuth: (auth: SuperAdminAuth | null) => void;
  requestSuperAdmin: (onSuccess: (auth: SuperAdminAuth) => void, forcePrompt?: boolean) => void;
  pendingSuperAdminModal: boolean;
  closeSuperAdminModal: () => void;
  submitSuperAdminCredentials: (userId: string, password: string) => Promise<string | null>;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  refreshState: () => Promise<void>;
  apiRequest: <T = unknown>(
    url: string,
    method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    body?: unknown,
    authOverride?: SuperAdminAuth
  ) => Promise<T>;
}

const AppContext = createContext<AppContextValue | null>(null);

const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string) || '').replace(/\/+$/, '');
const apiUrl = (path: string) => (path.startsWith('http') ? path : `${API_BASE}${path}`);

const GUEST_PLACEHOLDER_USER: UserAccount = {
  id: '',
  userId: '',
  name: 'BNAS User',
  email: '',
  department: 'Management',
  role: 'Executive',
  emailVerified: false,
  twoFactorEnabled: false,
  createdAt: '',
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<AppDatabaseState>(() => createInitialDatabase());
  const [loading, setLoading] = useState(true);
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || ''
  );
  const [wsConnected, setWsConnected] = useState(false);
  const [onlineMembers, setOnlineMembers] = useState<OnlineMember[]>([]);
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('inventory');
  const [sectionTabs, setSectionTabs] = useState<
    Partial<Record<WorkspaceSection, string>>
  >(DEFAULT_SECTION_TABS);

  const setSectionTab = useCallback(
    (section: WorkspaceSection, tabId: string) => {
      setSectionTabs((prev) => ({ ...prev, [section]: tabId }));
    },
    []
  );

  const navigateTo = useCallback(
    (section: WorkspaceSection, tabId?: string) => {
      setActiveSection(section);
      if (tabId) {
        setSectionTabs((prev) => ({ ...prev, [section]: tabId }));
      }
    },
    []
  );
  const [currentUser, setCurrentUser] = useState<UserAccount>(GUEST_PLACEHOLDER_USER);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [superAdminAuth, setSuperAdminAuth] = useState<SuperAdminAuth | null>(null);
  const [pendingSuperAdminModal, setPendingSuperAdminModal] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pendingCallbackRef = useRef<((auth: SuperAdminAuth) => void) | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const mapsApiKeyRef = useRef<string>(mapsApiKey);
  const hasLoadedOnceRef = useRef(false);
  const lastStateRevRef = useRef<number>(-1);

  useEffect(() => {
    mapsApiKeyRef.current = mapsApiKey;
  }, [mapsApiKey]);

  const pushToast = useCallback(
    (text: string, actor?: string, tone: 'info' | 'error' = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [{ id, text, actor, tone }, ...prev].slice(0, 4));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, tone === 'error' ? 7000 : 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshState = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const [stateRes, cfgRes] = await Promise.all([
        fetch(apiUrl('/api/state'), { headers }),
        fetch(apiUrl('/api/public-config')),
      ]);
      if (stateRes.ok) {
        const revHeader = stateRes.headers.get('x-bnas-state-rev');
        const parsedRev = revHeader !== null ? Number(revHeader) : NaN;
        const data = (await stateRes.json()) as AppDatabaseState;
        if (!Number.isFinite(parsedRev) || parsedRev >= lastStateRevRef.current) {
          if (Number.isFinite(parsedRev)) {
            lastStateRevRef.current = parsedRev;
          }
          setDb(data);
        }
      }
      if (cfgRes.ok) {
        const cfg = (await cfgRes.json()) as { mapsApiKey?: string };
        if (cfg.mapsApiKey && !mapsApiKeyRef.current) {
          setMapsApiKey(cfg.mapsApiKey);
        }
      }
    } catch (err) {
      console.error('Failed to fetch initial state:', err);
    } finally {
      hasLoadedOnceRef.current = true;
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (isAuthenticated) {
      if (!hasLoadedOnceRef.current) {
        setLoading(true);
      }
      refreshState();
    } else {
      hasLoadedOnceRef.current = false;
      lastStateRevRef.current = -1;
      setLoading(false);
    }
  }, [isAuthenticated, refreshState]);

  // WebSocket real-time synchronization with automatic backoff reconnect (only when signed in)
  useEffect(() => {
    if (!isAuthenticated || !authToken) {
      wsRef.current?.close();
      wsRef.current = null;
      setWsConnected(false);
      return;
    }
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;
    let attempt = 0;

    const connect = () => {
      if (disposed) return;
      let wsEndpoint: string;
      if (API_BASE) {
        const parsedBase = new URL(API_BASE, window.location.origin);
        const wsProto = parsedBase.protocol === 'https:' ? 'wss:' : 'ws:';
        wsEndpoint = `${wsProto}//${parsedBase.host}/ws`;
      } else {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        wsEndpoint = `${protocol}//${window.location.host}/ws`;
      }

      const ws = new WebSocket(wsEndpoint);
      wsRef.current = ws;

      ws.onopen = () => {
        attempt = 0;
        setWsConnected(true);
        ws.send(
          JSON.stringify({
            type: 'auth',
            token: authToken,
          })
        );
        ws.send(
          JSON.stringify({
            type: 'presence:announce',
            name: currentUser.name,
            department: currentUser.department,
            role: currentUser.role,
            activeModule: activeSection,
          })
        );
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'state:init' && msg.state) {
            if (typeof msg.stateRev === 'number' && msg.stateRev >= lastStateRevRef.current) {
              lastStateRevRef.current = msg.stateRev;
            }
            setDb(msg.state);
            setLoading(false);
          } else if (msg.type === 'state:updated' && msg.state) {
            if (typeof msg.stateRev === 'number' && msg.stateRev > lastStateRevRef.current) {
              lastStateRevRef.current = msg.stateRev;
            }
            setDb(msg.state);
            if (msg.eventLabel) {
              pushToast(msg.eventLabel, msg.actor);
            }
          } else if (msg.type === 'presence:update' && Array.isArray(msg.members)) {
            setOnlineMembers(msg.members);
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!disposed) {
          attempt += 1;
          const delay = Math.min(30000, 2500 * Math.pow(2, Math.min(attempt - 1, 4)));
          reconnectTimer = setTimeout(connect, delay);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [pushToast, isAuthenticated, authToken]);

  const setCurrentUserTwoFactor = useCallback((enabled: boolean) => {
    setCurrentUser((prev) => ({ ...prev, twoFactorEnabled: enabled }));
  }, []);

  const loginWithCredentials = useCallback(
    async (userId: string, password: string): Promise<LoginStepResult> => {
      try {
        const res = await fetch(apiUrl('/api/auth/login'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: userId.trim(),
            password: password.trim(),
          }),
        });
        const rawText = await res.text();
        let data: {
          authenticated?: boolean;
          requires2FA?: boolean;
          challengeToken?: string;
          userPreview?: LoginStepResult['userPreview'];
          token?: string;
          user?: UserAccount;
          isSuperAdmin?: boolean;
          error?: string;
        } = {};
        if (rawText) {
          try {
            data = JSON.parse(rawText) as typeof data;
          } catch {
            data = {};
          }
        }

        if (res.ok && data.requires2FA && data.challengeToken) {
          return {
            requires2FA: true,
            challengeToken: data.challengeToken,
            userPreview: data.userPreview,
          };
        }

        if (!res.ok || !data.authenticated || !data.token || !data.user) {
          return {
            error:
              data.error ||
              (res.status === 404 || res.status === 405
                ? 'Login endpoint unavailable on this server.'
                : `Invalid User ID or Password (${res.status}).`),
          };
        }

        setAuthToken(data.token);
        setCurrentUser(data.user);
        if (data.isSuperAdmin) {
          setSuperAdminAuth({
            userId: data.user.userId,
            password: password.trim(),
          });
        } else {
          setSuperAdminAuth(null);
        }
        setIsAuthenticated(true);
        return {};
      } catch {
        return { error: 'Unable to reach authentication server. Please try again.' };
      }
    },
    []
  );

  const verifyTwoFactorLogin = useCallback(
    async (
      challengeToken: string,
      code: string,
      originalPassword?: string
    ): Promise<string | null> => {
      try {
        const res = await fetch(apiUrl('/api/auth/verify-2fa'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            challengeToken,
            code: code.trim(),
          }),
        });
        const rawText = await res.text();
        let data: {
          authenticated?: boolean;
          token?: string;
          user?: UserAccount;
          isSuperAdmin?: boolean;
          usedRecoveryCode?: boolean;
          error?: string;
        } = {};
        if (rawText) {
          try {
            data = JSON.parse(rawText) as typeof data;
          } catch {
            data = {};
          }
        }
        if (!res.ok || !data.authenticated || !data.token || !data.user) {
          return data.error || `2FA verification failed (${res.status}).`;
        }

        setAuthToken(data.token);
        setCurrentUser(data.user);
        if (data.isSuperAdmin && originalPassword) {
          setSuperAdminAuth({
            userId: data.user.userId,
            password: originalPassword.trim(),
          });
        } else {
          setSuperAdminAuth(null);
        }
        setIsAuthenticated(true);
        if (data.usedRecoveryCode) {
          pushToast('Signed in with a one-time recovery code.');
        }
        return null;
      } catch {
        return 'Unable to verify 2FA code right now. Please try again.';
      }
    },
    [pushToast]
  );

  const logoutSession = useCallback(async () => {
    try {
      await fetch(apiUrl('/api/auth/logout'), {
        method: 'POST',
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
      });
    } catch {
      // ignore logout network errors
    }
    wsRef.current?.close();
    wsRef.current = null;
    setWsConnected(false);
    setAuthToken(null);
    setSuperAdminAuth(null);
    setPendingSuperAdminModal(false);
    setCurrentUser(GUEST_PLACEHOLDER_USER);
    hasLoadedOnceRef.current = false;
    lastStateRevRef.current = -1;
    setIsAuthenticated(false);
    setToasts([]);
  }, [authToken]);

  // Announce active section / user changes over live WebSocket
  useEffect(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'presence:announce',
          name: currentUser.name,
          department: currentUser.department,
          role: currentUser.role,
          activeModule: activeSection,
        })
      );
    }
  }, [currentUser, activeSection]);

  const requestSuperAdmin = useCallback(
    (onSuccess: (auth: SuperAdminAuth) => void, forcePrompt = false) => {
      if (superAdminAuth && !forcePrompt) {
        onSuccess(superAdminAuth);
        return;
      }
      pendingCallbackRef.current = onSuccess;
      setPendingSuperAdminModal(true);
    },
    [superAdminAuth]
  );

  const closeSuperAdminModal = useCallback(() => {
    pendingCallbackRef.current = null;
    setPendingSuperAdminModal(false);
  }, []);

  const submitSuperAdminCredentials = useCallback(async (userId: string, password: string) => {
    try {
      const res = await fetch(apiUrl('/api/auth/verify-super-admin'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: userId.trim(), password: password.trim() }),
      });
      const rawText = await res.text();
      let data: { authorized?: boolean; error?: string } = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as { authorized?: boolean; error?: string };
        } catch {
          data = {};
        }
      }
      if (!res.ok || !data.authorized) {
        return (
          data.error ||
          (res.status === 404 || res.status === 405
            ? 'Verification endpoint unavailable on this host. Ensure API routes are deployed.'
            : `Invalid Super Admin credentials (${res.status}).`)
        );
      }
      const auth = { userId: userId.trim(), password: password.trim() };
      setSuperAdminAuth(auth);
      setPendingSuperAdminModal(false);
      const cb = pendingCallbackRef.current;
      pendingCallbackRef.current = null;
      if (cb) cb(auth);
      return null;
    } catch {
      return 'Unable to reach authentication server. Please verify your server deployment.';
    }
  }, []);

  const apiRequest = useCallback(
    async <T = unknown>(
      url: string,
      method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
      body?: unknown,
      authOverride?: SuperAdminAuth
    ): Promise<T> => {
      const authToUse = authOverride || superAdminAuth;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      if (authToUse) {
        headers['x-super-admin-id'] = authToUse.userId;
        headers['x-super-admin-password'] = authToUse.password;
      }
      let res: Response;
      try {
        res = await fetch(apiUrl(url), {
          method,
          headers,
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
      } catch (networkErr) {
        const errMsg = 'Unable to reach server to save data. Check your connection and try again.';
        pushToast(errMsg, 'Save Failed', 'error');
        throw networkErr instanceof Error ? new Error(errMsg) : new Error(errMsg);
      }
      const rawText = await res.text();
      let json: Record<string, unknown> = {};
      if (rawText) {
        try {
          json = JSON.parse(rawText) as Record<string, unknown>;
        } catch {
          json = {};
        }
      }
      if (!res.ok) {
        const errMsg =
          typeof json.error === 'string' && json.error
            ? json.error
            : `Save request failed (${res.status}).`;
        pushToast(errMsg, 'Save Failed', 'error');
        throw new Error(errMsg);
      }
      const mutationRevHeader = res.headers.get('x-bnas-state-rev');
      const mutationRev = mutationRevHeader !== null ? Number(mutationRevHeader) : NaN;
      if (Number.isFinite(mutationRev) && mutationRev > lastStateRevRef.current) {
        lastStateRevRef.current = mutationRev;
      }
      if (json && typeof json === 'object' && 'state' in json && json.state) {
        setDb(json.state as AppDatabaseState);
      } else {
        try {
          const syncHeaders: Record<string, string> = {};
          if (authToken) {
            syncHeaders.Authorization = `Bearer ${authToken}`;
          }
          const stateRes = await fetch(apiUrl('/api/state'), { headers: syncHeaders });
          if (stateRes.ok) {
            const stateRevHeader = stateRes.headers.get('x-bnas-state-rev');
            const stateRev = stateRevHeader !== null ? Number(stateRevHeader) : NaN;
            if (!Number.isFinite(stateRev) || stateRev >= lastStateRevRef.current) {
              const latestState = (await stateRes.json()) as AppDatabaseState;
              if (Number.isFinite(stateRev)) {
                lastStateRevRef.current = stateRev;
              }
              setDb(latestState);
            } else {
              pushToast(
                'Saved, but another server instance returned older data. A persistent cloud database is recommended on serverless hosts.',
                'Sync Warning',
                'error'
              );
            }
          }
        } catch {
          // Ignore background sync failure; WebSocket may still deliver state
        }
      }
      return json as T;
    },
    [superAdminAuth, authToken, pushToast]
  );

  return (
    <AppContext.Provider
      value={{
        db,
        loading,
        mapsApiKey,
        wsConnected,
        onlineMembers,
        activeSection,
        setActiveSection,
        sectionTabs,
        setSectionTab,
        navigateTo,
        currentUser,
        setCurrentUser,
        setCurrentUserTwoFactor,
        isAuthenticated,
        authToken,
        loginWithCredentials,
        verifyTwoFactorLogin,
        logoutSession,
        superAdminAuth,
        setSuperAdminAuth,
        requestSuperAdmin,
        pendingSuperAdminModal,
        closeSuperAdminModal,
        submitSuperAdminCredentials,
        toasts,
        dismissToast,
        refreshState,
        apiRequest,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
