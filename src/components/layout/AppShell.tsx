import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Layers,
  FileSpreadsheet,
  BookmarkCheck,
  Hammer,
  Truck,
  ReceiptIndianRupee,
  BarChart3,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  UserCircle2,
  CheckCheck,
} from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { GlobalSearchModal } from '@/components/common/GlobalSearchModal';
import { ToastContainer } from '@/components/common/overlays';
import { useStoneWorksStore } from '@/store/useStoneWorksStore';
import { can, getRoleList, ROLES } from '@/lib/permissions';
import { cn, formatDateTime } from '@/lib/utils';
import type { ModuleKey } from '@/types/domain';

interface NavItem {
  label: string;
  to: string;
  module: ModuleKey;
  icon: React.FC<{ className?: string }>;
  group: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/', module: 'dashboard', icon: LayoutDashboard, group: 'Overview' },
  { label: 'Slab Catalogue', to: '/catalogue', module: 'catalogue', icon: Layers, group: 'Inventory & Sales' },
  { label: 'Estimates', to: '/estimates', module: 'estimates', icon: FileSpreadsheet, group: 'Inventory & Sales' },
  { label: 'Reservations & Stock', to: '/reservations', module: 'reservations', icon: BookmarkCheck, group: 'Inventory & Sales' },
  { label: 'Workshop Jobs', to: '/workshop', module: 'workshop', icon: Hammer, group: 'Production & Delivery' },
  { label: 'Quality & Dispatch', to: '/dispatch', module: 'dispatch', icon: Truck, group: 'Production & Delivery' },
  { label: 'Purchasing & Accounts', to: '/accounts', module: 'accounts', icon: ReceiptIndianRupee, group: 'Finance' },
  { label: 'Reports', to: '/reports', module: 'reports', icon: BarChart3, group: 'Finance' },
  { label: 'Settings', to: '/settings', module: 'settings', icon: Settings, group: 'System' },
];

