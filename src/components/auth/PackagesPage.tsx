import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { GatewayPaymentMethod, PlanId } from '../../types';
import { PLANS, Check, getPlanSpec } from '../../utils/plans';
import { PaymentGatewayModal, GatewayOrder } from '../wallet/PaymentGatewayModal';
import { ArrowLeft, ArrowRight, Cloud } from 'lucide-react';

interface PackagesPageProps {
  isModal?: boolean;
  onClose?: () => void;
}

export const PackagesPage: React.FC<PackagesPageProps> = ({ isModal = false, onClose }) => {
  const { settings, selectPlan, walletBalance, purchasePlanWithGateway, addToast, t } = useStore();
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>(settings.planBillingCycle || 'monthly');
  const [selected, setSelected] = useState<PlanId>(settings.selectedPlan || 'free');
  const [pendingPlan, setPendingPlan] = useState<{ planId: PlanId; order: GatewayOrder } | null>(null);

  const activateOrOpenGateway = (planId: PlanId) => {
    const spec = getPlanSpec(planId);
    const price = cycle === 'monthly' ? spec.monthlyPrice : spec.yearlyPrice;
    const isAlreadySame = settings.planSelected && settings.selectedPlan === planId && settings.planBillingCycle === cycle;
    if (price === 0 || isAlreadySame) {
      selectPlan(planId, cycle);
      if (onClose) onClose();
      return;
    }
    setPendingPlan({
      planId,
      order: {
        title: `${spec.name} (${cycle === 'monthly' ? 'Monthly' : 'Yearly'})`,
        subtitle: `${spec.cloudStorage} · Instant Activation`,
        amount: price,
        allowWallet: true
      }
    });
  };

  const handleConfirm = () => {
    activateOrOpenGateway(selected);
  };

  const handleGatewaySuccess = (method: GatewayPaymentMethod, refId: string) => {
    if (!pendingPlan) return;
    const res = purchasePlanWithGateway(pendingPlan.planId, cycle, method, pendingPlan.order.amount, refId);
    if (!res.success && res.message) {
      addToast(res.message, 'error');
      return;
    }
    setPendingPlan(null);
    if (onClose) onClose();
  };

  return (
    <div className={`${isModal ? '' : 'min-h-screen bg-canvas'} text-ink py-8 px-4 flex flex-col justify-center`}>
      <div className="w-full max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            {isModal && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-semibold text-ink-muted hover:text-ink flex items-center gap-1 mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {t('pkg.back')}
              </button>
            )}
            <h1 className="text-2xl font-extrabold text-ink">{t('pkg.title')}</h1>
            <p className="text-xs sm:text-sm text-ink-muted mt-1">{t('pkg.subtitle')}</p>
          </div>

          <div className="flex items-center bg-surface border border-line rounded-2xl p-1 shadow-calm">
            <button
              type="button"
              onClick={() => setCycle('monthly')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                cycle === 'monthly' ? 'bg-calm-600 text-white shadow-calm' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t('pkg.monthly')}
            </button>
            <button
              type="button"
              onClick={() => setCycle('yearly')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                cycle === 'yearly' ? 'bg-calm-600 text-white shadow-calm' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t('pkg.yearly')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PLANS.map(plan => {
            const Icon = plan.icon;
            const isSelected = selected === plan.id;
            const isCurrent = settings.planSelected && settings.selectedPlan === plan.id;
            const price = cycle === 'monthly' ? plan.monthlyPrice : plan.yearlyPrice;

            return (
              <div
                key={plan.id}
                data-testid={`package-card-${plan.id}`}
                onClick={() => setSelected(plan.id)}
                className={`relative rounded-3xl p-5 border cursor-pointer transition-all flex flex-col justify-between bg-surface ${
                  isSelected
                    ? 'border-calm-600 ring-2 ring-calm-600/20 shadow-calm-lg'
                    : 'border-line hover:border-line-strong shadow-calm'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                      isSelected ? 'bg-calm-600 text-white' : 'bg-surface-muted text-calm-600'
                    }`}>
                      <Icon className="w-5 h-5" />
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isCurrent && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                          Current
                        </span>
                      )}
                      {plan.badge && (
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-calm-50 dark:bg-calm-800/40 text-calm-700 dark:text-calm-200 border border-calm-200/70 dark:border-calm-700/40">
                          {plan.badge}
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="text-lg font-extrabold text-ink">{plan.name}</h3>
                  <p className="text-xs text-ink-muted mt-1 min-h-[2.25rem]">{plan.tagline}</p>

                  {/* Cloud Storage Pill */}
                  <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-calm-50 dark:bg-calm-800/30 text-calm-700 dark:text-calm-200 text-[11px] font-bold">
                    <Cloud className="w-3.5 h-3.5" />
                    <span>{plan.cloudStorage}</span>
                  </div>

                  <div className="my-4 pb-4 border-b border-line">
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-extrabold font-mono text-ink">
                        ₹{price.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs text-ink-muted">
                        /{cycle === 'monthly' ? 'mo' : 'yr'}
                      </span>
                    </div>
                    {plan.monthlyPrice === 0 ? (
                      <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">Free forever · No card required</p>
                    ) : plan.id === 'max' ? (
                      <p className="text-[11px] text-calm-600 font-semibold mt-0.5">Includes Digital Shop Card &amp; Bill Scanner</p>
                    ) : (
                      <p className="text-[11px] text-ink-muted mt-0.5">Less than ₹2/day for your whole shop</p>
                    )}
                  </div>

                  <ul className="space-y-2.5 text-xs text-ink-secondary">
                    {plan.features.map((feat, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-calm-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    setSelected(plan.id);
                    activateOrOpenGateway(plan.id);
                  }}
                  className={`w-full mt-5 py-3 rounded-2xl text-xs font-bold transition-all ${
                    isSelected
                      ? 'bg-calm-600 hover:bg-calm-700 text-white shadow-calm'
                      : 'bg-surface-subtle hover:bg-surface-muted text-ink border border-line'
                  }`}
                >
                  {isCurrent ? 'Keep Current Plan' : price === 0 ? 'Start Free Plan' : `Pay & Activate (₹${price})`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-center pt-1">
          <button
            type="button"
            data-testid="activate-selected-plan-btn"
            onClick={handleConfirm}
            className="px-7 py-3.5 rounded-2xl bg-calm-600 hover:bg-calm-700 text-white text-sm font-bold flex items-center gap-2 shadow-calm-md transition-all"
          >
            <span>{t('pkg.continue')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <PaymentGatewayModal
        order={pendingPlan?.order || null}
        walletBalance={walletBalance}
        storeName={settings.storeName}
        onClose={() => setPendingPlan(null)}
        onSuccess={handleGatewaySuccess}
      />
    </div>
  );
};
