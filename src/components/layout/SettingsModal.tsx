import React from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../../context/StoreContext';
import { ShopCategory } from '../../types';
import { INDIAN_LANGUAGES } from '../../i18n/translations';
import { inferPincodeFromAddress } from '../../utils/pincodeLookup';
import {
  X, QrCode, Share2, RotateCcw, LogOut, Crown, Globe, ArrowUpRight
} from 'lucide-react';

const SHOP_CATEGORIES: ShopCategory[] = [
  'Kirana & Grocery',
  'Pharmacy & Medical',
  'Clothing & Apparel',
  'Electronics & Mobile',
  'Hardware & Electrical',
  'Stationery & Books',
  'Bakery & Dairy',
  'Salon & Beauty',
  'Cafe & Restaurant',
  'General & Other',
];

export const SettingsModal: React.FC = () => {
  const {
    isSettingsOpen,
    setSettingsOpen,
    setPackagesOpen,
    setShopCardOpen,
    settings,
    updateSettings,
    setLocale,
    subscribeNewsletter,
    resetAllData,
    signOut,
    t
  } = useStore();
  const [newsEmail, setNewsEmail] = React.useState(settings.newsletterEmail || '');
  const [newsFreq, setNewsFreq] = React.useState<'daily' | 'weekly'>(settings.newsletterFrequency || 'weekly');

  if (!isSettingsOpen) return null;

  const planLabel =
    settings.selectedPlan === 'max'
      ? 'Dukaan Max'
      : settings.selectedPlan === 'pro'
      ? 'Vyapar Pro'
      : 'Starter Free';

  const handleOpenShopCard = () => {
    setSettingsOpen(false);
    setShopCardOpen(true);
  };

  return createPortal(
    <div
      data-testid="settings-modal-backdrop"
      className="fixed inset-0 z-[100] bg-slate-900/55 backdrop-blur-sm flex flex-col justify-end sm:justify-center sm:items-center p-0 sm:p-4"
      onClick={() => setSettingsOpen(false)}
    >
      <div
        data-testid="settings-modal-panel"
        className="bg-surface border border-line rounded-t-3xl sm:rounded-3xl w-full sm:max-w-lg max-h-[90vh] overflow-y-auto shadow-calm-lg"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="w-10 h-1 rounded-full bg-line-strong" />
        </div>

        <div className="px-5 pb-6 pt-3 space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-ink">{t('settings.title')}</h2>
              <p className="text-[11px] text-ink-muted">{t('settings.subtitle')}</p>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="p-2 rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Upgrade Plan Banner */}
          <div className="p-3.5 rounded-2xl bg-calm-50 dark:bg-calm-800/30 border border-calm-500/30 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-calm-600 text-white flex items-center justify-center shrink-0">
                <Crown className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-calm-700 dark:text-calm-200">
                  {t('settings.currentPlan')}: <strong className="uppercase">{planLabel}</strong>
                </p>
                <p className="text-[11px] text-ink-muted">
                  {settings.planBillingCycle === 'yearly' ? 'Yearly billing' : 'Monthly billing'}
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="settings-upgrade-plan-btn"
              onClick={() => {
                setSettingsOpen(false);
                setPackagesOpen(true);
              }}
              className="px-3 py-2 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold flex items-center gap-1 shrink-0"
            >
              <span>{t('settings.upgradePlan')}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Language Picker (All 23 Indian Languages) */}
          <div className="p-3 rounded-2xl bg-surface-subtle border border-line">
            <label className="text-[11px] font-semibold text-ink-secondary flex items-center gap-1.5 mb-1.5">
              <Globe className="w-3.5 h-3.5 text-calm-600" />
              <span>{t('header.chooseLanguage')}</span>
            </label>
            <select
              data-testid="settings-language-select"
              value={settings.locale}
              onChange={e => setLocale(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-surface border border-line text-xs font-semibold text-ink outline-none focus:border-calm-600"
            >
              {INDIAN_LANGUAGES.map(lang => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName} ({lang.englishName})
                </option>
              ))}
            </select>
          </div>

          {/* Shop Fields */}
          <div className="space-y-3">
            <div>
              <label className="text-[11px] font-semibold text-ink-secondary block mb-1">{t('settings.shopName')}</label>
              <input
                type="text"
                value={settings.storeName}
                onChange={e => updateSettings({ storeName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm text-ink outline-none focus:border-calm-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-ink-secondary block mb-1">{t('settings.ownerName')}</label>
                <input
                  type="text"
                  value={settings.ownerName}
                  onChange={e => updateSettings({ ownerName: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm text-ink outline-none focus:border-calm-600"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-ink-secondary block mb-1">{t('settings.category')}</label>
                <select
                  value={settings.shopCategory}
                  onChange={e => updateSettings({ shopCategory: e.target.value as ShopCategory })}
                  className="w-full px-2.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none focus:border-calm-600"
                >
                  {SHOP_CATEGORIES.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-ink-secondary block mb-1">{t('settings.upiId')}</label>
                <div className="relative">
                  <QrCode className="w-3.5 h-3.5 text-calm-600 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={settings.storeUpiId}
                    onChange={e => updateSettings({ storeUpiId: e.target.value })}
                    placeholder="shop@ybl"
                    className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none focus:border-calm-600"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-ink-secondary block mb-1">{t('settings.phone')}</label>
                <input
                  type="tel"
                  value={settings.phone}
                  onChange={e => updateSettings({ phone: e.target.value })}
                  placeholder="9876543210"
                  className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none focus:border-calm-600"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="text-[11px] font-semibold text-ink-secondary block mb-1">{t('settings.address')} *</label>
                <input
                  type="text"
                  required
                  value={settings.address}
                  onChange={e => {
                    const nextAddr = e.target.value;
                    const inferred = inferPincodeFromAddress(nextAddr, settings.city);
                    updateSettings({
                      address: nextAddr,
                      ...(inferred ? { pincode: inferred.pincode, ...(inferred.city && !settings.city ? { city: inferred.city } : {}) } : {})
                    });
                  }}
                  placeholder="12 Market Road, Navrangpura, Ahmedabad"
                  className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none focus:border-calm-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-semibold text-ink-secondary block mb-1">{t('settings.city')}</label>
                  <input
                    type="text"
                    value={settings.city}
                    onChange={e => updateSettings({ city: e.target.value })}
                    placeholder="Ahmedabad"
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none focus:border-calm-600"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Pincode</label>
                  <input
                    type="text"
                    maxLength={6}
                    inputMode="numeric"
                    value={settings.pincode || ''}
                    onChange={e => updateSettings({ pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                    placeholder="380009"
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs font-mono text-ink outline-none focus:border-calm-600"
                  />
                </div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-surface-subtle border border-line space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">{t('settings.gstEnabled')}</span>
                <button
                  type="button"
                  onClick={() => updateSettings({ gstEnabled: !settings.gstEnabled })}
                  className={`w-10 h-5 rounded-full transition-colors p-0.5 ${
                    settings.gstEnabled ? 'bg-calm-600' : 'bg-line-strong'
                  }`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white transition-transform ${settings.gstEnabled ? 'translate-x-5' : ''}`} />
                </button>
              </div>
              {settings.gstEnabled && (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <input
                    type="text"
                    value={settings.gstNumber}
                    onChange={e => updateSettings({ gstNumber: e.target.value.toUpperCase() })}
                    placeholder="GSTIN (15 chars)"
                    className="col-span-2 px-2.5 py-2 rounded-lg bg-surface border border-line text-xs font-mono uppercase text-ink outline-none"
                  />
                  <select
                    value={settings.gstRate}
                    onChange={e => updateSettings({ gstRate: Number(e.target.value) })}
                    className="px-2 py-2 rounded-lg bg-surface border border-line text-xs font-mono text-ink outline-none"
                  >
                    <option value={0}>0%</option>
                    <option value={5}>5%</option>
                    <option value={12}>12%</option>
                    <option value={18}>18%</option>
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-ink-secondary block mb-1">{t('settings.openingCash')}</label>
                <input
                  type="number"
                  value={settings.openingCash}
                  onChange={e => updateSettings({ openingCash: Math.max(0, parseFloat(e.target.value) || 0) })}
                  className="w-full px-3 py-2 rounded-xl bg-surface-subtle border border-line text-xs font-mono text-ink outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-ink-secondary block mb-1">{t('settings.openingBank')}</label>
                <input
                  type="number"
                  value={settings.openingBank}
                  onChange={e => updateSettings({ openingBank: Math.max(0, parseFloat(e.target.value) || 0) })}
                  className="w-full px-3 py-2 rounded-xl bg-surface-subtle border border-line text-xs font-mono text-ink outline-none"
                />
              </div>
            </div>

            {/* Optional Home Delivery Toggle */}
            <div className="p-3 rounded-2xl bg-surface-subtle border border-line space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-ink block">Home Delivery Available?</span>
                  <span className="text-[10px] text-ink-muted">Enables delivery address on bills &amp; Shop Card</span>
                </div>
                <button
                  type="button"
                  onClick={() => updateSettings({ offersDelivery: !settings.offersDelivery })}
                  className={`w-10 h-5 rounded-full transition-colors p-0.5 ${
                    settings.offersDelivery ? 'bg-calm-600' : 'bg-line-strong'
                  }`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white transition-transform ${settings.offersDelivery ? 'translate-x-5' : ''}`} />
                </button>
              </div>
              {settings.offersDelivery && (
                <input
                  type="text"
                  value={settings.deliveryRadiusKm || ''}
                  onChange={e => updateSettings({ deliveryRadiusKm: e.target.value })}
                  placeholder="Delivery radius / note (e.g. Within 3 km)"
                  className="w-full px-2.5 py-2 rounded-lg bg-surface border border-line text-xs text-ink outline-none"
                />
              )}
            </div>

            {/* Domain Newsletter Subscription */}
            <div className="p-3 rounded-2xl bg-surface-subtle border border-line space-y-2">
              <span className="text-xs font-semibold text-ink block">
                {settings.shopCategory} Newsletter (Daily / Weekly Email)
              </span>
              <div className="flex gap-1.5">
                <input
                  type="email"
                  value={newsEmail}
                  onChange={e => setNewsEmail(e.target.value)}
                  placeholder="you@shop.in"
                  className="flex-1 px-2.5 py-2 rounded-lg bg-surface border border-line text-xs text-ink outline-none"
                />
                <select
                  value={newsFreq}
                  onChange={e => setNewsFreq(e.target.value as 'daily' | 'weekly')}
                  className="px-2 py-2 rounded-lg bg-surface border border-line text-xs text-ink outline-none"
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                </select>
                <button
                  type="button"
                  onClick={() => subscribeNewsletter(newsEmail, newsFreq)}
                  className="px-3 py-2 rounded-lg bg-calm-600 text-white text-xs font-bold"
                >
                  {settings.newsletterSubscribed ? 'Saved' : 'Join'}
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                data-testid="open-shop-card-btn"
                onClick={handleOpenShopCard}
                className="py-2.5 rounded-xl bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 border border-emerald-600/20 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" />
                Shop Card (₹99 Max)
              </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="py-2.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold"
            >
              {t('settings.done')}
            </button>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-line">
            <button
              type="button"
              data-testid="reset-demo-button"
              onClick={() => { resetAllData(); setSettingsOpen(false); }}
              className="text-xs font-semibold text-ink-muted hover:text-amber-600 flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t('settings.resetDemo')}
            </button>
            <button
              type="button"
              data-testid="signout-button"
              onClick={signOut}
              className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t('settings.signOut')}
            </button>
          </div>
          <div className="h-safe-bottom" />
        </div>
      </div>
    </div>,
    document.body
  );
};
