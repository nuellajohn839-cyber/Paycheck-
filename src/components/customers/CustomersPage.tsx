import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Search, Trash2, Users } from 'lucide-react';
import { usePayChase } from '../../context/PayChaseContext';
import { Customer } from '../../types/paychase';
import {
  computeOutstanding,
  convertCurrency,
  formatCurrency,
  getEffectiveInvoiceStatus,
} from '../../utils/formatters';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface CustomersPageProps {
  onAddCustomer: () => void;
  onEditCustomer: (customer: Customer) => void;
  onSelectCustomer: (customer: Customer) => void;
}

export const CustomersPage: React.FC<CustomersPageProps> = ({
  onAddCustomer,
  onEditCustomer,
  onSelectCustomer,
}) => {
  const { customers, invoices, profile, deleteCustomer } = usePayChase();
  const [search, setSearch] = useState('');
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState(false);

  const baseCurrency = profile?.defaultCurrency || 'NGN';

  const enrichedCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .map((c) => {
        const custInvoices = invoices.filter((inv) => inv.customerId === c.id);
        let outstandingBase = 0;
        let overdueCount = 0;
        for (const inv of custInvoices) {
          const out = computeOutstanding(inv);
          outstandingBase += convertCurrency(out, inv.currency, baseCurrency);
          if (getEffectiveInvoiceStatus(inv) === 'overdue') {
            overdueCount += 1;
          }
        }
        return {
          customer: c,
          invoiceCount: custInvoices.length,
          outstandingBase,
          overdueCount,
        };
      })
      .filter(({ customer }) => {
        if (!q) return true;
        return (
          customer.name.toLowerCase().includes(q) ||
          customer.businessName.toLowerCase().includes(q) ||
          customer.email.toLowerCase().includes(q) ||
          customer.phone.toLowerCase().includes(q)
        );
      });
  }, [baseCurrency, customers, invoices, search]);

  const deleteInvoiceCount = customerToDelete
    ? invoices.filter((inv) => inv.customerId === customerToDelete.id).length
    : 0;

  const handleConfirmDelete = async () => {
    if (!customerToDelete) return;
    setDeleting(true);
    try {
      await deleteCustomer(customerToDelete.id);
      setCustomerToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1E3B]">Customers</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage client contact records and review each customer&apos;s outstanding balance.
          </p>
        </div>

        <button
          type="button"
          onClick={onAddCustomer}
          className="min-h-[44px] px-4 py-2.5 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Customer</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, business, email, or phone..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      {/* Empty State */}
      {customers.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mx-auto">
            <Users className="w-6 h-6" />
          </div>
          <h3 className="font-display text-base font-bold text-[#0B1E3B] mt-4">
            No customers added yet
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto mt-1">
            Add your first customer to start issuing invoices, tracking balances, and sending WhatsApp payment reminders.
          </p>
          <button
            type="button"
            onClick={onAddCustomer}
            className="mt-5 min-h-[44px] px-5 py-2.5 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Add First Customer</span>
          </button>
        </div>
      ) : enrichedCustomers.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          No customers match &ldquo;{search}&rdquo;.
        </div>
      ) : (
        <>
          {/* Mobile List Cards */}
          <div className="md:hidden space-y-3">
            {enrichedCustomers.map(({ customer, invoiceCount, outstandingBase, overdueCount }) => (
              <div
                key={customer.id}
                className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectCustomer(customer)}
                    className="text-left min-w-0 flex-1"
                  >
                    <p className="font-semibold text-[#0B1E3B] text-base truncate">
                      {customer.name}
                    </p>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {customer.businessName || customer.email || customer.phone || 'No business details'}
                    </p>
                  </button>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-bold tabular-nums text-sm text-[#0B1E3B]">
                      {formatCurrency(outstandingBase, baseCurrency)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {invoiceCount} {invoiceCount === 1 ? 'invoice' : 'invoices'}
                      {overdueCount > 0 ? ` · ${overdueCount} overdue` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100 text-xs text-slate-500">
                  <span className="truncate font-mono">{customer.phone || customer.email || '—'}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectCustomer(customer)}
                      className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded-lg"
                    >
                      History
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditCustomer(customer)}
                      aria-label={`Edit ${customer.name}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-lg"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomerToDelete(customer)}
                      aria-label={`Delete ${customer.name}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center text-red-600 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Data Table */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4 text-right">Invoices</th>
                    <th className="py-3 px-4 text-right">Outstanding ({baseCurrency})</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {enrichedCustomers.map(({ customer, invoiceCount, outstandingBase, overdueCount }) => (
                    <tr
                      key={customer.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectCustomer(customer)}
                          className="text-left group"
                        >
                          <p className="font-semibold text-[#0B1E3B] group-hover:text-blue-700">
                            {customer.name}
                          </p>
                          {customer.businessName && (
                            <p className="text-xs text-slate-500">{customer.businessName}</p>
                          )}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <p>{customer.email || '—'}</p>
                        <p className="font-mono text-slate-500 mt-0.5">{customer.phone || '—'}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        <span>{invoiceCount}</span>
                        {overdueCount > 0 && (
                          <span className="block text-[11px] font-sans font-medium text-red-600">
                            {overdueCount} overdue
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-[#0B1E3B]">
                        {formatCurrency(outstandingBase, baseCurrency)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectCustomer(customer)}
                            className="px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded-md"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditCustomer(customer)}
                            aria-label={`Edit ${customer.name}`}
                            className="p-2 text-slate-600 hover:bg-slate-100 rounded-md"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setCustomerToDelete(customer)}
                            aria-label={`Delete ${customer.name}`}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        isOpen={Boolean(customerToDelete)}
        onClose={() => setCustomerToDelete(null)}
        onConfirm={handleConfirmDelete}
        isBusy={deleting}
        title={`Delete ${customerToDelete?.name || 'customer'}?`}
        message={
          deleteInvoiceCount > 0
            ? `This customer has ${deleteInvoiceCount} associated ${
                deleteInvoiceCount === 1 ? 'invoice' : 'invoices'
              }. Deleting this customer will also permanently delete their invoices and payment records.`
            : 'This will permanently remove the customer from your workspace.'
        }
        confirmLabel="Delete Customer"
      />
    </div>
  );
};
