import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageSquare,
} from 'lucide-react';
import { usePayChase } from '../../context/PayChaseContext';
import { ReminderTemplateType } from '../../types/paychase';
import {
  buildWhatsAppUrl,
  computeOutstanding,
  daysDifference,
  formatCurrency,
  formatDateDisplay,
  generateReminderMessage,
  getEffectiveInvoiceStatus,
  sanitizeWhatsAppPhone,
  todayISO,
} from '../../utils/formatters';
import { StatusText } from '../ui/StatusText';

interface RemindersPageProps {
  initialInvoiceId?: string | null;
}

export const RemindersPage: React.FC<RemindersPageProps> = ({ initialInvoiceId }) => {
  const { invoices, customers, profile, reminderLogs, logConfirmedReminder } = usePayChase();

  const today = todayISO();

  const openInvoices = useMemo(() => {
    return invoices
      .filter((inv) => computeOutstanding(inv) > 0.009)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [invoices]);

  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>(
    initialInvoiceId || openInvoices[0]?.id || ''
  );

  useEffect(() => {
    if (initialInvoiceId && openInvoices.some((inv) => inv.id === initialInvoiceId)) {
      setSelectedInvoiceId(initialInvoiceId);
    } else if (!openInvoices.some((inv) => inv.id === selectedInvoiceId)) {
      setSelectedInvoiceId(openInvoices[0]?.id || '');
    }
  }, [initialInvoiceId, openInvoices, selectedInvoiceId]);

  const selectedInvoice = useMemo(
    () => openInvoices.find((inv) => inv.id === selectedInvoiceId) || null,
    [openInvoices, selectedInvoiceId]
  );

  const selectedCustomer = useMemo(
    () =>
      selectedInvoice
        ? customers.find((c) => c.id === selectedInvoice.customerId) || null
        : null,
    [customers, selectedInvoice]
  );

  const suggestedTemplate = useMemo<ReminderTemplateType>(() => {
    if (!selectedInvoice) return 'upcoming';
    const delta = daysDifference(today, selectedInvoice.dueDate);
    if (delta < 0) return 'overdue';
    if (delta === 0) return 'due';
    return 'upcoming';
  }, [selectedInvoice, today]);

  const [templateType, setTemplateType] = useState<ReminderTemplateType>(suggestedTemplate);
  const [messageText, setMessageText] = useState('');
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [clipboardError, setClipboardError] = useState<string | null>(null);
  const [openedChannel, setOpenedChannel] = useState<'whatsapp' | 'copied_text' | null>(null);
  const [loggingSent, setLoggingSent] = useState(false);
  const [loggedConfirmation, setLoggedConfirmation] = useState(false);

  useEffect(() => {
    setTemplateType(suggestedTemplate);
  }, [suggestedTemplate, selectedInvoiceId]);

  useEffect(() => {
    if (!selectedInvoice || !selectedCustomer) {
      setMessageText('');
      return;
    }
    const generated = generateReminderMessage({
      templateType,
      customer: selectedCustomer,
      invoice: selectedInvoice,
      senderBusinessName: profile?.businessName || profile?.fullName || 'PayChase Business',
      bankDetails: profile?.bankDetails,
    });
    setMessageText(generated);
    setOpenedChannel(null);
    setLoggedConfirmation(false);
    setCopiedNotice(false);
    setClipboardError(null);
  }, [
    profile?.bankDetails,
    profile?.businessName,
    profile?.fullName,
    selectedCustomer,
    selectedInvoice,
    templateType,
  ]);

  const whatsappDigits = selectedCustomer
    ? sanitizeWhatsAppPhone(selectedCustomer.phone, profile?.defaultCountryCode || '+234')
    : '';
  const whatsappUrl = whatsappDigits ? buildWhatsAppUrl(whatsappDigits, messageText) : '';

  const handleCopyMessage = async () => {
    setClipboardError(null);
    try {
      await navigator.clipboard.writeText(messageText);
      setCopiedNotice(true);
      setOpenedChannel('copied_text');
      setLoggedConfirmation(false);
      setTimeout(() => setCopiedNotice(false), 3000);
    } catch {
      setClipboardError('Unable to access clipboard automatically. Please select and copy the text manually.');
    }
  };

  const handleConfirmSent = async () => {
    if (!selectedInvoice || !selectedCustomer || !openedChannel) return;
    setLoggingSent(true);
    try {
      const res = await logConfirmedReminder({
        invoiceId: selectedInvoice.id,
        customerId: selectedCustomer.id,
        channel: openedChannel,
        templateType,
        messagePreview: messageText.slice(0, 140),
      });
      if (res.ok) {
        setLoggedConfirmation(true);
        setOpenedChannel(null);
      }
    } finally {
      setLoggingSent(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1E3B]">
          Payment Reminders
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Prepare polite payment reminders for upcoming, due, and overdue invoices via WhatsApp or copy-ready text.
        </p>
      </div>

      {openInvoices.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="font-display text-base font-bold text-[#0B1E3B] mt-4">
            No unpaid invoices need reminders
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto mt-1">
            All existing invoices are settled. When an unpaid or partially paid invoice is created, you can prepare reminders here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Invoice Selector List */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50/70">
              <h3 className="font-display text-sm font-bold text-[#0B1E3B]">
                Open Invoices ({openInvoices.length})
              </h3>
            </div>
            <div className="divide-y divide-slate-200 max-h-[460px] overflow-y-auto">
              {openInvoices.map((inv) => {
                const cust = customers.find((c) => c.id === inv.customerId);
                const status = getEffectiveInvoiceStatus(inv, today);
                const outstanding = computeOutstanding(inv);
                const active = inv.id === selectedInvoiceId;

                return (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => setSelectedInvoiceId(inv.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors flex items-start justify-between gap-3 ${
                      active ? 'bg-blue-50/90' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-[#0B1E3B]">
                          {inv.invoiceNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Due {formatDateDisplay(inv.dueDate)}</span>
                      </div>
                      <p className="font-semibold text-sm text-slate-900 truncate mt-0.5">
                        {cust?.name || 'Customer'}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{inv.description}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm font-bold tabular-nums text-[#0B1E3B]">
                        {formatCurrency(outstanding, inv.currency)}
                      </p>
                      <div className="mt-0.5">
                        <StatusText status={status} />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Reminder Composer */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            {selectedInvoice && selectedCustomer && (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-slate-200">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0B1E3B]">
                      Reminder for {selectedCustomer.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {selectedInvoice.invoiceNumber} · Balance{' '}
                      <span className="font-mono font-semibold text-[#0B1E3B]">
                        {formatCurrency(computeOutstanding(selectedInvoice), selectedInvoice.currency)}
                      </span>{' '}
                      · Due {formatDateDisplay(selectedInvoice.dueDate)}
                    </p>
                  </div>
                  <StatusText status={getEffectiveInvoiceStatus(selectedInvoice, today)} />
                </div>

                {/* Template Selector */}
                <div>
                  <p className="text-xs font-medium text-slate-700 mb-2">Reminder tone &amp; template</p>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                    {(
                      [
                        { id: 'upcoming', label: 'Upcoming' },
                        { id: 'due', label: 'Due Today' },
                        { id: 'overdue', label: 'Overdue' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTemplateType(t.id)}
                        className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                          templateType === t.id
                            ? 'bg-white text-[#0B1E3B] shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Editable Message */}
                <div>
                  <label htmlFor="rem-message" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Message preview (editable before sending)
                  </label>
                  <textarea
                    id="rem-message"
                    rows={8}
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm leading-relaxed border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                {/* Warnings & Feedback */}
                {!whatsappDigits && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      No phone number is saved for {selectedCustomer.name}. Add their phone number in Customers to enable direct WhatsApp reminders, or copy the message below.
                    </span>
                  </div>
                )}

                {clipboardError && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    {clipboardError}
                  </div>
                )}

                {copiedNotice && (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Message copied to clipboard. Paste it into your email or messaging app to send.</span>
                  </div>
                )}

                {loggedConfirmation && (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Reminder logged in your confirmed reminder history.</span>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    disabled={!messageText.trim()}
                    className="min-h-[44px] px-4 py-2.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold rounded-lg inline-flex items-center gap-2 transition-colors disabled:opacity-50"
                  >
                    <Copy className="w-4 h-4" />
                    <span>{copiedNotice ? 'Copied!' : 'Copy Message'}</span>
                  </button>

                  {whatsappUrl ? (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        setOpenedChannel('whatsapp');
                        setLoggedConfirmation(false);
                      }}
                      className="min-h-[44px] px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 transition-colors"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>Open in WhatsApp</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="min-h-[44px] px-5 py-2.5 bg-slate-200 text-slate-500 text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-not-allowed"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>WhatsApp Unavailable</span>
                    </button>
                  )}
                </div>

                {/* Honest Send Confirmation Bar (Never claims sent automatically) */}
                {openedChannel && !loggedConfirmation && (
                  <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-slate-700">
                      {openedChannel === 'whatsapp'
                        ? 'WhatsApp draft opened in a new tab. Confirm once you have actually sent the message:'
                        : 'Message copied. Once you send it to your client, confirm to record it:'}
                    </p>
                    <button
                      type="button"
                      disabled={loggingSent}
                      onClick={handleConfirmSent}
                      className="min-h-[38px] px-3.5 py-1.5 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-xs font-semibold rounded-lg whitespace-nowrap"
                    >
                      {loggingSent ? 'Logging...' : 'Mark as Actually Sent'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Confirmed Reminder Log */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#0B1E3B]" />
          <h3 className="font-display text-base font-bold text-[#0B1E3B]">
            Confirmed Sent Reminders ({reminderLogs.length})
          </h3>
        </div>
        {reminderLogs.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            No confirmed reminders logged yet. Reminders only appear here after you confirm sending them.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {reminderLogs.map((log) => {
              const inv = invoices.find((i) => i.id === log.invoiceId);
              const cust = customers.find((c) => c.id === log.customerId);
              return (
                <div key={log.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                  <div>
                    <p className="font-semibold text-[#0B1E3B]">
                      {cust?.name || 'Customer'} ·{' '}
                      <span className="font-mono">{inv?.invoiceNumber || 'Invoice'}</span>
                    </p>
                    <p className="text-xs text-slate-500 truncate max-w-xl mt-0.5">
                      {log.messagePreview}
                    </p>
                  </div>
                  <div className="text-right text-xs text-slate-500 shrink-0">
                    <span className="capitalize font-medium text-slate-700">
                      {log.channel === 'whatsapp' ? 'WhatsApp' : 'Copied Text'}
                    </span>
                    <span className="mx-1.5">·</span>
                    <span>{new Date(log.confirmedSentAt).toLocaleString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
