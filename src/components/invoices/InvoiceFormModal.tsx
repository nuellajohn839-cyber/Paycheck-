import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { usePayChase } from '../../context/PayChaseContext';
import { CurrencyCode, Invoice } from '../../types/paychase';
import { addDaysISO, generateNextInvoiceNumber, todayISO } from '../../utils/formatters';
import { Modal } from '../ui/Modal';

interface InvoiceFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingInvoice?: Invoice | null;
  preselectedCustomerId?: string;
}

export const InvoiceFormModal: React.FC<InvoiceFormModalProps> = ({
  isOpen,
  onClose,
  editingInvoice,
  preselectedCustomerId,
}) => {
  const { customers, invoices, profile, addInvoice, updateInvoice, addCustomer } = usePayChase();

  const [customerId, setCustomerId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('NGN');
  const [issueDate, setIssueDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState(addDaysISO(todayISO(), 14));
  const [notes, setNotes] = useState('');

  // Quick inline new customer state
  const [addingQuickCustomer, setAddingQuickCustomer] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickBusiness, setQuickBusiness] = useState('');
  const [quickPhone, setQuickPhone] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setAddingQuickCustomer(false);
    setQuickName('');
    setQuickBusiness('');
    setQuickPhone('');

    if (editingInvoice) {
      setCustomerId(editingInvoice.customerId);
      setInvoiceNumber(editingInvoice.invoiceNumber);
      setDescription(editingInvoice.description);
      setAmount(String(editingInvoice.amount));
      setCurrency(editingInvoice.currency);
      setIssueDate(editingInvoice.issueDate);
      setDueDate(editingInvoice.dueDate);
      setNotes(editingInvoice.notes);
    } else {
      const today = todayISO();
      const terms = profile?.defaultPaymentTermsDays ?? 14;
      setCustomerId(preselectedCustomerId || customers[0]?.id || '');
      setInvoiceNumber(generateNextInvoiceNumber(profile?.invoicePrefix || 'INV', invoices));
      setDescription('');
      setAmount('');
      setCurrency(profile?.defaultCurrency || 'NGN');
      setIssueDate(today);
      setDueDate(addDaysISO(today, terms));
      setNotes('');
    }
  }, [customers, editingInvoice, invoices, isOpen, preselectedCustomerId, profile]);

  const handleCreateQuickCustomer = async () => {
    if (!quickName.trim()) {
      setError('Enter a name for the new customer.');
      return;
    }
    setError(null);
    const res = await addCustomer({
      name: quickName.trim(),
      businessName: quickBusiness.trim(),
      phone: quickPhone.trim(),
      email: '',
      address: '',
      notes: '',
    });
    if (res.ok && res.customer) {
      setCustomerId(res.customer.id);
      setAddingQuickCustomer(false);
      setQuickName('');
      setQuickBusiness('');
      setQuickPhone('');
    } else {
      setError(res.error || 'Could not create customer.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = parseFloat(amount);
    if (!customerId) {
      setError('Please select a customer.');
      return;
    }
    if (!invoiceNumber.trim()) {
      setError('Invoice number is required.');
      return;
    }
    if (!description.trim()) {
      setError('Please enter an invoice description.');
      return;
    }
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Amount must be greater than zero.');
      return;
    }
    if (dueDate < issueDate) {
      setError('Due date cannot be earlier than issue date.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        customerId,
        invoiceNumber,
        description,
        currency,
        amount: parsedAmount,
        issueDate,
        dueDate,
        notes,
      };
      const res = editingInvoice
        ? await updateInvoice(editingInvoice.id, payload)
        : await addInvoice(payload);

      if (!res.ok) {
        setError(res.error || 'Could not save invoice.');
        return;
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingInvoice ? `Edit Invoice ${editingInvoice.invoiceNumber}` : 'Create Invoice'}
      subtitle="Invoice numbers are generated automatically and balances track payments in real time."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700">
            {error}
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="inv-customer" className="block text-xs font-medium text-slate-700">
              Customer <span className="text-red-500">*</span>
            </label>
            {!editingInvoice && (
              <button
                type="button"
                onClick={() => setAddingQuickCustomer((prev) => !prev)}
                className="text-xs font-semibold text-blue-700 hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{addingQuickCustomer ? 'Select existing' : 'New customer'}</span>
              </button>
            )}
          </div>

          {addingQuickCustomer ? (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  placeholder="Customer full name *"
                  className="min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="text"
                  value={quickBusiness}
                  onChange={(e) => setQuickBusiness(e.target.value)}
                  placeholder="Business name (optional)"
                  className="min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="tel"
                  value={quickPhone}
                  onChange={(e) => setQuickPhone(e.target.value)}
                  placeholder="Phone / WhatsApp (optional)"
                  className="flex-1 min-h-[40px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                />
                <button
                  type="button"
                  onClick={handleCreateQuickCustomer}
                  className="min-h-[40px] px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
                >
                  Save &amp; Select
                </button>
              </div>
            </div>
          ) : (
            <select
              id="inv-customer"
              required
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">Select a customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.businessName ? ` — ${c.businessName}` : ''}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="inv-num" className="block text-xs font-medium text-slate-700 mb-1.5">
              Invoice number <span className="text-red-500">*</span>
            </label>
            <input
              id="inv-num"
              type="text"
              required
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="inv-currency" className="block text-xs font-medium text-slate-700 mb-1.5">
              Currency <span className="text-red-500">*</span>
            </label>
            <select
              id="inv-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="NGN">NGN (₦)</option>
              <option value="USD">USD ($)</option>
              <option value="GBP">GBP (£)</option>
              <option value="EUR">EUR (€)</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="inv-desc" className="block text-xs font-medium text-slate-700 mb-1.5">
            Description / service rendered <span className="text-red-500">*</span>
          </label>
          <input
            id="inv-desc"
            type="text"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Website Redesign & Brand Assets"
            className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="inv-amount" className="block text-xs font-medium text-slate-700 mb-1.5">
              Total amount <span className="text-red-500">*</span>
            </label>
            <input
              id="inv-amount"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="inv-issue" className="block text-xs font-medium text-slate-700 mb-1.5">
              Issue date <span className="text-red-500">*</span>
            </label>
            <input
              id="inv-issue"
              type="date"
              required
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="inv-due" className="block text-xs font-medium text-slate-700 mb-1.5">
              Due date <span className="text-red-500">*</span>
            </label>
            <input
              id="inv-due"
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div>
          <label htmlFor="inv-notes" className="block text-xs font-medium text-slate-700 mb-1.5">
            Notes (optional)
          </label>
          <textarea
            id="inv-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Delivery milestone, PO number, or payment terms..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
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
            className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-[#132E57] rounded-lg disabled:opacity-60"
          >
            {saving ? 'Saving...' : editingInvoice ? 'Save Invoice' : 'Create Invoice'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
