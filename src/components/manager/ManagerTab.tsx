import React, { useState, useMemo, useEffect } from 'react';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/currency';
import { toPaisa, fromPaisa, extractInclusiveGstPaisa } from '../../utils/moneyMath';
import { speakHybridTts, stopTtsPlayback } from '../../services/ttsService';
import {
  Bot, Sparkles, Volume2, VolumeX, Mail, Send, CheckCircle2, Play, Loader2, ShieldCheck
} from 'lucide-react';

const SAMPLE_PROMPTS = [
  'Why did my profit margin drop this week compared to last week?',
  'Which 5 stock items give me the highest net profit?',
  'Which Udhaar customers are overdue and crossing credit limits?',
  'How much GST ITC can I claim this month?'
];

interface ChatTurn {
  id: string;
  question: string;
  answer: string;
  source: 'gemini' | 'local';
  model?: string;
  note?: string;
}

export const ManagerTab: React.FC = () => {
  const {
    settings,
    updateSettings,
    bills,
    catalog,
    cashInHand,
    bankBalance,
    cashBankTransactions,
    udhaarKhata,
    vendorKhata,
    stockPurchases,
    locale,
    subscribeNewsletter,
    unsubscribeNewsletter,
    addToast
  } = useStore();
  const [email, setEmail] = useState(settings.newsletterEmail || '');
  const [frequency, setFrequency] = useState<'daily' | 'weekly'>(settings.newsletterFrequency || 'weekly');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsStatusMsg, setTtsStatusMsg] = useState<string | null>(null);

  // AI Manager Chat State
  const [geminiStatus, setGeminiStatus] = useState<{ configured: boolean; model: string }>({
    configured: false,
    model: 'gemini-3.5-flash-lite'
  });
  const [selectedModel, setSelectedModel] = useState<string>('gemini-3.5-flash-lite');
  const [questionInput, setQuestionInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatTurn[]>([]);

  const neuralEnabled = Boolean(settings.useSarvamNeuralTts);

  useEffect(() => {
    fetch('/api/ai-manager/status')
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data) {
          const envModel = data.model || 'gemini-3.5-flash-lite';
          setGeminiStatus({
            configured: Boolean(data.geminiConfigured),
            model: envModel
          });
          setSelectedModel(envModel);
        }
      })
      .catch(() => {});
  }, []);

  // Build compact live ledger snapshot using integer-paisa math
  const ledgerContext = useMemo(() => {
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const weekAgo = now - 7 * dayMs;
    const twoWeeksAgo = now - 14 * dayMs;

    const sumBills = (list: typeof bills) => {
      const revPaisa = list.reduce((a, b) => a + toPaisa(b.subtotalAmount ?? b.totalAmount ?? 0), 0);
      const profitPaisa = list.reduce((a, b) => a + toPaisa(b.totalProfit || 0), 0);
      const rev = fromPaisa(revPaisa);
      const profit = fromPaisa(profitPaisa);
      const marginPct = revPaisa > 0 ? Math.round((profitPaisa / revPaisa) * 1000) / 10 : 0;
      return { count: list.length, revenue: rev, profit, marginPct };
    };

    const todayDate = new Date();
    const todayBills = bills.filter(b => {
      const d = new Date(b.createdAt);
      return d.getFullYear() === todayDate.getFullYear() && d.getMonth() === todayDate.getMonth() && d.getDate() === todayDate.getDate();
    });
    const thisWeekBills = bills.filter(b => new Date(b.createdAt).getTime() >= weekAgo);
    const prevWeekBills = bills.filter(b => {
      const t = new Date(b.createdAt).getTime();
      return t >= twoWeeksAgo && t < weekAgo;
    });

    const skuProfitMap = new Map<string, { name: string; qtySold: number; revenuePaisa: number; profitPaisa: number }>();
    bills.forEach(b => {
      b.items.forEach(it => {
        const subPaisa = toPaisa(it.subtotal || 0);
        const costPaisa = Math.round(toPaisa(it.buyingPriceSnapshot || 0) * it.qty);
        const profPaisa = b.transactionType === 'RETURN' ? -(Math.abs(subPaisa) - Math.abs(costPaisa)) : (subPaisa - costPaisa);
        const cur = skuProfitMap.get(it.name) || { name: it.name, qtySold: 0, revenuePaisa: 0, profitPaisa: 0 };
        cur.qtySold += b.transactionType === 'RETURN' ? -it.qty : it.qty;
        cur.revenuePaisa += subPaisa;
        cur.profitPaisa += profPaisa;
        skuProfitMap.set(it.name, cur);
      });
    });

    const topProfitItems = Array.from(skuProfitMap.values())
      .map(s => ({
        name: s.name,
        qtySold: Math.round(s.qtySold * 100) / 100,
        revenue: fromPaisa(s.revenuePaisa),
        profit: fromPaisa(s.profitPaisa)
      }))
      .sort((a, b) => b.profit - a.profit)
      .slice(0, 5);

    const lowStockItems = catalog
      .filter(p => p.stock <= (p.lowStockThreshold ?? 5))
      .map(p => ({ name: p.name, stock: p.stock, unit: p.unit || 'pcs' }))
      .slice(0, 8);

    const overdueUdhaar = udhaarKhata
      .filter(u => u.totalOutstanding > 0)
      .map(u => {
        const refMs = u.lastBilledAt ? new Date(u.lastBilledAt).getTime() : new Date(u.createdAt).getTime();
        const ageDays = Math.max(0, Math.round((now - refMs) / dayMs));
        return {
          customerName: u.customerName,
          outstanding: u.totalOutstanding,
          creditLimit: u.creditLimit ?? null,
          exceedsLimit: Boolean(u.creditLimit && u.totalOutstanding > u.creditLimit),
          daysSinceLastBill: ageDays
        };
      })
      .sort((a, b) => b.outstanding - a.outstanding);

    const monthStart = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1).getTime();
    const outGstPaisa = bills
      .filter(b => new Date(b.createdAt).getTime() >= monthStart)
      .reduce((acc, b) => acc + toPaisa(b.gstAmount || 0), 0);
    const inGstStockPaisa = stockPurchases
      .filter(sp => new Date(sp.createdAt).getTime() >= monthStart)
      .reduce((acc, sp) => acc + toPaisa(sp.gstAmount || 0), 0);
    const inGstVendorPaisa = vendorKhata.reduce((acc, v) => {
      return acc + v.purchases
        .filter(p => !p.skipGstCredit && new Date(p.createdAt).getTime() >= monthStart)
        .reduce((pAcc, p) => {
          const rate = p.gstRate ?? 0;
          const gstP = p.gstAmount !== undefined
            ? toPaisa(p.gstAmount)
            : rate > 0
            ? extractInclusiveGstPaisa(toPaisa(p.amount), rate, p.supplyType || 'intra').gstPaisa
            : 0;
          return pAcc + gstP;
        }, 0);
    }, 0);

    const monthExpensePaisa = cashBankTransactions
      .filter(tx => tx.category === 'Expense' && tx.direction === 'out' && new Date(tx.createdAt).getTime() >= monthStart)
      .reduce((acc, tx) => acc + toPaisa(tx.amount), 0);

    return {
      storeName: settings.storeName,
      shopCategory: settings.shopCategory,
      today: sumBills(todayBills),
      thisWeek: sumBills(thisWeekBills),
      lastWeek: sumBills(prevWeekBills),
      monthExpenses: fromPaisa(monthExpensePaisa),
      cashInHand,
      bankBalance,
      totalUdhaarReceivable: fromPaisa(udhaarKhata.reduce((a, u) => a + toPaisa(u.totalOutstanding), 0)),
      totalVendorPayable: fromPaisa(vendorKhata.reduce((a, v) => a + toPaisa(v.totalPayable), 0)),
      gstThisMonth: {
        outputCollected: fromPaisa(outGstPaisa),
        inputItcAvailable: fromPaisa(inGstStockPaisa + inGstVendorPaisa),
        netPayableOrCredit: fromPaisa(outGstPaisa - (inGstStockPaisa + inGstVendorPaisa))
      },
      topProfitItems,
      lowStockItems,
      overdueUdhaar: overdueUdhaar.slice(0, 8)
    };
  }, [bills, catalog, udhaarKhata, vendorKhata, cashInHand, bankBalance, cashBankTransactions, stockPurchases, settings.storeName, settings.shopCategory]);

  const answerLocallyFromLedger = (q: string): string => {
    const lower = q.toLowerCase();
    if (lower.includes('margin') || lower.includes('profit') && (lower.includes('week') || lower.includes('drop'))) {
      return [
        `• This week: ${ledgerContext.thisWeek.count} bills, revenue ${formatINR(ledgerContext.thisWeek.revenue)}, profit ${formatINR(ledgerContext.thisWeek.profit)} (${ledgerContext.thisWeek.marginPct}% margin).`,
        `• Previous week: ${ledgerContext.lastWeek.count} bills, revenue ${formatINR(ledgerContext.lastWeek.revenue)}, profit ${formatINR(ledgerContext.lastWeek.profit)} (${ledgerContext.lastWeek.marginPct}% margin).`,
        `• Month expenses logged: ${formatINR(ledgerContext.monthExpenses)}.`
      ].join('\n');
    }
    if (lower.includes('top') || lower.includes('5') || lower.includes('highest') || lower.includes('stock')) {
      if (ledgerContext.topProfitItems.length === 0) {
        return 'No billed item profits recorded yet. Complete a bill to see top profit SKUs.';
      }
      const lines = ledgerContext.topProfitItems.map(
        (it, idx) => `${idx + 1}. ${it.name}: ${formatINR(it.profit)} profit (${it.qtySold} sold, ${formatINR(it.revenue)} rev)`
      );
      if (ledgerContext.lowStockItems.length > 0) {
        lines.push(`Low stock alert: ${ledgerContext.lowStockItems.map(l => `${l.name} (${l.stock} ${l.unit})`).join(', ')}.`);
      }
      return lines.join('\n');
    }
    if (lower.includes('udhaar') || lower.includes('overdue') || lower.includes('credit')) {
      if (ledgerContext.overdueUdhaar.length === 0) {
        return 'Great news — zero pending customer Udhaar balances right now.';
      }
      return ledgerContext.overdueUdhaar
        .map(u => `• ${u.customerName}: ${formatINR(u.outstanding)} due (${u.daysSinceLastBill}d)${u.exceedsLimit ? ' [OVER CREDIT LIMIT]' : ''}`)
        .join('\n');
    }
    if (lower.includes('gst') || lower.includes('itc')) {
      const g = ledgerContext.gstThisMonth;
      return [
        `• Output GST Collected (this month): ${formatINR(g.outputCollected)}`,
        `• Input GST / ITC Claimable: ${formatINR(g.inputItcAvailable)}`,
        g.netPayableOrCredit >= 0
          ? `• Net GST Payable: ${formatINR(g.netPayableOrCredit)}`
          : `• Net Excess ITC Credit: ${formatINR(Math.abs(g.netPayableOrCredit))}`
      ].join('\n');
    }
    return [
      `• Today: ${ledgerContext.today.count} bills · ${formatINR(ledgerContext.today.revenue)} sales · ${formatINR(ledgerContext.today.profit)} profit`,
      `• Cash in Galla: ${formatINR(ledgerContext.cashInHand)} · Bank: ${formatINR(ledgerContext.bankBalance)}`,
      `• Customer Udhaar: ${formatINR(ledgerContext.totalUdhaarReceivable)} · Vendor Payable: ${formatINR(ledgerContext.totalVendorPayable)}`,
      `• This month GST ITC available: ${formatINR(ledgerContext.gstThisMonth.inputItcAvailable)}`
    ].join('\n');
  };

  const handleAskQuestion = async (rawQ: string) => {
    const q = rawQ.trim();
    if (!q || isAsking) return;
    setIsAsking(true);
    setQuestionInput('');

    let answer = '';
    let source: 'gemini' | 'local' = 'local';
    let model: string | undefined;
    let note: string | undefined;

    if (typeof navigator === 'undefined' || navigator.onLine) {
      try {
        const res = await fetch('/api/ai-manager/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: q, locale, ledgerContext, model: selectedModel })
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.ok && data.answer) {
          answer = data.answer;
          source = 'gemini';
          model = data.model;
          setGeminiStatus(prev => ({ ...prev, configured: true }));
        } else {
          note = data?.reason || 'Local offline ledger analysis used';
          answer = answerLocallyFromLedger(q);
        }
      } catch {
        note = 'Server offline — answered from local ledger';
        answer = answerLocallyFromLedger(q);
      }
    } else {
      note = 'Offline — answered from local ledger';
      answer = answerLocallyFromLedger(q);
    }

    setChatHistory(prev => [
      { id: `ai_${Date.now()}`, question: q, answer, source, model, note },
      ...prev
    ]);
    setIsAsking(false);
  };

  const dailyBriefingSummary = useMemo(() => {
    const { today } = ledgerContext;
    if (locale.startsWith('gu')) {
      return `નમસ્તે! ${settings.storeName || 'VaniVyapar'} નો આજનો હિસાબ: આજે ${today.count} બિલ થયા, કુલ વેચાણ ${Math.round(today.revenue)} રૂપિયા અને નફો ${Math.round(today.profit)} રૂપિયા છે. ગલ્લામાં ${Math.round(cashInHand)} રૂપિયા અને બેંકમાં ${Math.round(bankBalance)} રૂપિયા છે. કુલ ઉધાર લેવાના ${Math.round(ledgerContext.totalUdhaarReceivable)} રૂપિયા બાકી છે.`;
    }
    if (locale.startsWith('hi')) {
      return `नमस्ते! ${settings.storeName || 'VaniVyapar'} का आज का हिसाब: आज ${today.count} बिल बने, कुल बिक्री ${Math.round(today.revenue)} रुपये और मुनाफा ${Math.round(today.profit)} रुपये है। गल्ले में ${Math.round(cashInHand)} रुपये और बैंक में ${Math.round(bankBalance)} रुपये हैं। कुल उधार ${Math.round(ledgerContext.totalUdhaarReceivable)} रुपये बाकी हैं।`;
    }
    return `Hello! Today's summary for ${settings.storeName || 'VaniVyapar'}: ${today.count} bills, total sales ${Math.round(today.revenue)} rupees, estimated profit ${Math.round(today.profit)} rupees. Cash in galla is ${Math.round(cashInHand)} rupees, Bank balance is ${Math.round(bankBalance)} rupees, and customer Udhaar receivable is ${Math.round(ledgerContext.totalUdhaarReceivable)} rupees.`;
  }, [ledgerContext, cashInHand, bankBalance, locale, settings.storeName]);

  const handleSpeakBriefing = async (textToSpeak: string = dailyBriefingSummary) => {
    setIsSpeaking(true);
    setTtsStatusMsg(neuralEnabled ? 'Synthesizing via Sarvam Bulbul V4 Flash...' : 'Speaking via ₹0 offline browser voice...');
    const res = await speakHybridTts(textToSpeak, locale, { useSarvamNeural: neuralEnabled });
    setIsSpeaking(false);

    if (res.engine === 'sarvam') {
      setTtsStatusMsg(res.cached ? 'Spoken via Sarvam Bulbul V4 Flash (cached · 0 extra credits)' : 'Spoken via Sarvam Bulbul V4 Flash');
    } else if (res.engine === 'browser') {
      setTtsStatusMsg(
        res.fallbackReason
          ? `Fallback to ₹0 Browser Voice (${res.fallbackReason})`
          : 'Spoken via ₹0 Offline Browser Voice'
      );
    } else {
      setTtsStatusMsg('Speech synthesis unavailable in this browser');
      addToast('Speech playback unavailable on this device', 'warning');
    }
  };

  const handleStopSpeaking = () => {
    stopTtsPlayback();
    setIsSpeaking(false);
    setTtsStatusMsg('Stopped playback');
  };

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
          data-testid="manager-gemini-status-badge"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold ${
            geminiStatus.configured
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          {geminiStatus.configured
            ? `Gemini Ready (${geminiStatus.model})`
            : 'Local Ledger Engine · Add GEMINI_API_KEY in .env'}
        </span>
      </div>

      {/* Interactive AI Business Advisor Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-surface border border-line shadow-calm space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-calm-50 dark:bg-calm-800/30 text-calm-600 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-ink">Ask Anything About Your Business</h3>
              <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                Tap a quick insight prompt or ask in English, Hindi, or Gujarati. Uses Gemini AI when <code className="font-mono">GEMINI_API_KEY</code> is set in <code className="font-mono">.env</code>, with instant offline ledger fallback.
              </p>
            </div>
          </div>

          <select
            data-testid="ai-manager-model-select"
            value={selectedModel}
            onChange={e => setSelectedModel(e.target.value)}
            title="Select Gemini Model"
            className="px-2.5 py-1.5 rounded-xl bg-surface-subtle border border-line text-[11px] font-mono font-bold text-ink outline-none focus:border-calm-600 shrink-0"
          >
            <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Fast · Default)</option>
            <option value="gemini-3.5-flash">gemini-3.5-flash (Balanced)</option>
            <option value="gemini-3.8-flash">gemini-3.8-flash (Latest Flash)</option>
            <option value="gemini-3.1-pro-preview">gemini-3.1-pro-preview (Deep Pro)</option>
            <option value="gemini-flash-latest">gemini-flash-latest</option>
            <option value="gemini-pro-latest">gemini-pro-latest</option>
          </select>
        </div>

        {/* Clickable Sample Questions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {SAMPLE_PROMPTS.map((q, idx) => (
            <button
              key={idx}
              type="button"
              disabled={isAsking}
              onClick={() => handleAskQuestion(q)}
              className="p-3 rounded-2xl bg-surface-subtle hover:bg-calm-50 dark:hover:bg-calm-800/20 border border-line hover:border-calm-500 text-left text-xs text-ink-secondary hover:text-ink flex items-center justify-between gap-2 transition-colors disabled:opacity-50"
            >
              <span>&quot;{q}&quot;</span>
              <Sparkles className="w-3.5 h-3.5 text-calm-600 shrink-0" />
            </button>
          ))}
        </div>

        {/* Live Chat Input */}
        <form
          onSubmit={e => {
            e.preventDefault();
            handleAskQuestion(questionInput);
          }}
          className="relative"
        >
          <input
            type="text"
            data-testid="ai-manager-question-input"
            value={questionInput}
            onChange={e => setQuestionInput(e.target.value)}
            placeholder="Ask about profit margins, overdue Udhaar, low stock, or GST ITC..."
            className="w-full pl-4 pr-12 py-3 rounded-2xl bg-surface-subtle border border-line focus:border-calm-600 text-xs sm:text-sm text-ink placeholder-ink-muted outline-none"
          />
          <button
            type="submit"
            data-testid="ai-manager-send-btn"
            disabled={isAsking || !questionInput.trim()}
            className="absolute right-2 top-2 p-2 rounded-xl bg-calm-600 hover:bg-calm-700 text-white disabled:opacity-40"
          >
            {isAsking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </form>

        {/* AI Insight Responses */}
        {chatHistory.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-line max-h-96 overflow-y-auto">
            {chatHistory.map(turn => (
              <div key={turn.id} className="p-3.5 rounded-2xl bg-surface-subtle border border-line space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-xs font-extrabold text-ink">Q: {turn.question}</p>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      turn.source === 'gemini'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-calm-50 dark:bg-calm-800/30 text-calm-700 dark:text-calm-200'
                    }`}>
                      {turn.source === 'gemini' ? `Gemini (${turn.model})` : 'Local Ledger Engine'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSpeakBriefing(turn.answer)}
                      className="text-[11px] font-semibold text-calm-600 hover:underline flex items-center gap-1"
                    >
                      <Volume2 className="w-3 h-3" />
                      Speak
                    </button>
                  </div>
                </div>
                <p className="text-xs text-ink-secondary whitespace-pre-line leading-relaxed">{turn.answer}</p>
                {turn.note && (
                  <p className="text-[10px] text-ink-muted italic">{turn.note}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Hybrid Voice-Spoken Daily Briefing ("Aaj ka Hisab") */}
      <div
        data-testid="manager-voice-briefing-preview"
        className="p-5 rounded-3xl bg-surface border border-calm-500/40 shadow-calm space-y-3.5"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-calm-50 dark:bg-calm-800/30 text-calm-600">
              <Volume2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-ink">
                Voice-Spoken Daily Briefing (&quot;Aaj ka Hisab&quot;)
              </h3>
              <p className="text-[11px] text-ink-muted">
                Default: ₹0 Offline Browser Voice ({locale}) · Optional Sarvam Bulbul V4 Flash Upgrade
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="sarvam-neural-tts-toggle"
            onClick={() => updateSettings({ useSarvamNeuralTts: !neuralEnabled })}
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors ${
              neuralEnabled
                ? 'bg-calm-600 border-calm-600 text-white'
                : 'bg-surface-subtle border-line text-ink-secondary hover:text-ink'
            }`}
          >
            {neuralEnabled ? 'Sarvam Bulbul V4 Flash: ON' : 'Sarvam Bulbul V4 Flash: OFF (₹0 Mode)'}
          </button>
        </div>

        <p className="text-xs text-ink-secondary leading-relaxed p-3 rounded-2xl bg-surface-subtle border border-line">
          {dailyBriefingSummary}
        </p>

        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="speak-daily-briefing-btn"
              disabled={isSpeaking}
              onClick={() => handleSpeakBriefing(dailyBriefingSummary)}
              className="px-4 py-2 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{isSpeaking ? 'Speaking...' : 'Speak Daily Briefing'}</span>
            </button>
            <button
              type="button"
              onClick={handleStopSpeaking}
              className="px-3 py-2 rounded-xl bg-surface-subtle hover:bg-surface-muted border border-line text-ink text-xs font-semibold flex items-center gap-1"
            >
              <VolumeX className="w-3.5 h-3.5" />
              <span>Stop</span>
            </button>
          </div>

          {ttsStatusMsg && (
            <span data-testid="hybrid-tts-status" className="text-[11px] font-semibold text-calm-700 dark:text-calm-300">
              {ttsStatusMsg}
            </span>
          )}
        </div>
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
