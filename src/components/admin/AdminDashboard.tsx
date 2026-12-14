import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  CreditCard,
  Crown,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Sliders,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { usePayChase } from '../../context/PayChaseContext';
import {
  AdminTab,
  PlanTier,
  SubscriptionStatus,
  SupportMessage,
  SupportMessageStatus,
  UserProfile,
} from '../../types/paychase';
import { formatCurrency, formatDateDisplay } from '../../utils/formatters';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Modal } from '../ui/Modal';

export const AdminDashboard: React.FC = () => {
  const {
    profile,
    platformSettings,
    adminUsers,
    adminSubscriptionPayments,
    adminSupportMessages,
    adminLoading,
    isDemoMode,
    navigateToPath,
    logout,
    refreshAdminData,
    adminSetUserStatus,
    adminUpdateUserSubscription,
    adminVerifySubscriptionPayment,
    adminRecordVerifiedSubscriptionPayment,
    adminReplySupportMessage,
    adminUpdatePlatformSettings,
  } = usePayChase();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // User search & filter
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'ALL' | 'OWNER' | 'CUSTOMER'>('ALL');
  const [userStatusFilter, setUserStatusFilter] = useState<'ALL' | 'active' | 'suspended'>('ALL');
  const [userPlanFilter, setUserPlanFilter] = useState<'ALL' | PlanTier>('ALL');

  // Suspension confirm
  const [suspendTarget, setSuspendTarget] = useState<UserProfile | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Subscription edit modal
  const [editingSubUser, setEditingSubUser] = useState<UserProfile | null>(null);
  const [subPlan, setSubPlan] = useState<PlanTier>('free');
  const [subStatus, setSubStatus] = useState<SubscriptionStatus>('free_tier');
  const [subStart, setSubStart] = useState('');
  const [subEnd, setSubEnd] = useState('');

  // Record verified payment modal
  const [recordPayOpen, setRecordPayOpen] = useState(false);
  const [payUserId, setPayUserId] = useState('');
  const [payPlan, setPayPlan] = useState<PlanTier>('starter');
  const [payAmount, setPayAmount] = useState(String(platformSettings.starterPlanNgn));
  const [payProvider, setPayProvider] = useState('Bank Transfer');
  const [payReference, setPayReference] = useState('');
  const [payNotes, setPayNotes] = useState('');

  // Support ticket reply modal
  const [selectedTicket, setSelectedTicket] = useState<SupportMessage | null>(null);
  const [ticketStatus, setTicketStatus] = useState<SupportMessageStatus>('in_progress');
  const [ticketReply, setTicketReply] = useState('');
  const [supportFilter, setSupportFilter] = useState<'ALL' | SupportMessageStatus>('ALL');

  // Founder profile & platform settings forms
  const [founderDisplayName, setFounderDisplayName] = useState(
    platformSettings.founderDisplayName
  );
  const [founderTitle, setFounderTitle] = useState(platformSettings.founderTitle);
  const [brandName, setBrandName] = useState(platformSettings.brandName);
  const [brandTagline, setBrandTagline] = useState(platformSettings.brandTagline);
  const [supportEmail, setSupportEmail] = useState(platformSettings.supportEmail);
  const [allowRegistrations, setAllowRegistrations] = useState(
    platformSettings.allowNewRegistrations
  );
  const [starterPrice, setStarterPrice] = useState(String(platformSettings.starterPlanNgn));
  const [proPrice, setProPrice] = useState(String(platformSettings.proPlanNgn));
  const [starterPaystackUrl, setStarterPaystackUrl] = useState(
    platformSettings.starterPaystackUrl || ''
  );
  const [proPaystackUrl, setProPaystackUrl] = useState(platformSettings.proPaystackUrl || '');
  const [paymentInstructions, setPaymentInstructions] = useState(
    platformSettings.paymentInstructions || ''
  );

  useEffect(() => {
    setFounderDisplayName(platformSettings.founderDisplayName);
    setFounderTitle(platformSettings.founderTitle);
    setBrandName(platformSettings.brandName);
    setBrandTagline(platformSettings.brandTagline);
    setSupportEmail(platformSettings.supportEmail);
    setAllowRegistrations(platformSettings.allowNewRegistrations);
    setStarterPrice(String(platformSettings.starterPlanNgn));
    setProPrice(String(platformSettings.proPlanNgn));
    setStarterPaystackUrl(platformSettings.starterPaystackUrl || '');
    setProPaystackUrl(platformSettings.proPaystackUrl || '');
    setPaymentInstructions(platformSettings.paymentInstructions || '');
  }, [platformSettings]);

  // Overview Analytics
  const analytics = useMemo(() => {
    const customersOnly = adminUsers.filter((u) => u.role === 'CUSTOMER');
    const totalUsers = adminUsers.length;
    const activeSubscribers = customersOnly.filter(
      (u) => u.accountStatus === 'active' && u.subscriptionStatus === 'active'
    ).length;
    const freeUsers = customersOnly.filter((u) => u.subscriptionPlan === 'free').length;
    const paidUsers = customersOnly.filter(
      (u) =>
        (u.subscriptionPlan === 'starter' || u.subscriptionPlan === 'pro') &&
        u.subscriptionStatus === 'active'
    ).length;
    const starterCount = customersOnly.filter(
      (u) => u.subscriptionPlan === 'starter' && u.subscriptionStatus === 'active'
    ).length;
    const proCount = customersOnly.filter(
      (u) => u.subscriptionPlan === 'pro' && u.subscriptionStatus === 'active'
    ).length;

    const currentMonthPrefix = new Date().toISOString().slice(0, 7);
    const verifiedMonthlyRevenueNgn = adminSubscriptionPayments
      .filter(
        (p) =>
          p.status === 'verified' &&
          p.currency === 'NGN' &&
          (p.verifiedAt || p.createdAt).slice(0, 7) === currentMonthPrefix
      )
      .reduce((sum, p) => sum + p.amount, 0);

    const activeMrrNgn =
      starterCount * platformSettings.starterPlanNgn + proCount * platformSettings.proPlanNgn;

    const pendingVerifications = adminSubscriptionPayments.filter(
      (p) => p.status === 'pending'
    ).length;
    const openTickets = adminSupportMessages.filter((m) => m.status !== 'resolved').length;

    return {
      totalUsers,
      activeSubscribers,
      freeUsers,
      paidUsers,
      starterCount,
      proCount,
      verifiedMonthlyRevenueNgn,
      activeMrrNgn,
      pendingVerifications,
      openTickets,
    };
  }, [
    adminSubscriptionPayments,
    adminSupportMessages,
    adminUsers,
    platformSettings.proPlanNgn,
    platformSettings.starterPlanNgn,
  ]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return adminUsers.filter((u) => {
      if (userRoleFilter !== 'ALL' && u.role !== userRoleFilter) return false;
      if (userStatusFilter !== 'ALL' && u.accountStatus !== userStatusFilter) return false;
      if (userPlanFilter !== 'ALL' && u.subscriptionPlan !== userPlanFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.businessName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [adminUsers, userPlanFilter, userRoleFilter, userSearch, userStatusFilter]);

  const filteredSupport = useMemo(() => {
    return adminSupportMessages.filter((m) =>
      supportFilter === 'ALL' ? true : m.status === supportFilter
    );
  }, [adminSupportMessages, supportFilter]);

  const userMap = useMemo(() => new Map(adminUsers.map((u) => [u.id, u])), [adminUsers]);

  const handleToggleSuspend = async () => {
    if (!suspendTarget) return;
    setActionBusy(true);
    setFeedback(null);
    const nextStatus = suspendTarget.accountStatus === 'active' ? 'suspended' : 'active';
    try {
      const res = await adminSetUserStatus(suspendTarget.id, nextStatus);
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Could not update account status.' });
      } else {
        setFeedback({
          type: 'ok',
          text: `${suspendTarget.email} is now ${nextStatus}.`,
        });
      }
      setSuspendTarget(null);
    } finally {
      setActionBusy(false);
    }
  };

  const openEditSub = (u: UserProfile) => {
    setEditingSubUser(u);
    setSubPlan(u.subscriptionPlan);
    setSubStatus(u.subscriptionStatus);
    setSubStart(u.billingCycleStart || '');
    setSubEnd(u.billingCycleEnd || '');
  };

  const handleSaveSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubUser) return;
    setActionBusy(true);
    setFeedback(null);
    try {
      const res = await adminUpdateUserSubscription(editingSubUser.id, {
        plan: subPlan,
        status: subStatus,
        billingCycleStart: subStart || null,
        billingCycleEnd: subEnd || null,
      });
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Could not update subscription.' });
      } else {
        setFeedback({ type: 'ok', text: `Updated subscription for ${editingSubUser.email}.` });
        setEditingSubUser(null);
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleVerifyPayment = async (paymentId: string, decision: 'verified' | 'rejected') => {
    setActionBusy(true);
    setFeedback(null);
    try {
      const res = await adminVerifySubscriptionPayment(paymentId, decision);
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Verification failed.' });
      } else {
        setFeedback({
          type: 'ok',
          text:
            decision === 'verified'
              ? 'Payment verified and subscription activated.'
              : 'Payment claim marked as rejected.',
        });
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleRecordPaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    setFeedback(null);
    try {
      const res = await adminRecordVerifiedSubscriptionPayment({
        userId: payUserId,
        plan: payPlan,
        amount: Number(payAmount),
        currency: 'NGN',
        provider: payProvider,
        paymentReference: payReference,
        notes: payNotes,
      });
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Could not record payment.' });
      } else {
        setFeedback({
          type: 'ok',
          text: 'Verified subscription payment recorded and plan activated.',
        });
        setRecordPayOpen(false);
        setPayReference('');
        setPayNotes('');
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveSupportReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;
    setActionBusy(true);
    setFeedback(null);
    try {
      const res = await adminReplySupportMessage(selectedTicket.id, {
        status: ticketStatus,
        adminReply: ticketReply,
      });
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Could not update ticket.' });
      } else {
        setFeedback({ type: 'ok', text: 'Support message updated.' });
        setSelectedTicket(null);
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveFounderProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    setFeedback(null);
    try {
      const res = await adminUpdatePlatformSettings({
        founderDisplayName,
        founderTitle,
        brandName,
        brandTagline,
        supportEmail,
      });
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Failed to save founder profile.' });
      } else {
        setFeedback({ type: 'ok', text: 'Founder profile & brand identity saved.' });
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleSavePlatformSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    setFeedback(null);
    try {
      const res = await adminUpdatePlatformSettings({
        allowNewRegistrations: allowRegistrations,
        starterPlanNgn: Number(starterPrice) || 2000,
        proPlanNgn: Number(proPrice) || 4000,
        starterPaystackUrl,
        proPaystackUrl,
        paymentInstructions,
        supportEmail,
      });
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Failed to save platform settings.' });
      } else {
        setFeedback({ type: 'ok', text: 'Platform settings updated.' });
      }
    } finally {
      setActionBusy(false);
    }
  };

  const navItems: Array<{
    id: AdminTab;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
    { id: 'users', label: 'Users', Icon: Users },
    {
      id: 'subscriptions',
      label: 'Subscriptions',
      Icon: CreditCard,
      badge: analytics.pendingVerifications || undefined,
    },
    {
      id: 'support',
      label: 'Support Messages',
      Icon: MessageSquare,
      badge: analytics.openTickets || undefined,
    },
    { id: 'founder', label: 'Founder Profile', Icon: Crown },
    { id: 'settings', label: 'Platform Settings', Icon: Sliders },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0B1E3B] text-white border-r border-[#163058]">
        <div className="h-16 px-6 flex items-center gap-3 border-b border-white/10">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-display font-bold text-white text-base">
            P
          </div>
          <div className="min-w-0">
            <p className="font-display text-base font-bold tracking-tight truncate">
              {platformSettings.brandName} Admin
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
          {navItems.map(({ id, label, Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`w-full min-h-[44px] px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </span>
                {badge !== undefined && badge > 0 && (
                  <span className="text-xs font-mono font-semibold text-blue-200">{badge}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="p-3 border-t border-white/10 space-y-1">
          <div className="px-3 py-2">
            <p className="text-xs font-semibold text-white truncate">
              {platformSettings.founderDisplayName}
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              {platformSettings.founderTitle} · {profile?.email}
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigateToPath('/')}
            className="w-full min-h-[40px] px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium text-blue-200 hover:bg-white/8 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Customer Workspace</span>
          </button>

          <button
            type="button"
            onClick={() => logout()}
            className="w-full min-h-[40px] px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium text-slate-300 hover:bg-white/8 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Desktop Header */}
        <header className="hidden lg:flex h-16 bg-white border-b border-slate-200 px-8 items-center justify-between gap-8 sticky top-0 z-30">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-slate-400 font-medium whitespace-nowrap">/admin</span>
            <span className="text-slate-300">/</span>
            <h1 className="font-display font-bold text-[#0B1E3B] text-base truncate">
              {navItems.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => refreshAdminData()}
              disabled={adminLoading}
              className="min-h-[40px] px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-2"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${adminLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => navigateToPath('/')}
              className="min-h-[40px] px-4 py-2 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-xs font-semibold rounded-lg whitespace-nowrap"
            >
              My Workspace
            </button>
          </div>
        </header>

        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] bg-[#0B1E3B] text-white px-4 flex items-center justify-between gap-3 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-md bg-blue-600 flex items-center justify-center font-display font-bold text-white text-sm shrink-0">
              P
            </div>
            <h1 className="font-display text-base font-bold truncate">
              Admin · {navItems.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open admin menu"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-200 hover:bg-white/10"
          >
            <Menu className="w-5 h-5" />
          </button>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7 max-w-7xl w-full mx-auto space-y-5">
          {isDemoMode && (
            <div className="px-4 py-3 bg-amber-50 border border-amber-200 rounded-lg text-xs sm:text-sm text-amber-900">
              <strong className="font-semibold">Demo Mode (Local Preview)</strong>
              <span className="mx-1.5">·</span>
              <span>
                Admin permissions and user records are simulated locally for preview. Production security requires Supabase Authentication and PostgreSQL Row Level Security.
              </span>
            </div>
          )}

          {feedback && (
            <div
              role="status"
              className={`p-3.5 rounded-lg border text-xs sm:text-sm flex items-center justify-between gap-3 ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-xs font-semibold hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* ==================== 1. OVERVIEW TAB ==================== */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1E3B]">
                    Platform Overview
                  </h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    {platformSettings.founderDisplayName} · {platformSettings.founderTitle}
                  </p>
                </div>
              </div>

              {/* 5 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs font-medium text-slate-500">Registered Users</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0B1E3B]">
                    {analytics.totalUsers}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Including founder account</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs font-medium text-slate-500">Active Subscribers</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-700">
                    {analytics.activeSubscribers}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Verified paid accounts</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs font-medium text-slate-500">Free Users</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0B1E3B]">
                    {analytics.freeUsers}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">On Free tier</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs font-medium text-slate-500">Paid Users</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-blue-700">
                    {analytics.paidUsers}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {analytics.starterCount} Starter · {analytics.proCount} Pro
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs font-medium text-slate-500">Verified Monthly Revenue</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0B1E3B]">
                    {formatCurrency(analytics.verifiedMonthlyRevenueNgn, 'NGN')}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                    Active MRR {formatCurrency(analytics.activeMrrNgn, 'NGN')}
                  </p>
                </div>
              </div>

              {/* Subscription Analytics & Action Queues */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <h3 className="font-display text-base font-bold text-[#0B1E3B]">
                    Subscription Analytics
                  </h3>
                  <div className="space-y-4">
                    {[
                      {
                        label: 'Free Plan',
                        count: analytics.freeUsers,
                        color: 'bg-slate-400',
                      },
                      {
                        label: `Starter (${formatCurrency(platformSettings.starterPlanNgn, 'NGN')}/mo)`,
                        count: analytics.starterCount,
                        color: 'bg-blue-600',
                      },
                      {
                        label: `Pro (${formatCurrency(platformSettings.proPlanNgn, 'NGN')}/mo)`,
                        count: analytics.proCount,
                        color: 'bg-[#0B1E3B]',
                      },
                    ].map((tier) => {
                      const denom = Math.max(1, adminUsers.length - 1);
                      const pct = Math.round((tier.count / denom) * 100);
                      return (
                        <div key={tier.label} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs sm:text-sm">
                            <span className="font-medium text-slate-700">{tier.label}</span>
                            <span className="font-mono tabular-nums text-[#0B1E3B] font-semibold">
                              {tier.count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${tier.color}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <h3 className="font-display text-base font-bold text-[#0B1E3B]">
                    Founder Action Queue
                  </h3>
                  <div className="divide-y divide-slate-200 text-sm">
                    <button
                      type="button"
                      onClick={() => setActiveTab('subscriptions')}
                      className="w-full py-3 flex items-center justify-between text-left hover:bg-slate-50 px-2 rounded-lg"
                    >
                      <div>
                        <p className="font-semibold text-[#0B1E3B]">
                          Pending Payment Verifications
                        </p>
                        <p className="text-xs text-slate-500">
                          Confirm bank transfers before activating plans
                        </p>
                      </div>
                      <span className="font-mono font-bold text-base tabular-nums text-amber-700">
                        {analytics.pendingVerifications}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('support')}
                      className="w-full py-3 flex items-center justify-between text-left hover:bg-slate-50 px-2 rounded-lg"
                    >
                      <div>
                        <p className="font-semibold text-[#0B1E3B]">Open Support Messages</p>
                        <p className="text-xs text-slate-500">Customer inquiries awaiting reply</p>
                      </div>
                      <span className="font-mono font-bold text-base tabular-nums text-blue-700">
                        {analytics.openTickets}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('founder')}
                      className="w-full py-3 flex items-center justify-between text-left hover:bg-slate-50 px-2 rounded-lg"
                    >
                      <div>
                        <p className="font-semibold text-[#0B1E3B]">Founder Public Identity</p>
                        <p className="text-xs text-slate-500">
                          {platformSettings.founderDisplayName}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-blue-700">Edit</span>
                    </button>
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ==================== 2. USER MANAGEMENT TAB ==================== */}
          {activeTab === 'users' && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1E3B]">
                  User Management
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Search subscribers, inspect account roles, suspend or reactivate accounts, and review plan states.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="relative sm:col-span-2">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search by name, business, or email..."
                    className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <select
                  aria-label="Filter by role"
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value as 'ALL' | 'OWNER' | 'CUSTOMER')}
                  className="min-h-[42px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="ALL">All Roles</option>
                  <option value="CUSTOMER">Customer</option>
                  <option value="OWNER">Owner</option>
                </select>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Filter by status"
                    value={userStatusFilter}
                    onChange={(e) =>
                      setUserStatusFilter(e.target.value as 'ALL' | 'active' | 'suspended')
                    }
                    className="min-h-[42px] px-2.5 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="ALL">All Status</option>
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </select>

                  <select
                    aria-label="Filter by plan"
                    value={userPlanFilter}
                    onChange={(e) => setUserPlanFilter(e.target.value as 'ALL' | PlanTier)}
                    className="min-h-[42px] px-2.5 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="ALL">All Plans</option>
                    <option value="free">Free</option>
                    <option value="starter">Starter</option>
                    <option value="pro">Pro</option>
                  </select>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">User &amp; Business</th>
                        <th className="py-3 px-4">Role</th>
                        <th className="py-3 px-4">Plan &amp; Status</th>
                        <th className="py-3 px-4">Account</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {filteredUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-[#0B1E3B]">
                              {u.fullName || 'Unnamed User'}
                            </p>
                            <p className="text-xs text-slate-500">
                              {u.email}
                              {u.businessName ? ` · ${u.businessName}` : ''}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-xs font-mono font-semibold">
                            <span
                              className={
                                u.role === 'OWNER' ? 'text-blue-700' : 'text-slate-700'
                              }
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            <p className="font-semibold capitalize text-[#0B1E3B]">
                              {u.subscriptionPlan}
                            </p>
                            <p className="text-slate-500 capitalize">
                              {u.subscriptionStatus.replace('_', ' ')}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-xs font-semibold">
                            <span
                              className={
                                u.accountStatus === 'active' ? 'text-emerald-700' : 'text-red-700'
                              }
                            >
                              {u.accountStatus === 'active' ? 'Active' : 'Suspended'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditSub(u)}
                                className="px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded-md"
                              >
                                Subscription
                              </button>
                              {u.role !== 'OWNER' && (
                                <button
                                  type="button"
                                  onClick={() => setSuspendTarget(u)}
                                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1 ${
                                    u.accountStatus === 'active'
                                      ? 'text-red-700 hover:bg-red-50'
                                      : 'text-emerald-700 hover:bg-emerald-50'
                                  }`}
                                >
                                  {u.accountStatus === 'active' ? (
                                    <>
                                      <UserX className="w-3.5 h-3.5" />
                                      <span>Suspend</span>
                                    </>
                                  ) : (
                                    <>
                                      <UserCheck className="w-3.5 h-3.5" />
                                      <span>Reactivate</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 3. SUBSCRIPTIONS TAB ==================== */}
          {activeTab === 'subscriptions' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1E3B]">
                    Subscription Management
                  </h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Manage Free, Starter, and Pro plans. Payment status changes only after verified confirmation.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const firstCustomer = adminUsers.find((u) => u.role === 'CUSTOMER');
                    setPayUserId(firstCustomer?.id || '');
                    setPayPlan('starter');
                    setPayAmount(String(platformSettings.starterPlanNgn));
                    setRecordPayOpen(true);
                  }}
                  className="min-h-[42px] px-4 py-2 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Record Verified Payment</span>
                </button>
              </div>

              {/* Plan Tier Overview */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs font-medium text-slate-500">Free Plan</p>
                  <p className="font-display text-lg font-bold text-[#0B1E3B] mt-1">
                    ₦0 / month
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {analytics.freeUsers} subscribers
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs font-medium text-slate-500">Starter Plan</p>
                  <p className="font-display text-lg font-bold text-[#0B1E3B] mt-1">
                    {formatCurrency(platformSettings.starterPlanNgn, 'NGN')} / month
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {analytics.starterCount} active subscribers
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs font-medium text-slate-500">Pro Plan</p>
                  <p className="font-display text-lg font-bold text-[#0B1E3B] mt-1">
                    {formatCurrency(platformSettings.proPlanNgn, 'NGN')} / month
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {analytics.proCount} active subscribers
                  </p>
                </div>
              </div>

              {/* Subscription Payment History & Pending Verifications */}
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h3 className="font-display text-base font-bold text-[#0B1E3B]">
                    Subscription Payment History ({adminSubscriptionPayments.length})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pending claims stay unverified until confirmed by the founder
                  </p>
                </div>

                {adminSubscriptionPayments.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    No subscription payment records yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-4">Subscriber</th>
                          <th className="py-3 px-4">Plan &amp; Amount</th>
                          <th className="py-3 px-4">Reference &amp; Provider</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Verification</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-sm">
                        {adminSubscriptionPayments.map((pay) => {
                          const subscriber = userMap.get(pay.userId);
                          return (
                            <tr key={pay.id} className="hover:bg-slate-50/70">
                              <td className="py-3.5 px-4">
                                <p className="font-semibold text-[#0B1E3B]">
                                  {subscriber?.fullName || subscriber?.email || pay.userId}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {formatDateDisplay(pay.createdAt.slice(0, 10))}
                                </p>
                              </td>
                              <td className="py-3.5 px-4">
                                <p className="font-semibold capitalize text-[#0B1E3B]">
                                  {pay.plan}
                                </p>
                                <p className="font-mono text-xs tabular-nums text-slate-600">
                                  {formatCurrency(pay.amount, pay.currency)}
                                </p>
                              </td>
                              <td className="py-3.5 px-4 text-xs">
                                <p className="font-mono font-semibold text-slate-800">
                                  {pay.paymentReference}
                                </p>
                                <p className="text-slate-500">{pay.provider}</p>
                              </td>
                              <td className="py-3.5 px-4 text-xs font-semibold">
                                <span
                                  className={
                                    pay.status === 'verified'
                                      ? 'text-emerald-700'
                                      : pay.status === 'rejected'
                                        ? 'text-red-700'
                                        : 'text-amber-700'
                                  }
                                >
                                  {pay.status === 'verified'
                                    ? 'Verified'
                                    : pay.status === 'rejected'
                                      ? 'Rejected'
                                      : 'Pending Verification'}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                {pay.status === 'pending' ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={actionBusy}
                                      onClick={() => handleVerifyPayment(pay.id, 'verified')}
                                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-md"
                                    >
                                      Confirm &amp; Activate
                                    </button>
                                    <button
                                      type="button"
                                      disabled={actionBusy}
                                      onClick={() => handleVerifyPayment(pay.id, 'rejected')}
                                      className="px-2.5 py-1.5 border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold rounded-md"
                                    >
                                      Reject
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-xs text-slate-400">
                                    {pay.verifiedAt
                                      ? `Updated ${formatDateDisplay(pay.verifiedAt.slice(0, 10))}`
                                      : 'Closed'}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Billing Dates Table */}
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h3 className="font-display text-base font-bold text-[#0B1E3B]">
                    Subscriber Billing Dates
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">Subscriber</th>
                        <th className="py-3 px-4">Plan</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Cycle Start</th>
                        <th className="py-3 px-4">Next Billing / End</th>
                        <th className="py-3 px-4 text-right">Edit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {adminUsers
                        .filter((u) => u.role === 'CUSTOMER')
                        .map((u) => (
                          <tr key={u.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4">
                              <p className="font-semibold text-[#0B1E3B]">{u.fullName || u.email}</p>
                              <p className="text-xs text-slate-500">{u.email}</p>
                            </td>
                            <td className="py-3 px-4 capitalize font-medium text-[#0B1E3B]">
                              {u.subscriptionPlan}
                            </td>
                            <td className="py-3 px-4 text-xs capitalize text-slate-600">
                              {u.subscriptionStatus.replace('_', ' ')}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-600">
                              {u.billingCycleStart ? formatDateDisplay(u.billingCycleStart) : '—'}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-600">
                              {u.billingCycleEnd ? formatDateDisplay(u.billingCycleEnd) : '—'}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => openEditSub(u)}
                                className="text-xs font-semibold text-blue-700 hover:underline"
                              >
                                Manage
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* ==================== 4. SUPPORT MESSAGES TAB ==================== */}
          {activeTab === 'support' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1E3B]">
                    Customer Support Messages
                  </h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Review inquiries sent by PayChase subscribers and post responses.
                  </p>
                </div>

                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
                  {(['ALL', 'open', 'in_progress', 'resolved'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setSupportFilter(st)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize ${
                        supportFilter === st
                          ? 'bg-white text-[#0B1E3B] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st === 'ALL' ? 'All' : st.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              {filteredSupport.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                  No support messages match this filter.
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                  {filteredSupport.map((msg) => (
                    <div
                      key={msg.id}
                      className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-[#0B1E3B]">{msg.senderName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{msg.senderEmail}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDateDisplay(msg.createdAt.slice(0, 10))}</span>
                        </div>
                        <p className="font-display font-bold text-base text-[#0B1E3B]">
                          {msg.subject}
                        </p>
                        <p className="text-sm text-slate-700 leading-relaxed">{msg.message}</p>
                        {msg.adminReply && (
                          <div className="mt-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                            <span className="font-semibold text-[#0B1E3B]">Founder reply: </span>
                            {msg.adminReply}
                          </div>
                        )}
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <span
                          className={`text-xs font-semibold capitalize ${
                            msg.status === 'resolved'
                              ? 'text-emerald-700'
                              : msg.status === 'in_progress'
                                ? 'text-blue-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {msg.status.replace('_', ' ')}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTicket(msg);
                            setTicketStatus(msg.status);
                            setTicketReply(msg.adminReply);
                          }}
                          className="min-h-[38px] px-3.5 py-1.5 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-xs font-semibold rounded-lg"
                        >
                          Respond
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ==================== 5. FOUNDER PROFILE TAB ==================== */}
          {activeTab === 'founder' && (
            <div className="max-w-3xl space-y-6">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1E3B]">
                  Founder Profile &amp; Brand Identity
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Configure your public founder display name and PayChase brand identity.
                </p>
              </div>

              {/* Public Preview Card */}
              <div className="bg-[#0B1E3B] text-white rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-blue-300 font-medium">{brandName}</p>
                  <h3 className="font-display text-xl font-bold mt-1">{founderDisplayName}</h3>
                  <p className="text-sm text-slate-300 mt-0.5">{founderTitle}</p>
                </div>
                <div className="text-right text-xs text-slate-300">
                  <p className="font-semibold text-white">{brandTagline}</p>
                  <p className="mt-1">{platformSettings.founderEmail}</p>
                </div>
              </div>

              <form
                onSubmit={handleSaveFounderProfile}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="founder-display-name"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Founder public display name
                    </label>
                    <input
                      id="founder-display-name"
                      type="text"
                      required
                      value={founderDisplayName}
                      onChange={(e) => setFounderDisplayName(e.target.value)}
                      placeholder="Replace with your exact public name"
                      className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="founder-role-title"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Founder role title
                    </label>
                    <input
                      id="founder-role-title"
                      type="text"
                      required
                      value={founderTitle}
                      onChange={(e) => setFounderTitle(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="brand-name"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Brand name
                    </label>
                    <input
                      id="brand-name"
                      type="text"
                      required
                      value={brandName}
                      onChange={(e) => setBrandName(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="brand-tagline"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Brand tagline
                    </label>
                    <input
                      id="brand-tagline"
                      type="text"
                      required
                      value={brandTagline}
                      onChange={(e) => setBrandTagline(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="founder-support-email"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Public support contact email
                  </label>
                  <input
                    id="founder-support-email"
                    type="email"
                    required
                    value={supportEmail}
                    onChange={(e) => setSupportEmail(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="min-h-[44px] px-5 py-2.5 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 disabled:opacity-60"
                  >
                    <BadgeCheck className="w-4 h-4" />
                    <span>{actionBusy ? 'Saving...' : 'Save Founder Profile'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ==================== 6. PLATFORM SETTINGS TAB ==================== */}
          {activeTab === 'settings' && (
            <div className="max-w-3xl space-y-6">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1E3B]">
                  Platform Settings
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Control registration access, subscription plan pricing, and security policies.
                </p>
              </div>

              <form
                onSubmit={handleSavePlatformSettings}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
              >
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
                  <div>
                    <p className="font-semibold text-sm text-[#0B1E3B]">
                      Allow New Customer Registrations
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      When disabled, new users cannot create CUSTOMER accounts from the sign-up page.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    aria-label="Allow new customer registrations"
                    checked={allowRegistrations}
                    onChange={(e) => setAllowRegistrations(e.target.checked)}
                    className="w-5 h-5 accent-[#0B1E3B] rounded cursor-pointer mt-1"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="plat-starter-price"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Starter plan monthly price (NGN)
                    </label>
                    <input
                      id="plat-starter-price"
                      type="number"
                      min={0}
                      value={starterPrice}
                      onChange={(e) => setStarterPrice(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="plat-pro-price"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Pro plan monthly price (NGN)
                    </label>
                    <input
                      id="plat-pro-price"
                      type="number"
                      min={0}
                      value={proPrice}
                      onChange={(e) => setProPrice(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 space-y-4">
                  <div>
                    <p className="font-semibold text-sm text-[#0B1E3B]">
                      Subscription Payment Collection (Paystack &amp; Bank Transfer)
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Shown to customers when they click to pay for Starter or Pro.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="plat-starter-paystack"
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Starter Paystack Payment Link (optional)
                      </label>
                      <input
                        id="plat-starter-paystack"
                        type="url"
                        value={starterPaystackUrl}
                        onChange={(e) => setStarterPaystackUrl(e.target.value)}
                        placeholder="https://paystack.com/pay/paychase-starter"
                        className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="plat-pro-paystack"
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Pro Paystack Payment Link (optional)
                      </label>
                      <input
                        id="plat-pro-paystack"
                        type="url"
                        value={proPaystackUrl}
                        onChange={(e) => setProPaystackUrl(e.target.value)}
                        placeholder="https://paystack.com/pay/paychase-pro"
                        className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="plat-pay-instructions"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Bank Transfer / Manual Payment Instructions (optional)
                    </label>
                    <textarea
                      id="plat-pay-instructions"
                      rows={3}
                      value={paymentInstructions}
                      onChange={(e) => setPaymentInstructions(e.target.value)}
                      placeholder="e.g. Bank: GTBank · Account Number: 0123456789 · Account Name: PayChase"
                      className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
                  <p className="font-semibold text-[#0B1E3B] flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-blue-700" />
                    <span>Designated Founder Account (Database Enforced)</span>
                  </p>
                  <p>
                    Only <span className="font-mono font-semibold">{platformSettings.founderEmail}</span>{' '}
                    can hold the <span className="font-mono font-semibold">OWNER</span> role in PostgreSQL RLS. Users cannot promote themselves from the browser.
                  </p>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="min-h-[44px] px-5 py-2.5 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 disabled:opacity-60"
                  >
                    <Settings className="w-4 h-4" />
                    <span>{actionBusy ? 'Saving...' : 'Save Platform Settings'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-[#0B1E3B]/50 backdrop-blur-[2px] flex justify-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="w-72 bg-white h-full flex flex-col justify-between p-5 shadow-xl">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                  <p className="font-display font-bold text-[#0B1E3B] text-base">
                    {platformSettings.brandName} Admin
                  </p>
                  <p className="text-xs text-slate-500 truncate max-w-[180px]">
                    {platformSettings.founderDisplayName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close admin menu"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-4 space-y-1">
                {navItems.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveTab(id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-lg flex items-center gap-3 text-sm font-medium ${
                      activeTab === id
                        ? 'bg-blue-50 text-blue-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigateToPath('/');
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-[#0B1E3B]"
              >
                Customer Workspace
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-sm font-semibold text-red-700"
              >
                Log out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Suspend / Reactivate Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(suspendTarget)}
        onClose={() => setSuspendTarget(null)}
        onConfirm={handleToggleSuspend}
        isBusy={actionBusy}
        tone={suspendTarget?.accountStatus === 'active' ? 'danger' : 'primary'}
        title={
          suspendTarget?.accountStatus === 'active'
            ? `Suspend ${suspendTarget?.email}?`
            : `Reactivate ${suspendTarget?.email}?`
        }
        message={
          suspendTarget?.accountStatus === 'active'
            ? 'Suspended accounts are blocked from accessing or modifying invoices and customers until reactivated.'
            : 'This restores active workspace access for the user.'
        }
        confirmLabel={
          suspendTarget?.accountStatus === 'active' ? 'Suspend Account' : 'Reactivate Account'
        }
      />

      {/* Manage User Subscription Modal */}
      <Modal
        isOpen={Boolean(editingSubUser)}
        onClose={() => setEditingSubUser(null)}
        title={`Manage Subscription · ${editingSubUser?.fullName || editingSubUser?.email || ''}`}
      >
        <form onSubmit={handleSaveSub} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Plan</label>
              <select
                value={subPlan}
                onChange={(e) => setSubPlan(e.target.value as PlanTier)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="free">Free</option>
                <option value="starter">Starter</option>
                <option value="pro">Pro</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Status</label>
              <select
                value={subStatus}
                onChange={(e) => setSubStatus(e.target.value as SubscriptionStatus)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="free_tier">Free Tier</option>
                <option value="pending_verification">Pending Verification</option>
                <option value="active">Active</option>
                <option value="past_due">Past Due</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Billing Cycle Start
              </label>
              <input
                type="date"
                value={subStart}
                onChange={(e) => setSubStart(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Next Billing / End Date
              </label>
              <input
                type="date"
                value={subEnd}
                onChange={(e) => setSubEnd(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setEditingSubUser(null)}
              className="min-h-[42px] px-4 py-2 text-sm border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionBusy}
              className="min-h-[42px] px-5 py-2 text-sm font-semibold bg-[#0B1E3B] text-white rounded-lg"
            >
              {actionBusy ? 'Saving...' : 'Save Subscription'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Confirmed Subscription Payment Modal */}
      <Modal
        isOpen={recordPayOpen}
        onClose={() => setRecordPayOpen(false)}
        title="Record Verified Subscription Payment"
        subtitle="Only record payments that have been confirmed via bank statement or payment provider."
      >
        <form onSubmit={handleRecordPaymentSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Subscriber</label>
            <select
              required
              value={payUserId}
              onChange={(e) => setPayUserId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Select subscriber...</option>
              {adminUsers
                .filter((u) => u.role === 'CUSTOMER')
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName || u.email} ({u.email})
                  </option>
                ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Plan</label>
              <select
                value={payPlan}
                onChange={(e) => {
                  const p = e.target.value as PlanTier;
                  setPayPlan(p);
                  if (p === 'starter') setPayAmount(String(platformSettings.starterPlanNgn));
                  if (p === 'pro') setPayAmount(String(platformSettings.proPlanNgn));
                }}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="starter">Starter</option>
                <option value="pro">Pro</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Amount (NGN)
              </label>
              <input
                type="number"
                required
                min={1}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Provider</label>
              <input
                type="text"
                required
                value={payProvider}
                onChange={(e) => setPayProvider(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Verified Reference ID
              </label>
              <input
                type="text"
                required
                value={payReference}
                onChange={(e) => setPayReference(e.target.value)}
                placeholder="e.g. PSK-998123"
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Notes</label>
            <input
              type="text"
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              placeholder="Confirmed in settlement statement"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setRecordPayOpen(false)}
              className="min-h-[42px] px-4 py-2 text-sm border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionBusy}
              className="min-h-[42px] px-5 py-2 text-sm font-semibold bg-emerald-600 text-white rounded-lg inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{actionBusy ? 'Saving...' : 'Confirm & Activate'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Support Ticket Response Modal */}
      <Modal
        isOpen={Boolean(selectedTicket)}
        onClose={() => setSelectedTicket(null)}
        title={selectedTicket?.subject || 'Support Inquiry'}
        subtitle={
          selectedTicket ? `${selectedTicket.senderName} (${selectedTicket.senderEmail})` : ''
        }
      >
        <form onSubmit={handleSaveSupportReply} className="space-y-4">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-700">
            {selectedTicket?.message}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Ticket Status</label>
            <select
              value={ticketStatus}
              onChange={(e) => setTicketStatus(e.target.value as SupportMessageStatus)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Response to Customer
            </label>
            <textarea
              rows={4}
              value={ticketReply}
              onChange={(e) => setTicketReply(e.target.value)}
              placeholder="Write a helpful response..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setSelectedTicket(null)}
              className="min-h-[42px] px-4 py-2 text-sm border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionBusy}
              className="min-h-[42px] px-5 py-2 text-sm font-semibold bg-[#0B1E3B] text-white rounded-lg"
            >
              {actionBusy ? 'Saving...' : 'Update Ticket'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
