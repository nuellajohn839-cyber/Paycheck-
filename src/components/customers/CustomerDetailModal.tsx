import React from 'react';
import { Building2, Mail, MapPin, Phone, Plus } from 'lucide-react';
import { usePayChase } from '../../context/PayChaseContext';
import { Customer, Invoice } from '../../types/paychase';
import {
  computeOutstanding,
  convertCurrency,
  formatCurrency,
  formatDateDisplay,
  getEffectiveInvoiceStatus,
} from '../../utils/formatters';
import { Modal } from '../ui/Modal';
import { StatusText } from '../ui/StatusText';

interface CustomerDetailModalProps {
  customer: Customer | null;
  onClose: () => void;
  onEditCustomer: (customer: Customer) => void;
  onCreateInvoiceForCustomer: (customerId: string) => void;
  onSelectInvoice: (invoice: Invoice) => void;
}

export const CustomerDetailModal: React.FC<CustomerDetailModalProps> = ({
  customer,
  onClose,
  onEditCustomer,
  onCreateInvoiceForCustomer,
  onSelectInvoice,
}) => {
  const { invoices, profile } = usePayChase();

  if (!customer) return null;

  const baseCurrency = profile?.defaultCurrency || 'NGN';
  const customerInvoices = invoices
    .filter((inv) => inv.customerId === customer.id)
    .sort((a, b) => b.issueDate.localeCompare(a.issueDate));

  const totals = customerInvoices.reduce(
    (acc, inv) => {
      const billed = convertCurrency(inv.amount, inv.currency, baseCurrency);
      const paid = convertCurrency(inv.amountPaid, inv.currency, baseCurrency);
      const out = convertCurrency(computeOutstanding(inv), inv.currency, baseCurrency);
      return {
        billed: acc.billed + billed,
        paid: acc.paid + paid,
        outstanding: acc.outstanding + out,
      };
    },
    { billed: 0, paid: 0, outstanding: 0 }
  );

  return (
    <Modal
      isOpen={Boolean(customer)}
      onClose={onClose}
      title={customer.name}
      subtitle={customer.businessName || 'Customer account & invoice history'}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-6">
        {/* Contact Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-600 pb-4 border-b border-slate-200">
          {customer.businessName && (
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="truncate">{customer.businessName}</span>
            </div>
          )}
          {customer.email && (
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="truncate">{customer.email}</span>
            </div>
          )}
          {customer.phone && (
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="font-mono text-xs sm:text-sm">{customer.phone}</span>
            </div>
          )}
          {customer.address && (
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="truncate">{customer.address}</span>
            </div>
          )}
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
          <div>
            <p className="text-xs text-slate-500">Total Billed</p>
            <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-[#0B1E3B] mt-0.5">
              {formatCurrency(totals.billed, baseCurrency)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Total Paid</p>
            <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
              {formatCurrency(totals.paid, baseCurrency)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Outstanding</p>
            <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-red-700 mt-0.5">
              {formatCurrency(totals.outstanding, baseCurrency)}
            </p>
          </div>
        </div>

        {customer.notes && (
          <div className="text-xs sm:text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
            <span className="font-semibold text-slate-800">Notes: </span>
            {customer.notes}
          </div>
        )}

        {/* Invoice History */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-bold text-[#0B1E3B]">
              Invoice History ({customerInvoices.length})
            </h3>
            <button
              type="button"
              onClick={() => {
                onClose();
                onCreateInvoiceForCustomer(customer.id);
              }}
              className="min-h-[38px] px-3 py-1.5 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Invoice</span>
            </button>
          </div>

          {customerInvoices.length === 0 ? (
            <div className="p-6 text-center border border-dashed border-slate-300 rounded-xl text-sm text-slate-500">
              No invoices created for this customer yet.
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
              {customerInvoices.map((inv) => {
                const status = getEffectiveInvoiceStatus(inv);
                const outstanding = computeOutstanding(inv);
                return (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectInvoice(inv);
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-[#0B1E3B]">
                          {inv.invoiceNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Due {formatDateDisplay(inv.dueDate)}</span>
                      </div>
                      <p className="text-sm font-medium text-slate-800 truncate mt-0.5">
                        {inv.description}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-sm font-mono font-semibold tabular-nums text-[#0B1E3B]">
                        {formatCurrency(inv.amount, inv.currency)}
                      </p>
                      <div className="flex items-center justify-end gap-2 mt-0.5">
                        {outstanding > 0 && outstanding < inv.amount && (
                          <span className="text-[11px] font-mono tabular-nums text-slate-500">
                            Bal {formatCurrency(outstanding, inv.currency)}
                          </span>
                        )}
                        <StatusText status={status} />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              onClose();
              onEditCustomer(customer);
            }}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Edit Customer
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-[#132E57] rounded-lg"
          >
            Done
          </button>
        </div>
      </div>
    </Modal>
  );
};
