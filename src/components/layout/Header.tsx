import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { RefreshCw, Wifi, Store, RotateCcw, Settings, X, AlertTriangle } from 'lucide-react';
import { isSpeechSupported } from '../../services/speechAdapter';
import { Locale } from '../../types';

const LOCALES: { id: Locale; label: string; native: string }[] = [
  { id: 'en-IN', label: 'EN', native: 'English' },
  { id: 'hi-IN', label: 'हिं', native: 'हिंदी' },
  { id: 'gu-IN', label: 'ગુ', native: 'ગુજ' },
];

export const Header: React.FC = () => {
  const { locale, setLocale, syncStatus, triggerManualSync, resetAllData, syncErrorMessage, settings, updateSettings } = useStore();
  const [showSyncInfo, setShowSyncInfo] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const getSyncColor = () => {
    switch (syncStatus) {
      case 'synced':  return 'bg-emerald-500 shadow-[0_0_8px_#10B981]';
      case 'syncing': return 'bg-amber-500 animate-pulse shadow-[0_0_8px_#F59E0B]';
      case 'offline': return 'bg-rose-500 shadow-[0_0_8px_#EF4444]';
    }
  };
  const getSyncLabel = () => {
    switch (syncStatus) {
      case 'synced':  return 'Cloud Synced';
      case 'syncing': return 'Syncing...';
      case 'offline': return 'Offline (Local)';
    }
  };

  const speechOk = isSpeechSupported();

  return (
    <header className="sticky top-0 z-40 bg-obsidian-900/90 backdrop-blur-md border-b border-obsidian-600">
      {/* Speech unsupported banner */}
      {!speechOk && (
        <div className="bg-amber-500/10 border-b border-amber-500/30 px-4 py-1.5 flex items-center gap-2 text-[11px] text-amber-300">
          <AlertTriangle className="w-3 h-3 shrink-0" />
          <span>Live browser speech recognition works best in Chrome/Edge. Typed input and quick-tap demo commands remain active.</span>
        </div>
      )}

      <div className="px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-ember to-ember-dark flex items-center justify-center shadow-ember-glow">
              <Store className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-condensed text-2xl font-black tracking-wide text-white uppercase leading-none">
                  Vani<span className="text-ember">Vyapar</span>
                </h1>
                <span className="text-[10px] font-semibold bg-obsidian-700 text-slate-300 px-1.5 py-0.5 rounded border border-obsidian-600">
                  वाणी व्यापार
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium tracking-tight">
                Voice-First Retail Operating System
              </p>
            </div>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5">
            {/* 3-Pill Locale Selector */}
            <div className="flex items-center bg-obsidian-800 border border-obsidian-600 rounded-full p-0.5 gap-0.5">
              {LOCALES.map(loc => (
                <button
                  key={loc.id}
                  data-testid={`locale-pill-${loc.id}`}
                  onClick={() => setLocale(loc.id)}
                  title={loc.native}
                  className={`px-2.5 py-1 rounded-full text-xs font-bold transition-all ${
                    locale === loc.id
                      ? 'bg-ember text-white shadow-ember-glow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {loc.label}
                </button>
              ))}
            </div>

            {/* Sync Status */}
            <div className="relative">
              <button
                data-testid="sync-status-indicator"
                onClick={() => setShowSyncInfo(!showSyncInfo)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-obsidian-800 border border-obsidian-600 hover:border-slate-500 transition-colors text-xs font-mono text-slate-300"
                title="Cloud Sync Status"
              >
                <span className={`w-2.5 h-2.5 rounded-full ${getSyncColor()}`} />
                <span className="hidden sm:inline text-[11px]">{getSyncLabel()}</span>
              </button>

              {showSyncInfo && (
                <div className="absolute right-0 mt-2 w-64 bg-obsidian-800 border border-obsidian-600 rounded-xl p-3 shadow-2xl z-50 text-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-obsidian-700">
                    <span className="font-semibold text-slate-200">Cloud Sync Status</span>
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${getSyncColor()}`} />
                      <span className="text-[11px] font-mono text-slate-400">{getSyncLabel()}</span>
                    </div>
                  </div>
                  <p className="text-slate-400 mt-2 text-[11px] leading-relaxed">
                    {syncStatus === 'synced'
                      ? 'All catalog items and bill receipts are synchronized with the cloud backend.'
                      : syncStatus === 'syncing'
                      ? 'Sync in progress with cloud server...'
                      : `Running in local-first offline storage. ${syncErrorMessage || 'Will sync when connection restores.'}`}
                  </p>
                  <div className="mt-3 flex items-center justify-between pt-2 border-t border-obsidian-700">
                    <button
                      onClick={() => { triggerManualSync(); setShowSyncInfo(false); }}
                      className="flex items-center gap-1 px-2.5 py-1 bg-ember/20 hover:bg-ember/30 text-ember font-medium rounded text-[11px] transition-colors"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Sync Now
                    </button>
                    <button onClick={() => setShowSyncInfo(false)} className="text-slate-400 hover:text-white text-[11px]">Close</button>
                  </div>
                </div>
              )}
            </div>

            {/* Settings */}
            <button
              data-testid="settings-button"
              onClick={() => setShowSettings(true)}
              className="p-1.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 text-slate-400 hover:text-white border border-obsidian-600 transition-colors"
              title="Store Settings"
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Reset */}
            <button
              data-testid="reset-demo-button"
              onClick={resetAllData}
              className="p-1.5 rounded-lg bg-obsidian-800 hover:bg-obsidian-700 text-slate-400 hover:text-white border border-obsidian-600 transition-colors"
              title="Reset to Initial Demo State"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Privacy note under voice bar */}
        <div className="max-w-2xl mx-auto mt-1">
          <p className="text-[10px] text-slate-500 text-center">
            Voice audio is processed via the browser's speech engine; raw audio never leaves your device.
          </p>
        </div>
      </div>

      {/* Settings Modal — bottom-sheet on mobile, centered on larger screens */}
      {showSettings && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex flex-col justify-end sm:justify-center sm:items-center overflow-y-auto"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="bg-obsidian-800 border border-obsidian-600 rounded-t-3xl sm:rounded-2xl w-full sm:max-w-sm shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            {/* Drag handle (mobile feel) */}
            <div className="flex justify-center pt-3 pb-1 sm:hidden">
              <div className="w-10 h-1 rounded-full bg-obsidian-500" />
            </div>

            <div className="px-5 pb-6 pt-3">
              {/* Header */}
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-condensed font-bold text-lg text-white uppercase tracking-wide">
                  Store Settings
                </h2>
                <button
                  onClick={() => setShowSettings(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-obsidian-700 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-5">
                {/* Store Name */}
                <div>
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                    Store Name
                  </label>
                  <input
                    type="text"
                    value={settings.storeName}
                    onChange={e => updateSettings({ storeName: e.target.value })}
                    className="w-full px-3.5 py-3 rounded-xl bg-obsidian-900 border border-obsidian-600 text-sm text-white outline-none focus:border-ember transition-colors"
                    placeholder="e.g. Ramesh General Store"
                  />
                </div>

                {/* UPI ID */}
                <div>
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                    UPI ID
                  </label>
                  <input
                    type="text"
                    inputMode="email"
                    value={settings.storeUpiId}
                    onChange={e => updateSettings({ storeUpiId: e.target.value })}
                    className="w-full px-3.5 py-3 rounded-xl bg-obsidian-900 border border-obsidian-600 text-sm text-white outline-none focus:border-ember transition-colors"
                    placeholder="yourname@ybl  or  9876543210@paytm"
                  />
                  <p className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1">
                    <span className="text-ember">★</span>
                    Required for UPI QR code on receipts
                  </p>
                </div>

                {/* Save Button */}
                <button
                  onClick={() => setShowSettings(false)}
                  className="w-full py-3.5 bg-gradient-to-r from-ember to-ember-dark hover:from-ember-light hover:to-ember text-white text-sm font-bold rounded-xl transition-all shadow-ember-glow active:scale-95"
                >
                  Save Settings
                </button>

                {/* Safe area padding for iOS home bar */}
                <div className="h-safe-bottom" />
              </div>
            </div>
          </div>
        </div>
      )}

    </header>
  );
};
