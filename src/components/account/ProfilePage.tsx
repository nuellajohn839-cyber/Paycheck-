import React, { useEffect, useState } from 'react';
import { Check, Save } from 'lucide-react';
import { usePayChase } from '../../context/PayChaseContext';

export const ProfilePage: React.FC = () => {
  const { profile, updateProfile } = usePayChase();

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [businessName, setBusinessName] = useState(profile?.businessName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [businessAddress, setBusinessAddress] = useState(profile?.businessAddress || '');
  const [bankDetails, setBankDetails] = useState(profile?.bankDetails || '');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setBusinessName(profile.businessName);
      setPhone(profile.phone);
      setBusinessAddress(profile.businessAddress);
      setBankDetails(profile.bankDetails);
    }
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    if (!profile) return;

    setSaving(true);
    try {
      const res = await updateProfile({
        fullName,
        businessName,
        phone,
        businessAddress,
        bankDetails,
        defaultCurrency: profile.defaultCurrency,
        defaultPaymentTermsDays: profile.defaultPaymentTermsDays,
        invoicePrefix: profile.invoicePrefix,
        defaultCountryCode: profile.defaultCountryCode,
      });

      if (!res.ok) {
        setError(res.error || 'Could not update profile.');
      } else {
        setSavedNotice(true);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1E3B]">
          Business &amp; User Profile
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Your business name and payment details automatically appear in reminder messages and invoice views.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
      >
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}
        {savedNotice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>Profile changes saved.</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-fullname" className="block text-xs font-medium text-slate-700 mb-1.5">
              Full name <span className="text-red-500">*</span>
            </label>
            <input
              id="prof-fullname"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="prof-email" className="block text-xs font-medium text-slate-700 mb-1.5">
              Account email
            </label>
            <input
              id="prof-email"
              type="email"
              disabled
              value={profile?.email || ''}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 text-slate-500 cursor-not-allowed"
            />
          </div>

          <div>
            <label htmlFor="prof-business" className="block text-xs font-medium text-slate-700 mb-1.5">
              Business or studio name
            </label>
            <input
              id="prof-business"
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. Adebayo Digital Studio"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="prof-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
              Business phone / WhatsApp
            </label>
            <input
              id="prof-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+234 803 000 0000"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prof-address" className="block text-xs font-medium text-slate-700 mb-1.5">
            Business address
          </label>
          <input
            id="prof-address"
            type="text"
            value={businessAddress}
            onChange={(e) => setBusinessAddress(e.target.value)}
            placeholder="Street, City, Country"
            className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div>
          <label htmlFor="prof-bank" className="block text-xs font-medium text-slate-700 mb-1.5">
            Payment &amp; bank transfer instructions
          </label>
          <textarea
            id="prof-bank"
            rows={3}
            value={bankDetails}
            onChange={(e) => setBankDetails(e.target.value)}
            placeholder="Bank name, account number, account name, or Wise/Paystack link"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <p className="text-xs text-slate-500 mt-1">
            Included automatically at the bottom of generated payment reminders.
          </p>
        </div>

        <div className="pt-3 border-t border-slate-100 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 py-2.5 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save profile'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
