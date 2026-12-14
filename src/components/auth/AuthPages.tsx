import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  User,
} from 'lucide-react';
import { usePayChase } from '../../context/PayChaseContext';
import { supabaseSchemaSql } from '../../lib/supabase';
import { AuthScreen, CurrencyCode } from '../../types/paychase';

export const AuthPages: React.FC = () => {
  const {
    login,
    register,
    requestPasswordReset,
    verifyRecoveryCode,
    enterDemoAs,
    isSupabaseMode,
    isSupabaseConfigured,
    platformSettings,
    schemaMissing,
    retrySupabaseConnection,
    authError,
    clearAuthError,
  } = usePayChase();

  const [screen, setScreen] = useState<AuthScreen>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>('NGN');
  const [showPassword, setShowPassword] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(supabaseSchemaSql);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 3000);
    } catch {
      setLocalError('Clipboard permission denied. You can copy the SQL from /supabase/schema.sql.');
    }
  };

  const switchScreen = (next: AuthScreen) => {
    setScreen(next);
    setLocalError(null);
    setInfoMessage(null);
    clearAuthError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMessage(null);
    clearAuthError();

    if (!email.trim() || !email.includes('@')) {
      setLocalError('Please enter a valid email address.');
      return;
    }

    if (screen === 'forgot') {
      setSubmitting(true);
      try {
        const res = await requestPasswordReset(email);
        if (!res.ok) {
          setLocalError(res.error || 'Could not send reset email.');
        } else if (res.message) {
          setInfoMessage(res.message);
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    if (screen === 'register' && !fullName.trim()) {
      setLocalError('Please enter your full name.');
      return;
    }

    setSubmitting(true);
    try {
      if (screen === 'login') {
        const res = await login(email, password);
        if (!res.ok) {
          setLocalError(res.error || 'Sign in failed.');
        }
      } else {
        const res = await register({
          email,
          password,
          fullName,
          businessName,
          defaultCurrency,
        });
        if (!res.ok) {
          setLocalError(res.error || 'Registration failed.');
        } else if (res.message) {
          setInfoMessage(res.message);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activeError = localError || authError;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="bg-[#0B1E3B] text-white lg:w-[46%] xl:w-[44%] px-6 py-8 sm:px-10 lg:px-12 lg:py-12 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center font-display font-bold text-white text-lg tracking-tight">
              P
            </div>
            <span className="font-display text-xl font-bold tracking-tight">
              {platformSettings.brandName}
            </span>
          </div>

          <div className="mt-10 lg:mt-16 max-w-md">
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight leading-tight text-balance">
              {platformSettings.brandTagline}
            </h1>
            <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed">
              Built for small business owners, freelancers, and vendors across Nigeria and beyond.
              Track unpaid invoices, record partial payments, and follow up professionally.
            </p>

            <div className="mt-8 space-y-3 text-sm text-slate-200">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span>Multi-currency invoicing in NGN, USD, GBP, and EUR</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span>Automatic outstanding balances and partial payment ledgers</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span>Polite WhatsApp and copy-ready payment reminder templates</span>
              </div>
            </div>
          </div>
        </div>

        <p className="mt-10 text-xs text-slate-400">
          {isSupabaseMode
            ? 'Connected to Supabase authentication & Row Level Security.'
            : 'Demo preview available · Production roles are enforced in PostgreSQL.'}
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex-1 flex items-center justify-center px-5 py-8 sm:px-8 lg:px-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => switchScreen('login')}
              className={`min-h-[40px] text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                screen === 'login'
                  ? 'bg-white text-[#0B1E3B] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => switchScreen('register')}
              className={`min-h-[40px] text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                screen === 'register'
                  ? 'bg-white text-[#0B1E3B] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create account
            </button>
          </div>

          <h2 className="font-display text-xl font-bold text-[#0B1E3B]">
            {screen === 'login'
              ? 'Sign in to PayChase'
              : screen === 'register'
                ? 'Create your PayChase account'
                : 'Reset your password'}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {screen === 'login'
              ? 'Access your invoices, customers, and payment reports.'
              : screen === 'register'
                ? 'New sign-ups receive a private CUSTOMER workspace.'
                : 'Enter your account email and we will send you a password reset link.'}
          </p>

          {activeError && (
            <div
              role="alert"
              className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700 space-y-2.5"
            >
              <p>{activeError}</p>
              {schemaMissing && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCopySql}
                    className="min-h-[36px] px-3 py-1.5 bg-white border border-red-300 text-red-800 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 hover:bg-red-100/50"
                  >
                    {copiedSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSql ? 'SQL Copied!' : 'Copy SQL Schema'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={retrySupabaseConnection}
                    className="min-h-[36px] px-3 py-1.5 bg-[#0B1E3B] text-white text-xs font-semibold rounded-md inline-flex items-center gap-1.5 hover:bg-[#132E57]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retry Connection</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-800"
            >
              {infoMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {screen === 'register' && (
              <>
                <div>
                  <label htmlFor="auth-fullname" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Full name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-fullname"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Tunde Adebayo"
                      className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-business" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Business or brand name
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-business"
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g. Adebayo Digital Studio"
                      className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-currency" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Primary reporting currency
                  </label>
                  <select
                    id="auth-currency"
                    value={defaultCurrency}
                    onChange={(e) => setDefaultCurrency(e.target.value as CurrencyCode)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  >
                    <option value="NGN">NGN (₦) — Nigerian Naira</option>
                    <option value="USD">USD ($) — US Dollar</option>
                    <option value="GBP">GBP (£) — British Pound</option>
                    <option value="EUR">EUR (€) — Euro</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                Email address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
            </div>

            {screen !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700">
                    Password
                  </label>
                  {screen === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchScreen('forgot')}
                      className="text-xs font-semibold text-blue-700 hover:text-blue-800 hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full min-h-[44px] pl-9 pr-11 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] px-4 py-2.5 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span>
                {submitting
                  ? screen === 'login'
                    ? 'Signing in...'
                    : screen === 'register'
                      ? 'Creating account...'
                      : 'Sending reset link...'
                  : screen === 'login'
                    ? 'Sign in'
                    : screen === 'register'
                      ? 'Create account'
                      : 'Send reset link'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {screen === 'forgot' && (
              <div className="space-y-3 pt-1">
                <div className="pt-3 border-t border-slate-200 space-y-2.5">
                  <label htmlFor="auth-recovery-code" className="block text-xs font-medium text-slate-700">
                    Have a recovery code from your email?
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="auth-recovery-code"
                      type="text"
                      inputMode="numeric"
                      value={recoveryCode}
                      onChange={(e) => setRecoveryCode(e.target.value)}
                      placeholder="Enter code (e.g. 123456)"
                      className="flex-1 min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                    />
                    <button
                      type="button"
                      disabled={verifyingCode || !recoveryCode.trim()}
                      onClick={async () => {
                        setLocalError(null);
                        setInfoMessage(null);
                        setVerifyingCode(true);
                        try {
                          const res = await verifyRecoveryCode(email, recoveryCode);
                          if (!res.ok) {
                            setLocalError(res.error || 'Invalid or expired recovery code.');
                          }
                        } finally {
                          setVerifyingCode(false);
                        }
                      }}
                      className="min-h-[42px] px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50 whitespace-nowrap"
                    >
                      {verifyingCode ? 'Verifying...' : 'Verify code'}
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => switchScreen('login')}
                  className="w-full min-h-[40px] px-3 py-2 text-xs font-semibold text-slate-600 hover:text-[#0B1E3B] inline-flex items-center justify-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to sign in</span>
                </button>
              </div>
            )}
          </form>

          {/* Clearly Labelled Demo Preview Mode */}
          {(!isSupabaseConfigured || schemaMissing) && (
            <div className="mt-6 pt-5 border-t border-slate-200 space-y-2.5">
              <p className="text-[11px] font-semibold text-slate-500 text-center">
                Local Demo Preview (Simulated Roles — Not Production Security)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => enterDemoAs('CUSTOMER')}
                  className="min-h-[42px] px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-semibold rounded-lg transition-colors"
                >
                  Demo Customer
                </button>
                <button
                  type="button"
                  onClick={() => enterDemoAs('OWNER')}
                  className="min-h-[42px] px-3 py-2 bg-slate-100 hover:bg-slate-200 text-[#0B1E3B] border border-slate-300 text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <Crown className="w-3.5 h-3.5 text-blue-700" />
                  <span>Demo Founder (/admin)</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const ResetPasswordScreen: React.FC = () => {
  const { updatePassword, cancelPasswordRecovery, platformSettings, profile } = usePayChase();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please enter the same password twice.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await updatePassword(newPassword);
      if (!res.ok) {
        setError(res.error || 'Could not update password. Your reset link may have expired.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-5 py-8">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#0B1E3B] text-white flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-[#0B1E3B]">
              Set a new password
            </h1>
            <p className="text-xs text-slate-500">
              {platformSettings.brandName} account recovery
              {profile?.email ? ` · ${profile.email}` : ''}
            </p>
          </div>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reset-new-pw" className="block text-xs font-medium text-slate-700 mb-1.5">
              New password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reset-new-pw"
                type={showPasswords ? 'text' : 'password'}
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full min-h-[44px] pl-9 pr-11 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
              <button
                type="button"
                onClick={() => setShowPasswords((prev) => !prev)}
                aria-label={showPasswords ? 'Hide password' : 'Show password'}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="reset-confirm-pw" className="block text-xs font-medium text-slate-700 mb-1.5">
              Confirm new password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reset-confirm-pw"
                type={showPasswords ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] px-4 py-2.5 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <span>{submitting ? 'Saving password...' : 'Save new password'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => cancelPasswordRecovery()}
            className="w-full min-h-[40px] px-3 py-2 text-xs font-semibold text-slate-600 hover:text-[#0B1E3B]"
          >
            Cancel and sign out
          </button>
        </form>
      </div>
    </div>
  );
};
