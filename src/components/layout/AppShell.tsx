import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  CreditCard,
  Crown,
  FileText,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Plus,
  Settings,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { usePayChase } from '../../context/PayChaseContext';
import { AppRoute } from '../../types/paychase';

interface AppShellProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onQuickCreateInvoice: () => void;
  children: React.ReactNode;
}

const ROUTE_TITLES: Record<AppRoute, string> = {
  dashboard: 'Dashboard',
  invoices: 'Invoices',
  customers: 'Customers',
  reminders: 'Payment Reminders',
  reports: 'Reports & Analytics',
  pricing: 'Subscription & Plans',
  support: 'Help & Support',
  profile: 'Business Profile',
  settings: 'Settings',
};

export const AppShell: React.FC<AppShellProps> = ({
  activeRoute,
  onNavigate,
  onQuickCreateInvoice,
  children,
}) => {
  const { profile, platformSettings, isDemoMode, isOwner, navigateToPath, logout } = usePayChase();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const primaryNav: Array<{
    id: AppRoute;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
    { id: 'invoices', label: 'Invoices', Icon: FileText },
    { id: 'customers', label: 'Customers', Icon: Users },
    { id: 'reminders', label: 'Reminders', Icon: Bell },
    { id: 'reports', label: 'Reports', Icon: BarChart3 },
  ];

  const accountNav: Array<{
    id: AppRoute;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'pricing', label: 'Subscription', Icon: CreditCard },
    { id: 'support', label: 'Support', Icon: LifeBuoy },
    { id: 'profile', label: 'Profile', Icon: UserCircle },
    { id: 'settings', label: 'Settings', Icon: Settings },
  ];

  const handleNavClick = (route: AppRoute) => {
    onNavigate(route);
    setMobileDrawerOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0B1E3B] text-white border-r border-[#163058]">
        <div className="h-16 px-6 flex items-center gap-3 border-b border-white/10">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-display font-bold text-white text-base">
            P
          </div>
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap">
            {platformSettings.brandName}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          <nav aria-label="Primary navigation" className="space-y-1">
            {primaryNav.map(({ id, label, Icon }) => {
              const active = activeRoute === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleNavClick(id)}
                  className={`w-full min-h-[44px] px-3 py-2 rounded-lg flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-white/10">
            <p className="px-3 mb-2 text-xs font-medium text-slate-400">Account &amp; Billing</p>
            <nav aria-label="Account navigation" className="space-y-1">
              {accountNav.map(({ id, label, Icon }) => {
                const active = activeRoute === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleNavClick(id)}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-lg flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {isOwner && (
            <div className="pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => navigateToPath('/admin')}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-400/30 text-blue-100 flex items-center gap-3 text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <Crown className="w-4 h-4 shrink-0 text-blue-300" />
                <span>Owner Admin (/admin)</span>
              </button>
            </div>
          )}
        </div>

        {/* User Footer */}
        <div className="p-3 border-t border-white/10">
          <button
            type="button"
            onClick={() => handleNavClick('profile')}
            className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/8 transition-colors mb-1"
          >
            <p className="text-sm font-semibold text-white truncate">
              {profile?.businessName || profile?.fullName || 'Workspace'}
            </p>
            <p className="text-xs text-slate-400 truncate">
              {profile?.email} · <span className="capitalize">{profile?.subscriptionPlan}</span>
            </p>
          </button>
          <button
            type="button"
            onClick={() => logout()}
            className="w-full min-h-[40px] px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium text-slate-300 hover:bg-white/8 hover:text-white transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Desktop Header */}
        <header className="hidden lg:flex h-16 bg-white border-b border-slate-200 px-8 items-center justify-between gap-8 sticky top-0 z-30">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-slate-400 font-medium whitespace-nowrap">
              {platformSettings.brandName}
            </span>
            <span className="text-slate-300">/</span>
            <h1 className="font-display font-bold text-[#0B1E3B] text-base truncate">
              {ROUTE_TITLES[activeRoute]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isOwner && (
              <button
                type="button"
                onClick={() => navigateToPath('/admin')}
                className="min-h-[40px] px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-[#0B1E3B] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Crown className="w-3.5 h-3.5 text-blue-700" />
                <span>Admin Console</span>
              </button>
            )}
            <button
              type="button"
              onClick={onQuickCreateInvoice}
              className="min-h-[40px] px-4 py-2 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>New Invoice</span>
            </button>
          </div>
        </header>

        {/* Mobile Compact Top Header (52px height) */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] bg-[#0B1E3B] text-white px-4 flex items-center justify-between gap-3 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => handleNavClick('dashboard')}
              className="w-7 h-7 rounded-md bg-blue-600 flex items-center justify-center font-display font-bold text-white text-sm shrink-0"
              aria-label="PayChase Home"
            >
              P
            </button>
            <h1 className="font-display text-base font-bold truncate">
              {ROUTE_TITLES[activeRoute]}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onQuickCreateInvoice}
              className="min-h-[38px] px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Invoice</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open menu"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-200 hover:bg-white/10"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          {isDemoMode && (
            <div className="mb-5 px-4 py-2.5 bg-blue-50 border border-blue-200 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-slate-700">
              <span>
                <strong className="font-semibold text-[#0B1E3B]">Demo Mode (Local Preview)</strong>
                <span className="mx-1.5 text-slate-400">·</span>
                <span>
                  Sample data and role previews are stored locally. Production security enforces Supabase Auth and PostgreSQL Row Level Security.
                </span>
              </span>
              <button
                type="button"
                onClick={() => handleNavClick('settings')}
                className="text-blue-700 font-semibold hover:underline whitespace-nowrap shrink-0"
              >
                Database Setup
              </button>
            </div>
          )}

          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (56px height) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          {[
            { id: 'dashboard' as AppRoute, label: 'Home', Icon: LayoutDashboard },
            { id: 'invoices' as AppRoute, label: 'Invoices', Icon: FileText },
            { id: 'customers' as AppRoute, label: 'Clients', Icon: Users },
            { id: 'reminders' as AppRoute, label: 'Remind', Icon: Bell },
            { id: 'reports' as AppRoute, label: 'Reports', Icon: BarChart3 },
          ].map(({ id, label, Icon }) => {
            const active = activeRoute === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavClick(id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  active ? 'text-blue-700 font-semibold' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile More Menu Drawer */}
      {mobileDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-[#0B1E3B]/50 backdrop-blur-[2px] flex justify-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileDrawerOpen(false);
          }}
        >
          <div className="w-72 bg-white h-full flex flex-col justify-between p-5 shadow-xl">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                  <p className="font-display font-bold text-[#0B1E3B] text-base">
                    {profile?.businessName || platformSettings.brandName}
                  </p>
                  <p className="text-xs text-slate-500 truncate max-w-[190px]">{profile?.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close menu"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-4 space-y-1">
                {[...primaryNav, ...accountNav].map(({ id, label, Icon }) => {
                  const active = activeRoute === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleNavClick(id)}
                      className={`w-full min-h-[44px] px-3 py-2 rounded-lg flex items-center gap-3 text-sm font-medium transition-colors ${
                        active
                          ? 'bg-blue-50 text-blue-700 font-semibold'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{label}</span>
                    </button>
                  );
                })}
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      navigateToPath('/admin');
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#0B1E3B] text-white flex items-center gap-3 text-sm font-semibold mt-2"
                  >
                    <Crown className="w-4 h-4 shrink-0" />
                    <span>Owner Admin (/admin)</span>
                  </button>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileDrawerOpen(false);
                logout();
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-200 flex items-center justify-center gap-2 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              <LogOut className="w-4 h-4" />
              <span>Log out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
