import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createInitialDemoData,
  DEFAULT_PLATFORM_SETTINGS,
  DEMO_CUSTOMER_ID,
  DEMO_FOUNDER_ID,
  DemoStoreState,
} from '../data/demoData';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  AccountStatus,
  CurrencyCode,
  Customer,
  Invoice,
  InvoiceStatus,
  Payment,
  PaymentMethod,
  PlanTier,
  PlatformSettings,
  ReminderLog,
  ReminderTemplateType,
  SubscriptionPayment,
  SubscriptionStatus,
  SupportMessage,
  SupportMessageStatus,
  UserProfile,
  UserRole,
} from '../types/paychase';
import { addDaysISO, computeOutstanding, todayISO } from '../utils/formatters';

const DEMO_STORAGE_KEY = 'paychase_demo_multi_v2';
const DEMO_ACCOUNTS_KEY = 'paychase_demo_accounts_v2';
const DEMO_SESSION_KEY = 'paychase_demo_active_session_v2';

interface LocalDemoAccount {
  id: string;
  email: string;
  passwordHash: string;
  salt: string;
  fullName: string;
  businessName: string;
  defaultCurrency: CurrencyCode;
}

export interface CustomerInput {
  name: string;
  email: string;
  phone: string;
  businessName: string;
  address: string;
  notes: string;
}

export interface InvoiceInput {
  customerId: string;
  invoiceNumber: string;
  description: string;
  currency: CurrencyCode;
  amount: number;
  issueDate: string;
  dueDate: string;
  notes: string;
  status?: InvoiceStatus;
}

export interface RecordPaymentInput {
  amount: number;
  paymentDate: string;
  method: PaymentMethod;
  reference: string;
  notes: string;
}

export interface ProfileUpdateInput {
  fullName: string;
  businessName: string;
  phone: string;
  businessAddress: string;
  bankDetails: string;
  defaultCurrency: CurrencyCode;
  defaultPaymentTermsDays: number;
  invoicePrefix: string;
  defaultCountryCode: string;
}

interface PayChaseContextValue {
  isLoading: boolean;
  isSupabaseMode: boolean;
  isSupabaseConfigured: boolean;
  schemaMissing: boolean;
  isAuthenticated: boolean;
  isDemoMode: boolean;
  isPasswordRecovery: boolean;
  isOwner: boolean;
  isSuspended: boolean;
  authError: string | null;
  clearAuthError: () => void;
  retrySupabaseConnection: () => Promise<void>;

  // Path routing (/ vs /admin)
  currentPath: '/' | '/admin';
  navigateToPath: (path: '/' | '/admin') => void;

  // User-scoped state
  profile: UserProfile | null;
  platformSettings: PlatformSettings;
  customers: Customer[];
  invoices: Invoice[];
  payments: Payment[];
  reminderLogs: ReminderLog[];
  userSubscriptionPayments: SubscriptionPayment[];
  userSupportMessages: SupportMessage[];

  // Admin-scoped state (populated ONLY when verified OWNER)
  adminUsers: UserProfile[];
  adminSubscriptionPayments: SubscriptionPayment[];
  adminSupportMessages: SupportMessage[];
  adminLoading: boolean;

