import React, { useEffect, useState } from 'react';
import { usePayChase } from '../../context/PayChaseContext';
import { Customer } from '../../types/paychase';
import { Modal } from '../ui/Modal';

interface CustomerFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingCustomer?: Customer | null;
  onSaved?: (customer: Customer) => void;
}

export const CustomerFormModal: React.FC<CustomerFormModalProps> = ({
  isOpen,
  onClose,
  editingCustomer,
  onSaved,
}) => {
  const { addCustomer, updateCustomer } = usePayChase();

  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingCustomer) {
      setName(editingCustomer.name);
      setBusinessName(editingCustomer.businessName);
      setEmail(editingCustomer.email);
      setPhone(editingCustomer.phone);
      setAddress(editingCustomer.address);
      setNotes(editingCustomer.notes);
    } else {
      setName('');
      setBusinessName('');
      setEmail('');
      setPhone('');
      setAddress('');
      setNotes('');
    }
  }, [editingCustomer, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Customer name is required.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    setSaving(true);
    try {
      if (editingCustomer) {
        const res = await updateCustomer(editingCustomer.id, {
          name,
          businessName,
          email,
          phone,
          address,
          notes,
        });
        if (!res.ok) {
          setError(res.error || 'Failed to update customer.');
          return;
        }
        onClose();
      } else {
        const res = await addCustomer({
          name,
          businessName,
          email,
          phone,
          address,
          notes,
        });
        if (!res.ok || !res.customer) {
          setError(res.error || 'Failed to add customer.');
          return;
        }
        if (onSaved) onSaved(res.customer);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingCustomer ? 'Edit Customer' : 'Add Customer'}
      subtitle="Store contact details for invoicing and WhatsApp payment reminders."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="cust-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Contact full name <span className="text-red-500">*</span>
            </label>
            <input
              id="cust-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Chidinma Okafor"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="cust-biz" className="block text-xs font-medium text-slate-700 mb-1.5">
              Business / company name
            </label>
            <input
              id="cust-biz"
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. Zest Foods Ltd"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="cust-email" className="block text-xs font-medium text-slate-700 mb-1.5">
              Email address
            </label>
            <input
              id="cust-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="client@company.com"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="cust-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
              Phone / WhatsApp number
            </label>
            <input
              id="cust-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 0803 123 4567 or +44 7700..."
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div>
          <label htmlFor="cust-address" className="block text-xs font-medium text-slate-700 mb-1.5">
            Business address
          </label>
          <input
            id="cust-address"
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street, city, country"
            className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div>
          <label htmlFor="cust-notes" className="block text-xs font-medium text-slate-700 mb-1.5">
            Internal notes
          </label>
          <textarea
            id="cust-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Payment preferences, billing contact notes..."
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
            {saving ? 'Saving...' : editingCustomer ? 'Save Changes' : 'Add Customer'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
