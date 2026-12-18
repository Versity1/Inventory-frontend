import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, healthApi, orgsApi } from '../api/endpoints';
import type { AuthUser, Organization } from '../types/api';

export type DaisyTheme = 'corporate' | 'business' | 'emerald' | 'night' | 'luxury';

interface AppContextValue {
  user: AuthUser | null;
  loadingAuth: boolean;
  orgs: Organization[];
  activeOrg: Organization | null;
  theme: DaisyTheme;
  serverStatus: 'checking' | 'ready' | 'degraded' | 'offline';
  setTheme: (theme: DaisyTheme) => void;
  selectOrg: (orgId: string) => void;
  refreshSession: () => Promise<void>;
  refreshOrgs: () => Promise<Organization[]>;
  login: (username: string, password: string, token?: string) => Promise<void>;
  logout: () => Promise<void>;
  checkHealth: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const THEME_KEY = 'versity_theme';
const ORG_KEY = 'versity_active_org_id';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(() =>
    localStorage.getItem(ORG_KEY)
  );
  const [theme, setThemeState] = useState<DaisyTheme>(() => {
    const saved = localStorage.getItem(THEME_KEY) as DaisyTheme | null;
    return saved || 'corporate';
  });
  const [serverStatus, setServerStatus] = useState<'checking' | 'ready' | 'degraded' | 'offline'>(
    'checking'
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const setTheme = useCallback((next: DaisyTheme) => {
    setThemeState(next);
  }, []);

  const checkHealth = useCallback(async () => {
    try {
      await healthApi.live();
      try {
        await healthApi.ready();
        setServerStatus('ready');
      } catch {
        setServerStatus('degraded');
      }
    } catch {
      setServerStatus('offline');
    }
  }, []);

  const refreshOrgs = useCallback(async (): Promise<Organization[]> => {
    try {
      const res = await orgsApi.list();
      setOrgs(res.items);
      if (res.items.length > 0) {
        const stored = localStorage.getItem(ORG_KEY);
        const match = res.items.find((o) => o.id === stored) || res.items[0];
        setActiveOrgId(match.id);
        localStorage.setItem(ORG_KEY, match.id);
      } else {
        setActiveOrgId(null);
      }
      return res.items;
    } catch {
      setOrgs([]);
      return [];
    }
  }, []);

  const refreshSession = useCallback(async () => {
    setLoadingAuth(true);
    try {
      await authApi.csrf().catch(() => null);
      const me = await authApi.me();
      setUser(me);
      await refreshOrgs();
    } catch {
      setUser(null);
      setOrgs([]);
    } finally {
      setLoadingAuth(false);
    }
  }, [refreshOrgs]);

  useEffect(() => {
    checkHealth();
    refreshSession();
  }, [checkHealth, refreshSession]);

  const login = useCallback(
    async (username: string, password: string, token?: string) => {
      await authApi.login({ username, password, token });
      const me = await authApi.me();
      setUser(me);
      await refreshOrgs();
    },
    [refreshOrgs]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setOrgs([]);
    }
  }, []);

  const selectOrg = useCallback((orgId: string) => {
    setActiveOrgId(orgId);
    localStorage.setItem(ORG_KEY, orgId);
  }, []);

  const activeOrg = orgs.find((o) => o.id === activeOrgId) || orgs[0] || null;

  return (
    <AppContext.Provider
      value={{
        user,
        loadingAuth,
        orgs,
        activeOrg,
        theme,
        serverStatus,
        setTheme,
        selectOrg,
        refreshSession,
        refreshOrgs,
        login,
        logout,
        checkHealth,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