  // Auth actions
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  register: (input: {
    email: string;
    password: string;
    fullName: string;
    businessName: string;
    defaultCurrency: CurrencyCode;
  }) => Promise<{ ok: boolean; error?: string; message?: string }>;
  requestPasswordReset: (
    email: string
  ) => Promise<{ ok: boolean; error?: string; message?: string }>;
  verifyRecoveryCode: (email: string, code: string) => Promise<{ ok: boolean; error?: string }>;
  updatePassword: (newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  cancelPasswordRecovery: () => Promise<void>;
  logout: () => Promise<void>;
  enterDemoAs: (role: 'CUSTOMER' | 'OWNER', userId?: string) => void;
  resetDemoData: () => void;

  // Profile & Settings
  updateProfile: (input: ProfileUpdateInput) => Promise<{ ok: boolean; error?: string }>;

  // Customers
  addCustomer: (input: CustomerInput) => Promise<{ ok: boolean; customer?: Customer; error?: string }>;
  updateCustomer: (id: string, input: CustomerInput) => Promise<{ ok: boolean; error?: string }>;
  deleteCustomer: (id: string) => Promise<{ ok: boolean; error?: string }>;

  // Invoices
  addInvoice: (input: InvoiceInput) => Promise<{ ok: boolean; invoice?: Invoice; error?: string }>;
  updateInvoice: (id: string, input: InvoiceInput) => Promise<{ ok: boolean; error?: string }>;
  deleteInvoice: (id: string) => Promise<{ ok: boolean; error?: string }>;
  markInvoiceStatus: (id: string, status: InvoiceStatus) => Promise<{ ok: boolean; error?: string }>;

  // Payments
  recordPayment: (
    invoiceId: string,
    input: RecordPaymentInput
  ) => Promise<{ ok: boolean; error?: string }>;

  // Reminder Logs
  logConfirmedReminder: (input: {
    invoiceId: string;
    customerId: string;
    channel: 'whatsapp' | 'copied_text';
    templateType: ReminderTemplateType;
    messagePreview: string;
  }) => Promise<{ ok: boolean; error?: string }>;

  // Customer Support & Subscription Verification Requests
  submitSupportMessage: (input: {
    subject: string;
    message: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  submitSubscriptionPaymentClaim: (input: {
    plan: PlanTier;
    paymentReference: string;
    provider: string;
    notes: string;
  }) => Promise<{ ok: boolean; error?: string }>;

  // Owner Admin Actions (enforced by OWNER role check + Supabase RLS)
  refreshAdminData: () => Promise<void>;
  adminSetUserStatus: (
    targetUserId: string,
    status: AccountStatus
  ) => Promise<{ ok: boolean; error?: string }>;
  adminUpdateUserSubscription: (
    targetUserId: string,
    input: {
      plan: PlanTier;
      status: SubscriptionStatus;
      billingCycleStart: string | null;
      billingCycleEnd: string | null;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  adminVerifySubscriptionPayment: (
    paymentId: string,
    decision: 'verified' | 'rejected',
    notes?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  adminRecordVerifiedSubscriptionPayment: (input: {
    userId: string;
    plan: PlanTier;
    amount: number;
    currency: 'NGN' | 'USD';
    provider: string;
    paymentReference: string;
    notes: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  adminReplySupportMessage: (
    messageId: string,
    input: { status: SupportMessageStatus; adminReply: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  adminUpdatePlatformSettings: (
    updates: Partial<PlatformSettings>
  ) => Promise<{ ok: boolean; error?: string }>;
}

const PayChaseContext = createContext<PayChaseContextValue | undefined>(undefined);

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 0;
  const raw = `${salt}:${password}`;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash << 5) - hash + raw.charCodeAt(i);
    hash |= 0;
  }
  return String(hash);
}

function loadDemoStore(): DemoStoreState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoStoreState;
      if (parsed && Array.isArray(parsed.users) && parsed.tenants && parsed.platformSettings) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial seed
  }
  const initial = createInitialDemoData();
  saveDemoStore(initial);
  return initial;
}

function saveDemoStore(state: DemoStoreState): void {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors silently
  }
}

function loadDemoAccounts(): LocalDemoAccount[] {
  try {
    const raw = localStorage.getItem(DEMO_ACCOUNTS_KEY);
    if (raw) {
      return JSON.parse(raw) as LocalDemoAccount[];
    }
  } catch {
    // Ignore
  }
  return [];
}

function saveDemoAccounts(accounts: LocalDemoAccount[]): void {
  try {
    localStorage.setItem(DEMO_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore
  }
}

function mapSupabaseProfile(row: Record<string, unknown>, fallbackEmail = ''): UserProfile {
  return {
    id: String(row.id),
    email: String(row.email || fallbackEmail),
    role: (row.role === 'OWNER' ? 'OWNER' : 'CUSTOMER') as UserRole,
    accountStatus: (row.account_status === 'suspended' ? 'suspended' : 'active') as AccountStatus,
    fullName: String(row.full_name || ''),
    businessName: String(row.business_name || ''),
    phone: String(row.phone || ''),
    businessAddress: String(row.business_address || ''),
    bankDetails: String(row.bank_details || ''),
    defaultCurrency: (row.default_currency as CurrencyCode) || 'NGN',
    defaultPaymentTermsDays: Number(row.default_payment_terms_days ?? 14),
    invoicePrefix: String(row.invoice_prefix || 'INV'),
    defaultCountryCode: String(row.default_country_code || '+234'),
    subscriptionPlan: (row.subscription_plan as PlanTier) || 'free',
    subscriptionStatus: (row.subscription_status as SubscriptionStatus) || 'free_tier',
    billingCycleStart: row.billing_cycle_start ? String(row.billing_cycle_start) : null,
    billingCycleEnd: row.billing_cycle_end ? String(row.billing_cycle_end) : null,
    createdAt: String(row.created_at || new Date().toISOString()),
    isDemo: false,
  };
}

function sanitizeHttpUrl(raw: unknown): string {
  const value = String(raw || '').trim();
  if (!value) return '';
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Reject invalid or unsafe URLs
  }
  return '';
}

function mapPlatformSettings(row: Record<string, unknown> | null): PlatformSettings {
  if (!row) return DEFAULT_PLATFORM_SETTINGS;
  return {
    founderEmail: String(row.founder_email || DEFAULT_PLATFORM_SETTINGS.founderEmail),
    founderDisplayName: String(
      row.founder_display_name || DEFAULT_PLATFORM_SETTINGS.founderDisplayName
    ),
    founderTitle: String(row.founder_title || 'Founder & CEO'),
    brandName: String(row.brand_name || 'PayChase'),
    brandTagline: String(row.brand_tagline || 'Get paid. Stay in control.'),
    supportEmail: String(row.support_email || 'support@paychase.app'),
    allowNewRegistrations: Boolean(row.allow_new_registrations ?? true),
    starterPlanNgn: Number(row.starter_plan_ngn ?? 2000),
    proPlanNgn: Number(row.pro_plan_ngn ?? 4000),
    starterPaystackUrl: sanitizeHttpUrl(row.starter_paystack_url),
    proPaystackUrl: sanitizeHttpUrl(row.pro_paystack_url),
    paymentInstructions: String(row.payment_instructions || ''),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function readWindowPath(): '/' | '/admin' {
  if (typeof window === 'undefined') return '/';
  return window.location.pathname.startsWith('/admin') ? '/admin' : '/';
}

export const PayChaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [isDemoMode, setIsDemoMode] = useState(!isSupabaseConfigured);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [currentPath, setCurrentPath] = useState<'/' | '/admin'>(readWindowPath);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(
    DEFAULT_PLATFORM_SETTINGS
  );
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [reminderLogs, setReminderLogs] = useState<ReminderLog[]>([]);
  const [userSubscriptionPayments, setUserSubscriptionPayments] = useState<SubscriptionPayment[]>(
    []
  );
  const [userSupportMessages, setUserSupportMessages] = useState<SupportMessage[]>([]);

  // Admin state (never populated unless verified OWNER)
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminSubscriptionPayments, setAdminSubscriptionPayments] = useState<SubscriptionPayment[]>(
    []
  );
  const [adminSupportMessages, setAdminSupportMessages] = useState<SupportMessage[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);

  const isOwner = Boolean(
    isAuthenticated && profile?.role === 'OWNER' && profile?.accountStatus === 'active'
  );
  const isSuspended = Boolean(isAuthenticated && profile?.accountStatus === 'suspended');

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const navigateToPath = useCallback((path: '/' | '/admin') => {
    setCurrentPath(path);
    if (typeof window !== 'undefined' && window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(readWindowPath());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const clearAdminMemory = useCallback(() => {
    setAdminUsers([]);
    setAdminSubscriptionPayments([]);
    setAdminSupportMessages([]);
  }, []);

  const hydrateDemoUser = useCallback(
    (userId: string) => {
      const store = loadDemoStore();
      const targetUser = store.users.find((u) => u.id === userId) || store.users[1] || store.users[0];
      const tenant = store.tenants[targetUser.id] || {
        customers: [],
        invoices: [],
        payments: [],
        reminderLogs: [],
      };

      setPlatformSettings(store.platformSettings);
      setProfile({ ...targetUser, isDemo: true });
      setCustomers(tenant.customers);
      setInvoices(tenant.invoices);
      setPayments(tenant.payments);
      setReminderLogs(tenant.reminderLogs || []);
      setUserSubscriptionPayments(
        store.subscriptionPayments.filter((p) => p.userId === targetUser.id)
      );
      setUserSupportMessages(store.supportMessages.filter((m) => m.userId === targetUser.id));

      // Populate admin memory ONLY if the active demo user has OWNER role
      if (targetUser.role === 'OWNER' && targetUser.accountStatus === 'active') {
        setAdminUsers(store.users);
        setAdminSubscriptionPayments(store.subscriptionPayments);
        setAdminSupportMessages(store.supportMessages);
      } else {
        clearAdminMemory();
      }

      setIsDemoMode(true);
      setIsAuthenticated(true);
      try {
        localStorage.setItem(DEMO_SESSION_KEY, targetUser.id);
      } catch {
        // Ignore
      }
    },
    [clearAdminMemory]
  );

  const loadSupabaseAdminData = useCallback(async () => {
    if (!supabase) return;
    setAdminLoading(true);
    try {
      const [usersRes, subPayRes, supRes] = await Promise.all([
        supabase.from('profiles').select('*').order('created_at', { ascending: false }),
        supabase
          .from('subscription_payments')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase.from('support_messages').select('*').order('created_at', { ascending: false }),
      ]);

      if (!usersRes.error && usersRes.data) {
        setAdminUsers(usersRes.data.map((r) => mapSupabaseProfile(r as Record<string, unknown>)));
      }
      if (!subPayRes.error && subPayRes.data) {
        setAdminSubscriptionPayments(
          subPayRes.data.map((row) => ({
            id: row.id,
            userId: row.user_id,
            plan: row.plan as PlanTier,
            amount: Number(row.amount),
            currency: row.currency as 'NGN' | 'USD',
            provider: row.provider,
            paymentReference: row.payment_reference,
            status: row.status as SubscriptionPayment['status'],
            notes: row.notes || '',
            verifiedBy: row.verified_by || null,
            verifiedAt: row.verified_at || null,
            createdAt: row.created_at,
          }))
        );
      }
      if (!supRes.error && supRes.data) {
        setAdminSupportMessages(
          supRes.data.map((row) => ({
            id: row.id,
            userId: row.user_id,
            senderName: row.sender_name,
            senderEmail: row.sender_email,
            subject: row.subject,
            message: row.message,
            status: row.status as SupportMessageStatus,
            adminReply: row.admin_reply || '',
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          }))
        );
      }
    } finally {
      setAdminLoading(false);
    }
  }, []);

  const loadSupabaseData = useCallback(
    async (userId: string, email: string, userMeta?: Record<string, unknown>) => {
      if (!supabase) return;
      setIsLoading(true);
      try {
        // 1. Load public platform settings (founder identity, branding, pricing)
        const { data: settingsRow, error: settingsErr } = await supabase
          .from('platform_settings')
          .select('*')
          .eq('id', 1)
          .maybeSingle();

        if (settingsErr) throw settingsErr;
        const resolvedSettings = mapPlatformSettings(
          settingsRow as Record<string, unknown> | null
        );
        setPlatformSettings(resolvedSettings);

        // 2. Fetch or bootstrap user's authoritative profile from PostgreSQL
        const { data: existingProfile, error: profError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();

        if (profError) throw profError;

        let activeRow = existingProfile as Record<string, unknown> | null;
        if (!activeRow) {
          const { data: inserted, error: insError } = await supabase
            .from('profiles')
            .upsert({
              id: userId,
              email,
              full_name: String(userMeta?.full_name || ''),
              business_name: String(userMeta?.business_name || ''),
              default_currency: (userMeta?.default_currency as CurrencyCode) || 'NGN',
            })
            .select()
            .single();
          if (insError) throw insError;
          activeRow = inserted as Record<string, unknown>;
        }

        const mappedProfile = mapSupabaseProfile(activeRow, email);
        setProfile(mappedProfile);

        // 3. Fetch user-scoped records (enforced by RLS auth.uid() = user_id)
        const [custRes, invRes, payRes, remRes, subPayRes, supRes] = await Promise.all([
          supabase
            .from('customers')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false }),
          supabase
            .from('invoices')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false }),
          supabase
            .from('payments')
            .select('*')
            .eq('user_id', userId)
            .order('payment_date', { ascending: false }),
          supabase
            .from('reminder_logs')
            .select('*')
            .eq('user_id', userId)
            .order('confirmed_sent_at', { ascending: false }),
          supabase
            .from('subscription_payments')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false }),
          supabase
            .from('support_messages')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false }),
        ]);

        if (custRes.error) throw custRes.error;
        if (invRes.error) throw invRes.error;
        if (payRes.error) throw payRes.error;

        setCustomers(
          (custRes.data || []).map((row) => ({
            id: row.id,
            userId: row.user_id,
            name: row.name,
            email: row.email || '',
            phone: row.phone || '',
            businessName: row.business_name || '',
            address: row.address || '',
            notes: row.notes || '',
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          }))
        );

        setInvoices(
          (invRes.data || []).map((row) => ({
            id: row.id,
            userId: row.user_id,
            customerId: row.customer_id,
            invoiceNumber: row.invoice_number,
            description: row.description,
            currency: row.currency as CurrencyCode,
            amount: Number(row.amount),
            amountPaid: Number(row.amount_paid),
            status: row.status as InvoiceStatus,
            issueDate: row.issue_date,
            dueDate: row.due_date,
            notes: row.notes || '',
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          }))
        );

        setPayments(
          (payRes.data || []).map((row) => ({
            id: row.id,
            userId: row.user_id,
            invoiceId: row.invoice_id,
            amount: Number(row.amount),
            paymentDate: row.payment_date,
            method: (row.method as PaymentMethod) || 'Bank Transfer',
            reference: row.reference || '',
            notes: row.notes || '',
            createdAt: row.created_at,
          }))
        );

        setReminderLogs(
          (remRes.data || []).map((row) => ({
            id: row.id,
            userId: row.user_id,
            invoiceId: row.invoice_id,
            customerId: row.customer_id,
            channel: row.channel as 'whatsapp' | 'copied_text',
            templateType: row.template_type as ReminderTemplateType,
            messagePreview: row.message_preview || '',
            confirmedSentAt: row.confirmed_sent_at,
          }))
        );

        setUserSubscriptionPayments(
          (subPayRes.data || []).map((row) => ({
            id: row.id,
            userId: row.user_id,
            plan: row.plan as PlanTier,
            amount: Number(row.amount),
            currency: row.currency as 'NGN' | 'USD',
            provider: row.provider,
            paymentReference: row.payment_reference,
            status: row.status as SubscriptionPayment['status'],
            notes: row.notes || '',
            verifiedBy: row.verified_by || null,
            verifiedAt: row.verified_at || null,
            createdAt: row.created_at,
          }))
        );

        setUserSupportMessages(
          (supRes.data || []).map((row) => ({
            id: row.id,
            userId: row.user_id,
            senderName: row.sender_name,
            senderEmail: row.sender_email,
            subject: row.subject,
            message: row.message,
            status: row.status as SupportMessageStatus,
            adminReply: row.admin_reply || '',
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          }))
        );

        // 4. Only load admin datasets if PostgreSQL verified OWNER role
        if (mappedProfile.role === 'OWNER' && mappedProfile.accountStatus === 'active') {
          await loadSupabaseAdminData();
        } else {
          clearAdminMemory();
        }

        setSchemaMissing(false);
        setIsDemoMode(false);
        setIsAuthenticated(true);
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        const rawMsg =
          err instanceof Error
            ? err.message
            : typeof err === 'object' && err !== null && 'message' in err
              ? String((err as { message?: unknown }).message)
              : 'Unable to load workspace data.';

        const isMissingTable =
          code === 'PGRST205' ||
          code === '42P01' ||
          rawMsg.includes('Could not find the table') ||
          rawMsg.includes('does not exist');

        if (isMissingTable) {
          setSchemaMissing(true);
          setAuthError(
            'Supabase connected, but the PayChase tables are not created yet. Copy and run /supabase/schema.sql in your Supabase SQL Editor, then click Retry Connection.'
          );
        } else {
          setAuthError(rawMsg);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [clearAdminMemory, loadSupabaseAdminData]
  );

  const retrySupabaseConnection = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    setAuthError(null);
    setSchemaMissing(false);
    const { data } = await supabase.auth.getSession();
    if (data.session?.user) {
      await loadSupabaseData(
        data.session.user.id,
        data.session.user.email || '',
        data.session.user.user_metadata
      );
    }
  }, [loadSupabaseData]);

  useEffect(() => {
    let mounted = true;

    async function init() {
      if (isSupabaseConfigured && supabase) {
        if (typeof window !== 'undefined') {
          const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
          const searchParams = new URLSearchParams(window.location.search);
          const linkType = hashParams.get('type') || searchParams.get('type');
          const linkErrDesc =
            hashParams.get('error_description') || searchParams.get('error_description');

          if (linkErrDesc) {
            setAuthError(linkErrDesc.replace(/\+/g, ' '));
            window.history.replaceState({}, '', window.location.pathname || '/');
          } else if (linkType === 'recovery') {
            setIsPasswordRecovery(true);
          }
        }

        // Load public platform branding if available
        supabase
          .from('platform_settings')
          .select('*')
          .eq('id', 1)
          .maybeSingle()
          .then(({ data }) => {
            if (mounted && data) {
              setPlatformSettings(mapPlatformSettings(data as Record<string, unknown>));
            }
          });

        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        if (data.session?.user) {
          await loadSupabaseData(
            data.session.user.id,
            data.session.user.email || '',
            data.session.user.user_metadata
          );
        } else {
          setIsDemoMode(false);
          setIsAuthenticated(false);
          setIsLoading(false);
        }
      } else {
        let savedSession: string | null = DEMO_CUSTOMER_ID;
        try {
          const stored = localStorage.getItem(DEMO_SESSION_KEY);
          if (stored !== null) {
            savedSession = stored === 'logged_out' ? null : stored;
          }
        } catch {
          // Ignore
        }

        if (savedSession) {
          hydrateDemoUser(savedSession);
        } else {
          const store = loadDemoStore();
          setPlatformSettings(store.platformSettings);
          setIsDemoMode(true);
          setIsAuthenticated(false);
        }
        setIsLoading(false);
      }
    }

    init();

    if (isSupabaseConfigured && supabase) {
      const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
        if (!mounted) return;
        if (event === 'PASSWORD_RECOVERY') {
          setIsPasswordRecovery(true);
        }
        if (event === 'SIGNED_OUT') {
          setIsPasswordRecovery(false);
        }
        if (session?.user) {
          loadSupabaseData(session.user.id, session.user.email || '', session.user.user_metadata);
        } else {
          setIsAuthenticated(false);
          setProfile(null);
          setCustomers([]);
          setInvoices([]);
          setPayments([]);
          setReminderLogs([]);
          setUserSubscriptionPayments([]);
          setUserSupportMessages([]);
          clearAdminMemory();
        }
      });

      return () => {
        mounted = false;
        listener.subscription.unsubscribe();
      };
    }

    return () => {
      mounted = false;
    };
  }, [clearAdminMemory, hydrateDemoUser, loadSupabaseData]);

  const enterDemoAs = useCallback(
    (role: 'CUSTOMER' | 'OWNER', userId?: string) => {
      // Strictly disallow demo role switching when live Supabase session is active
      if (isSupabaseConfigured && !isDemoMode && isAuthenticated) {
        return;
      }
      setAuthError(null);
      const targetId = userId || (role === 'OWNER' ? DEMO_FOUNDER_ID : DEMO_CUSTOMER_ID);
      hydrateDemoUser(targetId);
      navigateToPath(role === 'OWNER' ? '/admin' : '/');
    },
    [hydrateDemoUser, isAuthenticated, isDemoMode, navigateToPath]
  );

  const resetDemoData = useCallback(() => {
    if (!isDemoMode) return;
    const fresh = createInitialDemoData();
    saveDemoStore(fresh);
    const currentId = profile?.id || DEMO_CUSTOMER_ID;
    hydrateDemoUser(currentId);
  }, [hydrateDemoUser, isDemoMode, profile?.id]);

  const login = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      setAuthError(null);
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password) {
        return { ok: false, error: 'Please enter both email and password.' };
      }

      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          setAuthError(error.message);
          return { ok: false, error: error.message };
        }
        if (data.user) {
          await loadSupabaseData(data.user.id, data.user.email || cleanEmail, data.user.user_metadata);
        }
        return { ok: true };
      }

      // Demo Mode Login
      const store = loadDemoStore();
      const builtInUser = store.users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (builtInUser) {
        if (builtInUser.accountStatus === 'suspended') {
          return {
            ok: false,
            error: 'This account has been suspended by the platform administrator.',
          };
        }
        hydrateDemoUser(builtInUser.id);
        navigateToPath(builtInUser.role === 'OWNER' ? '/admin' : '/');
        return { ok: true };
      }

      const accounts = loadDemoAccounts();
      const matched = accounts.find((a) => a.email.toLowerCase() === cleanEmail);
      if (!matched) {
        return { ok: false, error: 'No account found with that email in local demo mode.' };
      }
      const computedHash = await hashPassword(password, matched.salt);
      if (computedHash !== matched.passwordHash) {
        return { ok: false, error: 'Incorrect password. Please try again.' };
      }

      hydrateDemoUser(matched.id);
      navigateToPath('/');
      return { ok: true };
    },
    [hydrateDemoUser, loadSupabaseData, navigateToPath]
  );

  const register = useCallback(
    async (input: {
      email: string;
      password: string;
      fullName: string;
      businessName: string;
      defaultCurrency: CurrencyCode;
    }): Promise<{ ok: boolean; error?: string; message?: string }> => {
      setAuthError(null);
      const cleanEmail = input.email.trim().toLowerCase();
      if (!cleanEmail || !input.password || !input.fullName.trim()) {
        return { ok: false, error: 'Full name, email, and password are required.' };
      }
      if (input.password.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters.' };
      }
      if (!platformSettings.allowNewRegistrations) {
        return {
          ok: false,
          error: 'New user registrations are currently paused by the platform administrator.',
        };
      }

      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: input.password,
          options: {
            data: {
              full_name: input.fullName.trim(),
              business_name: input.businessName.trim() || `${input.fullName.trim()}'s Business`,
              default_currency: input.defaultCurrency,
            },
          },
        });
        if (error) {
          setAuthError(error.message);
          return { ok: false, error: error.message };
        }
        if (data.session && data.user) {
          await loadSupabaseData(data.user.id, cleanEmail, data.user.user_metadata);
          navigateToPath('/');
          return { ok: true };
        }
        return {
          ok: true,
          message:
            'Account created. Please check your email inbox to confirm your address before signing in.',
        };
      }

      // Demo Mode Registration (Always assigns CUSTOMER role — never OWNER)
      const store = loadDemoStore();
      const accounts = loadDemoAccounts();
      if (
        store.users.some((u) => u.email.toLowerCase() === cleanEmail) ||
        accounts.some((a) => a.email.toLowerCase() === cleanEmail)
      ) {
        return { ok: false, error: 'An account with this email already exists.' };
      }

      const id = createId('demo-acct');
      const salt = createId('salt');
      const passwordHash = await hashPassword(input.password, salt);

      const newAccount: LocalDemoAccount = {
        id,
        email: cleanEmail,
        passwordHash,
        salt,
        fullName: input.fullName.trim(),
        businessName: input.businessName.trim() || `${input.fullName.trim()} Studio`,
        defaultCurrency: input.defaultCurrency,
      };
      saveDemoAccounts([...accounts, newAccount]);

      const newProfile: UserProfile = {
        id,
        email: cleanEmail,
        role: 'CUSTOMER',
        accountStatus: 'active',
        fullName: newAccount.fullName,
        businessName: newAccount.businessName,
        phone: '',
        businessAddress: '',
        bankDetails: '',
        defaultCurrency: input.defaultCurrency,
        defaultPaymentTermsDays: 14,
        invoicePrefix: 'INV',
        defaultCountryCode: input.defaultCurrency === 'NGN' ? '+234' : '+1',
        subscriptionPlan: 'free',
        subscriptionStatus: 'free_tier',
        billingCycleStart: null,
        billingCycleEnd: null,
        createdAt: new Date().toISOString(),
        isDemo: true,
      };

      const nextStore: DemoStoreState = {
        ...store,
        users: [newProfile, ...store.users],
        tenants: {
          ...store.tenants,
          [id]: { customers: [], invoices: [], payments: [], reminderLogs: [] },
        },
      };
      saveDemoStore(nextStore);
      hydrateDemoUser(id);
      navigateToPath('/');
      return { ok: true };
    },
    [
      hydrateDemoUser,
      loadSupabaseData,
      navigateToPath,
      platformSettings.allowNewRegistrations,
    ]
  );

  const logout = useCallback(async () => {
    setAuthError(null);
    setSchemaMissing(false);
    setIsPasswordRecovery(false);
    if (isSupabaseConfigured && supabase && !isDemoMode) {
      await supabase.auth.signOut();
    } else {
      try {
        localStorage.setItem(DEMO_SESSION_KEY, 'logged_out');
      } catch {
        // Ignore
      }
    }
    if (isSupabaseConfigured) {
      setIsDemoMode(false);
    }
    setIsAuthenticated(false);
    setProfile(null);
    clearAdminMemory();
    navigateToPath('/');
  }, [clearAdminMemory, isDemoMode, navigateToPath]);

  const requestPasswordReset = useCallback(
    async (email: string): Promise<{ ok: boolean; error?: string; message?: string }> => {
      setAuthError(null);
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        return { ok: false, error: 'Please enter a valid email address.' };
      }

      if (isSupabaseConfigured && supabase) {
        const redirectTo =
          typeof window !== 'undefined' ? `${window.location.origin}/` : undefined;
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo,
        });
        if (error) {
          return { ok: false, error: error.message };
        }
        return {
          ok: true,
          message: `If an account exists for ${cleanEmail}, a password reset link has been sent. Open the link in your email to choose a new password.`,
        };
      }

      return {
        ok: false,
        error:
          'Password reset emails require a live Supabase connection. Local Demo Mode cannot send email links.',
      };
    },
    []
  );

  const verifyRecoveryCode = useCallback(
    async (email: string, code: string): Promise<{ ok: boolean; error?: string }> => {
      setAuthError(null);
      const cleanEmail = email.trim().toLowerCase();
      const cleanCode = code.trim();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        return { ok: false, error: 'Please enter the account email address.' };
      }
      if (!cleanCode) {
        return { ok: false, error: 'Please enter the recovery code from your email.' };
      }

      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.auth.verifyOtp({
          email: cleanEmail,
          token: cleanCode,
          type: 'recovery',
        });
        if (error) {
          return { ok: false, error: error.message };
        }
        if (data.session) {
          setIsPasswordRecovery(true);
          return { ok: true };
        }
        return { ok: false, error: 'Could not verify the recovery code.' };
      }

      return {
        ok: false,
        error: 'Recovery code verification requires a live Supabase connection.',
      };
    },
    []
  );

  const updatePassword = useCallback(
    async (newPassword: string): Promise<{ ok: boolean; error?: string }> => {
      if (newPassword.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters.' };
      }

      if (isSupabaseConfigured && supabase && !isDemoMode) {
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) {
          return { ok: false, error: error.message };
        }
        setIsPasswordRecovery(false);
        if (typeof window !== 'undefined' && (window.location.hash || window.location.search)) {
          window.history.replaceState({}, '', window.location.pathname || '/');
        }
        return { ok: true };
      }

      if (isDemoMode && profile) {
        const accounts = loadDemoAccounts();
        const idx = accounts.findIndex((a) => a.id === profile.id);
        if (idx === -1) {
          return {
            ok: false,
            error: 'Built-in demo preview accounts do not use real passwords.',
          };
        }
        const salt = createId('salt');
        const passwordHash = await hashPassword(newPassword, salt);
        const updated = [...accounts];
        updated[idx] = { ...updated[idx], salt, passwordHash };
        saveDemoAccounts(updated);
        return { ok: true };
      }

      return { ok: false, error: 'No active session found.' };
    },
    [isDemoMode, profile]
  );

  const cancelPasswordRecovery = useCallback(async () => {
    setIsPasswordRecovery(false);
    if (typeof window !== 'undefined' && (window.location.hash || window.location.search)) {
      window.history.replaceState({}, '', '/');
    }
    await logout();
  }, [logout]);

  const updateDemoTenant = useCallback(
    (updater: (tenant: DemoStoreState['tenants'][string]) => DemoStoreState['tenants'][string]) => {
      if (!profile) return;
      const store = loadDemoStore();
      const currentTenant = store.tenants[profile.id] || {
        customers: [],
        invoices: [],
        payments: [],
        reminderLogs: [],
      };
      const updatedTenant = updater(currentTenant);
      const nextStore: DemoStoreState = {
        ...store,
        tenants: {
          ...store.tenants,
          [profile.id]: updatedTenant,
        },
      };
      saveDemoStore(nextStore);
    },
    [profile]
  );

  const updateProfile = useCallback(
    async (input: ProfileUpdateInput): Promise<{ ok: boolean; error?: string }> => {
      if (!profile) return { ok: false, error: 'No active profile.' };
      if (profile.accountStatus === 'suspended') {
        return { ok: false, error: 'Suspended accounts cannot modify records.' };
      }

      const updatedProfile: UserProfile = {
        ...profile,
        fullName: input.fullName.trim(),
        businessName: input.businessName.trim(),
        phone: input.phone.trim(),
        businessAddress: input.businessAddress.trim(),
        bankDetails: input.bankDetails.trim(),
        defaultCurrency: input.defaultCurrency,
        defaultPaymentTermsDays: Number(input.defaultPaymentTermsDays) || 14,
        invoicePrefix: input.invoicePrefix.trim().toUpperCase() || 'INV',
        defaultCountryCode: input.defaultCountryCode.trim() || '+234',
      };

      if (!isDemoMode && supabase) {
        // Notice: Never send role, account_status, or subscription_* from self profile update
        const { error } = await supabase
          .from('profiles')
          .update({
            full_name: updatedProfile.fullName,
            business_name: updatedProfile.businessName,
            phone: updatedProfile.phone,
            business_address: updatedProfile.businessAddress,
            bank_details: updatedProfile.bankDetails,
            default_currency: updatedProfile.defaultCurrency,
            default_payment_terms_days: updatedProfile.defaultPaymentTermsDays,
            invoice_prefix: updatedProfile.invoicePrefix,
            default_country_code: updatedProfile.defaultCountryCode,
            updated_at: new Date().toISOString(),
          })
          .eq('id', profile.id);

        if (error) return { ok: false, error: error.message };
      } else {
        const store = loadDemoStore();
        const nextUsers = store.users.map((u) => (u.id === profile.id ? updatedProfile : u));
        saveDemoStore({ ...store, users: nextUsers });
        if (isOwner) setAdminUsers(nextUsers);
      }

      setProfile(updatedProfile);
      return { ok: true };
    },
    [isDemoMode, isOwner, profile]
  );

  const addCustomer = useCallback(
    async (
      input: CustomerInput
    ): Promise<{ ok: boolean; customer?: Customer; error?: string }> => {
      if (!profile) return { ok: false, error: 'You must be signed in.' };
      if (profile.accountStatus === 'suspended') {
        return { ok: false, error: 'Account is suspended.' };
      }
      if (!input.name.trim()) {
        return { ok: false, error: 'Customer name is required.' };
      }

      const now = new Date().toISOString();
      if (!isDemoMode && supabase) {
        const { data, error } = await supabase
          .from('customers')
          .insert({
            user_id: profile.id,
            name: input.name.trim(),
            email: input.email.trim(),
            phone: input.phone.trim(),
            business_name: input.businessName.trim(),
            address: input.address.trim(),
            notes: input.notes.trim(),
          })
          .select()
          .single();

        if (error) return { ok: false, error: error.message };
        const created: Customer = {
          id: data.id,
          userId: data.user_id,
          name: data.name,
          email: data.email || '',
          phone: data.phone || '',
          businessName: data.business_name || '',
          address: data.address || '',
          notes: data.notes || '',
          createdAt: data.created_at,
          updatedAt: data.updated_at,
        };
        setCustomers((prev) => [created, ...prev]);
        return { ok: true, customer: created };
      }

      const created: Customer = {
        id: createId('cust'),
        userId: profile.id,
        name: input.name.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        businessName: input.businessName.trim(),
        address: input.address.trim(),
        notes: input.notes.trim(),
        createdAt: now,
        updatedAt: now,
      };
      const nextCustomers = [created, ...customers];
      setCustomers(nextCustomers);
      updateDemoTenant((t) => ({ ...t, customers: nextCustomers }));
      return { ok: true, customer: created };
    },
    [customers, isDemoMode, profile, updateDemoTenant]
  );

  const updateCustomer = useCallback(
    async (id: string, input: CustomerInput): Promise<{ ok: boolean; error?: string }> => {
      if (!profile) return { ok: false, error: 'You must be signed in.' };
      if (!input.name.trim()) return { ok: false, error: 'Customer name is required.' };

      const now = new Date().toISOString();
      if (!isDemoMode && supabase) {
        const { error } = await supabase
          .from('customers')
          .update({
            name: input.name.trim(),
            email: input.email.trim(),
            phone: input.phone.trim(),
            business_name: input.businessName.trim(),
            address: input.address.trim(),
            notes: input.notes.trim(),
            updated_at: now,
          })
          .eq('id', id)
          .eq('user_id', profile.id);

        if (error) return { ok: false, error: error.message };
      }

      const nextCustomers = customers.map((c) =>
        c.id === id && c.userId === profile.id
          ? {
              ...c,
              name: input.name.trim(),
              email: input.email.trim(),
              phone: input.phone.trim(),
              businessName: input.businessName.trim(),
              address: input.address.trim(),
              notes: input.notes.trim(),
              updatedAt: now,
            }
          : c
      );
      setCustomers(nextCustomers);
      if (isDemoMode) updateDemoTenant((t) => ({ ...t, customers: nextCustomers }));
      return { ok: true };
    },
    [customers, isDemoMode, profile, updateDemoTenant]
  );

  const deleteCustomer = useCallback(
    async (id: string): Promise<{ ok: boolean; error?: string }> => {
      if (!profile) return { ok: false, error: 'You must be signed in.' };

      if (!isDemoMode && supabase) {
        const { error } = await supabase
          .from('customers')
          .delete()
          .eq('id', id)
          .eq('user_id', profile.id);
        if (error) return { ok: false, error: error.message };
      }

      const removedInvoiceIds = new Set(
        invoices.filter((inv) => inv.customerId === id).map((inv) => inv.id)
      );
      const nextCustomers = customers.filter((c) => c.id !== id);
      const nextInvoices = invoices.filter((inv) => inv.customerId !== id);
      const nextPayments = payments.filter((p) => !removedInvoiceIds.has(p.invoiceId));
      const nextLogs = reminderLogs.filter((l) => l.customerId !== id);

      setCustomers(nextCustomers);
      setInvoices(nextInvoices);
      setPayments(nextPayments);
      setReminderLogs(nextLogs);

      if (isDemoMode) {
        updateDemoTenant(() => ({
          customers: nextCustomers,
          invoices: nextInvoices,
          payments: nextPayments,
          reminderLogs: nextLogs,
        }));
      }
      return { ok: true };
    },
    [customers, invoices, isDemoMode, payments, profile, reminderLogs, updateDemoTenant]
  );

  const addInvoice = useCallback(
    async (
      input: InvoiceInput
    ): Promise<{ ok: boolean; invoice?: Invoice; error?: string }> => {
      if (!profile) return { ok: false, error: 'You must be signed in.' };
      if (profile.accountStatus === 'suspended') {
        return { ok: false, error: 'Account is suspended.' };
      }
      if (!input.customerId) return { ok: false, error: 'Please select a customer.' };
      if (!customers.some((c) => c.id === input.customerId && c.userId === profile.id)) {
        return { ok: false, error: 'Selected customer does not belong to your account.' };
      }
      if (!input.description.trim()) return { ok: false, error: 'Invoice description is required.' };
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        return { ok: false, error: 'Amount must be greater than zero.' };
      }
      if (input.dueDate < input.issueDate) {
        return { ok: false, error: 'Due date cannot be earlier than the issue date.' };
      }

      const today = todayISO();
      const computedStatus: InvoiceStatus =
        input.status ?? (input.dueDate < today ? 'overdue' : 'unpaid');
      const now = new Date().toISOString();

      if (!isDemoMode && supabase) {
        const { data, error } = await supabase
          .from('invoices')
          .insert({
            user_id: profile.id,
            customer_id: input.customerId,
            invoice_number: input.invoiceNumber.trim(),
            description: input.description.trim(),
            currency: input.currency,
            amount: input.amount,
            amount_paid: 0,
            status: computedStatus,
            issue_date: input.issueDate,
            due_date: input.dueDate,
            notes: input.notes.trim(),
          })
          .select()
          .single();

        if (error) return { ok: false, error: error.message };
        const created: Invoice = {
          id: data.id,
          userId: data.user_id,
          customerId: data.customer_id,
          invoiceNumber: data.invoice_number,
          description: data.description,
          currency: data.currency as CurrencyCode,
          amount: Number(data.amount),
          amountPaid: Number(data.amount_paid),
          status: data.status as InvoiceStatus,
          issueDate: data.issue_date,
          dueDate: data.due_date,
          notes: data.notes || '',
          createdAt: data.created_at,
          updatedAt: data.updated_at,
        };
        setInvoices((prev) => [created, ...prev]);
        return { ok: true, invoice: created };
      }

      const created: Invoice = {
        id: createId('inv'),
        userId: profile.id,
        customerId: input.customerId,
        invoiceNumber: input.invoiceNumber.trim(),
        description: input.description.trim(),
        currency: input.currency,
        amount: Math.round(input.amount * 100) / 100,
        amountPaid: 0,
        status: computedStatus,
        issueDate: input.issueDate,
        dueDate: input.dueDate,
        notes: input.notes.trim(),
        createdAt: now,
        updatedAt: now,
      };
      const nextInvoices = [created, ...invoices];
      setInvoices(nextInvoices);
      updateDemoTenant((t) => ({ ...t, invoices: nextInvoices }));
      return { ok: true, invoice: created };
    },
    [customers, invoices, isDemoMode, profile, updateDemoTenant]
  );

  const updateInvoice = useCallback(
    async (id: string, input: InvoiceInput): Promise<{ ok: boolean; error?: string }> => {
      if (!profile) return { ok: false, error: 'You must be signed in.' };
      const existing = invoices.find((inv) => inv.id === id && inv.userId === profile.id);
      if (!existing) return { ok: false, error: 'Invoice not found.' };
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        return { ok: false, error: 'Amount must be greater than zero.' };
      }
      if (input.amount < existing.amountPaid) {
        return {
          ok: false,
          error: 'Invoice amount cannot be lower than the amount already recorded as paid.',
        };
      }
      if (input.dueDate < input.issueDate) {
        return { ok: false, error: 'Due date cannot be earlier than the issue date.' };
      }

      const remaining = Math.max(0, input.amount - existing.amountPaid);
      const today = todayISO();
      let nextStatus: InvoiceStatus = existing.status;
      if (remaining <= 0.009) {
        nextStatus = 'paid';
      } else if (input.status) {
        nextStatus = input.status;
      } else if (input.dueDate < today) {
        nextStatus = 'overdue';
      } else if (existing.amountPaid > 0) {
        nextStatus = 'partially_paid';
      } else {
        nextStatus = 'unpaid';
      }

      const now = new Date().toISOString();
      if (!isDemoMode && supabase) {
        const { error } = await supabase
          .from('invoices')
          .update({
            customer_id: input.customerId,
            invoice_number: input.invoiceNumber.trim(),
            description: input.description.trim(),
            currency: input.currency,
            amount: input.amount,
            status: nextStatus,
            issue_date: input.issueDate,
            due_date: input.dueDate,
            notes: input.notes.trim(),
            updated_at: now,
          })
          .eq('id', id)
          .eq('user_id', profile.id);

        if (error) return { ok: false, error: error.message };
      }

      const nextInvoices = invoices.map((inv) =>
        inv.id === id
          ? {
              ...inv,
              customerId: input.customerId,
              invoiceNumber: input.invoiceNumber.trim(),
              description: input.description.trim(),
              currency: input.currency,
              amount: Math.round(input.amount * 100) / 100,
              status: nextStatus,
              issueDate: input.issueDate,
              dueDate: input.dueDate,
              notes: input.notes.trim(),
              updatedAt: now,
            }
          : inv
      );
      setInvoices(nextInvoices);
      if (isDemoMode) updateDemoTenant((t) => ({ ...t, invoices: nextInvoices }));
      return { ok: true };
    },
    [invoices, isDemoMode, profile, updateDemoTenant]
  );

  const deleteInvoice = useCallback(
    async (id: string): Promise<{ ok: boolean; error?: string }> => {
      if (!profile) return { ok: false, error: 'You must be signed in.' };

      if (!isDemoMode && supabase) {
        const { error } = await supabase
          .from('invoices')
          .delete()
          .eq('id', id)
          .eq('user_id', profile.id);
        if (error) return { ok: false, error: error.message };
      }

      const nextInvoices = invoices.filter((inv) => inv.id !== id);
      const nextPayments = payments.filter((p) => p.invoiceId !== id);
      const nextLogs = reminderLogs.filter((l) => l.invoiceId !== id);
      setInvoices(nextInvoices);
      setPayments(nextPayments);
      setReminderLogs(nextLogs);

      if (isDemoMode) {
        updateDemoTenant((t) => ({
          ...t,
          invoices: nextInvoices,
          payments: nextPayments,
          reminderLogs: nextLogs,
        }));
      }
      return { ok: true };
    },
    [invoices, isDemoMode, payments, profile, reminderLogs, updateDemoTenant]
  );

  const recordPayment = useCallback(
    async (
      invoiceId: string,
      input: RecordPaymentInput
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!profile) return { ok: false, error: 'You must be signed in.' };
      const invoice = invoices.find((inv) => inv.id === invoiceId && inv.userId === profile.id);
      if (!invoice) return { ok: false, error: 'Invoice not found.' };

      const outstanding = computeOutstanding(invoice);
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        return { ok: false, error: 'Payment amount must be greater than zero.' };
      }
      if (input.amount > outstanding + 0.01) {
        return { ok: false, error: 'Payment amount exceeds the outstanding balance.' };
      }

      const newAmountPaid = Math.min(
        invoice.amount,
        Math.round((invoice.amountPaid + input.amount) * 100) / 100
      );
      const newRemaining = Math.max(0, Math.round((invoice.amount - newAmountPaid) * 100) / 100);
      const today = todayISO();
      const nextStatus: InvoiceStatus =
        newRemaining <= 0.009
          ? 'paid'
          : invoice.dueDate < today
            ? 'overdue'
            : 'partially_paid';
      const now = new Date().toISOString();

      let createdPayment: Payment;

      if (!isDemoMode && supabase) {
        const { data: payData, error: payError } = await supabase
          .from('payments')
          .insert({
            user_id: profile.id,
            invoice_id: invoiceId,
            amount: input.amount,
            payment_date: input.paymentDate,
            method: input.method,
            reference: input.reference.trim(),
            notes: input.notes.trim(),
          })
          .select()
          .single();

        if (payError) return { ok: false, error: payError.message };

        const { error: invError } = await supabase
          .from('invoices')
          .update({
            amount_paid: newAmountPaid,
            status: nextStatus,
            updated_at: now,
          })
          .eq('id', invoiceId)
          .eq('user_id', profile.id);

        if (invError) return { ok: false, error: invError.message };

        createdPayment = {
          id: payData.id,
          userId: payData.user_id,
          invoiceId: payData.invoice_id,
          amount: Number(payData.amount),
          paymentDate: payData.payment_date,
          method: payData.method as PaymentMethod,
          reference: payData.reference || '',
          notes: payData.notes || '',
          createdAt: payData.created_at,
        };
      } else {
        createdPayment = {
          id: createId('pay'),
          userId: profile.id,
          invoiceId,
          amount: Math.round(input.amount * 100) / 100,
          paymentDate: input.paymentDate,
          method: input.method,
          reference: input.reference.trim(),
          notes: input.notes.trim(),
          createdAt: now,
        };
      }

      const nextPayments = [createdPayment, ...payments];
      const nextInvoices = invoices.map((inv) =>
        inv.id === invoiceId
          ? { ...inv, amountPaid: newAmountPaid, status: nextStatus, updatedAt: now }
          : inv
      );

      setPayments(nextPayments);
      setInvoices(nextInvoices);

      if (isDemoMode) {
        updateDemoTenant((t) => ({ ...t, payments: nextPayments, invoices: nextInvoices }));
      }
      return { ok: true };
    },
    [invoices, isDemoMode, payments, profile, updateDemoTenant]
  );

  const markInvoiceStatus = useCallback(
    async (id: string, status: InvoiceStatus): Promise<{ ok: boolean; error?: string }> => {
      if (!profile) return { ok: false, error: 'You must be signed in.' };
      const invoice = invoices.find((inv) => inv.id === id && inv.userId === profile.id);
      if (!invoice) return { ok: false, error: 'Invoice not found.' };

      const outstanding = computeOutstanding(invoice);
      if (status === 'paid' && outstanding > 0.009) {
        return recordPayment(id, {
          amount: outstanding,
          paymentDate: todayISO(),
          method: 'Bank Transfer',
          reference: 'Settled in full',
          notes: 'Marked as paid',
        });
      }

      const now = new Date().toISOString();
      let nextAmountPaid = invoice.amountPaid;
      let nextPayments = payments;

      if (status === 'unpaid') {
        nextAmountPaid = 0;
        nextPayments = payments.filter((p) => p.invoiceId !== id);
        if (!isDemoMode && supabase) {
          const { error: delErr } = await supabase
            .from('payments')
            .delete()
            .eq('invoice_id', id)
            .eq('user_id', profile.id);
          if (delErr) return { ok: false, error: delErr.message };
        }
      }

      if (!isDemoMode && supabase) {
        const { error } = await supabase
          .from('invoices')
          .update({
            status,
            amount_paid: nextAmountPaid,
            updated_at: now,
          })
          .eq('id', id)
          .eq('user_id', profile.id);
        if (error) return { ok: false, error: error.message };
      }

      const nextInvoices = invoices.map((inv) =>
        inv.id === id
          ? { ...inv, status, amountPaid: nextAmountPaid, updatedAt: now }
          : inv
      );
      setInvoices(nextInvoices);
      setPayments(nextPayments);
      if (isDemoMode) {
        updateDemoTenant((t) => ({ ...t, invoices: nextInvoices, payments: nextPayments }));
      }
      return { ok: true };
    },
    [invoices, isDemoMode, payments, profile, recordPayment, updateDemoTenant]
  );

  const logConfirmedReminder = useCallback(
    async (input: {
      invoiceId: string;
      customerId: string;
      channel: 'whatsapp' | 'copied_text';
      templateType: ReminderTemplateType;
      messagePreview: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (!profile) return { ok: false, error: 'You must be signed in.' };
      const now = new Date().toISOString();

      let entry: ReminderLog;
      if (!isDemoMode && supabase) {
        const { data, error } = await supabase
          .from('reminder_logs')
          .insert({
            user_id: profile.id,
            invoice_id: input.invoiceId,
            customer_id: input.customerId,
            channel: input.channel,
            template_type: input.templateType,
            message_preview: input.messagePreview,
          })
          .select()
          .single();

        if (error) return { ok: false, error: error.message };
        entry = {
          id: data.id,
          userId: data.user_id,
          invoiceId: data.invoice_id,
          customerId: data.customer_id,
          channel: data.channel as 'whatsapp' | 'copied_text',
          templateType: data.template_type as ReminderTemplateType,
          messagePreview: data.message_preview || '',
          confirmedSentAt: data.confirmed_sent_at,
        };
      } else {
        entry = {
          id: createId('rem'),
          userId: profile.id,
          invoiceId: input.invoiceId,
          customerId: input.customerId,
          channel: input.channel,
          templateType: input.templateType,
          messagePreview: input.messagePreview,
          confirmedSentAt: now,
        };
      }

      const nextLogs = [entry, ...reminderLogs];
      setReminderLogs(nextLogs);
      if (isDemoMode) {
        updateDemoTenant((t) => ({ ...t, reminderLogs: nextLogs }));
      }
      return { ok: true };
    },
    [isDemoMode, profile, reminderLogs, updateDemoTenant]
  );

  // Customer Support Submission
  const submitSupportMessage = useCallback(
    async (input: { subject: string; message: string }): Promise<{ ok: boolean; error?: string }> => {
      if (!profile) return { ok: false, error: 'You must be signed in.' };
      if (!input.subject.trim() || !input.message.trim()) {
        return { ok: false, error: 'Subject and message are required.' };
      }

      const now = new Date().toISOString();
      let created: SupportMessage;

      if (!isDemoMode && supabase) {
        const { data, error } = await supabase
          .from('support_messages')
          .insert({
            user_id: profile.id,
            sender_name: profile.fullName || profile.businessName || profile.email,
            sender_email: profile.email,
            subject: input.subject.trim(),
            message: input.message.trim(),
            status: 'open',
          })
          .select()
          .single();

        if (error) return { ok: false, error: error.message };
        created = {
          id: data.id,
          userId: data.user_id,
          senderName: data.sender_name,
          senderEmail: data.sender_email,
          subject: data.subject,
          message: data.message,
          status: data.status as SupportMessageStatus,
          adminReply: data.admin_reply || '',
          createdAt: data.created_at,
          updatedAt: data.updated_at,
        };
      } else {
        created = {
          id: createId('sup'),
          userId: profile.id,
          senderName: profile.fullName || profile.businessName || profile.email,
          senderEmail: profile.email,
          subject: input.subject.trim(),
          message: input.message.trim(),
          status: 'open',
          adminReply: '',
          createdAt: now,
          updatedAt: now,
        };
        const store = loadDemoStore();
        const nextSup = [created, ...store.supportMessages];
        saveDemoStore({ ...store, supportMessages: nextSup });
        if (isOwner) setAdminSupportMessages(nextSup);
      }

      setUserSupportMessages((prev) => [created, ...prev]);
      return { ok: true };
    },
    [isDemoMode, isOwner, profile]
  );

  // Customer Subscription Upgrade Claim (Strictly 'pending' until verified!)
  const submitSubscriptionPaymentClaim = useCallback(
    async (input: {
      plan: PlanTier;
      paymentReference: string;
      provider: string;
      notes: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (!profile) return { ok: false, error: 'You must be signed in.' };
      if (input.plan === 'free') {
        return { ok: false, error: 'Free plan does not require payment verification.' };
      }
      if (!input.paymentReference.trim()) {
        return { ok: false, error: 'Please provide a payment reference or receipt ID.' };
      }

      const amount =
        input.plan === 'starter' ? platformSettings.starterPlanNgn : platformSettings.proPlanNgn;
      const now = new Date().toISOString();
      let created: SubscriptionPayment;

      if (!isDemoMode && supabase) {
        const { data, error } = await supabase
          .from('subscription_payments')
          .insert({
            user_id: profile.id,
            plan: input.plan,
            amount,
            currency: 'NGN',
            provider: input.provider.trim() || 'Bank Transfer',
            payment_reference: input.paymentReference.trim(),
            status: 'pending',
            notes: input.notes.trim(),
          })
          .select()
          .single();

        if (error) return { ok: false, error: error.message };
        created = {
          id: data.id,
          userId: data.user_id,
          plan: data.plan as PlanTier,
          amount: Number(data.amount),
          currency: data.currency as 'NGN' | 'USD',
          provider: data.provider,
          paymentReference: data.payment_reference,
          status: data.status as SubscriptionPayment['status'],
          notes: data.notes || '',
          verifiedBy: data.verified_by || null,
          verifiedAt: data.verified_at || null,
          createdAt: data.created_at,
        };
      } else {
        created = {
          id: createId('subpay'),
          userId: profile.id,
          plan: input.plan,
          amount,
          currency: 'NGN',
          provider: input.provider.trim() || 'Bank Transfer',
          paymentReference: input.paymentReference.trim(),
          status: 'pending',
          notes: input.notes.trim(),
          verifiedBy: null,
          verifiedAt: null,
          createdAt: now,
        };
        const store = loadDemoStore();
        const nextPayments = [created, ...store.subscriptionPayments];
        saveDemoStore({ ...store, subscriptionPayments: nextPayments });
        if (isOwner) setAdminSubscriptionPayments(nextPayments);
      }

      setUserSubscriptionPayments((prev) => [created, ...prev]);
      return { ok: true };
    },
    [
      isDemoMode,
      isOwner,
      platformSettings.proPlanNgn,
      platformSettings.starterPlanNgn,
      profile,
    ]
  );

  // ==================== OWNER ADMIN ACTIONS ====================

  const assertOwner = useCallback((): string | null => {
    if (!isAuthenticated || !profile || profile.role !== 'OWNER' || profile.accountStatus !== 'active') {
      return 'Unauthorized: Administrator (OWNER) privileges required.';
    }
    return null;
  }, [isAuthenticated, profile]);

  const refreshAdminData = useCallback(async () => {
    if (assertOwner()) return;
    if (!isDemoMode && supabase) {
      await loadSupabaseAdminData();
    } else {
      const store = loadDemoStore();
      setAdminUsers(store.users);
      setAdminSubscriptionPayments(store.subscriptionPayments);
      setAdminSupportMessages(store.supportMessages);
      setPlatformSettings(store.platformSettings);
    }
  }, [assertOwner, isDemoMode, loadSupabaseAdminData]);

  const adminSetUserStatus = useCallback(
    async (targetUserId: string, status: AccountStatus): Promise<{ ok: boolean; error?: string }> => {
      const authErr = assertOwner();
      if (authErr) return { ok: false, error: authErr };
      if (targetUserId === profile?.id) {
        return { ok: false, error: 'You cannot suspend your own founder account.' };
      }

      if (!isDemoMode && supabase) {
        const { error } = await supabase
          .from('profiles')
          .update({ account_status: status, updated_at: new Date().toISOString() })
          .eq('id', targetUserId);
        if (error) return { ok: false, error: error.message };
        await loadSupabaseAdminData();
        return { ok: true };
      }

      const store = loadDemoStore();
      const nextUsers = store.users.map((u) =>
        u.id === targetUserId && u.role !== 'OWNER' ? { ...u, accountStatus: status } : u
      );
      saveDemoStore({ ...store, users: nextUsers });
      setAdminUsers(nextUsers);
      return { ok: true };
    },
    [assertOwner, isDemoMode, loadSupabaseAdminData, profile?.id]
  );

  const adminUpdateUserSubscription = useCallback(
    async (
      targetUserId: string,
      input: {
        plan: PlanTier;
        status: SubscriptionStatus;
        billingCycleStart: string | null;
        billingCycleEnd: string | null;
      }
    ): Promise<{ ok: boolean; error?: string }> => {
      const authErr = assertOwner();
      if (authErr) return { ok: false, error: authErr };

      if (!isDemoMode && supabase) {
        const { error } = await supabase
          .from('profiles')
          .update({
            subscription_plan: input.plan,
            subscription_status: input.status,
            billing_cycle_start: input.billingCycleStart,
            billing_cycle_end: input.billingCycleEnd,
            updated_at: new Date().toISOString(),
          })
          .eq('id', targetUserId);
        if (error) return { ok: false, error: error.message };
        await loadSupabaseAdminData();
        return { ok: true };
      }

      const store = loadDemoStore();
      const nextUsers = store.users.map((u) =>
        u.id === targetUserId
          ? {
              ...u,
              subscriptionPlan: input.plan,
              subscriptionStatus: input.status,
              billingCycleStart: input.billingCycleStart,
              billingCycleEnd: input.billingCycleEnd,
            }
          : u
      );
      saveDemoStore({ ...store, users: nextUsers });
      setAdminUsers(nextUsers);
      if (profile?.id === targetUserId) {
        const selfUpdated = nextUsers.find((u) => u.id === targetUserId);
        if (selfUpdated) setProfile(selfUpdated);
      }
      return { ok: true };
    },
    [assertOwner, isDemoMode, loadSupabaseAdminData, profile?.id]
  );

  const adminVerifySubscriptionPayment = useCallback(
    async (
      paymentId: string,
      decision: 'verified' | 'rejected',
      notes?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const authErr = assertOwner();
      if (authErr) return { ok: false, error: authErr };
      if (!profile) return { ok: false, error: 'Missing founder profile.' };

      const targetPayment = adminSubscriptionPayments.find((p) => p.id === paymentId);
      if (!targetPayment) return { ok: false, error: 'Payment record not found.' };

      const now = new Date().toISOString();
      const today = todayISO();
      const cycleEnd = addDaysISO(today, 30);

      if (!isDemoMode && supabase) {
        const { error: payErr } = await supabase
          .from('subscription_payments')
          .update({
            status: decision,
            verified_by: profile.id,
            verified_at: now,
            notes: notes?.trim() || targetPayment.notes,
          })
          .eq('id', paymentId);

        if (payErr) return { ok: false, error: payErr.message };

        if (decision === 'verified') {
          const { error: profErr } = await supabase
            .from('profiles')
            .update({
              subscription_plan: targetPayment.plan,
              subscription_status: 'active',
              billing_cycle_start: today,
              billing_cycle_end: cycleEnd,
              updated_at: now,
            })
            .eq('id', targetPayment.userId);
          if (profErr) return { ok: false, error: profErr.message };
        }

        await loadSupabaseAdminData();
        return { ok: true };
      }

      const store = loadDemoStore();
      const nextSubPayments = store.subscriptionPayments.map((p) =>
        p.id === paymentId
          ? {
              ...p,
              status: decision,
              verifiedBy: profile.id,
              verifiedAt: now,
              notes: notes?.trim() || p.notes,
            }
          : p
      );

      const nextUsers =
        decision === 'verified'
          ? store.users.map((u) =>
              u.id === targetPayment.userId
                ? {
                    ...u,
                    subscriptionPlan: targetPayment.plan,
                    subscriptionStatus: 'active' as SubscriptionStatus,
                    billingCycleStart: today,
                    billingCycleEnd: cycleEnd,
                  }
                : u
            )
          : store.users;

      saveDemoStore({
        ...store,
        subscriptionPayments: nextSubPayments,
        users: nextUsers,
      });
      setAdminSubscriptionPayments(nextSubPayments);
      setAdminUsers(nextUsers);
      return { ok: true };
    },
    [adminSubscriptionPayments, assertOwner, isDemoMode, loadSupabaseAdminData, profile]
  );

  const adminRecordVerifiedSubscriptionPayment = useCallback(
    async (input: {
      userId: string;
      plan: PlanTier;
      amount: number;
      currency: 'NGN' | 'USD';
      provider: string;
      paymentReference: string;
      notes: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      const authErr = assertOwner();
      if (authErr) return { ok: false, error: authErr };
      if (!profile) return { ok: false, error: 'Missing founder profile.' };
      if (!input.userId || !input.paymentReference.trim() || input.amount <= 0) {
        return {
          ok: false,
          error: 'Subscriber, positive payment amount, and verified reference are required.',
        };
      }

      const now = new Date().toISOString();
      const today = todayISO();
      const cycleEnd = addDaysISO(today, 30);

      if (!isDemoMode && supabase) {
        const { error: payErr } = await supabase.from('subscription_payments').insert({
          user_id: input.userId,
          plan: input.plan,
          amount: input.amount,
          currency: input.currency,
          provider: input.provider.trim() || 'Bank Transfer',
          payment_reference: input.paymentReference.trim(),
          status: 'verified',
          notes: input.notes.trim(),
          verified_by: profile.id,
          verified_at: now,
        });
        if (payErr) return { ok: false, error: payErr.message };

        const { error: profErr } = await supabase
          .from('profiles')
          .update({
            subscription_plan: input.plan,
            subscription_status: 'active',
            billing_cycle_start: today,
            billing_cycle_end: cycleEnd,
            updated_at: now,
          })
          .eq('id', input.userId);
        if (profErr) return { ok: false, error: profErr.message };

        await loadSupabaseAdminData();
        return { ok: true };
      }

      const store = loadDemoStore();
      const created: SubscriptionPayment = {
        id: createId('subpay'),
        userId: input.userId,
        plan: input.plan,
        amount: input.amount,
        currency: input.currency,
        provider: input.provider.trim() || 'Bank Transfer',
        paymentReference: input.paymentReference.trim(),
        status: 'verified',
        notes: input.notes.trim(),
        verifiedBy: profile.id,
        verifiedAt: now,
        createdAt: now,
      };
      const nextSubPayments = [created, ...store.subscriptionPayments];
      const nextUsers = store.users.map((u) =>
        u.id === input.userId
          ? {
              ...u,
              subscriptionPlan: input.plan,
              subscriptionStatus: 'active' as SubscriptionStatus,
              billingCycleStart: today,
              billingCycleEnd: cycleEnd,
            }
          : u
      );
      saveDemoStore({ ...store, subscriptionPayments: nextSubPayments, users: nextUsers });
      setAdminSubscriptionPayments(nextSubPayments);
      setAdminUsers(nextUsers);
      return { ok: true };
    },
    [assertOwner, isDemoMode, loadSupabaseAdminData, profile]
  );

  const adminReplySupportMessage = useCallback(
    async (
      messageId: string,
      input: { status: SupportMessageStatus; adminReply: string }
    ): Promise<{ ok: boolean; error?: string }> => {
      const authErr = assertOwner();
      if (authErr) return { ok: false, error: authErr };

      const now = new Date().toISOString();
      if (!isDemoMode && supabase) {
        const { error } = await supabase
          .from('support_messages')
          .update({
            status: input.status,
            admin_reply: input.adminReply.trim(),
            updated_at: now,
          })
          .eq('id', messageId);
        if (error) return { ok: false, error: error.message };
        await loadSupabaseAdminData();
        return { ok: true };
      }

      const store = loadDemoStore();
      const nextMessages = store.supportMessages.map((m) =>
        m.id === messageId
          ? { ...m, status: input.status, adminReply: input.adminReply.trim(), updatedAt: now }
          : m
      );
      saveDemoStore({ ...store, supportMessages: nextMessages });
      setAdminSupportMessages(nextMessages);
      return { ok: true };
    },
    [assertOwner, isDemoMode, loadSupabaseAdminData]
  );

  const adminUpdatePlatformSettings = useCallback(
    async (updates: Partial<PlatformSettings>): Promise<{ ok: boolean; error?: string }> => {
      const authErr = assertOwner();
      if (authErr) return { ok: false, error: authErr };

      const rawStarterUrl = (updates.starterPaystackUrl ?? platformSettings.starterPaystackUrl).trim();
      const rawProUrl = (updates.proPaystackUrl ?? platformSettings.proPaystackUrl).trim();

      if (rawStarterUrl && !sanitizeHttpUrl(rawStarterUrl)) {
        return {
          ok: false,
          error: 'Starter Paystack link must be a valid https:// URL.',
        };
      }
      if (rawProUrl && !sanitizeHttpUrl(rawProUrl)) {
        return {
          ok: false,
          error: 'Pro Paystack link must be a valid https:// URL.',
        };
      }

      const merged: PlatformSettings = {
        ...platformSettings,
        ...updates,
        starterPaystackUrl: rawStarterUrl ? sanitizeHttpUrl(rawStarterUrl) : '',
        proPaystackUrl: rawProUrl ? sanitizeHttpUrl(rawProUrl) : '',
        paymentInstructions: String(
          updates.paymentInstructions ?? platformSettings.paymentInstructions
        ).trim(),
        // Never allow client UI to reassign founderEmail away from DB config accidentally
        founderEmail: platformSettings.founderEmail,
        updatedAt: new Date().toISOString(),
      };

      if (!isDemoMode && supabase) {
        const basePayload = {
          founder_display_name: merged.founderDisplayName.trim(),
          founder_title: merged.founderTitle.trim(),
          brand_name: merged.brandName.trim(),
          brand_tagline: merged.brandTagline.trim(),
          support_email: merged.supportEmail.trim(),
          allow_new_registrations: merged.allowNewRegistrations,
          starter_plan_ngn: Number(merged.starterPlanNgn) || 2000,
          pro_plan_ngn: Number(merged.proPlanNgn) || 4000,
          updated_at: merged.updatedAt,
        };

        const { error } = await supabase
          .from('platform_settings')
          .update({
            ...basePayload,
            starter_paystack_url: merged.starterPaystackUrl,
            pro_paystack_url: merged.proPaystackUrl,
            payment_instructions: merged.paymentInstructions,
          })
          .eq('id', 1);

        if (error) {
          const isMissingPaymentColumn =
            error.code === 'PGRST204' ||
            error.code === '42703' ||
            error.message.includes('starter_paystack_url') ||
            error.message.includes('pro_paystack_url') ||
            error.message.includes('payment_instructions');

          if (isMissingPaymentColumn) {
            const hasPaymentData = Boolean(
              merged.starterPaystackUrl || merged.proPaystackUrl || merged.paymentInstructions
            );
            if (hasPaymentData) {
              return {
                ok: false,
                error:
                  'Run the updated SQL columns in Supabase SQL Editor (starter_paystack_url, pro_paystack_url, payment_instructions on platform_settings) to save Paystack links and bank instructions.',
              };
            }
            const { error: fallbackErr } = await supabase
              .from('platform_settings')
              .update(basePayload)
              .eq('id', 1);
            if (fallbackErr) return { ok: false, error: fallbackErr.message };
          } else {
            return { ok: false, error: error.message };
          }
        }
      } else {
        const store = loadDemoStore();
        saveDemoStore({ ...store, platformSettings: merged });
      }

      setPlatformSettings(merged);
      return { ok: true };
    },
    [assertOwner, isDemoMode, platformSettings]
  );

  const value = useMemo<PayChaseContextValue>(
    () => ({
      isLoading,
      isSupabaseMode: isSupabaseConfigured && !isDemoMode,
      isSupabaseConfigured,
      schemaMissing,
      isAuthenticated,
      isDemoMode,
      isPasswordRecovery,
      isOwner,
      isSuspended,
      authError,
      clearAuthError,
      retrySupabaseConnection,
      currentPath,
      navigateToPath,
      profile,
      platformSettings,
      customers,
      invoices,
      payments,
      reminderLogs,
      userSubscriptionPayments,
      userSupportMessages,
      adminUsers,
      adminSubscriptionPayments,
      adminSupportMessages,
      adminLoading,
      login,
      register,
      requestPasswordReset,
      verifyRecoveryCode,
      updatePassword,
      cancelPasswordRecovery,
      logout,
      enterDemoAs,
      resetDemoData,
      updateProfile,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      addInvoice,
      updateInvoice,
      deleteInvoice,
      markInvoiceStatus,
      recordPayment,
      logConfirmedReminder,
      submitSupportMessage,
      submitSubscriptionPaymentClaim,
      refreshAdminData,
      adminSetUserStatus,
      adminUpdateUserSubscription,
      adminVerifySubscriptionPayment,
      adminRecordVerifiedSubscriptionPayment,
      adminReplySupportMessage,
      adminUpdatePlatformSettings,
    }),
    [
      isLoading,
      isDemoMode,
      schemaMissing,
      isAuthenticated,
      isPasswordRecovery,
      isOwner,
      isSuspended,
      authError,
      clearAuthError,
      retrySupabaseConnection,
      currentPath,
      navigateToPath,
      profile,
      platformSettings,
      customers,
      invoices,
      payments,
      reminderLogs,
      userSubscriptionPayments,
      userSupportMessages,
      adminUsers,
      adminSubscriptionPayments,
      adminSupportMessages,
      adminLoading,
      login,
      register,
      requestPasswordReset,
      verifyRecoveryCode,
      updatePassword,
      cancelPasswordRecovery,
      logout,
      enterDemoAs,
      resetDemoData,
      updateProfile,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      addInvoice,
      updateInvoice,
      deleteInvoice,
      markInvoiceStatus,
      recordPayment,
      logConfirmedReminder,
      submitSupportMessage,
      submitSubscriptionPaymentClaim,
      refreshAdminData,
      adminSetUserStatus,
      adminUpdateUserSubscription,
      adminVerifySubscriptionPayment,
      adminRecordVerifiedSubscriptionPayment,
      adminReplySupportMessage,
      adminUpdatePlatformSettings,
    ]
  );

  return <PayChaseContext.Provider value={value}>{children}</PayChaseContext.Provider>;
};

export function usePayChase(): PayChaseContextValue {
  const ctx = useContext(PayChaseContext);
  if (!ctx) {
    throw new Error('usePayChase must be used within a PayChaseProvider');
  }
  return ctx;
}
