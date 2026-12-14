import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { usePayChase } from '../../context/PayChaseContext';
import { CurrencyCode } from '../../types/paychase';
import {
  computeOutstanding,
  convertCurrency,
  downloadCSV,
  formatCurrency,
  formatDateDisplay,
  getEffectiveInvoiceStatus,
  todayISO,
} from '../../utils/formatters';

export const ReportsPage: React.FC = () => {
  const { customers, invoices, payments, profile } = usePayChase();
  const [reportCurrency, setReportCurrency] = useState<CurrencyCode>(
    profile?.defaultCurrency || 'NGN'
  );
  const today = todayISO();

  const invoiceMap = useMemo(() => {
    const map = new Map(invoices.map((inv) => [inv.id, inv]));
    return map;
  }, [invoices]);

  const customerMap = useMemo(() => {
    const map = new Map(customers.map((c) => [c.id, c]));
    return map;
  }, [customers]);

  const totals = useMemo(() => {
    let billed = 0;
    let collected = 0;
    let outstanding = 0;
    let overdue = 0;

    for (const inv of invoices) {
      const amt = convertCurrency(inv.amount, inv.currency, reportCurrency);
      const paid = convertCurrency(inv.amountPaid, inv.currency, reportCurrency);
      const out = convertCurrency(computeOutstanding(inv), inv.currency, reportCurrency);
      billed += amt;
      collected += paid;
      outstanding += out;
      if (getEffectiveInvoiceStatus(inv, today) === 'overdue') {
        overdue += out;
      }
    }

    const collectionRate = billed > 0 ? Math.round((collected / billed) * 100) : 0;

    return { billed, collected, outstanding, overdue, collectionRate };
  }, [invoices, reportCurrency, today]);

  // Monthly collections over last 6 months
  const monthlyBreakdown = useMemo(() => {
    const now = new Date();
    const rows: Array<{ key: string; label: string; billed: number; collected: number; paymentCount: number }> = [];

    for (let i = 5; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const label = dt.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      rows.push({ key, label, billed: 0, collected: 0, paymentCount: 0 });
    }

    for (const inv of invoices) {
      const row = rows.find((r) => r.key === inv.issueDate.slice(0, 7));
      if (row) {
        row.billed += convertCurrency(inv.amount, inv.currency, reportCurrency);
      }
    }

    for (const pay of payments) {
      const inv = invoiceMap.get(pay.invoiceId);
      const cur = inv?.currency || reportCurrency;
      const row = rows.find((r) => r.key === pay.paymentDate.slice(0, 7));
      if (row) {
        row.collected += convertCurrency(pay.amount, cur, reportCurrency);
        row.paymentCount += 1;
      }
    }

    return rows;
  }, [invoiceMap, invoices, payments, reportCurrency]);

  // Customer summaries
  const customerSummaries = useMemo(() => {
    return customers
      .map((cust) => {
        const custInvs = invoices.filter((inv) => inv.customerId === cust.id);
        let billed = 0;
        let paid = 0;
        let outstanding = 0;
        let overdue = 0;

        for (const inv of custInvs) {
          billed += convertCurrency(inv.amount, inv.currency, reportCurrency);
          paid += convertCurrency(inv.amountPaid, inv.currency, reportCurrency);
          const out = convertCurrency(computeOutstanding(inv), inv.currency, reportCurrency);
          outstanding += out;
          if (getEffectiveInvoiceStatus(inv, today) === 'overdue') {
            overdue += out;
          }
        }

        return {
          customer: cust,
          invoiceCount: custInvs.length,
          billed,
          paid,
          outstanding,
          overdue,
        };
      })
      .sort((a, b) => b.outstanding - a.outstanding);
  }, [customers, invoices, reportCurrency, today]);

  // Payment history sorted newest first
  const paymentHistory = useMemo(() => {
    return [...payments]
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate))
      .map((pay) => {
        const inv = invoiceMap.get(pay.invoiceId);
        const cust = inv ? customerMap.get(inv.customerId) : undefined;
        return {
          payment: pay,
          invoice: inv,
          customer: cust,
        };
      });
  }, [customerMap, invoiceMap, payments]);

  const handleExportCustomerSummary = () => {
    downloadCSV(
      `paychase-customer-summary-${today}.csv`,
      [
        'Customer Name',
        'Business Name',
        'Invoices',
        `Total Billed (${reportCurrency})`,
        `Total Paid (${reportCurrency})`,
        `Outstanding (${reportCurrency})`,
        `Overdue (${reportCurrency})`,
      ],
      customerSummaries.map((row) => [
        row.customer.name,
        row.customer.businessName,
        row.invoiceCount,
        row.billed.toFixed(2),
        row.paid.toFixed(2),
        row.outstanding.toFixed(2),
        row.overdue.toFixed(2),
      ])
    );
  };

  const handleExportPayments = () => {
    downloadCSV(
      `paychase-payment-history-${today}.csv`,
      ['Date', 'Invoice #', 'Customer', 'Method', 'Reference', 'Currency', 'Amount'],
      paymentHistory.map(({ payment, invoice, customer }) => [
        payment.paymentDate,
        invoice?.invoiceNumber || '',
        customer?.name || '',
        payment.method,
        payment.reference,
        invoice?.currency || reportCurrency,
        payment.amount.toFixed(2),
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1E3B]">
            Financial Reports
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Track collected revenue, outstanding balances, monthly collections, and customer summaries.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <label htmlFor="rep-currency" className="text-xs font-medium text-slate-500">
            Report in
          </label>
          <select
            id="rep-currency"
            value={reportCurrency}
            onChange={(e) => setReportCurrency(e.target.value as CurrencyCode)}
            className="min-h-[40px] px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-[#0B1E3B]"
          >
            <option value="NGN">NGN (₦)</option>
            <option value="USD">USD ($)</option>
            <option value="GBP">GBP (£)</option>
            <option value="EUR">EUR (€)</option>
          </select>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Collected</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-700">
            {formatCurrency(totals.collected, reportCurrency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{totals.collectionRate}% of total billed</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Outstanding Balances</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0B1E3B]">
            {formatCurrency(totals.outstanding, reportCurrency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Across all open invoices</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Overdue Amounts</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-red-700">
            {formatCurrency(totals.overdue, reportCurrency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Past due date</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Billed</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0B1E3B]">
            {formatCurrency(totals.billed, reportCurrency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{invoices.length} total invoices</p>
        </div>
      </div>

      {/* Monthly Collections Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="font-display text-base font-bold text-[#0B1E3B]">
            Monthly Collections ({reportCurrency})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            6-month revenue collection summary using indicative multi-currency equivalents
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Month</th>
                <th className="py-3 px-4 text-right">Payments</th>
                <th className="py-3 px-4 text-right">Invoiced</th>
                <th className="py-3 px-4 text-right">Collected</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {monthlyBreakdown.map((m) => (
                <tr key={m.key} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-medium text-[#0B1E3B]">{m.label}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                    {m.paymentCount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {formatCurrency(m.billed, reportCurrency)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-emerald-700">
                    {formatCurrency(m.collected, reportCurrency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Customer Payment Summaries */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#0B1E3B]">
              Customer Payment Summaries
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Ordered by highest outstanding balance
            </p>
          </div>
          {customerSummaries.length > 0 && (
            <button
              type="button"
              onClick={handleExportCustomerSummary}
              className="min-h-[38px] px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          )}
        </div>

        {customerSummaries.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No customer records available yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4 text-right">Invoices</th>
                  <th className="py-3 px-4 text-right">Total Billed</th>
                  <th className="py-3 px-4 text-right">Total Paid</th>
                  <th className="py-3 px-4 text-right">Outstanding</th>
                  <th className="py-3 px-4 text-right">Overdue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {customerSummaries.map((row) => (
                  <tr key={row.customer.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#0B1E3B]">{row.customer.name}</p>
                      {row.customer.businessName && (
                        <p className="text-xs text-slate-500">{row.customer.businessName}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {row.invoiceCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {formatCurrency(row.billed, reportCurrency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                      {formatCurrency(row.paid, reportCurrency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#0B1E3B]">
                      {formatCurrency(row.outstanding, reportCurrency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-red-700">
                      {formatCurrency(row.overdue, reportCurrency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Payment History Ledger */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#0B1E3B]">
              Payment History ({paymentHistory.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Complete audit log of recorded customer payments
            </p>
          </div>
          {paymentHistory.length > 0 && (
            <button
              type="button"
              onClick={handleExportPayments}
              className="min-h-[38px] px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          )}
        </div>

        {paymentHistory.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No payments recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Invoice</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Method &amp; Ref</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {paymentHistory.map(({ payment, invoice, customer }) => (
                  <tr key={payment.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {formatDateDisplay(payment.paymentDate)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0B1E3B] whitespace-nowrap">
                      {invoice?.invoiceNumber || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-900">
                      {customer?.name || 'Customer'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      <span>{payment.method}</span>
                      {payment.reference && (
                        <span className="ml-1.5 font-mono text-slate-500">
                          · {payment.reference}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-emerald-700 whitespace-nowrap">
                      {formatCurrency(payment.amount, invoice?.currency || reportCurrency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
