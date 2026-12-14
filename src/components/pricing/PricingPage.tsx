import React, { useState } from 'react';
import { Check, CheckCircle2, Copy, ExternalLink, Info } from 'lucide-react';
import { usePayChase } from '../../context/PayChaseContext';
import { PlanTier } from '../../types/paychase';
import { formatCurrency, formatDateDisplay } from '../../utils/formatters';
import { Modal } from '../ui/Modal';

function getSafeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

interface PlanDefinition {
  id: PlanTier;
  name: string;
  audience: string;
  ngnAmount: number;
  usdEquivalent: string;
  limits: string[];
  highlighted?: boolean;
}

export const PricingPage: React.FC = () => {
  const {
    profile,
    platformSettings,
    userSubscriptionPayments,
    submitSubscriptionPaymentClaim,
  } = usePayChase();

  const [upgradeModalPlan, setUpgradeModalPlan] = useState<PlanDefinition | null>(null);
  const [provider, setProvider] = useState('Bank Transfer');
  const [paymentReference, setPaymentReference] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [claimSuccess, setClaimSuccess] = useState<string | null>(null);
  const [copiedInstructions, setCopiedInstructions] = useState(false);

  const plans: PlanDefinition[] = [
    {
      id: 'free',
      name: 'Free',
      audience: 'For solo freelancers getting started',
      ngnAmount: 0,
      usdEquivalent: '$0.00 / month',
      limits: [
        'Up to 10 customers',
        'Up to 15 invoices per month',
        'Basic payment status tracking',
        'WhatsApp & copy-ready reminder drafts',
      ],
    },
    {
      id: 'starter',
      name: 'Starter',
      audience: 'For active vendors & small studios',
      ngnAmount: platformSettings.starterPlanNgn,
      usdEquivalent: '≈ $1.50 USD / month',
      highlighted: true,
      limits: [
        'Unlimited customer records',
        'Up to 100 invoices per month',
        'Partial payments & automatic balance ledger',
        'Monthly collections report & CSV export',
      ],
    },
    {
      id: 'pro',
      name: 'Pro',
      audience: 'For growing businesses & international billing',
      ngnAmount: platformSettings.proPlanNgn,
      usdEquivalent: '≈ $3.00 USD / month',
      limits: [
        'Unlimited customers & invoices',
        'Multi-currency reporting (NGN, USD, GBP, EUR)',
        'Custom bank details in every reminder template',
        'Confirmed reminder audit history & full exports',
      ],
    },
  ];

  const currentPlan = profile?.subscriptionPlan || 'free';
  const currentStatus = profile?.subscriptionStatus || 'free_tier';
  const hasPendingClaim = userSubscriptionPayments.some((p) => p.status === 'pending');

  const getPlanPaystackUrl = (planId: PlanTier): string => {
    if (planId === 'starter') return getSafeExternalUrl(platformSettings.starterPaystackUrl);
    if (planId === 'pro') return getSafeExternalUrl(platformSettings.proPaystackUrl);
    return '';
  };

  const handleOpenUpgrade = (plan: PlanDefinition) => {
    setError(null);
    setClaimSuccess(null);
    setCopiedInstructions(false);
    setPaymentReference('');
    setNotes('');
    setProvider(getPlanPaystackUrl(plan.id) ? 'Paystack' : 'Bank Transfer');
    setUpgradeModalPlan(plan);
  };

  const handleCopyInstructions = async () => {
    if (!platformSettings.paymentInstructions) return;
    try {
      await navigator.clipboard.writeText(platformSettings.paymentInstructions);
      setCopiedInstructions(true);
      setTimeout(() => setCopiedInstructions(false), 2500);
    } catch {
      setError('Clipboard access was denied by the browser.');
    }
  };

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upgradeModalPlan) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await submitSubscriptionPaymentClaim({
        plan: upgradeModalPlan.id,
        provider,
        paymentReference,
        notes,
      });
      if (!res.ok) {
        setError(res.error || 'Could not submit payment reference.');
      } else {
        setClaimSuccess(
          `Payment reference submitted for ${upgradeModalPlan.name}. Status stays Pending Verification until confirmed by the administrator.`
        );
        setUpgradeModalPlan(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1E3B]">
          Subscription &amp; Plans
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Simple Naira and international USD pricing built for freelancers, vendors, and growing teams.
        </p>
      </div>

      {/* Current Subscription Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div>
          <p className="text-xs text-slate-500">Current Plan</p>
          <p className="font-display text-lg font-bold capitalize text-[#0B1E3B] mt-0.5">
            {currentPlan}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Subscription Status</p>
          <p className="text-sm font-semibold capitalize text-blue-700 mt-1">
            {hasPendingClaim && currentStatus !== 'active'
              ? 'Pending Verification'
              : currentStatus.replace('_', ' ')}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Cycle Start</p>
          <p className="font-mono text-sm text-[#0B1E3B] mt-1">
            {profile?.billingCycleStart ? formatDateDisplay(profile.billingCycleStart) : '—'}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Next Billing / End Date</p>
          <p className="font-mono text-sm text-[#0B1E3B] mt-1">
            {profile?.billingCycleEnd ? formatDateDisplay(profile.billingCycleEnd) : '—'}
          </p>
        </div>
      </div>

      {/* Honest Verification Notice */}
      <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex items-start gap-3 text-xs sm:text-sm text-slate-700">
        <Info className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-[#0B1E3B]">Verified payment activation</p>
          <p className="mt-0.5">
            Submitting an upgrade reference records a pending verification request. Plans are only marked Active after verified payment confirmation.
          </p>
        </div>
      </div>

      {claimSuccess && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{claimSuccess}</span>
        </div>
      )}

      {/* 3-Column Pricing Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {plans.map((plan) => {
          const isCurrent = currentPlan === plan.id && (plan.id === 'free' || currentStatus === 'active');
          return (
            <div
              key={plan.id}
              className={`bg-white rounded-xl p-6 flex flex-col justify-between border ${
                plan.highlighted
                  ? 'border-blue-600 ring-1 ring-blue-600/20'
                  : 'border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-[#0B1E3B]">{plan.name}</h3>
                  {isCurrent && (
                    <span className="text-xs font-semibold text-blue-700">Current plan</span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-1">{plan.audience}</p>

                <div className="mt-5 pb-5 border-b border-slate-200">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display text-3xl font-bold tabular-nums text-[#0B1E3B]">
                      {formatCurrency(plan.ngnAmount, 'NGN')}
                    </span>
                    <span className="text-xs text-slate-500">/ month</span>
                  </div>
                  <p className="text-xs font-mono text-slate-500 mt-1">{plan.usdEquivalent}</p>
                </div>

                <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                  {plan.limits.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {plan.id === 'free' ? (
                <div className="mt-6 w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-lg bg-slate-100 text-slate-600 text-center">
                  {isCurrent ? 'Active Free Tier' : 'Included Base Tier'}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isCurrent}
                  onClick={() => handleOpenUpgrade(plan)}
                  className={`mt-6 w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-lg transition-colors ${
                    isCurrent
                      ? 'bg-slate-100 text-[#0B1E3B] border border-slate-300 cursor-default'
                      : plan.highlighted
                        ? 'bg-[#0B1E3B] hover:bg-[#132E57] text-white'
                        : 'bg-white hover:bg-slate-50 text-[#0B1E3B] border border-slate-300'
                  }`}
                >
                  {isCurrent ? 'Current Active Plan' : `Request ${plan.name} Activation`}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Subscription Payment History */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="font-display text-base font-bold text-[#0B1E3B]">
            Subscription Payment History ({userSubscriptionPayments.length})
          </h3>
        </div>
        {userSubscriptionPayments.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            No subscription payment records yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Plan</th>
                  <th className="py-3 px-4">Reference &amp; Provider</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {userSubscriptionPayments.map((pay) => (
                  <tr key={pay.id}>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">
                      {formatDateDisplay(pay.createdAt.slice(0, 10))}
                    </td>
                    <td className="py-3 px-4 capitalize font-semibold text-[#0B1E3B]">
                      {pay.plan}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className="font-mono font-semibold text-slate-800">
                        {pay.paymentReference}
                      </span>
                      <span className="text-slate-500 ml-1.5">· {pay.provider}</span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0B1E3B]">
                      {formatCurrency(pay.amount, pay.currency)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      <span
                        className={
                          pay.status === 'verified'
                            ? 'text-emerald-700'
                            : pay.status === 'rejected'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }
                      >
                        {pay.status === 'verified'
                          ? 'Verified'
                          : pay.status === 'rejected'
                            ? 'Rejected'
                            : 'Pending Verification'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        isOpen={Boolean(upgradeModalPlan)}
        onClose={() => setUpgradeModalPlan(null)}
        title={`Pay & Verify · ${upgradeModalPlan?.name || ''} Plan`}
        subtitle={
          upgradeModalPlan
            ? `${formatCurrency(upgradeModalPlan.ngnAmount, 'NGN')}/month (${upgradeModalPlan.usdEquivalent})`
            : ''
        }
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSubmitClaim} className="space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {upgradeModalPlan && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
              <p className="text-xs font-semibold text-[#0B1E3B]">
                Step 1: Complete payment ({formatCurrency(upgradeModalPlan.ngnAmount, 'NGN')})
              </p>

              {getPlanPaystackUrl(upgradeModalPlan.id) && (
                <a
                  href={getPlanPaystackUrl(upgradeModalPlan.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[42px] px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Pay {formatCurrency(upgradeModalPlan.ngnAmount, 'NGN')} with Paystack</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}

              {platformSettings.paymentInstructions && (
                <div className="bg-white border border-slate-200 rounded-md p-2.5 text-xs text-slate-700 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#0B1E3B]">Bank / Transfer Details</span>
                    <button
                      type="button"
                      onClick={handleCopyInstructions}
                      className="inline-flex items-center gap-1 text-blue-700 hover:underline font-semibold"
                    >
                      {copiedInstructions ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedInstructions ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="whitespace-pre-line leading-relaxed">
                    {platformSettings.paymentInstructions}
                  </p>
                </div>
              )}

              {!getPlanPaystackUrl(upgradeModalPlan.id) && !platformSettings.paymentInstructions && (
                <p className="text-xs text-slate-600 leading-relaxed">
                  Online payment links are not published yet. Please contact{' '}
                  <span className="font-semibold text-[#0B1E3B]">
                    {platformSettings.supportEmail}
                  </span>{' '}
                  or send a message in <strong>Support</strong> for payment instructions, then enter your receipt reference below.
                </p>
              )}
            </div>
          )}

          <p className="text-xs text-slate-600 leading-relaxed">
            <strong>Step 2:</strong> Enter your payment reference below. Your upgrade stays{' '}
            <strong>Pending Verification</strong> until confirmed by the PayChase administrator.
          </p>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Payment method / provider
            </label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Paystack">Paystack</option>
              <option value="Flutterwave">Flutterwave</option>
              <option value="Wise / Wire">Wise / Wire</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Transaction reference / receipt ID <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              placeholder="e.g. GTB-TRF-992014"
              className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Notes (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Sender account name or transfer date"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setUpgradeModalPlan(null)}
              className="min-h-[42px] px-4 py-2 text-sm border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[42px] px-5 py-2 text-sm font-semibold bg-[#0B1E3B] text-white rounded-lg disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Reference'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
