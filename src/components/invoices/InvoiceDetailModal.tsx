import React, { useState } from 'react';
import { Bell, CheckCircle2, Edit3, PlusCircle, Trash2 } from 'lucide-react';
import { usePayChase } from '../../context/PayChaseContext';
import { Invoice, InvoiceStatus } from '../../types/paychase';
import {
  computeOutstanding,
  formatCurrency,
  formatDateDisplay,
  getEffectiveInvoiceStatus,
} from '../../utils/formatters';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Modal } from '../ui/Modal';
import { StatusText } from '../ui/StatusText';

interface InvoiceDetailModalProps {
  invoice: Invoice | null;
  onClose: () => void;
  onEdit: (invoice: Invoice) => void;
  onRecordPayment: (invoice: Invoice) => void;
  onSendReminder: (invoice: Invoice) => void;
}

export const InvoiceDetailModal: React.FC<InvoiceDetailModalProps> = ({
  invoice,
  onClose,
  onEdit,
  onRecordPayment,
  onSendReminder,
}) => {
  const { customers, payments, invoices, markInvoiceStatus, deleteInvoice } = usePayChase();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [confirmUnpaidOpen, setConfirmUnpaidOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!invoice) return null;

  // Always pull live invoice state so updates inside modal reflect immediately
  const liveInvoice = invoices.find((inv) => inv.id === invoice.id) || invoice;
  const customer = customers.find((c) => c.id === liveInvoice.customerId);
  const invoicePayments = payments
    .filter((p) => p.invoiceId === liveInvoice.id)
    .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));

  const outstanding = computeOutstanding(liveInvoice);
  const effectiveStatus = getEffectiveInvoiceStatus(liveInvoice);
  const paidPct =
    liveInvoice.amount > 0
      ? Math.min(100, Math.round((liveInvoice.amountPaid / liveInvoice.amount) * 100))
      : 0;

  const handleStatusChange = async (next: InvoiceStatus) => {
    if (next === 'unpaid' && liveInvoice.amountPaid > 0) {
      setConfirmUnpaidOpen(true);
      return;
    }
    setBusy(true);
    try {
      await markInvoiceStatus(liveInvoice.id, next);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmUnpaid = async () => {
    setBusy(true);
    try {
      await markInvoiceStatus(liveInvoice.id, 'unpaid');
      setConfirmUnpaidOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      const res = await deleteInvoice(liveInvoice.id);
      if (res.ok) {
        setConfirmDeleteOpen(false);
        onClose();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={Boolean(invoice)}
        onClose={onClose}
        title={liveInvoice.invoiceNumber}
        subtitle={customer ? `${customer.name}${customer.businessName ? ` · ${customer.businessName}` : ''}` : 'Invoice details'}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-5">
          {/* Header summary */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <p className="text-base font-semibold text-[#0B1E3B]">{liveInvoice.description}</p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                <span>Issued {formatDateDisplay(liveInvoice.issueDate)}</span>
                <span aria-hidden="true">·</span>
                <span>Due {formatDateDisplay(liveInvoice.dueDate)}</span>
              </div>
            </div>
            <StatusText status={effectiveStatus} />
          </div>

          {/* Financial Progress */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <p className="text-xs text-slate-500">Invoice Amount</p>
                <p className="text-sm sm:text-lg font-bold font-mono tabular-nums text-[#0B1E3B] mt-0.5">
                  {formatCurrency(liveInvoice.amount, liveInvoice.currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Paid</p>
                <p className="text-sm sm:text-lg font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                  {formatCurrency(liveInvoice.amountPaid, liveInvoice.currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Outstanding</p>
                <p className="text-sm sm:text-lg font-bold font-mono tabular-nums text-red-700 mt-0.5">
                  {formatCurrency(outstanding, liveInvoice.currency)}
                </p>
              </div>
            </div>

            <div>
              <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-200"
                  style={{ width: `${paidPct}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                {paidPct}% collected
              </p>
            </div>
          </div>

          {liveInvoice.notes && (
            <div className="text-xs sm:text-sm text-slate-600 bg-white border border-slate-200 rounded-lg p-3">
              <span className="font-semibold text-slate-800">Notes: </span>
              {liveInvoice.notes}
            </div>
          )}

          {/* Status & Primary Action Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            {outstanding > 0.009 && (
              <>
                <button
                  type="button"
                  onClick={() => onRecordPayment(liveInvoice)}
                  disabled={busy}
                  className="min-h-[42px] px-4 py-2 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center gap-1.5"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Record Payment</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStatusChange('paid')}
                  disabled={busy}
                  className="min-h-[42px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Mark Paid</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSendReminder(liveInvoice);
                  }}
                  className="min-h-[42px] px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center gap-1.5"
                >
                  <Bell className="w-4 h-4" />
                  <span>Remind</span>
                </button>
              </>
            )}

            <div className="ml-auto flex items-center gap-2">
              <select
                aria-label="Update invoice status"
                value={effectiveStatus}
                disabled={busy}
                onChange={(e) => handleStatusChange(e.target.value as InvoiceStatus)}
                className="min-h-[42px] px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-700"
              >
                <option value="unpaid">Status: Unpaid</option>
                <option value="partially_paid">Status: Partially Paid</option>
                <option value="overdue">Status: Overdue</option>
                <option value="paid">Status: Paid</option>
              </select>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(liveInvoice);
                }}
                aria-label="Edit invoice"
                className="min-h-[42px] min-w-[42px] flex items-center justify-center border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50"
              >
                <Edit3 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                aria-label="Delete invoice"
                className="min-h-[42px] min-w-[42px] flex items-center justify-center border border-red-200 rounded-lg text-red-600 hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Payment History */}
          <div>
            <h3 className="font-display text-sm font-bold text-[#0B1E3B] mb-2.5">
              Payment History ({invoicePayments.length})
            </h3>
            {invoicePayments.length === 0 ? (
              <div className="p-4 text-center border border-dashed border-slate-300 rounded-xl text-xs sm:text-sm text-slate-500">
                No payments recorded on this invoice yet.
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-200">
                {invoicePayments.map((p) => (
                  <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-medium text-slate-800">{p.method}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateDisplay(p.paymentDate)}</span>
                        {p.reference && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{p.reference}</span>
                          </>
                        )}
                      </div>
                      {p.notes && <p className="text-xs text-slate-500 mt-0.5">{p.notes}</p>}
                    </div>
                    <span className="font-mono text-sm font-semibold tabular-nums text-emerald-700">
                      +{formatCurrency(p.amount, liveInvoice.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDelete}
        isBusy={busy}
        title={`Delete ${liveInvoice.invoiceNumber}?`}
        message="This will permanently delete this invoice and its associated payment history."
        confirmLabel="Delete Invoice"
      />

      <ConfirmDialog
        isOpen={confirmUnpaidOpen}
        onClose={() => setConfirmUnpaidOpen(false)}
        onConfirm={handleConfirmUnpaid}
        isBusy={busy}
        title="Reset invoice to Unpaid?"
        message="Marking this invoice as Unpaid will clear its recorded payments and reset the paid balance to 0."
        confirmLabel="Reset to Unpaid"
      />
    </>
  );
};
