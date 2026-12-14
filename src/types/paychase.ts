export type CurrencyCode = 'NGN' | 'USD' | 'GBP' | 'EUR';

export type InvoiceStatus = 'unpaid' | 'partially_paid' | 'paid' | 'overdue';

export type PaymentMethod =
  | 'Bank Transfer'
  | 'Card'
  | 'Cash'
  | 'Mobile Money'
  | 'Wire / ACH'
  | 'Other';

export type PlanTier = 'free' | 'starter' | 'pro';

export type UserRole = 'OWNER' | 'CUSTOMER';

export type AccountStatus = 'active' | 'suspended';

export type SubscriptionStatus =
  | 'free_tier'
  | 'pending_verification'
  | 'active'
  | 'past_due'
  | 'cancelled';

export type SubscriptionPaymentStatus = 'pending' | 'verified' | 'rejected';

export type SupportMessageStatus = 'open' | 'in_progress' | 'resolved';

export type ReminderTemplateType = 'upcoming' | 'due' | 'overdue';

export interface Customer {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  businessName: string;
  address: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Invoice {
  id: string;
  userId: string;
  customerId: string;
  invoiceNumber: string;
  description: string;
  currency: CurrencyCode;
  amount: number;
  amountPaid: number;
  status: InvoiceStatus;
  issueDate: string; // YYYY-MM-DD
  dueDate: string;   // YYYY-MM-DD
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  userId: string;
  invoiceId: string;
  amount: number;
  paymentDate: string; // YYYY-MM-DD
  method: PaymentMethod;
  reference: string;
  notes: string;
  createdAt: string;
}

export interface ReminderLog {
  id: string;
  userId: string;
  invoiceId: string;
  customerId: string;
  channel: 'whatsapp' | 'copied_text';
  templateType: ReminderTemplateType;
  messagePreview: string;
  confirmedSentAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  role: UserRole;
  accountStatus: AccountStatus;
  fullName: string;
  businessName: string;
  phone: string;
  businessAddress: string;
  bankDetails: string;
  defaultCurrency: CurrencyCode;
  defaultPaymentTermsDays: number;
  invoicePrefix: string;
  defaultCountryCode: string;
  subscriptionPlan: PlanTier;
  subscriptionStatus: SubscriptionStatus;
  billingCycleStart: string | null;
  billingCycleEnd: string | null;
  createdAt: string;
  isDemo: boolean;
}

export interface PlatformSettings {
  founderEmail: string;
  founderDisplayName: string;
  founderTitle: string;
  brandName: string;
  brandTagline: string;
  supportEmail: string;
  allowNewRegistrations: boolean;
  starterPlanNgn: number;
  proPlanNgn: number;
  starterPaystackUrl: string;
  proPaystackUrl: string;
  paymentInstructions: string;
  updatedAt: string;
}

export interface SubscriptionPayment {
  id: string;
  userId: string;
  plan: PlanTier;
  amount: number;
  currency: 'NGN' | 'USD';
  provider: string;
  paymentReference: string;
  status: SubscriptionPaymentStatus;
  notes: string;
  verifiedBy: string | null;
  verifiedAt: string | null;
  createdAt: string;
}

export interface SupportMessage {
  id: string;
  userId: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
  status: SupportMessageStatus;
  adminReply: string;
  createdAt: string;
  updatedAt: string;
}

export type AppRoute =
  | 'dashboard'
  | 'invoices'
  | 'customers'
  | 'reminders'
  | 'reports'
  | 'pricing'
  | 'support'
  | 'profile'
  | 'settings';

export type AdminTab =
  | 'overview'
  | 'users'
  | 'subscriptions'
  | 'support'
  | 'founder'
  | 'settings';

export type AuthScreen = 'login' | 'register' | 'forgot';
