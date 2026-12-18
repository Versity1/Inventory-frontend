import React, { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Boxes,
  Building2,
  CalendarClock,
  Command,
  CreditCard,
  FileCheck2,
  FileSpreadsheet,
  History,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Palette,
  Plus,
  Receipt,
  RotateCcw,
  Server,
  ShieldCheck,
  ShoppingCart,
  TrendingUp,
  UploadCloud,
  Users,
} from 'lucide-react';
import { HOST_SERVER } from '../api/client';
import { type DaisyTheme, useApp } from '../context/AppContext';
import { CommandPalette } from './CommandPalette';
import { MfaModal } from './MfaModal';
import { CreateOrgModal, NoOrgScreen } from './OrgGuard';

interface NavSection {
  title: string;
  items: { label: string; to: string; icon: React.ReactNode }[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard', to: '/', icon: <LayoutDashboard className="w-4 h-4" /> },
    ],
  },
  {
    title: 'Commercial',
    items: [
      { label: 'Sales & Invoices', to: '/sales', icon: <TrendingUp className="w-4 h-4" /> },
      { label: 'Purchasing & GRNI', to: '/purchasing', icon: <ShoppingCart className="w-4 h-4" /> },
      { label: 'Returns & Credits', to: '/returns', icon: <RotateCcw className="w-4 h-4" /> },
      { label: 'Document Workbench', to: '/documents', icon: <FileCheck2 className="w-4 h-4" /> },
    ],
  },
  {
    title: 'Inventory & Master',
    items: [
      { label: 'Stock Balances', to: '/inventory/balances', icon: <Boxes className="w-4 h-4" /> },
      { label: 'Stock Operations', to: '/inventory/operations', icon: <ArrowLeftRight className="w-4 h-4" /> },
      { label: 'Catalog & Pricing', to: '/catalog', icon: <Package className="w-4 h-4" /> },
      { label: 'Trading Parties', to: '/parties', icon: <Users className="w-4 h-4" /> },
    ],
  },
  {
    title: 'Finance & Compliance',
    items: [
      { label: 'Payments & AR/AP', to: '/payments', icon: <CreditCard className="w-4 h-4" /> },
      { label: 'Ledger & Journals', to: '/accounting', icon: <BookOpen className="w-4 h-4" /> },
      { label: 'Bank Reconciliation', to: '/bank-reconciliation', icon: <Landmark className="w-4 h-4" /> },
      { label: 'Tax & Nigeria VAT', to: '/taxation', icon: <Receipt className="w-4 h-4" /> },
      { label: 'Periods & Closing', to: '/closing', icon: <CalendarClock className="w-4 h-4" /> },
      { label: 'Opening Imports', to: '/imports', icon: <UploadCloud className="w-4 h-4" /> },
    ],
  },
  {
    title: 'Governance',
    items: [
      { label: 'Reports & Exports', to: '/reports', icon: <BarChart3 className="w-4 h-4" /> },
      { label: 'Audit Trail', to: '/audit', icon: <History className="w-4 h-4" /> },
      { label: 'Organization & Access', to: '/organization', icon: <Building2 className="w-4 h-4" /> },
    ],
  },
];

const THEMES: { id: DaisyTheme; label: string }[] = [
  { id: 'corporate', label: 'Corporate Light' },
  { id: 'emerald', label: 'Emerald Mint' },
  { id: 'business', label: 'Business Slate (Dark)' },
  { id: 'night', label: 'Night Indigo (Dark)' },
  { id: 'luxury', label: 'Luxury Gold (Dark)' },
];

