import React, { useState, useMemo } from 'react';
import {
  Wallet,
  Plus,
  Send,
  Crown,
  Cloud,
  Check,
  ShieldCheck,
  ArrowUpRight,
  ArrowDownLeft,
  CreditCard,
  Clock,
  Receipt
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { GatewayPaymentMethod, PlanId } from '../../types';
import { PLANS, getPlanSpec } from '../../utils/plans';
import { formatINR } from '../../utils/currency';
import { PaymentGatewayModal, GatewayOrder } from './PaymentGatewayModal';

interface ActiveGatewayIntent {
  mode: 'topup' | 'plan' | 'custom_pay';
  order: GatewayOrder;
  planId?: PlanId;
  cycle?: 'monthly' | 'yearly';
  recipient?: string;
}

export const WalletTab: React.FC = () => {
  const {
    settings,
    walletBalance,
    walletTransactions,
    topUpWallet,
    purchasePlanWithGateway,
    makeGatewayPayment,
    addToast
  } = useStore();

  const [cycle, setCycle] = useState<'monthly' | 'yearly'>(settings.planBillingCycle || 'monthly');
  const [topUpAmount, setTopUpAmount] = useState('500');
  const [payTitle, setPayTitle] = useState('');
  const [payRecipient, setPayRecipient] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [txFilter, setTxFilter] = useState<'all' | 'topup' | 'plan_purchase' | 'payment'>('all');
  const [gatewayIntent, setGatewayIntent] = useState<ActiveGatewayIntent | null>(null);

  const currentPlanSpec = getPlanSpec(settings.selectedPlan || 'free');
  const CurrentPlanIcon = currentPlanSpec.icon;

  const filteredTxns = useMemo(() => {
    if (txFilter === 'all') return walletTransactions;
    return walletTransactions.filter(tx => tx.type === txFilter);
  }, [walletTransactions, txFilter]);

  const handleOpenTopUp = (presetAmount?: number) => {
    const amt = presetAmount ?? Math.max(0, parseFloat(topUpAmount) || 0);
    if (amt <= 0) {
      addToast('Enter a valid amount to add to wallet.', 'warning');
      return;
    }
    setGatewayIntent({
      mode: 'topup',
      order: {
        title: 'VaniVyapar Wallet Top-Up',
        subtitle: `Add ${formatINR(amt)} to your retail wallet`,
        amount: amt,
        allowWallet: false
      }
    });
  };

  const handleBuyPlan = (planId: PlanId) => {
    const spec = getPlanSpec(planId);
    const price = cycle === 'monthly' ? spec.monthlyPrice : spec.yearlyPrice;
    if (price === 0) {
      purchasePlanWithGateway(planId, cycle, 'Wallet', 0, 'FREE_PLAN');
      return;
    }
    setGatewayIntent({
      mode: 'plan',
      planId,
      cycle,
      order: {
        title: `Buy ${spec.name} (${cycle === 'monthly' ? 'Monthly' : 'Yearly'})`,
        subtitle: `${spec.cloudStorage} · Instant Activation`,
        amount: price,
        allowWallet: true
      }
    });
  };

  const handleOpenDirectPay = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.max(0, parseFloat(payAmount) || 0);
    if (!payTitle.trim() || amt <= 0) {
      addToast('Enter payment description and valid amount.', 'warning');
      return;
    }
    setGatewayIntent({
      mode: 'custom_pay',
      recipient: payRecipient.trim() || undefined,
      order: {
        title: payTitle.trim(),
        subtitle: payRecipient.trim() ? `Payee: ${payRecipient.trim()}` : 'VaniPay Gateway Transfer',
        amount: amt,
        allowWallet: true,
        recipient: payRecipient.trim() || undefined
      }
    });
  };

  const handleGatewaySuccess = (method: GatewayPaymentMethod, referenceId: string) => {
    if (!gatewayIntent) return;

    if (gatewayIntent.mode === 'topup') {
      if (method !== 'Wallet') {
        topUpWallet(gatewayIntent.order.amount, method, referenceId);
      }
    } else if (gatewayIntent.mode === 'plan' && gatewayIntent.planId && gatewayIntent.cycle) {
      const res = purchasePlanWithGateway(
        gatewayIntent.planId,
        gatewayIntent.cycle,
        method,
        gatewayIntent.order.amount,
        referenceId
      );
      if (!res.success && res.message) addToast(res.message, 'error');
    } else if (gatewayIntent.mode === 'custom_pay') {
      const res = makeGatewayPayment({
        title: gatewayIntent.order.title,
        amount: gatewayIntent.order.amount,
        method,
        recipient: gatewayIntent.recipient,
        referenceId
      });
      if (res.success) {
        setPayTitle('');
        setPayRecipient('');
        setPayAmount('');
      } else if (res.message) {
        addToast(res.message, 'error');
      }
    }

    setGatewayIntent(null);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 pt-4 pb-28 md:pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-ink flex items-center gap-2">
            <Wallet className="w-5 h-5 text-calm-600" />
            <span>Wallet, Plans &amp; Payment Gateway</span>
          </h2>
          <p className="text-xs text-ink-muted">
            Add funds via UPI / Card / NetBanking, buy or upgrade VaniVyapar plans, and pay securely
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-calm-50 dark:bg-calm-800/30 border border-calm-200 dark:border-calm-700/50 text-xs font-bold text-calm-700 dark:text-calm-200">
          <CurrentPlanIcon className="w-3.5 h-3.5" />
          <span>Active Plan: {currentPlanSpec.name}</span>
        </span>
      </div>

      {/* SECTION 1: WALLET BALANCE CARD + QUICK ADD FUNDS + DIRECT GATEWAY PAY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Wallet Balance Hero */}
        <div className="lg:col-span-6 p-6 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 text-white shadow-calm-lg flex flex-col justify-between space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                VaniVyapar Wallet Balance
              </p>
              <p data-testid="wallet-balance-amount" className="text-4xl font-black font-mono mt-1">
                {formatINR(walletBalance)}
              </p>
              <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-semibold text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>VaniPay Gateway Enabled · {currentPlanSpec.cloudStorage}</span>
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-calm-600 flex items-center justify-center shrink-0 shadow">
              <Wallet className="w-6 h-6 text-white" />
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-white/10">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
              Add Money to Wallet
            </p>
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                step="any"
                data-testid="wallet-topup-input"
                value={topUpAmount}
                onChange={e => setTopUpAmount(e.target.value)}
                placeholder="₹ Amount"
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/15 text-sm font-mono font-bold text-white placeholder-slate-400 outline-none focus:border-emerald-400"
              />
              <button
                type="button"
                data-testid="wallet-topup-btn"
                onClick={() => handleOpenTopUp()}
                className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 shrink-0 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add Money</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[100, 200, 500, 1000].map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setTopUpAmount(String(preset));
                    handleOpenTopUp(preset);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-mono font-bold text-slate-100 transition-colors"
                >
                  +₹{preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Direct Payment Gateway Form */}
        <form
          onSubmit={handleOpenDirectPay}
          className="lg:col-span-6 p-5 rounded-3xl bg-surface border border-line shadow-calm flex flex-col justify-between space-y-3"
        >
          <div>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-sm font-extrabold text-ink flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-calm-600" />
                <span>Pay via VaniPay Gateway</span>
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                Wallet · UPI · Card · NetBanking
              </span>
            </div>
            <p className="text-xs text-ink-muted">
              Pay distributor invoices, utility bills, counter setup fees, or services instantaneously.
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Purpose / Bill Name *</label>
                <input
                  type="text"
                  required
                  value={payTitle}
                  onChange={e => setPayTitle(e.target.value)}
                  placeholder="e.g. Distributor Bill / Setup Fee"
                  className="w-full px-3 py-2 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none focus:border-calm-600"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={payAmount}
                  onChange={e => setPayAmount(e.target.value)}
                  placeholder="₹ 499"
                  className="w-full px-3 py-2 rounded-xl bg-surface-subtle border border-line text-xs font-mono font-bold text-ink outline-none focus:border-calm-600"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-ink-secondary block mb-1">
                Recipient Name or UPI ID (Optional)
              </label>
              <input
                type="text"
                value={payRecipient}
                onChange={e => setPayRecipient(e.target.value)}
                placeholder="e.g. patelwholesale@okaxis"
                className="w-full px-3 py-2 rounded-xl bg-surface-subtle border border-line text-xs font-mono text-ink outline-none focus:border-calm-600"
              />
            </div>
          </div>

          <button
            type="submit"
            data-testid="wallet-direct-pay-btn"
            className="w-full py-2.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-calm transition-all"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Open Payment Gateway</span>
          </button>
        </form>
      </div>

      {/* SECTION 2: BUY OR UPGRADE PLANS */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-ink flex items-center gap-1.5">
              <Crown className="w-4 h-4 text-calm-600" />
              <span>Buy or Upgrade VaniVyapar Plan</span>
            </h3>
            <p className="text-xs text-ink-muted">
              Pay from your Wallet balance or directly via UPI QR, Debit/Credit Card, or NetBanking
            </p>
          </div>

          <div className="flex items-center bg-surface border border-line rounded-2xl p-1 shadow-calm">
            <button
              type="button"
              onClick={() => setCycle('monthly')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                cycle === 'monthly' ? 'bg-calm-600 text-white shadow-calm' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setCycle('yearly')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                cycle === 'yearly' ? 'bg-calm-600 text-white shadow-calm' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Yearly (Save ~20%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PLANS.map(plan => {
            const Icon = plan.icon;
            const isCurrent = settings.selectedPlan === plan.id && settings.planBillingCycle === cycle;
            const price = cycle === 'monthly' ? plan.monthlyPrice : plan.yearlyPrice;

            return (
              <div
                key={plan.id}
                data-testid={`wallet-plan-card-${plan.id}`}
                className={`rounded-3xl p-5 border flex flex-col justify-between bg-surface shadow-calm ${
                  isCurrent ? 'border-calm-600 ring-2 ring-calm-600/20' : 'border-line'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-9 h-9 rounded-2xl bg-calm-600/10 text-calm-600 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isCurrent && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                          Active
                        </span>
                      )}
                      {plan.badge && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-calm-50 dark:bg-calm-800/30 text-calm-700 dark:text-calm-200 border border-calm-200 dark:border-calm-700/40">
                          {plan.badge}
                        </span>
                      )}
                    </div>
                  </div>

                  <h4 className="text-base font-extrabold text-ink">{plan.name}</h4>
                  <p className="text-xs text-ink-muted mt-0.5 min-h-[2rem]">{plan.tagline}</p>

                  <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-subtle border border-line text-[10px] font-bold text-ink-secondary">
                    <Cloud className="w-3 h-3 text-calm-600" />
                    <span>{plan.cloudStorage}</span>
                  </div>

                  <div className="my-3.5 pb-3 border-b border-line flex items-baseline gap-1">
                    <span className="text-2xl font-black font-mono text-ink">
                      ₹{price.toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs text-ink-muted">/{cycle === 'monthly' ? 'mo' : 'yr'}</span>
                  </div>

                  <ul className="space-y-2 text-xs text-ink-secondary">
                    {plan.features.map((feat, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  data-testid={`wallet-buy-plan-${plan.id}`}
                  onClick={() => handleBuyPlan(plan.id)}
                  className={`w-full mt-5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    isCurrent
                      ? 'bg-surface-subtle border border-line text-ink hover:bg-surface-muted'
                      : 'bg-calm-600 hover:bg-calm-700 text-white shadow-calm'
                  }`}
                >
                  {isCurrent
                    ? price === 0
                      ? 'Active Free Plan'
                      : `Renew / Extend (${formatINR(price, false)})`
                    : price === 0
                    ? 'Switch to Starter Free'
                    : `Buy Now · ${formatINR(price, false)}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: WALLET & GATEWAY TRANSACTION HISTORY */}
      <section className="bg-surface border border-line rounded-3xl p-5 shadow-calm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-ink flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-calm-600" />
              <span>Wallet &amp; Gateway Transactions ({filteredTxns.length})</span>
            </h3>
            <p className="text-[11px] text-ink-muted">Passbook of wallet top-ups, plan purchases &amp; gateway pays</p>
          </div>

          <div className="flex items-center gap-1 bg-surface-subtle p-1 rounded-xl border border-line text-[11px] font-bold">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'topup', label: 'Top-Ups' },
                { id: 'plan_purchase', label: 'Plans' },
                { id: 'payment', label: 'Pays' }
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTxFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  txFilter === tab.id ? 'bg-calm-600 text-white' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredTxns.length === 0 ? (
          <div className="py-8 text-center rounded-2xl bg-surface-subtle border border-dashed border-line text-xs text-ink-muted">
            No wallet or gateway transactions yet. Top up your wallet or buy a plan above to test!
          </div>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {filteredTxns.map(tx => {
              const isCredit = tx.type === 'topup' || tx.type === 'refund';
              return (
                <div
                  key={tx.id}
                  data-testid={`wallet-tx-${tx.id}`}
                  className="p-3.5 rounded-2xl bg-surface-subtle border border-line flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isCredit ? 'bg-emerald-500/15 text-emerald-600' : 'bg-calm-600/10 text-calm-600'
                      }`}
                    >
                      {isCredit ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink truncate">{tx.title}</p>
                      <div className="flex items-center gap-2 text-[10px] text-ink-muted font-mono flex-wrap mt-0.5">
                        <span className="px-1.5 py-0.5 rounded bg-surface border border-line font-semibold text-ink-secondary">
                          {tx.paymentMethod}
                        </span>
                        <span>Ref: {tx.referenceId}</span>
                        {tx.recipient && <span>To: {tx.recipient}</span>}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5" />
                          {new Date(tx.createdAt).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`text-sm font-black font-mono block ${
                        isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-ink'
                      }`}
                    >
                      {isCredit ? '+' : '-'}
                      {formatINR(tx.amount)}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-emerald-600">{tx.status}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <PaymentGatewayModal
        order={gatewayIntent?.order || null}
        walletBalance={walletBalance}
        storeName={settings.storeName}
        onClose={() => setGatewayIntent(null)}
        onSuccess={handleGatewaySuccess}
      />
    </div>
  );
};
