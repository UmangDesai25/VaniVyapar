import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import {
  Bot, Sparkles, Volume2, Mail, Send, Lock, CheckCircle2, Construction
} from 'lucide-react';

const SAMPLE_PROMPTS = [
  'Why did my profit margin drop this week compared to last week?',
  'Which 5 stock items give me the highest net profit?',
  'Which Udhaar customers are overdue and crossing credit limits?',
  'How much GST ITC can I claim this month?'
];

export const ManagerTab: React.FC = () => {
  const { settings, subscribeNewsletter, unsubscribeNewsletter } = useStore();
  const [email, setEmail] = useState(settings.newsletterEmail || '');
  const [frequency, setFrequency] = useState<'daily' | 'weekly'>(settings.newsletterFrequency || 'weekly');

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    subscribeNewsletter(email, frequency);
  };

  return (
    <div className="pb-28 pt-3 px-4 max-w-4xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-ink flex items-center gap-2">
            <Bot className="w-5 h-5 text-calm-600" />
            <span>AI Business Manager</span>
          </h2>
          <p className="text-xs text-ink-muted">
            Your personal AI advisor for P&amp;L, stock, GST &amp; daily briefings
          </p>
        </div>

        <span
          data-testid="manager-under-dev-badge"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-bold"
        >
          <Construction className="w-3.5 h-3.5" />
          Under Development
        </span>
      </div>

      {/* Under Development Hero Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-surface border border-line shadow-calm space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-calm-50 dark:bg-calm-800/30 text-calm-600 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-ink">Ask Anything About Your Business (Coming Soon)</h3>
            <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
              We are training the VaniVyapar AI Manager model on Indian retail accounting, GST rules, and margin analytics. Soon you will be able to ask natural questions in any of the 23 Indian languages and get instant answers backed by your live store ledger.
            </p>
          </div>
        </div>

        {/* Sample Questions Preview (Locked / Under Development) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {SAMPLE_PROMPTS.map((q, idx) => (
            <div
              key={idx}
              className="p-3 rounded-2xl bg-surface-subtle border border-line text-xs text-ink-secondary flex items-center justify-between gap-2 opacity-80"
            >
              <span>"{q}"</span>
              <Lock className="w-3.5 h-3.5 text-ink-muted shrink-0" />
            </div>
          ))}
        </div>

        {/* Disabled Chat Bar Preview */}
        <div className="relative">
          <input
            type="text"
            disabled
            placeholder="AI Manager chat is under development..."
            className="w-full pl-4 pr-12 py-3 rounded-2xl bg-surface-muted border border-line text-xs text-ink-muted cursor-not-allowed"
          />
          <button
            type="button"
            disabled
            className="absolute right-2 top-2 p-2 rounded-xl bg-calm-600/40 text-white cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Idea #5 Reserved on Manager AI Page (Under Development) */}
      <div
        data-testid="manager-voice-briefing-preview"
        className="p-5 rounded-3xl bg-surface border border-dashed border-calm-500/40 shadow-calm space-y-3"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-calm-50 dark:bg-calm-800/30 text-calm-600">
              <Volume2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-ink">
                Voice-Spoken Daily Briefing ("Aaj ka Hisab")
              </h3>
              <p className="text-[11px] text-ink-muted">
                Planned AI Manager Feature · Under Development
              </p>
            </div>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-surface-muted text-ink-muted">
            Coming in Future Update
          </span>
        </div>
        <p className="text-xs text-ink-secondary leading-relaxed">
          In a future release, tapping this card will have the AI Manager speak your daily summary aloud in your chosen Indian language: Today's Sales, Net Profit, Cash in Galla, Bank/UPI collected, and top overdue Udhaar customers.
        </p>
      </div>

      {/* Domain Newsletter Subscription Card */}
      <div data-testid="newsletter-subscription-card" className="p-5 rounded-3xl bg-surface border border-line shadow-calm space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-calm-50 dark:bg-calm-800/30 text-calm-600 shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-ink">
              Subscribe to {settings.shopCategory} Domain Updates
            </h3>
            <p className="text-xs text-ink-muted mt-0.5">
              Get daily or weekly email alerts about GST slab changes, wholesale market trends, compliance rules &amp; tips for <strong>{settings.shopCategory}</strong>.
            </p>
          </div>
        </div>

        {settings.newsletterSubscribed ? (
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-ink">
                Subscribed: <strong className="font-mono">{settings.newsletterEmail}</strong> ({settings.newsletterFrequency} digest)
              </span>
            </div>
            <button
              type="button"
              onClick={unsubscribeNewsletter}
              className="text-xs font-semibold text-rose-600 hover:underline"
            >
              Pause / Change
            </button>
          </div>
        ) : (
          <form onSubmit={handleNewsletterSubmit} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                required
                data-testid="newsletter-email-input"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@yourshop.in"
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs sm:text-sm text-ink outline-none focus:border-calm-600"
              />
              <div className="flex items-center bg-surface-subtle border border-line rounded-xl p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setFrequency('daily')}
                  className={`px-3 py-1.5 rounded-lg font-bold ${frequency === 'daily' ? 'bg-calm-600 text-white' : 'text-ink-muted'}`}
                >
                  Daily
                </button>
                <button
                  type="button"
                  onClick={() => setFrequency('weekly')}
                  className={`px-3 py-1.5 rounded-lg font-bold ${frequency === 'weekly' ? 'bg-calm-600 text-white' : 'text-ink-muted'}`}
                >
                  Weekly
                </button>
              </div>
              <button
                type="submit"
                data-testid="newsletter-subscribe-btn"
                className="px-5 py-2.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold"
              >
                Subscribe
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