export const Layout: React.FC = () => {
  const {
    user,
    orgs,
    activeOrg,
    selectOrg,
    theme,
    setTheme,
    logout,
    serverStatus,
    checkHealth,
  } = useApp();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mfaOpen, setMfaOpen] = useState(false);
  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const healthDot =
    serverStatus === 'ready'
      ? 'bg-success'
      : serverStatus === 'degraded'
        ? 'bg-warning'
        : serverStatus === 'offline'
          ? 'bg-error'
          : 'bg-info animate-pulse';

  return (
    <div className="drawer lg:drawer-open min-h-screen bg-base-200">
      <input
        id="main-drawer"
        type="checkbox"
        className="drawer-toggle"
        checked={drawerOpen}
        onChange={(e) => setDrawerOpen(e.target.checked)}
      />

      <div className="drawer-content flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="navbar sticky top-0 z-30 bg-base-100/90 backdrop-blur-md border-b border-base-content/10 px-3 sm:px-5 gap-2">
          <div className="flex-none lg:hidden">
            <label htmlFor="main-drawer" className="btn btn-square btn-ghost btn-sm" aria-label="Open navigation">
              <Menu className="w-5 h-5" />
            </label>
          </div>

          {/* Organization Selector */}
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {orgs.length > 0 && (
              <div className="dropdown">
                <div
                  tabIndex={0}
                  role="button"
                  className="btn btn-sm btn-ghost border border-base-content/15 gap-2 max-w-[240px]"
                >
                  <Building2 className="w-4 h-4 text-primary shrink-0" />
                  <span className="truncate font-semibold">{activeOrg?.name || 'Select Organization'}</span>
                  {activeOrg && (
                    <span className="badge badge-xs badge-primary font-mono">{activeOrg.currency}</span>
                  )}
                </div>
                <ul
                  tabIndex={0}
                  className="dropdown-content menu bg-base-100 rounded-box z-40 w-72 p-2 shadow-xl border border-base-content/10 mt-2"
                >
                  <li className="menu-title text-[11px] uppercase tracking-wider">Organizations</li>
                  {orgs.map((org) => (
                    <li key={org.id}>
                      <button
                        type="button"
                        className={org.id === activeOrg?.id ? 'active font-semibold' : ''}
                        onClick={() => selectOrg(org.id)}
                      >
                        <span className="truncate flex-1">{org.name}</span>
                        <span className="badge badge-xs font-mono">
                          {org.jurisdiction}/{org.currency}
                        </span>
                      </button>
                    </li>
                  ))}
                  <div className="divider my-1" />
                  <li>
                    <button type="button" onClick={() => setCreateOrgOpen(true)} className="text-primary font-medium">
                      <Plus className="w-4 h-4" />
                      Create New Organization
                    </button>
                  </li>
                </ul>
              </div>
            )}

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="btn btn-sm btn-ghost border border-base-content/10 hidden md:flex items-center gap-2 text-base-content/60 font-normal"
            >
              <Command className="w-3.5 h-3.5" />
              <span className="text-xs">Quick jump...</span>
              <kbd className="kbd kbd-xs">Ctrl+K</kbd>
            </button>
          </div>

          {/* Right Controls */}
          <div className="flex-none flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={checkHealth}
              title={`Host API Server: ${HOST_SERVER} (${serverStatus})`}
              className="btn btn-xs sm:btn-sm btn-ghost gap-1.5 font-mono text-[11px] border border-base-content/10 hidden sm:inline-flex"
            >
              <span className={`w-2 h-2 rounded-full ${healthDot}`} />
              <Server className="w-3.5 h-3.5 opacity-60" />
              <span>{HOST_SERVER.replace(/^https?:\/\//, '')}</span>
            </button>

            {/* Theme Picker */}
            <div className="dropdown dropdown-end">
              <div tabIndex={0} role="button" className="btn btn-ghost btn-sm btn-circle" title="Switch Theme">
                <Palette className="w-4 h-4" />
              </div>
              <ul
                tabIndex={0}
                className="dropdown-content menu bg-base-100 rounded-box z-40 w-52 p-2 shadow-xl border border-base-content/10 mt-2"
              >
                <li className="menu-title text-[11px] uppercase tracking-wider">Interface Theme</li>
                {THEMES.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      className={theme === t.id ? 'active font-semibold' : ''}
                      onClick={() => setTheme(t.id)}
                    >
                      {t.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* User & MFA Menu */}
            <div className="dropdown dropdown-end">
              <div tabIndex={0} role="button" className="btn btn-ghost btn-sm gap-2 pl-1.5 pr-2.5 border border-base-content/10">
                <div className="avatar placeholder">
                  <div className="bg-primary text-primary-content rounded-lg w-6 h-6 text-xs font-bold">
                    <span>{user?.username?.slice(0, 2).toUpperCase() || 'VS'}</span>
                  </div>
                </div>
                <span className="text-xs font-semibold hidden sm:inline max-w-[110px] truncate">
                  {user?.username}
                </span>
              </div>
              <ul
                tabIndex={0}
                className="dropdown-content menu bg-base-100 rounded-box z-40 w-60 p-2 shadow-xl border border-base-content/10 mt-2"
              >
                <li className="px-3 py-2">
                  <div className="flex flex-col items-start gap-0.5 pointer-events-none">
                    <span className="font-bold text-sm">{user?.username}</span>
                    <span className="text-[11px] text-base-content/60 font-mono">
                      MFA: {user?.mfa_verified ? 'Verified' : user?.mfa_enrolled ? 'Enrolled (Unverified)' : 'Not Enrolled'}
                    </span>
                  </div>
                </li>
                <div className="divider my-1" />
                <li>
                  <button type="button" onClick={() => setMfaOpen(true)}>
                    <ShieldCheck className="w-4 h-4 text-primary" />
                    Security &amp; MFA Setup
                  </button>
                </li>
                <li>
                  <button type="button" onClick={logout} className="text-error">
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {activeOrg ? <Outlet /> : <NoOrgScreen />}
        </main>
      </div>

      {/* Sidebar Drawer */}
      <aside className="drawer-side z-40">
        <label htmlFor="main-drawer" aria-label="close sidebar" className="drawer-overlay" />
        <div className="w-68 min-h-full bg-base-100 border-r border-base-content/10 flex flex-col">
          {/* Brand Header */}
          <div className="px-5 py-4 border-b border-base-content/10 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-secondary text-primary-content flex items-center justify-center shadow-md shadow-primary/20">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="font-extrabold text-base tracking-tight font-display leading-none">
                Versity Stock
              </div>
              <div className="text-[11px] text-base-content/55 font-medium mt-1">
                Inventory · Ledger · NG VAT
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
            {NAV_SECTIONS.map((section) => (
              <div key={section.title} className="space-y-1">
                <div className="px-3 text-[10px] font-bold uppercase tracking-widest text-base-content/45">
                  {section.title}
                </div>
                <ul className="menu menu-sm p-0 gap-0.5">
                  {section.items.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.to === '/'}
                        onClick={() => setDrawerOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition-all ${
                            isActive
                              ? 'bg-primary text-primary-content font-semibold shadow-sm'
                              : 'text-base-content/80 hover:bg-base-200 font-medium'
                          }`
                        }
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          {/* Footer Meta */}
          {activeOrg && (
            <div className="p-3 m-3 rounded-xl bg-base-200/80 border border-base-content/10 text-xs space-y-1">
              <div className="font-semibold truncate">{activeOrg.name}</div>
              <div className="text-[11px] text-base-content/60 font-mono flex items-center justify-between">
                <span>{activeOrg.timezone}</span>
                <span>{activeOrg.currency}</span>
              </div>
            </div>
          )}
        </div>
      </aside>

      <MfaModal open={mfaOpen} onClose={() => setMfaOpen(false)} />
      <CreateOrgModal open={createOrgOpen} onClose={() => setCreateOrgOpen(false)} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
};
