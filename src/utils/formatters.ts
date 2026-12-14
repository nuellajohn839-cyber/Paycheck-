import {
  CurrencyCode,
  Customer,
  Invoice,
  InvoiceStatus,
  ReminderTemplateType,
} from '../types/paychase';

export const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; name: string; locale: string; approxUsdRate: number }
> = {
  NGN: { symbol: '₦', name: 'Nigerian Naira', locale: 'en-NG', approxUsdRate: 1550 },
  USD: { symbol: '$', name: 'US Dollar', locale: 'en-US', approxUsdRate: 1 },
  GBP: { symbol: '£', name: 'British Pound', locale: 'en-GB', approxUsdRate: 0.79 },
  EUR: { symbol: '€', name: 'Euro', locale: 'en-IE', approxUsdRate: 0.92 },
};

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const meta = CURRENCY_META[currency] || CURRENCY_META.NGN;
  const hasDecimals = Math.abs(safe % 1) > 0.001;

  try {
    return new Intl.NumberFormat(meta.locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: currency === 'NGN' && !hasDecimals ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(safe);
  } catch {
    return `${meta.symbol}${safe.toLocaleString('en-US', {
      minimumFractionDigits: currency === 'NGN' && !hasDecimals ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;
  }
}

export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode
): number {
  if (from === to) return amount;
  const fromRate = CURRENCY_META[from]?.approxUsdRate || 1;
  const toRate = CURRENCY_META[to]?.approxUsdRate || 1;
  const inUsd = amount / fromRate;
  return inUsd * toRate;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseDateISO: string, days: number): string {
  const [y, m, d] = baseDateISO.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatDateDisplay(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function daysDifference(fromISO: string, toISO: string): number {
  const [fy, fm, fd] = fromISO.split('-').map(Number);
  const [ty, tm, td] = toISO.split('-').map(Number);
  const fromDt = new Date(fy, (fm || 1) - 1, fd || 1);
  const toDt = new Date(ty, (tm || 1) - 1, td || 1);
  return Math.round((toDt.getTime() - fromDt.getTime()) / (1000 * 60 * 60 * 24));
}

export function computeOutstanding(invoice: Pick<Invoice, 'amount' | 'amountPaid'>): number {
  const diff = Number(invoice.amount) - Number(invoice.amountPaid || 0);
  return Math.max(0, Math.round(diff * 100) / 100);
}

export function getEffectiveInvoiceStatus(
  invoice: Pick<Invoice, 'amount' | 'amountPaid' | 'status' | 'dueDate'>,
  refDateISO = todayISO()
): InvoiceStatus {
  const outstanding = computeOutstanding(invoice);
  if (outstanding <= 0.009 || invoice.status === 'paid') {
    return 'paid';
  }
  if (invoice.status === 'overdue' || invoice.dueDate < refDateISO) {
    return 'overdue';
  }
  if (Number(invoice.amountPaid) > 0 || invoice.status === 'partially_paid') {
    return 'partially_paid';
  }
  return 'unpaid';
}

export function getStatusLabel(status: InvoiceStatus): string {
  switch (status) {
    case 'paid':
      return 'Paid';
    case 'partially_paid':
      return 'Partially Paid';
    case 'overdue':
      return 'Overdue';
    case 'unpaid':
    default:
      return 'Unpaid';
  }
}

export function generateNextInvoiceNumber(
  prefix: string,
  existingInvoices: Invoice[]
): string {
  const cleanPrefix = (prefix || 'INV').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const year = new Date().getFullYear();
  const pattern = new RegExp(`^${cleanPrefix}-${year}-(\\d+)$`, 'i');
  let maxSeq = 0;

  for (const inv of existingInvoices) {
    const match = inv.invoiceNumber.match(pattern);
    if (match && match[1]) {
      const seq = parseInt(match[1], 10);
      if (seq > maxSeq) maxSeq = seq;
    }
  }

  const fallbackSeq = maxSeq > 0 ? maxSeq + 1 : existingInvoices.length + 1;
  return `${cleanPrefix}-${year}-${String(fallbackSeq).padStart(3, '0')}`;
}

export function sanitizeWhatsAppPhone(
  rawPhone: string,
  defaultCountryCode = '+234'
): string {
  const trimmed = (rawPhone || '').trim();
  if (!trimmed) return '';

  // Keep leading + indicator to know if country code is explicit
  const hasPlus = trimmed.startsWith('+');
  let digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';

  if (hasPlus) {
    return digits;
  }

  const ccDigits = defaultCountryCode.replace(/\D/g, '') || '234';

  // Handle local Nigerian numbers like 0803..., 0701..., 0812..., 0905..., 0913...
  if (digits.startsWith('0') && digits.length >= 10 && digits.length <= 11) {
    digits = ccDigits + digits.slice(1);
  } else if (digits.length === 10 && !digits.startsWith(ccDigits)) {
    digits = ccDigits + digits;
  }

  return digits;
}

export function buildWhatsAppUrl(phoneDigits: string, message: string): string {
  if (!phoneDigits) return '';
  return `https://wa.me/${encodeURIComponent(phoneDigits)}?text=${encodeURIComponent(message)}`;
}

export function generateReminderMessage(params: {
  templateType: ReminderTemplateType;
  customer: Customer;
  invoice: Invoice;
  senderBusinessName: string;
  bankDetails?: string;
}): string {
  const { templateType, customer, invoice, senderBusinessName, bankDetails } = params;
  const outstanding = computeOutstanding(invoice);
  const formattedOutstanding = formatCurrency(outstanding, invoice.currency);
  const formattedDue = formatDateDisplay(invoice.dueDate);
  const firstName = customer.name.split(' ')[0] || customer.name;
  const sender = senderBusinessName || 'PayChase Business';
  const today = todayISO();
  const daysOverdue = Math.max(0, daysDifference(invoice.dueDate, today));
  const paymentNote = bankDetails?.trim()
    ? `\n\nPayment details:\n${bankDetails.trim()}`
    : '';

  if (templateType === 'upcoming') {
    return `Hello ${firstName},\n\nI hope you are doing well. This is a friendly reminder regarding invoice ${invoice.invoiceNumber} (${invoice.description}) for ${formattedOutstanding}, which is due on ${formattedDue}.\n\nPlease let me know if you need anything else ahead of the due date.${paymentNote}\n\nThank you for your business,\n${sender}`;
  }

  if (templateType === 'due') {
    return `Hello ${firstName},\n\nThis is a polite reminder that invoice ${invoice.invoiceNumber} (${invoice.description}) with an outstanding balance of ${formattedOutstanding} is due on ${formattedDue}.\n\nKindly share confirmation once payment is completed, or reach out if you have any questions.${paymentNote}\n\nBest regards,\n${sender}`;
  }

  const overduePhrase =
    daysOverdue > 0
      ? `is now ${daysOverdue} ${daysOverdue === 1 ? 'day' : 'days'} past its due date of ${formattedDue}`
      : `was due on ${formattedDue}`;

  return `Hello ${firstName},\n\nI am following up regarding invoice ${invoice.invoiceNumber} (${invoice.description}). The outstanding balance of ${formattedOutstanding} ${overduePhrase}.\n\nWe would appreciate your earliest update on when we can expect settlement. Please reach out if there is anything we can clarify.${paymentNote}\n\nThank you,\n${sender}`;
}

export function downloadCSV(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
): void {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
