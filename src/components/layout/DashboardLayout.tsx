import { ReactNode, useState } from 'react';
import { Navigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import schoolLogo from '@/assets/college-rebero-logo.png';
import { Loader2, Menu, X } from '@/lib/icons';
import { navItems, roleBadges } from './navItems';
import { SidebarNav } from './SidebarNav';
import { Footer } from './Footer';
import { NotificationsMenu } from './NotificationsMenu';
import { DefaultAvatar } from '@/components/ui/DefaultAvatar';

interface DashboardLayoutProps {
  children: ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const { user, loading, role, profile } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const toggleCollapsed = () => setSidebarCollapsed((v) => !v);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          <p className="text-slate-500 text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!role) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
          <p className="text-slate-500 text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-900 dark:text-slate-100', sidebarCollapsed && 'sidebar-collapsed')}>
      {/* Top navigation bar */}
      <header className="bd-topbar fixed top-0 left-0 right-0 z-30 h-16 flex items-center gap-3 px-4 bg-white border-b border-slate-200 shadow-sm dark:bg-slate-800 dark:border-slate-700">
        <button
          type="button"
          className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full text-slate-500 hover:bg-slate-100"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <Link to="/dashboard" className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100 shrink-0" aria-label="College De Rebero home">
          <img src={schoolLogo} alt="College De Rebero" width={28} height={28} />
          <span className="bd-topbar-title hidden sm:inline">College De Rebero</span>
        </Link>

        <span className="bd-topbar-subtitle hidden md:inline flex-1 min-w-0 text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
          Student Behavior Management System
        </span>

        <div className="hidden md:flex flex-1 min-w-[160px] max-w-[460px]">
          <input
            type="search"
            className="w-full rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
            placeholder="Search anything..."
            aria-label="Search"
          />
        </div>

        <NotificationsMenu />

        <Link
          to="/settings"
          className="hidden sm:flex items-center gap-2 mr-1 rounded-lg px-2 py-1 no-underline hover:no-underline hover:bg-slate-100 dark:hover:bg-slate-700"
          aria-label="Manage profile"
          title="Manage profile"
        >
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile?.full_name || 'User'}
              className="w-7 h-7 rounded-full object-cover border border-slate-200 dark:border-slate-600"
            />
          ) : (
            <DefaultAvatar className="h-7 w-7" />
          )}
          <span className="flex flex-col leading-tight">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[150px] no-underline">{profile?.full_name || 'User'}</span>
            <span className="text-xs text-slate-500 truncate max-w-[150px]">{role ? roleBadges[role]?.label : ''}</span>
          </span>
        </Link>

      </header>

      {/* Desktop sidebar */}
      <aside className={cn('bd-app-sidebar hidden lg:flex fixed top-16 left-0 bottom-0 flex-col bg-white border-r border-slate-200 dark:bg-slate-800 dark:border-slate-700 transition-all', sidebarCollapsed ? 'w-14' : 'w-64')}>
        <SidebarNav collapsed={sidebarCollapsed} onCollapseToggle={toggleCollapsed} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside className="bd-app-sidebar absolute left-0 top-0 bottom-0 w-72 max-w-[85vw] bg-white border-r border-slate-200 dark:bg-slate-800 dark:border-slate-700 flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700">
              <h5 className="font-bold text-slate-900 dark:text-slate-100">College De Rebero</h5>
              <button type="button" className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 text-slate-500 dark:border-slate-600 dark:hover:bg-slate-700" onClick={() => setMobileOpen(false)} aria-label="Close">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <SidebarNav onLinkSelect={() => setMobileOpen(false)} />
            </div>
          </aside>
        </div>
      )}

      {/* Main content */}
      <main className={cn('pt-16 min-h-screen', sidebarCollapsed ? 'lg:pl-14' : 'lg:pl-64')}>
        <div className="p-4 md:p-6">
          {children}
          <Footer />
        </div>
      </main>
    </div>
  );
}