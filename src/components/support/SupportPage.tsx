import React, { useState } from 'react';
import { CheckCircle2, LifeBuoy, Send } from 'lucide-react';
import { usePayChase } from '../../context/PayChaseContext';
import { formatDateDisplay } from '../../utils/formatters';

export const SupportPage: React.FC = () => {
  const { userSupportMessages, platformSettings, submitSupportMessage } = usePayChase();

  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedNotice(false);

    if (!subject.trim() || !message.trim()) {
      setError('Please enter both a subject and your message.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitSupportMessage({ subject, message });
      if (!res.ok) {
        setError(res.error || 'Could not send support message.');
      } else {
        setSubject('');
        setMessage('');
        setSubmittedNotice(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1E3B]">
          Help &amp; Support
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Send a message to the PayChase founder &amp; support team ({platformSettings.supportEmail}).
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
      >
        <h3 className="font-display text-base font-bold text-[#0B1E3B]">New Support Inquiry</h3>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}
        {submittedNotice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Support message submitted. You can track replies below.</span>
          </div>
        )}

        <div>
          <label htmlFor="sup-subject" className="block text-xs font-medium text-slate-700 mb-1.5">
            Subject <span className="text-red-500">*</span>
          </label>
          <input
            id="sup-subject"
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g. Question about invoice currencies or plan upgrade"
            className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div>
          <label htmlFor="sup-message" className="block text-xs font-medium text-slate-700 mb-1.5">
            Message <span className="text-red-500">*</span>
          </label>
          <textarea
            id="sup-message"
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe how we can help..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] px-5 py-2.5 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? 'Sending...' : 'Send Message'}</span>
          </button>
        </div>
      </form>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <LifeBuoy className="w-4 h-4 text-[#0B1E3B]" />
          <h3 className="font-display text-base font-bold text-[#0B1E3B]">
            Your Support Messages ({userSupportMessages.length})
          </h3>
        </div>

        {userSupportMessages.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            You haven&apos;t sent any support messages yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {userSupportMessages.map((msg) => (
              <div key={msg.id} className="p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-[#0B1E3B] text-sm sm:text-base">{msg.subject}</p>
                  <span
                    className={`text-xs font-semibold capitalize ${
                      msg.status === 'resolved'
                        ? 'text-emerald-700'
                        : msg.status === 'in_progress'
                          ? 'text-blue-700'
                          : 'text-amber-700'
                    }`}
                  >
                    {msg.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-sm text-slate-600">{msg.message}</p>
                {msg.adminReply && (
                  <div className="mt-2 p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs sm:text-sm text-slate-700">
                    <span className="font-semibold text-[#0B1E3B]">
                      {platformSettings.founderDisplayName} ({platformSettings.founderTitle}):{' '}
                    </span>
                    {msg.adminReply}
                  </div>
                )}
                <p className="text-xs text-slate-400">
                  Sent {formatDateDisplay(msg.createdAt.slice(0, 10))}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
