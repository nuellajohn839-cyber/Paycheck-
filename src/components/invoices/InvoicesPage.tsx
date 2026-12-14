import React, { useMemo, useState } from 'react';
import { Bell, Edit3, FileText, Plus, PlusCircle, Search, Trash2 } from 'lucide-react';
import { usePayChase } from '../../context/PayChaseContext';
import { CurrencyCode, Invoice, InvoiceStatus } from '../../types/paychase';
import {
  computeOutstanding,
  formatCurrency,
  formatDateDisplay,
  getEffectiveInvoiceStatus,
} from '../../utils/formatters';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { StatusText } from '../ui/StatusText';

interface InvoicesPageProps {
  onCreateInvoice: () => void;
  onEditInvoice: (invoice: Invoice) => void;
  onViewInvoice: (invoice: Invoice) => void;
  onRecordPayment: (invoice: Invoice) => void;
  onSendReminder: (invoice: Invoice) => void;
}

type StatusFilter = 'all' | InvoiceStatus;

export const InvoicesPage: React.FC<InvoicesPageProps> = ({
  onCreateInvoice,
  onEditInvoice,
  onViewInvoice,
  onRecordPayment,
  onSendReminder,
}) => {
  const { invoices, customers, deleteInvoice } = usePayChase();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [currencyFilter, setCurrencyFilter] = useState<'ALL' | CurrencyCode>('ALL');
  const [invoiceToDelete, setInvoiceToDelete] = useState<Invoice | null>(null);
  const [deleting, setDeleting] = useState(false);

  const customerMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of customers) {
      map.set(c.id, c.businessName ? `${c.name} (${c.businessName})` : c.name);
    }
    return map;
  }, [customers]);

  const enrichedInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices
      .map((inv) => ({
        invoice: inv,
        effectiveStatus: getEffectiveInvoiceStatus(inv),
        outstanding: computeOutstanding(inv),
        customerLabel: customerMap.get(inv.customerId) || 'Unknown customer',
      }))
      .filter(({ invoice, effectiveStatus, customerLabel }) => {
        if (statusFilter !== 'all' && effectiveStatus !== statusFilter) return false;
        if (currencyFilter !== 'ALL' && invoice.currency !== currencyFilter) return false;
        if (!q) return true;
        return (
          invoice.invoiceNumber.toLowerCase().includes(q) ||
          invoice.description.toLowerCase().includes(q) ||
          customerLabel.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.invoice.issueDate.localeCompare(a.invoice.issueDate));
  }, [currencyFilter, customerMap, invoices, search, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: invoices.length,
      unpaid: 0,
      partially_paid: 0,
      overdue: 0,
      paid: 0,
    };
    for (const inv of invoices) {
      const s = getEffectiveInvoiceStatus(inv);
      counts[s] += 1;
    }
    return counts;
  }, [invoices]);

  const handleConfirmDelete = async () => {
    if (!invoiceToDelete) return;
    setDeleting(true);
    try {
      await deleteInvoice(invoiceToDelete.id);
      setInvoiceToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1E3B]">Invoices</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Track issued invoices, record partial payments, and monitor overdue balances.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateInvoice}
          className="min-h-[44px] px-4 py-2.5 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Create Invoice</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice #, description, or customer..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <select
            aria-label="Filter by currency"
            value={currencyFilter}
            onChange={(e) => setCurrencyFilter(e.target.value as 'ALL' | CurrencyCode)}
            className="min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
          >
            <option value="ALL">All currencies</option>
            <option value="NGN">NGN (₦)</option>
            <option value="USD">USD ($)</option>
            <option value="GBP">GBP (£)</option>
            <option value="EUR">EUR (€)</option>
          </select>
        </div>

        {/* Status Segmented Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'overdue', label: 'Overdue' },
              { id: 'unpaid', label: 'Unpaid' },
              { id: 'partially_paid', label: 'Partial' },
              { id: 'paid', label: 'Paid' },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#0B1E3B] text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                }`}
              >
                {tab.label} ({statusCounts[tab.id]})
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty States */}
      {invoices.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mx-auto">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="font-display text-base font-bold text-[#0B1E3B] mt-4">
            No invoices created yet
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto mt-1">
            Create your first invoice in NGN, USD, GBP, or EUR to start tracking payments and due dates.
          </p>
          <button
            type="button"
            onClick={onCreateInvoice}
            className="mt-5 min-h-[44px] px-5 py-2.5 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Create First Invoice</span>
          </button>
        </div>
      ) : enrichedInvoices.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          No invoices match your active filters.
        </div>
      ) : (
        <>
          {/* Mobile List Cards */}
          <div className="md:hidden space-y-3">
            {enrichedInvoices.map(({ invoice, effectiveStatus, outstanding, customerLabel }) => (
              <div
                key={invoice.id}
                className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onViewInvoice(invoice)}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#0B1E3B]">
                        {invoice.invoiceNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Due {formatDateDisplay(invoice.dueDate)}</span>
                    </div>
                    <p className="font-semibold text-slate-900 text-sm truncate mt-0.5">
                      {customerLabel}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{invoice.description}</p>
                  </button>

                  <div className="text-right shrink-0">
                    <p className="font-mono font-bold tabular-nums text-sm text-[#0B1E3B]">
                      {formatCurrency(invoice.amount, invoice.currency)}
                    </p>
                    <div className="mt-0.5">
                      <StatusText status={effectiveStatus} />
                    </div>
                  </div>
                </div>

                {outstanding > 0 && outstanding < invoice.amount && (
                  <p className="text-xs font-mono tabular-nums text-slate-600">
                    Paid {formatCurrency(invoice.amountPaid, invoice.currency)} · Balance{' '}
                    <span className="font-semibold text-red-700">
                      {formatCurrency(outstanding, invoice.currency)}
                    </span>
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                  <div className="flex items-center gap-1.5">
                    {outstanding > 0.009 && (
                      <>
                        <button
                          type="button"
                          onClick={() => onRecordPayment(invoice)}
                          className="min-h-[38px] px-3 py-1.5 bg-[#0B1E3B] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>Pay</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendReminder(invoice)}
                          className="min-h-[38px] px-3 py-1.5 bg-blue-50 text-blue-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1"
                        >
                          <Bell className="w-3.5 h-3.5" />
                          <span>Remind</span>
                        </button>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onViewInvoice(invoice)}
                      className="min-h-[38px] px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg"
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditInvoice(invoice)}
                      aria-label={`Edit ${invoice.invoiceNumber}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-lg"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setInvoiceToDelete(invoice)}
                      aria-label={`Delete ${invoice.invoiceNumber}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center text-red-600 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Invoice</th>
                    <th className="py-3 px-4">Customer &amp; Description</th>
                    <th className="py-3 px-4">Due Date</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Balance</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {enrichedInvoices.map(
                    ({ invoice, effectiveStatus, outstanding, customerLabel }) => (
                      <tr key={invoice.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#0B1E3B] whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onViewInvoice(invoice)}
                            className="hover:text-blue-700 hover:underline"
                          >
                            {invoice.invoiceNumber}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 max-w-xs">
                          <button
                            type="button"
                            onClick={() => onViewInvoice(invoice)}
                            className="text-left w-full"
                          >
                            <p className="font-semibold text-slate-900 truncate">{customerLabel}</p>
                            <p className="text-xs text-slate-500 truncate">{invoice.description}</p>
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono text-slate-600 whitespace-nowrap">
                          {formatDateDisplay(invoice.dueDate)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                          {formatCurrency(invoice.amount, invoice.currency)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-[#0B1E3B]">
                          {formatCurrency(outstanding, invoice.currency)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <StatusText status={effectiveStatus} />
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            {outstanding > 0.009 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onRecordPayment(invoice)}
                                  className="px-2.5 py-1.5 text-xs font-semibold bg-[#0B1E3B] hover:bg-[#132E57] text-white rounded-md"
                                >
                                  Pay
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onSendReminder(invoice)}
                                  className="px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded-md"
                                >
                                  Remind
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => onEditInvoice(invoice)}
                              aria-label={`Edit ${invoice.invoiceNumber}`}
                              className="p-2 text-slate-600 hover:bg-slate-100 rounded-md"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setInvoiceToDelete(invoice)}
                              aria-label={`Delete ${invoice.invoiceNumber}`}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-md"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        isOpen={Boolean(invoiceToDelete)}
        onClose={() => setInvoiceToDelete(null)}
        onConfirm={handleConfirmDelete}
        isBusy={deleting}
        title={`Delete ${invoiceToDelete?.invoiceNumber || 'invoice'}?`}
        message="This will permanently delete the invoice and any payments recorded against it."
        confirmLabel="Delete Invoice"
      />
    </div>
  );
};
