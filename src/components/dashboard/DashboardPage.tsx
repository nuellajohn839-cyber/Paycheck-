import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  Plus,
  Users,
  Wallet,
} from 'lucide-react';
import { usePayChase } from '../../context/PayChaseContext';
import { AppRoute, CurrencyCode, Invoice } from '../../types/paychase';
import {
  computeOutstanding,
  convertCurrency,
  daysDifference,
  formatCurrency,
  formatDateDisplay,
  getEffectiveInvoiceStatus,
  todayISO,
} from '../../utils/formatters';
import { StatusText } from '../ui/StatusText';

interface DashboardPageProps {
  onNavigate: (route: AppRoute) => void;
  onCreateInvoice: () => void;
  onAddCustomer: () => void;
  onViewInvoice: (invoice: Invoice) => void;
  onRecordPayment: (invoice: Invoice) => void;
  onSendReminder: (invoice: Invoice) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  onCreateInvoice,
  onAddCustomer,
  onViewInvoice,
  onRecordPayment,
  onSendReminder,
}) => {
  const { customers, invoices, payments, profile } = usePayChase();
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(
    profile?.defaultCurrency || 'NGN'
  );

  const today = todayISO();

  const customerMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of customers) {
      map.set(c.id, c.businessName ? `${c.name} · ${c.businessName}` : c.name);
    }
    return map;
  }, [customers]);

  const metrics = useMemo(() => {
    let totalOutstanding = 0;
    let totalCollected = 0;
    let overdueAmount = 0;
    let overdueCount = 0;
    const outstandingByCurrency: Partial<Record<CurrencyCode, number>> = {};

    for (const inv of invoices) {
      const out = computeOutstanding(inv);
      const status = getEffectiveInvoiceStatus(inv, today);

      totalOutstanding += convertCurrency(out, inv.currency, displayCurrency);
      totalCollected += convertCurrency(inv.amountPaid, inv.currency, displayCurrency);

      if (out > 0.009) {
        outstandingByCurrency[inv.currency] =
          (outstandingByCurrency[inv.currency] || 0) + out;
      }

      if (status === 'overdue') {
        overdueCount += 1;
        overdueAmount += convertCurrency(out, inv.currency, displayCurrency);
      }
    }

    const activeDebtors = new Set(
      invoices
        .filter((inv) => computeOutstanding(inv) > 0.009)
        .map((inv) => inv.customerId)
    ).size;

    return {
      totalOutstanding,
      totalCollected,
      overdueAmount,
      overdueCount,
      totalCustomers: customers.length,
      activeDebtors,
      outstandingByCurrency,
    };
  }, [customers.length, displayCurrency, invoices, today]);

  // Monthly payment statistics over the last 6 months (derived dynamically from invoices & payments)
  const monthlyStats = useMemo(() => {
    const now = new Date();
    const months: Array<{ key: string; label: string; collected: number; billed: number }> = [];

    for (let i = 5; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const label = dt.toLocaleDateString('en-US', { month: 'short' });
      months.push({ key, label, collected: 0, billed: 0 });
    }

    const invoiceCurrencyMap = new Map<string, CurrencyCode>();
    for (const inv of invoices) {
      invoiceCurrencyMap.set(inv.id, inv.currency);
      const monthKey = inv.issueDate.slice(0, 7);
      const bucket = months.find((m) => m.key === monthKey);
      if (bucket) {
        bucket.billed += convertCurrency(inv.amount, inv.currency, displayCurrency);
      }
    }

    for (const pay of payments) {
      const cur = invoiceCurrencyMap.get(pay.invoiceId) || displayCurrency;
      const monthKey = pay.paymentDate.slice(0, 7);
      const bucket = months.find((m) => m.key === monthKey);
      if (bucket) {
        bucket.collected += convertCurrency(pay.amount, cur, displayCurrency);
      }
    }

    const maxVal = Math.max(
      1,
      ...months.map((m) => Math.max(m.collected, m.billed))
    );

    return { months, maxVal };
  }, [displayCurrency, invoices, payments]);

  // Upcoming & overdue payment deadlines
  const deadlines = useMemo(() => {
    return invoices
      .filter((inv) => computeOutstanding(inv) > 0.009)
      .map((inv) => ({
        invoice: inv,
        outstanding: computeOutstanding(inv),
        status: getEffectiveInvoiceStatus(inv, today),
        daysDelta: daysDifference(today, inv.dueDate),
        customerLabel: customerMap.get(inv.customerId) || 'Customer',
      }))
      .sort((a, b) => a.invoice.dueDate.localeCompare(b.invoice.dueDate))
      .slice(0, 5);
  }, [customerMap, invoices, today]);

  // Recent invoices
  const recentInvoices = useMemo(() => {
    return [...invoices]
      .sort((a, b) => b.issueDate.localeCompare(a.issueDate))
      .slice(0, 5);
  }, [invoices]);

  const nativeBreakdownEntries = Object.entries(metrics.outstandingByCurrency) as Array<
    [CurrencyCode, number]
  >;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1E3B]">
            Welcome back{profile?.fullName ? `, ${profile.fullName.split(' ')[0]}` : ''}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {profile?.businessName || 'PayChase Workspace'} · Get paid. Stay in control.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <label htmlFor="dash-currency" className="text-xs font-medium text-slate-500">
            View in
          </label>
          <select
            id="dash-currency"
            value={displayCurrency}
            onChange={(e) => setDisplayCurrency(e.target.value as CurrencyCode)}
            className="min-h-[40px] px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-[#0B1E3B]"
          >
            <option value="NGN">NGN (₦)</option>
            <option value="USD">USD ($)</option>
            <option value="GBP">GBP (£)</option>
            <option value="EUR">EUR (€)</option>
          </select>
        </div>
      </div>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Outstanding</span>
            <Wallet className="w-4 h-4 text-blue-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0B1E3B]">
            {formatCurrency(metrics.totalOutstanding, displayCurrency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 truncate">
            {nativeBreakdownEntries.length > 0
              ? nativeBreakdownEntries
                  .map(([cur, amt]) => formatCurrency(amt, cur))
                  .join(' · ')
              : 'All invoices settled'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Payments Collected</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-700">
            {formatCurrency(metrics.totalCollected, displayCurrency)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {payments.length} recorded {payments.length === 1 ? 'payment' : 'payments'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Overdue Invoices</span>
            <AlertCircle className="w-4 h-4 text-red-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-red-700">
            {metrics.overdueCount}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {formatCurrency(metrics.overdueAmount, displayCurrency)} past due
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Customers</span>
            <Users className="w-4 h-4 text-[#0B1E3B]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0B1E3B]">
            {metrics.totalCustomers}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {metrics.activeDebtors} with open balance
          </p>
        </div>
      </div>

      {/* Empty Workspace Quick Start */}
      {invoices.length === 0 && customers.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-bold text-[#0B1E3B]">
              Get started with PayChase
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              Add your first customer and create an invoice to see live collections, due dates, and monthly statistics.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onAddCustomer}
              className="min-h-[44px] px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold rounded-lg"
            >
              Add Customer
            </button>
            <button
              type="button"
              onClick={onCreateInvoice}
              className="min-h-[44px] px-4 py-2 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-sm font-semibold rounded-lg inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Create Invoice</span>
            </button>
          </div>
        </div>
      )}

      {/* Middle Row: Monthly Chart + Upcoming Payment Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Monthly Payment Statistics Chart */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="font-display text-base font-bold text-[#0B1E3B]">
                Monthly Payment Statistics
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Invoiced vs. collected over the past 6 months ({displayCurrency})
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 inline-block" />
                Invoiced
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
                Collected
              </span>
            </div>
          </div>

          <div className="h-52 flex items-end justify-between gap-2 sm:gap-4 pt-4 border-b border-slate-200 pb-2">
            {monthlyStats.months.map((m) => {
              const billedH = Math.max(
                m.billed > 0 ? 6 : 0,
                Math.round((m.billed / monthlyStats.maxVal) * 100)
              );
              const collectedH = Math.max(
                m.collected > 0 ? 6 : 0,
                Math.round((m.collected / monthlyStats.maxVal) * 100)
              );
              return (
                <div key={m.key} className="flex-1 flex flex-col items-center h-full justify-end group">
                  <div className="w-full flex items-end justify-center gap-1 sm:gap-1.5 h-40">
                    <div
                      title={`Invoiced: ${formatCurrency(m.billed, displayCurrency)}`}
                      className="w-3.5 sm:w-5 bg-slate-200 rounded-t transition-all duration-200"
                      style={{ height: `${billedH}%` }}
                    />
                    <div
                      title={`Collected: ${formatCurrency(m.collected, displayCurrency)}`}
                      className="w-3.5 sm:w-5 bg-blue-600 rounded-t transition-all duration-200"
                      style={{ height: `${collectedH}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-slate-500 mt-2">{m.label}</span>
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
            <span>Hover bars for exact monthly figures</span>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-blue-700 font-semibold hover:underline inline-flex items-center gap-1"
            >
              <span>Full reports</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* Upcoming & Overdue Deadlines */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#0B1E3B]">
                Payment Deadlines
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Overdue and upcoming unpaid invoices
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reminders')}
              className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
            >
              Reminder hub
            </button>
          </div>

          {deadlines.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center text-sm text-slate-500">
              <Clock className="w-6 h-6 text-slate-300 mb-2" />
              <p>No pending payment deadlines.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 flex-1">
              {deadlines.map(({ invoice, outstanding, status, daysDelta, customerLabel }) => (
                <div key={invoice.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onViewInvoice(invoice)}
                    className="text-left min-w-0 flex-1"
                  >
                    <p className="text-sm font-semibold text-[#0B1E3B] truncate">{customerLabel}</p>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                      <span className="font-mono">{invoice.invoiceNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span className={status === 'overdue' ? 'text-red-600 font-medium' : ''}>
                        {daysDelta < 0
                          ? `${Math.abs(daysDelta)}d overdue`
                          : daysDelta === 0
                            ? 'Due today'
                            : `Due in ${daysDelta}d`}
                      </span>
                    </div>
                  </button>

                  <div className="text-right shrink-0 flex items-center gap-2">
                    <div>
                      <p className="font-mono text-xs sm:text-sm font-bold tabular-nums text-[#0B1E3B]">
                        {formatCurrency(outstanding, invoice.currency)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSendReminder(invoice)}
                      title="Prepare reminder"
                      aria-label={`Send reminder for ${invoice.invoiceNumber}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100"
                    >
                      <Bell className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Invoices */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-bold text-[#0B1E3B]">Recent Invoices</h3>
            <p className="text-xs text-slate-500 mt-0.5">Latest billing activity across all currencies</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('invoices')}
            className="text-xs font-semibold text-blue-700 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>View all</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentInvoices.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No invoices recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {recentInvoices.map((inv) => {
              const outstanding = computeOutstanding(inv);
              const status = getEffectiveInvoiceStatus(inv, today);
              const customerLabel = customerMap.get(inv.customerId) || 'Customer';
              return (
                <div
                  key={inv.id}
                  className="px-5 py-3.5 hover:bg-slate-50/80 transition-colors flex flex-wrap items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onViewInvoice(inv)}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#0B1E3B]">
                        {inv.invoiceNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Due {formatDateDisplay(inv.dueDate)}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                      {customerLabel} — <span className="font-normal text-slate-600">{inv.description}</span>
                    </p>
                  </button>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right">
                      <p className="font-mono text-sm font-semibold tabular-nums text-[#0B1E3B]">
                        {formatCurrency(inv.amount, inv.currency)}
                      </p>
                      <StatusText status={status} />
                    </div>
                    {outstanding > 0.009 && (
                      <button
                        type="button"
                        onClick={() => onRecordPayment(inv)}
                        className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-[#0B1E3B] rounded-lg whitespace-nowrap"
                      >
                        Record Pay
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
