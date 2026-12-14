import React, { useEffect, useState } from 'react';
import { usePayChase } from '../../context/PayChaseContext';
import { Invoice, PaymentMethod } from '../../types/paychase';
import { computeOutstanding, formatCurrency, todayISO } from '../../utils/formatters';
import { Modal } from '../ui/Modal';

interface RecordPaymentModalProps {
  invoice: Invoice | null;
  onClose: () => void;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'Bank Transfer',
  'Card',
  'Mobile Money',
  'Wire / ACH',
  'Cash',
  'Other',
];

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({ invoice, onClose }) => {
  const { recordPayment } = usePayChase();

  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [method, setMethod] = useState<PaymentMethod>('Bank Transfer');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const outstanding = invoice ? computeOutstanding(invoice) : 0;

  useEffect(() => {
    if (!invoice) return;
    setError(null);
    setAmount(String(computeOutstanding(invoice)));
    setPaymentDate(todayISO());
    setMethod('Bank Transfer');
    setReference('');
    setNotes('');
  }, [invoice]);

  if (!invoice) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = parseFloat(amount);
    if (Number.isNaN(parsed) || parsed <= 0) {
      setError('Payment amount must be greater than zero.');
      return;
    }
    if (parsed > outstanding + 0.01) {
      setError(
        `Amount exceeds remaining balance of ${formatCurrency(outstanding, invoice.currency)}.`
      );
      return;
    }

    setSaving(true);
    try {
      const res = await recordPayment(invoice.id, {
        amount: parsed,
        paymentDate,
        method,
        reference,
        notes,
      });
      if (!res.ok) {
        setError(res.error || 'Failed to record payment.');
        return;
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(invoice)}
      onClose={onClose}
      title={`Record Payment · ${invoice.invoiceNumber}`}
      subtitle={invoice.description}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-3 gap-2 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs">
          <div>
            <p className="text-slate-500">Total</p>
            <p className="font-mono font-semibold text-[#0B1E3B] tabular-nums mt-0.5">
              {formatCurrency(invoice.amount, invoice.currency)}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Paid so far</p>
            <p className="font-mono font-semibold text-emerald-700 tabular-nums mt-0.5">
              {formatCurrency(invoice.amountPaid, invoice.currency)}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Remaining</p>
            <p className="font-mono font-semibold text-red-700 tabular-nums mt-0.5">
              {formatCurrency(outstanding, invoice.currency)}
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700">
            {error}
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="pay-amount" className="block text-xs font-medium text-slate-700">
              Payment amount ({invoice.currency}) <span className="text-red-500">*</span>
            </label>
            <button
              type="button"
              onClick={() => setAmount(String(outstanding))}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Full balance
            </button>
          </div>
          <input
            id="pay-amount"
            type="number"
            step="0.01"
            min="0.01"
            max={outstanding}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pay-date" className="block text-xs font-medium text-slate-700 mb-1.5">
              Payment date <span className="text-red-500">*</span>
            </label>
            <input
              id="pay-date"
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="pay-method" className="block text-xs font-medium text-slate-700 mb-1.5">
              Payment method
            </label>
            <select
              id="pay-method"
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="pay-ref" className="block text-xs font-medium text-slate-700 mb-1.5">
            Transfer reference / receipt ID
          </label>
          <input
            id="pay-ref"
            type="text"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="e.g. GTB-9940211 or WISE-4491"
            className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div>
          <label htmlFor="pay-notes" className="block text-xs font-medium text-slate-700 mb-1.5">
            Notes (optional)
          </label>
          <input
            id="pay-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. 50% deposit cleared"
            className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-60"
          >
            {saving ? 'Recording...' : 'Save Payment'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
