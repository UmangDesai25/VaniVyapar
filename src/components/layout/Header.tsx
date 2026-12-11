import React, { useState, useEffect } from 'react';
import { useStore } from '../../context/StoreContext';
import {
  RefreshCw, Settings, Sun, Moon, Globe, ChevronDown, CreditCard, Download, X, Users, Database, Mic, MicOff
} from 'lucide-react';
import { subscribeSpeechStatus, getSpeechStatusSnapshot, SpeechStatusSnapshot } from '../../services/speechAdapter';
import { INDIAN_LANGUAGES, getLanguageMeta } from '../../i18n/translations';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const Header: React.FC = () => {
  const {
    locale,
    setLocale,
    setSecondaryLocale,
    syncStatus,
    liveConnectedDevices,
    triggerManualSync,
    syncErrorMessage,
    storageEngine,
    settings,
    setSettingsOpen,
    setShopCardOpen,
    setAccountSwitcherOpen,
    toggleTheme,
    authUser,
    t
  } = useStore();

  const [showSyncInfo, setShowSyncInfo] = useState(false);
  const [showLangPicker, setShowLangPicker] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [speechStatus, setSpeechStatus] = useState<SpeechStatusSnapshot>(() => getSpeechStatusSnapshot());
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [installDismissed, setInstallDismissed] = useState(() => {
    try {
      return localStorage.getItem('vanivyapar_install_dismissed') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const standaloneCheck =
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(Boolean(standaloneCheck));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    const unsubSpeech = subscribeSpeechStatus(snap => setSpeechStatus(snap));

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      unsubSpeech();
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const handleDismissInstall = (e: React.MouseEvent) => {
    e.stopPropagation();
    setInstallDismissed(true);
    try {
      localStorage.setItem('vanivyapar_install_dismissed', '1');
    } catch {
      // ignore storage failure
    }
  };

  const secondaryMeta = getLanguageMeta(settings.secondaryLocale || 'hi-IN');

  const getSyncColor = () => {
    switch (syncStatus) {
      case 'synced':  return 'bg-emerald-500';
      case 'syncing': return 'bg-amber-500 animate-pulse';
      case 'offline': return 'bg-rose-500';
    }
  };
  const getSyncLabel = () => {
    switch (syncStatus) {
      case 'synced':  return t('header.synced');
      case 'syncing': return t('header.syncing');
      case 'offline': return t('header.offline');
    }
  };

  const voiceMicOnline = isOnline && speechStatus.isOnline && !speechStatus.hasNetworkError;

  return (
    <header className="sticky top-0 z-40 w-full bg-surface/90 backdrop-blur-md border-b border-line">
      <div className="px-3 sm:px-5 py-2.5">
        <div className="w-full flex items-center justify-between gap-3">
          {/* Brand & Active Shop — Anchored Far Left */}
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo-mark.png"
              alt="VaniVyapar Logo"
              data-testid="header-brand-logo"
              className="w-10 h-10 rounded-xl object-contain border border-line bg-white p-0.5 shrink-0 shadow-calm"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-ink truncate">
                  {settings.storeName || 'VaniVyapar'}
                </h1>
                <span className="hidden md:inline-block text-[10px] font-semibold bg-calm-50 dark:bg-calm-800/30 text-calm-700 dark:text-calm-200 px-2 py-0.5 rounded-full border border-calm-200 dark:border-calm-700/50 truncate">
                  {settings.shopCategory}
                </span>
              </div>
              <p className="text-[11px] text-ink-muted truncate">
                VaniVyapar · {authUser?.name || settings.ownerName || 'Smart Retail'}
              </p>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Truthful Dual Offline-Status Badges */}
            <div className="flex items-center gap-1.5">
              {/* Badge 1: Ledger & Cart backed by IndexedDB */}
              <div
                data-testid="ledger-offline-badge"
                title={`Ledger, Stock & Cart saved locally in ${storageEngine} — 100% offline safe`}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-semibold bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 whitespace-nowrap"
              >
                <Database className="w-3 h-3 shrink-0" />
                <span className="hidden xl:inline">Ledger &amp; Cart: Offline Safe</span>
                <span className="hidden sm:inline xl:hidden">Ledger: Safe</span>
                <span className="sm:hidden">Safe</span>
              </div>

              {/* Badge 2: Voice Mic live online/error state */}
              <div
                data-testid="voice-mic-status-badge"
                title={
                  voiceMicOnline
                    ? speechStatus.hasSttApiKey
                      ? 'Voice Mic online with configured Speech API'
                      : 'Online — configure VITE_STT_API_KEY in .env or use Tap Staples'
                    : 'Internet/Speech unavailable — use Top 12 Tap Staples or typed input'
                }
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  voiceMicOnline
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-500/10 border-amber-500/40 text-amber-700 dark:text-amber-300'
                }`}
              >
                {voiceMicOnline ? (
                  <Mic className="w-3 h-3 shrink-0" />
                ) : (
                  <MicOff className="w-3 h-3 shrink-0 text-amber-600" />
                )}
                <span className="hidden xl:inline">
                  {voiceMicOnline ? 'Voice Mic: Online' : 'Voice Mic: Offline — Use Tap Staples'}
                </span>
                <span className="hidden sm:inline xl:hidden">
                  {voiceMicOnline ? 'Mic: Online' : 'Mic: Offline'}
                </span>
                <span className="sm:hidden">
                  {voiceMicOnline ? 'Mic On' : 'Tap Mode'}
                </span>
              </div>
            </div>

            {/* Custom Dismissible PWA Install Pill */}
            {deferredPrompt && !isStandalone && !installDismissed && (
              <div
                data-testid="pwa-install-pill"
                className="flex items-center bg-calm-600 text-white rounded-full pl-2.5 pr-1 py-1 shadow-calm text-[11px] font-bold"
              >
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="flex items-center gap-1.5 pr-1 hover:opacity-90 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Install App</span>
                  <span className="sm:hidden">Install</span>
                </button>
                <button
                  type="button"
                  onClick={handleDismissInstall}
                  aria-label="Dismiss install prompt"
                  className="p-0.5 rounded-full hover:bg-white/20 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* 2 Quick Language Pills (EN + Active Indian Language, default हिं) + 23-Language Selector */}
            <div className="relative flex items-center gap-1">
              <div className="flex items-center bg-surface-muted border border-line rounded-full p-0.5 gap-0.5">
                <button
                  type="button"
                  data-testid="locale-pill-en-IN"
                  onClick={() => setLocale('en-IN')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all ${
                    locale === 'en-IN'
                      ? 'bg-calm-600 text-white shadow-calm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  data-testid={`locale-pill-${secondaryMeta.code}`}
                  onClick={() => setLocale(secondaryMeta.code)}
                  title={`${secondaryMeta.nativeName} (${secondaryMeta.englishName})`}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all ${
                    locale !== 'en-IN'
                      ? 'bg-calm-600 text-white shadow-calm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {secondaryMeta.short}
                </button>
              </div>

              <button
                type="button"
                data-testid="open-23-languages-btn"
                onClick={() => setShowLangPicker(!showLangPicker)}
                className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-surface-subtle hover:bg-surface-muted border border-line text-[11px] font-semibold text-ink-secondary hover:text-ink transition-colors"
                title={t('header.chooseLanguage')}
              >
                <Globe className="w-3.5 h-3.5 text-calm-600" />
                <span className="hidden sm:inline">{t('header.languages23')}</span>
                <ChevronDown className="w-3 h-3" />
              </button>

              {showLangPicker && (
                <div
                  data-testid="language-picker-dropdown"
                  className="absolute right-0 top-10 w-72 max-h-80 overflow-y-auto bg-surface border border-line rounded-2xl p-2 shadow-calm-lg z-50"
                >
                  <p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted px-2 py-1.5 border-b border-line mb-1">
                    {t('header.chooseLanguage')}
                  </p>
                  <div className="grid grid-cols-1 gap-0.5">
                    {INDIAN_LANGUAGES.map(lang => {
                      const active = locale === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          data-testid={`lang-option-${lang.code}`}
                          onClick={() => {
                            if (lang.code === 'en-IN') setLocale('en-IN');
                            else setSecondaryLocale(lang.code);
                            setShowLangPicker(false);
                          }}
                          className={`w-full px-2.5 py-2 rounded-xl text-left text-xs flex items-center justify-between transition-colors ${
                            active
                              ? 'bg-calm-600 text-white font-bold'
                              : 'hover:bg-surface-subtle text-ink'
                          }`}
                        >
                          <span>
                            {lang.nativeName}{' '}
                            <span className={active ? 'text-white/80' : 'text-ink-muted'}>
                              ({lang.englishName})
                            </span>
                          </span>
                          <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                            active ? 'bg-white/20 text-white' : 'bg-surface-muted text-ink-muted'
                          }`}>
                            {lang.short}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-surface-subtle hover:bg-surface-muted text-ink-secondary hover:text-ink border border-line transition-colors"
              title={settings.theme === 'dark' ? 'Switch to Calm Daylight' : 'Switch to Calm Night'}
            >
              {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Sync Indicator */}
            <div className="relative">
              <button
                type="button"
                data-testid="sync-status-indicator"
                onClick={() => setShowSyncInfo(!showSyncInfo)}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-surface-subtle border border-line hover:border-line-strong transition-colors text-[11px] font-medium text-ink-secondary"
                title="Cloud Sync Status"
              >
                <span className={`w-2 h-2 rounded-full ${getSyncColor()}`} />
                <span className="hidden sm:inline">
                  {syncStatus === 'synced' && liveConnectedDevices > 1
                    ? `Live • ${liveConnectedDevices}`
                    : getSyncLabel()}
                </span>
              </button>

              {showSyncInfo && (
                <div className="absolute right-0 mt-2 w-64 bg-surface border border-line rounded-2xl p-3.5 shadow-calm-lg z-50 text-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-line">
                    <span className="font-bold text-ink">Real-Time Sync</span>
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${getSyncColor()}`} />
                      <span className="text-[11px] font-mono text-ink-muted">{getSyncLabel()}</span>
                    </div>
                  </div>
                  <p className="text-ink-secondary mt-2 text-[11px] leading-relaxed">
                    {syncStatus === 'synced'
                      ? `Live on "${settings.shopSyncId || 'default-shop'}" (${liveConnectedDevices} active ${liveConnectedDevices === 1 ? 'device' : 'devices'}). Stock, bills & khata update in real time.`
                      : syncStatus === 'syncing'
                      ? 'Syncing changes...'
                      : `Offline local-first storage active. ${syncErrorMessage || ''}`}
                  </p>
                  <div className="mt-3 flex items-center justify-between pt-2 border-t border-line">
                    <button
                      type="button"
                      onClick={() => { triggerManualSync(); setShowSyncInfo(false); }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-calm-600/10 hover:bg-calm-600/20 text-calm-700 dark:text-calm-200 font-semibold rounded-lg text-[11px]"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Sync Now
                    </button>
                    <button type="button" onClick={() => setShowSyncInfo(false)} className="text-ink-muted hover:text-ink text-[11px]">
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Change Account shortcut */}
            <button
              type="button"
              data-testid="header-change-account-btn"
              onClick={() => setAccountSwitcherOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-surface-subtle hover:bg-surface-muted text-ink-secondary hover:text-ink border border-line transition-colors text-[11px] font-semibold"
              title="Change Account / Switch Shop"
            >
              <Users className="w-3.5 h-3.5 text-calm-600" />
              <span className="hidden md:inline">Change Account</span>
            </button>

            {/* Digital Shop Card shortcut */}
            <button
              type="button"
              data-testid="header-shop-card-btn"
              onClick={() => setShopCardOpen(true)}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-surface-subtle hover:bg-surface-muted text-ink-secondary hover:text-ink border border-line transition-colors text-[11px] font-semibold"
              title="Digital Shop Card"
            >
              <CreditCard className="w-3.5 h-3.5 text-calm-600" />
              <span>Shop Card</span>
            </button>

            {/* Settings Button — Opens Root Portal Modal */}
            <button
              type="button"
              data-testid="settings-button"
              onClick={() => setSettingsOpen(true)}
              className="p-2 rounded-xl bg-surface-subtle hover:bg-surface-muted text-ink-secondary hover:text-ink border border-line transition-colors"
              title={t('settings.title')}
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
