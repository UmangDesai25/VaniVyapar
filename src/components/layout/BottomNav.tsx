import React, { useState } from 'react';
import { TabType } from '../../types';
import { useStore } from '../../context/StoreContext';
import {
  Mic, Boxes, TrendingUp, Archive, BookOpen, Wallet, Calculator, Bot, Cpu, CreditCard, Menu, X
} from 'lucide-react';

interface BottomNavProps {
  currentTab: TabType;
  onSelectTab: (tab: TabType) => void;
  activeBillCount: number;
  udhaarBadgeCount?: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentTab,
  onSelectTab,
  activeBillCount,
  udhaarBadgeCount
}) => {
  const { t } = useStore();
  const [moreOpen, setMoreOpen] = useState(false);

  const allTabs = [
    {
      id: 'billing' as TabType,
      label: t('nav.billing'),
      desktopLabel: t('nav.billing'),
      icon: Mic,
      badge: activeBillCount > 0 ? activeBillCount : undefined,
      badgeColor: 'bg-calm-600'
    },
    { id: 'stock' as TabType, label: t('nav.stock'), desktopLabel: t('nav.stock'), icon: Boxes },
    {
      id: 'udhaar' as TabType,
      label: t('nav.udhaar'),
      desktopLabel: t('nav.udhaar'),
      icon: BookOpen,
      badge: udhaarBadgeCount && udhaarBadgeCount > 0 ? udhaarBadgeCount : undefined,
      badgeColor: 'bg-amber-500'
    },
    { id: 'cashbook' as TabType, label: t('nav.cash'), desktopLabel: t('nav.cashFull'), icon: Wallet },
    { id: 'pl' as TabType, label: t('nav.pl'), desktopLabel: t('nav.pl'), icon: TrendingUp },
    { id: 'gst' as TabType, label: t('nav.gst'), desktopLabel: 'GST & Tax', icon: Calculator },
    { id: 'vault' as TabType, label: t('nav.vault'), desktopLabel: t('nav.vault'), icon: Archive },
    { id: 'manager' as TabType, label: t('nav.manager'), desktopLabel: 'AI Manager', icon: Bot },
    { id: 'terminal' as TabType, label: t('nav.terminal'), desktopLabel: 'Smart Counter', icon: Cpu },
    { id: 'wallet' as TabType, label: t('nav.wallet'), desktopLabel: 'Wallet & Plans', icon: CreditCard }
  ];

  // Primary 4 mobile tabs + More drawer for Cash, GST, Vault, Manager
  const mobilePrimaryIds: TabType[] = ['billing', 'stock', 'udhaar', 'pl'];
  const mobilePrimaryTabs = allTabs.filter(tab => mobilePrimaryIds.includes(tab.id));
  const mobileMoreTabs = allTabs.filter(tab => !mobilePrimaryIds.includes(tab.id));
  const isMoreActive = mobileMoreTabs.some(tab => tab.id === currentTab);

  return (
    <>
      {/* Mobile More Drawer */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex flex-col justify-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="bg-surface border-t border-line rounded-t-3xl p-5 space-y-3 shadow-calm-lg"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-ink">More Business Tools</span>
              <button onClick={() => setMoreOpen(false)} className="p-1.5 text-ink-muted hover:text-ink">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {mobileMoreTabs.map(tab => {
                const Icon = tab.icon;
                const active = currentTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    data-testid={`tab-${tab.id}`}
                    onClick={() => { onSelectTab(tab.id); setMoreOpen(false); }}
                    className={`p-3.5 rounded-2xl border text-left flex items-center gap-2.5 transition-all ${
                      active
                        ? 'bg-calm-50 dark:bg-calm-800/30 border-calm-600 text-calm-700 dark:text-calm-200 font-bold'
                        : 'bg-surface-subtle border-line text-ink'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-calm-600 shrink-0" />
                    <span className="text-xs font-bold">{tab.desktopLabel}</span>
                  </button>
                );
              })}
            </div>
            <div className="h-safe-bottom" />
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur-lg border-t border-line pb-safe">
        <div className="max-w-xl mx-auto flex items-center justify-around h-16 px-1">
          {mobilePrimaryTabs.map(tab => {
            const Icon = tab.icon;
            const isActive = currentTab === tab.id;

            return (
              <button
                key={tab.id}
                data-testid={`tab-${tab.id}`}
                onClick={() => onSelectTab(tab.id)}
                className={`relative flex flex-col items-center justify-center flex-1 h-full min-h-[48px] py-1 transition-all select-none active:scale-95 ${
                  isActive ? 'text-calm-600 dark:text-calm-200' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <div className="relative">
                  <Icon className={`w-[19px] h-[19px] ${isActive ? 'scale-105 stroke-[2.2]' : 'stroke-[1.75]'}`} />
                  {tab.badge !== undefined && (
                    <span className={`absolute -top-1.5 -right-2.5 ${tab.badgeColor || 'bg-calm-600'} text-white text-[9px] font-bold px-1.5 rounded-full min-w-[16px] text-center`}>
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className={`text-[10px] tracking-tight mt-0.5 truncate max-w-[56px] ${isActive ? 'font-bold' : 'font-medium'}`}>
                  {tab.label}
                </span>
                {isActive && <span className="absolute top-0 w-7 h-0.5 bg-calm-600 rounded-full" />}
              </button>
            );
          })}

          <button
            type="button"
            data-testid="tab-more"
            onClick={() => setMoreOpen(true)}
            className={`relative flex flex-col items-center justify-center flex-1 h-full min-h-[48px] py-1 transition-all select-none ${
              isMoreActive ? 'text-calm-600 dark:text-calm-200' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Menu className="w-[19px] h-[19px]" />
            <span className={`text-[10px] tracking-tight mt-0.5 ${isMoreActive ? 'font-bold' : 'font-medium'}`}>
              {t('nav.more')}
            </span>
            {isMoreActive && <span className="absolute top-0 w-7 h-0.5 bg-calm-600 rounded-full" />}
          </button>
        </div>
      </nav>

      {/* Tablet/Desktop Calm Left Rail */}
      <aside className="hidden md:flex fixed left-0 top-[57px] bottom-0 w-52 bg-surface border-r border-line flex-col p-3 gap-1 z-30 overflow-y-auto">
        <p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted px-3 py-1.5">
          {t('nav.workspace')}
        </p>
        {allTabs.map(tab => {
          const Icon = tab.icon;
          const isActive = currentTab === tab.id;
          return (
            <button
              key={tab.id}
              data-testid={`sidebar-tab-${tab.id}`}
              onClick={() => onSelectTab(tab.id)}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm transition-all ${
                isActive
                  ? 'bg-calm-50 dark:bg-calm-800/30 text-calm-700 dark:text-calm-200 font-bold border border-calm-200/70 dark:border-calm-700/40'
                  : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.desktopLabel}</span>
              </span>
              {tab.badge !== undefined && (
                <span className={`${tab.badgeColor || 'bg-calm-600'} text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </aside>
    </>
  );
};
