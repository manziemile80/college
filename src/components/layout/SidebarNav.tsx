import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { cn } from '@/lib/utils';
import schoolLogo from '@/assets/college-rebero-logo.png';
import { UserCog, LogOut, Sun, Moon, ChevronLeft, ChevronRight } from '@/lib/icons';
import { navItems, NavItem } from './navItems';
import { hasAnyPermission } from '@/lib/permissions';

interface SidebarNavProps {
  collapsed?: boolean;
  /** Called when a navigation link is selected. */
  onLinkSelect?: () => void;
  /** Called by the collapse/expand button. */
  onCollapseToggle?: () => void;
}

/** Renders an external URL as a real anchor and an in-app route as a router Link. */
function NavEntry({ item, className, onClick, ariaLabel, title, children }: {
  item: NavItem;
  className: string;
  onClick?: () => void;
  ariaLabel?: string;
  title?: string;
  children: React.ReactNode;
}) {
  if (item.external) {
    return (
      <a href={item.href} target="_blank" rel="noopener noreferrer" onClick={onClick}
        className={className} aria-label={ariaLabel} title={title}>
        {children}
      </a>
    );
  }
  return (
    <Link to={item.href} onClick={onClick} className={className} aria-label={ariaLabel} title={title}>
      {children}
    </Link>
  );
}

export function SidebarNav({ collapsed = false, onLinkSelect, onCollapseToggle }: SidebarNavProps) {
  const { role, permissions, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();

  // Navigation is permission-driven; role lists remain only as a fallback.
  const visible = navItems.filter((item) =>
    hasAnyPermission(permissions, Array.isArray(item.permission) ? item.permission : [item.permission])
    || (!permissions.length && !!role && item.roles.includes(role)),
  );
  /* ── Collapsed (icon-only) sidebar ── */
  if (collapsed) {
    return (
      <>
        <div className="flex justify-center items-center px-2 py-4 border-b border-slate-200 dark:border-slate-700">
          <img src={schoolLogo} alt="College De Rebero" width={30} height={30} className="rounded-lg" />
        </div>
        <nav className="bd-collapsed-nav flex flex-1 flex-col items-center gap-2 overflow-y-auto px-2 py-4">
          {visible.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <NavEntry
                key={item.href}
                item={item}
                onClick={() => onLinkSelect?.()}
                className={cn('relative inline-flex items-center justify-center w-10 h-10 rounded-xl text-slate-500 transition-colors hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-slate-700 dark:hover:text-emerald-300', isActive && 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-600 dark:hover:text-white')}
                ariaLabel={item.label}
                title={item.label}
              >
                <item.icon className="w-5 h-5" />
                {isActive && <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-white" />}
              </NavEntry>
            );
          })}
        </nav>
        <div className="flex flex-col items-center gap-2 border-t border-slate-200 dark:border-slate-700 px-2 py-3">
          <button type="button" className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-700" onClick={toggleTheme} aria-label="Toggle theme" title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <button type="button" className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700" onClick={() => onCollapseToggle?.()} aria-label="Expand sidebar" title="Expand sidebar">
            <ChevronRight className="w-5 h-5" />
          </button>
          <button type="button" className="bd-signout-btn w-10 h-10 p-0 text-slate-500" onClick={() => { signOut(); onLinkSelect?.(); }} aria-label="Sign out" title="Sign out">
            <LogOut className="w-5 h-5 text-red-600" />
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Institution header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-700">
        <img src={schoolLogo} alt="College De Rebero" width={28} height={28} />
        <div className="min-w-0">
          <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">College De Rebero</p>
          <p className="text-xs text-slate-500 mt-0.5">School &amp; E-Learning</p>
        </div>
      </div>

      {/* Navigation groups */}
      <nav className="flex flex-1 flex-col overflow-y-auto px-2 py-3 gap-1">
        {Object.entries(
          visible.reduce<Record<string, NavItem[]>>((acc, item) => {
            acc[item.group] = [...(acc[item.group] || []), item];
            return acc;
          }, {}),
        ).map(([group, items]) => (
          <div key={group} className="flex flex-col gap-1">
            <p className="px-3 py-1 text-xs font-semibold uppercase tracking-wider text-slate-500">{group}</p>
            {items.map((item) => {
              const isActive = location.pathname === item.href;
              return (
                <NavEntry
                  key={item.href}
                  item={item}
                  onClick={() => onLinkSelect?.()}
                  className={cn('flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700', isActive && 'bg-emerald-600 text-white hover:bg-emerald-600 dark:hover:bg-emerald-600')}
                >
                  <item.icon className="w-5 h-5 shrink-0" />
                  <span className="flex-1 truncate">{item.label}</span>
                  {isActive && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-white" />}
                </NavEntry>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer actions */}
      <div className="border-t border-slate-200 dark:border-slate-700 px-2 py-3 flex flex-col gap-1">
        <Link to="/settings" className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700" onClick={() => onLinkSelect?.()}>
          <UserCog className="w-5 h-5 shrink-0" />
          <span className="flex-1 truncate">Profile &amp; account</span>
        </Link>
        <button type="button" className="bd-signout-btn w-full justify-start text-slate-600 dark:text-slate-300" onClick={() => { signOut(); onLinkSelect?.(); }}>
          <LogOut className="w-5 h-5 shrink-0 text-red-600" />
          <span>Sign out</span>
        </button>
        <button
          type="button"
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          aria-pressed={theme === 'dark'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          <span className={cn(
            'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
            theme === 'dark' ? 'bg-emerald-600' : 'bg-slate-300',
          )}>
            <span className={cn(
              'inline-flex h-5 w-5 items-center justify-center rounded-full bg-white shadow transition-transform',
              theme === 'dark' ? 'translate-x-[22px]' : 'translate-x-0.5',
            )}>
              {theme === 'dark' ? <Moon className="w-3 h-3 text-emerald-700" /> : <Sun className="w-3 h-3 text-amber-500" />}
            </span>
          </span>
          <span>{theme === 'dark' ? 'Dark mode' : 'Light mode'}</span>
        </button>
        <button type="button" className="mx-auto inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700" onClick={() => onCollapseToggle?.()} aria-label="Collapse sidebar" title="Collapse sidebar">
          <ChevronLeft className="w-5 h-5" />
        </button>
      </div>
    </>
  );
}