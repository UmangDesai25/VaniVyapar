import React from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../../context/StoreContext';
import { INDIAN_LANGUAGES } from '../../i18n/translations';
import { inferPincodeFromAddress } from '../../utils/pincodeLookup';
import { triggerFileDownload } from '../../utils/receiptGen';
import {
  X, QrCode, Share2, RotateCcw, LogOut, Crown, Globe, ArrowUpRight, Lock, Radio, Users, Download, Upload, Database, Sparkles, Trash2
} from 'lucide-react';

export const SettingsModal: React.FC = () => {
  const {
    authUser,
    savedAccounts,
    isSettingsOpen,
    setSettingsOpen,
    setPackagesOpen,
    setShopCardOpen,
    setAccountSwitcherOpen,
    settings,
    updateSettings,
    liveConnectedDevices,
    setLocale,
    subscribeNewsletter,
    resetAllData,
    requestSignOut,
    exportFullBackup,
    importFullBackup,
    storageEngine,
    merchantVocabAliases,
    removeMerchantVocabAlias,
    catalog,
    addToast,
    t
  } = useStore();
  const [newsEmail, setNewsEmail] = React.useState(settings.newsletterEmail || '');
  const [newsFreq, setNewsFreq] = React.useState<'daily' | 'weekly'>(settings.newsletterFrequency || 'weekly');
  const [syncCodeDraft, setSyncCodeDraft] = React.useState(settings.shopSyncId || 'default-shop');
  const [restoreFeedback, setRestoreFeedback] = React.useState<{ ok: boolean; msg: string } | null>(null);
  const backupFileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    setSyncCodeDraft(settings.shopSyncId || 'default-shop');
  }, [settings.shopSyncId, isSettingsOpen]);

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
                <label className="text-[11px] font-semibold text-ink-secondary block mb-1 flex items-center gap-1">
                  <span>{t('settings.category')}</span>
                  <Lock className="w-3 h-3 text-ink-muted" />
                </label>
                <div
                  data-testid="settings-locked-category"
                  title="Shop category is locked after onboarding so your Stock, GST & Khata ledger remain consistent."
                  className="w-full px-3 py-2.5 rounded-xl bg-surface-muted/70 border border-line text-xs font-semibold text-ink-secondary flex items-center justify-between gap-2 select-none"
                >
                  <span className="truncate">{settings.shopCategory}</span>
                  <span className="text-[10px] font-bold uppercase tracking-wide text-ink-muted shrink-0">
                    Locked
                  </span>
                </div>
              </div>
            </div>

            {/* Real-Time Multi-Device & Multi-Branch Shop Sync */}
            <div className="p-3 rounded-2xl bg-surface-subtle border border-line space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Radio className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-ink">
                      Real-Time Multi-Device &amp; Branch Sync
                    </p>
                    <p className="text-[10px] text-ink-muted">
                      Same code syncs multiple devices live; use a new code for a 2nd shop location.
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold shrink-0">
                  {liveConnectedDevices} {liveConnectedDevices === 1 ? 'Device' : 'Devices'} Live
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  data-testid="settings-shop-sync-input"
                  value={syncCodeDraft}
                  onChange={e => setSyncCodeDraft(e.target.value)}
                  placeholder="e.g. main-shop or branch-2"
                  className="flex-1 px-3 py-2 rounded-xl bg-surface border border-line text-xs font-mono text-ink outline-none focus:border-calm-600"
                />
                <button
                  type="button"
                  data-testid="settings-shop-sync-apply"
                  onClick={() => {
                    const cleaned = syncCodeDraft.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-') || 'default-shop';
                    setSyncCodeDraft(cleaned);
                    updateSettings({ shopSyncId: cleaned });
                  }}
                  className="px-3 py-2 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold shrink-0"
                >
                  Connect
                </button>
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

            {/* Backup & Restore Shop Data (.json) — IndexedDB Free Persistence */}
            <div data-testid="backup-restore-section" className="p-3.5 rounded-2xl bg-surface-subtle border border-line space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-ink">Backup &amp; Restore Shop Data (.json)</p>
                    <p className="text-[10px] text-ink-muted">
                      Stored locally in {storageEngine} (no 5 MB limit). Save backups to WhatsApp or Google Drive.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="download-backup-json-btn"
                  onClick={() => {
                    const backup = exportFullBackup();
                    const slug = (settings.storeName || 'vanivyapar').toLowerCase().replace(/[^a-z0-9]+/g, '-');
                    const dateStr = new Date().toISOString().slice(0, 10);
                    triggerFileDownload(
                      `${slug}-backup-${dateStr}.json`,
                      JSON.stringify(backup, null, 2),
                      'application/json'
                    );
                    addToast('Full shop JSON backup downloaded!', 'success', 'Backup Saved');
                  }}
                  className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Full Backup</span>
                </button>

                <button
                  type="button"
                  data-testid="trigger-restore-backup-btn"
                  onClick={() => backupFileInputRef.current?.click()}
                  className="py-2 px-3 rounded-xl bg-surface hover:bg-surface-muted border border-line text-ink text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5 text-calm-600" />
                  <span>Restore from Backup</span>
                </button>
                <input
                  ref={backupFileInputRef}
                  data-testid="restore-backup-json-input"
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={async e => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    const text = await file.text();
                    const res = await importFullBackup(text);
                    setRestoreFeedback({ ok: res.success, msg: res.message });
                    if (!res.success) addToast(res.message, 'error', 'Invalid Backup');
                  }}
                />
              </div>

              {restoreFeedback && (
                <p className={`text-[11px] font-semibold px-2.5 py-1.5 rounded-lg ${
                  restoreFeedback.ok
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                }`}>
                  {restoreFeedback.msg}
                </p>
              )}
            </div>

            {/* Learned Shop Voice Aliases */}
            {Object.keys(merchantVocabAliases).length > 0 && (
              <div className="p-3 rounded-2xl bg-surface-subtle border border-line space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-calm-600" />
                    Learned Voice Aliases ({Object.keys(merchantVocabAliases).length})
                  </span>
                </div>
                <div className="space-y-1 max-h-28 overflow-y-auto">
                  {Object.entries(merchantVocabAliases).map(([phrase, skuId]) => {
                    const prod = catalog.find(p => p.id === skuId);
                    return (
                      <div key={phrase} className="flex items-center justify-between text-[11px] bg-surface px-2.5 py-1.5 rounded-lg border border-line">
                        <span className="truncate pr-2 text-ink-secondary">
                          <strong className="text-ink">"{phrase}"</strong> → {prod?.name || skuId}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeMerchantVocabAlias(phrase)}
                          className="text-ink-muted hover:text-rose-600 shrink-0"
                          title="Remove learned alias"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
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

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-line">
            <button
              type="button"
              data-testid="reset-demo-button"
              onClick={() => { resetAllData(); setSettingsOpen(false); }}
              className="text-xs font-semibold text-ink-muted hover:text-amber-600 flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t('settings.resetDemo')}
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                data-testid="change-account-button"
                onClick={() => {
                  setSettingsOpen(false);
                  setAccountSwitcherOpen(true);
                }}
                className="text-xs font-bold text-calm-600 hover:text-calm-700 flex items-center gap-1"
                title={authUser?.email || authUser?.phone || 'Switch between saved shop accounts'}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Change Account{savedAccounts.length > 1 ? ` (${savedAccounts.length})` : ''}</span>
              </button>
              <button
                type="button"
                data-testid="signout-button"
                onClick={() => {
                  setSettingsOpen(false);
                  requestSignOut();
                }}
                className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" />
                {t('settings.signOut')}
              </button>
            </div>
          </div>
          <div className="h-safe-bottom" />
        </div>
      </div>
    </div>,
    document.body
  );
};
