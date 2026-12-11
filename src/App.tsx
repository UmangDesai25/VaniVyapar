import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from './context/StoreContext';
import { TabType, Bill } from './types';
import { Header } from './components/layout/Header';
import { BottomNav } from './components/layout/BottomNav';
import { SettingsModal } from './components/layout/SettingsModal';
import { ShopCardModal } from './components/common/ShopCardModal';
import { AccountSwitcherModal } from './components/auth/AccountSwitcherModal';
import { ToastContainer } from './components/layout/ToastContainer';
import { BillingTab } from './components/billing/BillingTab';
import { StockTab } from './components/stock/StockTab';
import { PLTab } from './components/pl/PLTab';
import { VaultTab } from './components/vault/VaultTab';
import { UdhaarTab } from './components/udhaar/UdhaarTab';
import { CashBookTab } from './components/cashbook/CashBookTab';
import { GstTab } from './components/gst/GstTab';
import { ManagerTab } from './components/manager/ManagerTab';
import { CounterTerminalTab } from './components/terminal/CounterTerminalTab';
import { WalletTab } from './components/wallet/WalletTab';
import { ReceiptModal } from './components/vault/ReceiptModal';
import { AuthPage } from './components/auth/AuthPage';
import { PackagesPage } from './components/auth/PackagesPage';
import { OnboardingPage } from './components/auth/OnboardingPage';

export const App: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<TabType>('billing');
  const [selectedReceiptBill, setSelectedReceiptBill] = useState<Bill | null>(null);

  const {
    authUser,
    settings,
    activeBillItems,
    udhaarKhata,
    vendorKhata,
    isPackagesOpen,
    setPackagesOpen
  } = useStore();

  const udhaarBadgeCount =
    udhaarKhata.filter(e => e.totalOutstanding > 0).length +
    vendorKhata.filter(v => v.totalPayable > 0).length;

  const handleOpenReceipt = (bill: Bill) => setSelectedReceiptBill(bill);
  const handleCloseReceipt = () => setSelectedReceiptBill(null);

  // 1. Login / Sign-In Gate
  if (!authUser) {
    return (
      <>
        <AuthPage />
        <ToastContainer />
      </>
    );
  }

  // 2. Packages / Plans Gate right after Sign-In
  if (!settings.planSelected) {
    return (
      <>
        <PackagesPage />
        <ToastContainer />
      </>
    );
  }

  // 3. Shop Onboarding Gate
  if (!settings.onboardingCompleted) {
    return (
      <>
        <OnboardingPage />
        <ToastContainer />
      </>
    );
  }

  // 4. Main Calm Workspace
  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col antialiased">
      <Header />

      <main className="flex-1 w-full md:pl-52 overflow-x-hidden">
        {currentTab === 'billing' && (
          <BillingTab
            onNavigateToVault={() => setCurrentTab('vault')}
            onOpenReceipt={handleOpenReceipt}
          />
        )}
        {currentTab === 'stock' && <StockTab />}
        {currentTab === 'udhaar' && <UdhaarTab />}
        {currentTab === 'cashbook' && <CashBookTab />}
        {currentTab === 'pl' && <PLTab />}
        {currentTab === 'gst' && <GstTab />}
        {currentTab === 'vault' && <VaultTab onOpenReceipt={handleOpenReceipt} />}
        {currentTab === 'manager' && <ManagerTab />}
        {currentTab === 'terminal' && <CounterTerminalTab />}
        {currentTab === 'wallet' && <WalletTab />}
      </main>

      <BottomNav
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        activeBillCount={activeBillItems.reduce((acc, i) => acc + i.qty, 0)}
        udhaarBadgeCount={udhaarBadgeCount}
      />

      <SettingsModal />
      <ShopCardModal />
      <AccountSwitcherModal onNavigateToUdhaar={() => setCurrentTab('udhaar')} />
      <ReceiptModal bill={selectedReceiptBill} onClose={handleCloseReceipt} />
      <ToastContainer />

      {/* Upgrade Plan Modal triggered from Settings */}
      {isPackagesOpen &&
        createPortal(
          <div
            data-testid="packages-upgrade-modal"
            className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-sm overflow-y-auto p-3 sm:p-6"
            onClick={() => setPackagesOpen(false)}
          >
            <div
              className="bg-canvas border border-line rounded-3xl max-w-4xl mx-auto shadow-calm-lg"
              onClick={e => e.stopPropagation()}
            >
              <PackagesPage isModal onClose={() => setPackagesOpen(false)} />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default App;