export const AppShell: React.FC = () => {
  const {
    db,
    setActiveRole,
    toggleTheme,
    branchFilter,
    setBranchFilter,
    markNotificationRead,
    markAllNotificationsRead,
  } = useStoneWorksStore();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const activeRoleDef = ROLES[db.activeRole];
  const unreadCount = db.notifications.filter((n) => !n.read).length;

  // Close popovers on route change
  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  // Global Cmd/Ctrl+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const visibleNav = NAV_ITEMS.filter((item) => can(db.activeRole, item.module, 'read'));
  const groups = Array.from(new Set(visibleNav.map((n) => n.group)));

  const sidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-graphite-900 text-sandstone-100 border-r border-graphite-800">
      <div className="flex h-15 items-center justify-between px-3.5 border-b border-graphite-800 shrink-0">
        <NavLink to="/" className="min-w-0">
          <BrandLogo compact={collapsed && !isMobile} />
        </NavLink>
        {isMobile ? (
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1 rounded text-graphite-300 hover:text-white cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            onClick={() => setCollapsed((v) => !v)}
            className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-md text-graphite-400 hover:bg-graphite-800 hover:text-sandstone-100 cursor-pointer"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
        {groups.map((grp) => (
          <div key={grp}>
            {(!collapsed || isMobile) && (
              <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-graphite-400">
                {grp}
              </div>
            )}
            <div className="space-y-0.5">
              {visibleNav
                .filter((n) => n.group === grp)
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      title={collapsed && !isMobile ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors',
                          isActive
                            ? 'bg-bronze-600/20 text-bronze-200 ring-1 ring-inset ring-bronze-500/40'
                            : 'text-sandstone-200/80 hover:bg-graphite-800 hover:text-white',
                          collapsed && !isMobile && 'justify-center px-2'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-graphite-800 p-3 shrink-0">
        {!collapsed || isMobile ? (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] text-bronze-300 font-medium">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Local Browser Demo · No Backend</span>
            </div>
            <div className="text-[10px] text-graphite-400 leading-tight">
              Powered by{' '}
              <a
                href={db.settings.website}
                target="_blank"
                rel="noreferrer"
                className="text-sandstone-200 hover:text-bronze-300 underline-offset-2 hover:underline"
              >
                Legendary One
              </a>
            </div>
          </div>
        ) : (
          <div className="flex justify-center" title="Powered by Legendary One · Local Demo">
            <ShieldAlert className="h-4 w-4 text-bronze-400" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-sandstone-50 text-graphite-900 dark:bg-graphite-950 dark:text-sandstone-100">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'no-print hidden lg:block sticky top-0 h-screen shrink-0 transition-[width] duration-200',
          collapsed ? 'w-16' : 'w-60'
        )}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-graphite-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[82vw] h-full">{sidebarContent(true)}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <header className="no-print sticky top-0 z-30 flex h-15 items-center justify-between gap-2 border-b border-sandstone-200 bg-white/95 px-3 sm:px-5 backdrop-blur dark:border-graphite-800 dark:bg-graphite-900/95">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-md border border-sandstone-300 text-graphite-700 hover:bg-sandstone-100 dark:border-graphite-700 dark:text-sandstone-200 dark:hover:bg-graphite-800 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              onClick={() => setSearchOpen(true)}
              className="flex h-9 w-full max-w-sm items-center gap-2 rounded-md border border-sandstone-300 bg-sandstone-50 px-3 text-xs text-graphite-500 hover:border-bronze-400 hover:bg-white transition-colors dark:border-graphite-700 dark:bg-graphite-950 dark:text-graphite-400 dark:hover:border-bronze-500 cursor-pointer"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate flex-1 text-left">Search slabs, jobs, quotes…</span>
              <kbd className="hidden sm:inline rounded border border-sandstone-300 bg-white px-1.5 py-0.5 text-[10px] font-mono text-graphite-500 dark:border-graphite-700 dark:bg-graphite-900">
                Ctrl K
              </kbd>
            </button>

            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              aria-label="Branch filter"
              className="hidden md:block h-9 rounded-md border border-sandstone-300 bg-white px-2.5 text-xs text-graphite-700 focus:border-bronze-500 focus:outline-none dark:border-graphite-700 dark:bg-graphite-950 dark:text-sandstone-200"
            >
              <option value="all">All Branches</option>
              {db.settings.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={toggleTheme}
              title={`Switch to ${db.settings.theme === 'dark' ? 'light' : 'dark'} theme`}
              aria-label="Toggle theme"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-graphite-600 hover:bg-sandstone-100 dark:text-sandstone-200 dark:hover:bg-graphite-800 cursor-pointer"
            >
              {db.settings.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-bronze-300" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-md text-graphite-600 hover:bg-sandstone-100 dark:text-sandstone-200 dark:hover:bg-graphite-800 cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-bronze-600 px-0.5 text-[9px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-sandstone-300 bg-white shadow-xl dark:border-graphite-700 dark:bg-graphite-900 z-40">
                  <div className="flex items-center justify-between border-b border-sandstone-200 px-3.5 py-2.5 dark:border-graphite-800">
                    <span className="text-xs font-semibold">Alerts &amp; Queue</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllNotificationsRead}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-bronze-700 hover:text-bronze-800 dark:text-bronze-300 cursor-pointer"
                      >
                        <CheckCheck className="h-3 w-3" /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-sandstone-100 dark:divide-graphite-800">
                    {db.notifications.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          markNotificationRead(n.id);
                          if (n.linkTo) navigate(n.linkTo);
                          setNotifOpen(false);
                        }}
                        className={cn(
                          'w-full px-3.5 py-2.5 text-left hover:bg-sandstone-50 dark:hover:bg-graphite-800 cursor-pointer',
                          !n.read && 'bg-bronze-50/70 dark:bg-bronze-950/20'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-graphite-900 dark:text-sandstone-100 truncate">
                            {n.title}
                          </span>
                          {!n.read && (
                            <span className="h-1.5 w-1.5 rounded-full bg-bronze-600 shrink-0" />
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-graphite-500 dark:text-graphite-400">
                          {n.message}
                        </p>
                        <p className="mt-1 text-[10px] text-graphite-400">
                          {formatDateTime(n.createdAt)}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile & Role Switcher */}
            <div className="relative">
              <button
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-md border border-sandstone-200 bg-sandstone-50 px-2.5 py-1 text-left hover:border-bronze-400 transition-colors dark:border-graphite-700 dark:bg-graphite-800 cursor-pointer"
              >
                <UserCircle2 className="h-5 w-5 text-bronze-600 dark:text-bronze-300 shrink-0" />
                <div className="hidden sm:block leading-tight">
                  <div className="text-xs font-semibold text-graphite-900 dark:text-sandstone-50">
                    {activeRoleDef.actorName}
                  </div>
                  <div className="text-[10px] text-graphite-500 dark:text-graphite-400">
                    {activeRoleDef.shortLabel}
                  </div>
                </div>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-sandstone-300 bg-white shadow-xl dark:border-graphite-700 dark:bg-graphite-900 z-40 overflow-hidden">
                  <div className="border-b border-sandstone-200 px-3.5 py-2.5 bg-sandstone-50 dark:border-graphite-800 dark:bg-graphite-950/60">
                    <div className="text-xs font-semibold text-graphite-900 dark:text-sandstone-50">
                      Switch Demo Role
                    </div>
                    <div className="text-[10px] text-graphite-500">
                      Simulated frontend permission controls — not production auth.
                    </div>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    {getRoleList().map((role) => (
                      <button
                        key={role.id}
                        onClick={() => {
                          setActiveRole(role.id);
                          setProfileOpen(false);
                        }}
                        className={cn(
                          'w-full rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer',
                          db.activeRole === role.id
                            ? 'bg-bronze-100/80 text-bronze-900 dark:bg-bronze-900/40 dark:text-bronze-200'
                            : 'hover:bg-sandstone-100 dark:hover:bg-graphite-800'
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold">{role.label}</span>
                          {db.activeRole === role.id && (
                            <span className="text-[10px] font-bold uppercase text-bronze-700 dark:text-bronze-300">
                              Active
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-graphite-500 dark:text-graphite-400">
                          {role.actorName} · {role.description}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>

        {/* Subtle footer */}
        <footer className="no-print border-t border-sandstone-200 bg-white/60 px-4 sm:px-6 py-2.5 text-[11px] text-graphite-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 dark:border-graphite-800 dark:bg-graphite-900/50 dark:text-graphite-400">
          <span>
            {db.settings.businessName} · Demo data stored locally in browser · Non-certified labels only
          </span>
          <span>
            Powered by{' '}
            <a
              href={db.settings.website}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-bronze-700 hover:underline dark:text-bronze-300"
            >
              Legendary One
            </a>{' '}
            — {db.settings.tagline}
          </span>
        </footer>
      </div>

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <ToastContainer />
    </div>
  );
};
