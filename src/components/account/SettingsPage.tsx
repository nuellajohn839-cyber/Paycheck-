import React, { useEffect, useState } from 'react';
import { Check, Copy, Database, KeyRound, LogOut, RotateCcw, Save } from 'lucide-react';
import { usePayChase } from '../../context/PayChaseContext';
import { configuredSupabaseUrl, supabaseSchemaSql } from '../../lib/supabase';
import { CurrencyCode } from '../../types/paychase';
import { ConfirmDialog } from '../ui/ConfirmDialog';

export const SettingsPage: React.FC = () => {
  const {
    profile,
    isDemoMode,
    isSupabaseMode,
    updateProfile,
    updatePassword,
    resetDemoData,
    logout,
  } = usePayChase();

  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>(
    profile?.defaultCurrency || 'NGN'
  );
  const [defaultPaymentTermsDays, setDefaultPaymentTermsDays] = useState<number>(
    profile?.defaultPaymentTermsDays ?? 14
  );
  const [invoicePrefix, setInvoicePrefix] = useState(profile?.invoicePrefix || 'INV');
  const [defaultCountryCode, setDefaultCountryCode] = useState(
    profile?.defaultCountryCode || '+234'
  );

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwSaved, setPwSaved] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDefaultCurrency(profile.defaultCurrency);
      setDefaultPaymentTermsDays(profile.defaultPaymentTermsDays);
      setInvoicePrefix(profile.invoicePrefix);
      setDefaultCountryCode(profile.defaultCountryCode);
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setError(null);
    setSavedNotice(false);

    if (defaultPaymentTermsDays < 0 || defaultPaymentTermsDays > 365) {
      setError('Default payment terms must be between 0 and 365 days.');
      return;
    }

    setSaving(true);
    try {
      const res = await updateProfile({
        fullName: profile.fullName,
        businessName: profile.businessName,
        phone: profile.phone,
        businessAddress: profile.businessAddress,
        bankDetails: profile.bankDetails,
        defaultCurrency,
        defaultPaymentTermsDays,
        invoicePrefix,
        defaultCountryCode,
      });
      if (!res.ok) {
        setError(res.error || 'Could not update settings.');
      } else {
        setSavedNotice(true);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(supabaseSchemaSql);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      setError('Clipboard access was denied by the browser.');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSaved(false);

    if (newPassword.length < 6) {
      setPwError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.');
      return;
    }

    setPwSaving(true);
    try {
      const res = await updatePassword(newPassword);
      if (!res.ok) {
        setPwError(res.error || 'Could not update password.');
      } else {
        setPwSaved(true);
        setNewPassword('');
        setConfirmPassword('');
      }
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1E3B]">
          Workspace Settings
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Configure invoicing defaults, reporting currency, WhatsApp formatting, and Supabase connectivity.
        </p>
      </div>

      {/* Billing & Invoice Defaults */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
      >
        <h3 className="font-display text-base font-semibold text-[#0B1E3B]">
          Invoicing &amp; Regional Defaults
        </h3>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}
        {savedNotice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>Settings saved.</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-currency" className="block text-xs font-medium text-slate-700 mb-1.5">
              Default &amp; reporting currency
            </label>
            <select
              id="set-currency"
              value={defaultCurrency}
              onChange={(e) => setDefaultCurrency(e.target.value as CurrencyCode)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="NGN">NGN (₦) — Nigerian Naira</option>
              <option value="USD">USD ($) — US Dollar</option>
              <option value="GBP">GBP (£) — British Pound</option>
              <option value="EUR">EUR (€) — Euro</option>
            </select>
          </div>

          <div>
            <label htmlFor="set-terms" className="block text-xs font-medium text-slate-700 mb-1.5">
              Default payment terms (days)
            </label>
            <input
              id="set-terms"
              type="number"
              min={0}
              max={365}
              value={defaultPaymentTermsDays}
              onChange={(e) => setDefaultPaymentTermsDays(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="set-prefix" className="block text-xs font-medium text-slate-700 mb-1.5">
              Invoice number prefix
            </label>
            <input
              id="set-prefix"
              type="text"
              maxLength={10}
              value={invoicePrefix}
              onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())}
              placeholder="INV"
              className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="set-cc" className="block text-xs font-medium text-slate-700 mb-1.5">
              Default WhatsApp country code
            </label>
            <input
              id="set-cc"
              type="text"
              value={defaultCountryCode}
              onChange={(e) => setDefaultCountryCode(e.target.value)}
              placeholder="+234"
              className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Used when a customer phone number starts with 0 (e.g., 0803 → 234803).
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 py-2.5 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save settings'}</span>
          </button>
        </div>
      </form>

      {/* Supabase Connection Status */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-slate-100 text-[#0B1E3B] flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-[#0B1E3B]">
                Supabase Database &amp; Auth
              </h3>
              <p className="text-sm text-slate-500 mt-0.5">
                {isSupabaseMode
                  ? `Connected to ${configuredSupabaseUrl}. All records are scoped to your authenticated user ID via Row Level Security.`
                  : configuredSupabaseUrl
                    ? `Supabase project (${configuredSupabaseUrl}) is configured. Log out of Demo Mode to sign in or register with Supabase.`
                    : 'Running in Local Demo Mode because Supabase environment variables are not configured.'}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-700 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600 font-medium">
              Database Schema &amp; Row Level Security SQL (/supabase/schema.sql)
            </span>
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex items-center gap-1.5 text-blue-700 hover:underline font-semibold whitespace-nowrap"
            >
              {copiedSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedSql ? 'SQL Copied!' : 'Copy Full SQL Schema'}</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Paste and run this SQL once in your Supabase SQL Editor to create the profiles, customers, invoices, payments, and reminder_logs tables with user-isolated RLS policies.
          </p>
        </div>
      </div>

      {/* Account Password */}
      <form
        onSubmit={handlePasswordChange}
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-[#0B1E3B] flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-[#0B1E3B]">
              Update Password
            </h3>
            <p className="text-sm text-slate-500 mt-0.5">
              Change the password for your signed-in account.
            </p>
          </div>
        </div>

        {pwError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {pwError}
          </div>
        )}
        {pwSaved && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>Password updated.</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-new-pw" className="block text-xs font-medium text-slate-700 mb-1.5">
              New password
            </label>
            <input
              id="set-new-pw"
              type="password"
              minLength={6}
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label htmlFor="set-confirm-pw" className="block text-xs font-medium text-slate-700 mb-1.5">
              Confirm new password
            </label>
            <input
              id="set-confirm-pw"
              type="password"
              minLength={6}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex justify-end">
          <button
            type="submit"
            disabled={pwSaving}
            className="min-h-[44px] px-5 py-2.5 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 disabled:opacity-60"
          >
            <KeyRound className="w-4 h-4" />
            <span>{pwSaving ? 'Updating...' : 'Update password'}</span>
          </button>
        </div>
      </form>

      {/* Account & Demo Data Actions */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-semibold text-[#0B1E3B]">
            Session &amp; Workspace Data
          </h3>
          <p className="text-sm text-slate-500 mt-0.5">
            {isDemoMode
              ? 'Restore the initial Nigerian & international sample records or sign out to test login & registration.'
              : 'Sign out of your active Supabase session on this device.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isDemoMode && (
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="min-h-[44px] px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg inline-flex items-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Demo Data</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => logout()}
            className="min-h-[44px] px-4 py-2 border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-sm font-semibold rounded-lg inline-flex items-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Log out</span>
          </button>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          resetDemoData();
          setConfirmResetOpen(false);
        }}
        title="Reset demo workspace?"
        message="This will replace your current local customers, invoices, and payment entries with the original sample dataset."
        confirmLabel="Reset sample data"
        tone="primary"
      />
    </div>
  );
};
