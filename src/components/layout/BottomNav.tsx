import React from 'react';
import { TabType } from '../../types';
import { Mic, Boxes, TrendingUp, Archive, HandCoins } from 'lucide-react';

interface BottomNavProps {
  currentTab: TabType;
  onSelectTab: (tab: TabType) => void;
  activeBillCount: number;
  udhaarBadgeCount?: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentTab, onSelectTab, activeBillCount, udhaarBadgeCount }) => {
  const tabs = [
    {
      id: 'billing' as TabType,
      label: 'Billing',
      icon: Mic,
      badge: activeBillCount > 0 ? activeBillCount : undefined
    },
    { id: 'stock' as TabType, label: 'Stock', icon: Boxes },
    { id: 'pl' as TabType, label: 'P&L', icon: TrendingUp },
    {
      id: 'udhaar' as TabType,
      label: 'Udhaar',
      icon: HandCoins,
      badge: udhaarBadgeCount && udhaarBadgeCount > 0 ? udhaarBadgeCount : undefined,
      badgeColor: 'bg-amber-500'
    },
    { id: 'vault' as TabType, label: 'Vault', icon: Archive }
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-obsidian-900/95 backdrop-blur-lg border-t border-obsidian-600 pb-safe">
      <div className="max-w-2xl mx-auto flex items-center justify-around h-16 px-2">
        {tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = currentTab === tab.id;

          return (
            <button
              key={tab.id}
              data-testid={`tab-${tab.id}`}
              onClick={() => onSelectTab(tab.id)}
              className={`relative flex flex-col items-center justify-center flex-1 h-full min-h-[48px] py-1 transition-all select-none active:scale-95 ${
                isActive ? 'text-ember' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="relative">
                <Icon
                  className={`w-5 h-5 transition-transform ${
                    isActive ? 'scale-110 stroke-[2.4]' : 'stroke-[1.8]'
                  }`}
                />
                {tab.badge !== undefined && (
                  <span className={`absolute -top-1.5 -right-2.5 ${tab.badgeColor || 'bg-ember'} text-white text-[10px] font-bold px-1.5 rounded-full min-w-[18px] text-center shadow-ember-glow`}>
                    {tab.badge}
                  </span>
                )}
              </div>

              <span
                className={`text-[11px] font-condensed tracking-wider uppercase mt-0.5 ${
                  isActive ? 'font-bold text-ember' : 'font-medium text-slate-400'
                }`}
              >
                {tab.label}
              </span>

              {/* Active Tab Accent Bar */}
              {isActive && (
                <span className="absolute top-0 w-10 h-0.5 bg-ember rounded-full shadow-[0_0_8px_#FF6B2B]" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
