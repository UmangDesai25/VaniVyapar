import React, { useState } from 'react';
import { useStore } from './context/StoreContext';
import { TabType, Bill } from './types';
import { Header } from './components/layout/Header';
import { BottomNav } from './components/layout/BottomNav';
import { ToastContainer } from './components/layout/ToastContainer';
import { BillingTab } from './components/billing/BillingTab';
import { StockTab } from './components/stock/StockTab';
import { PLTab } from './components/pl/PLTab';
import { VaultTab } from './components/vault/VaultTab';
import { UdhaarTab } from './components/udhaar/UdhaarTab';
import { ReceiptModal } from './components/vault/ReceiptModal';

export const App: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<TabType>('billing');
  const [selectedReceiptBill, setSelectedReceiptBill] = useState<Bill | null>(null);

  const { activeBillItems, udhaarKhata } = useStore();

  const udhaarBadgeCount = udhaarKhata.filter(e => e.totalOutstanding > 0).length;

  const handleOpenReceipt = (bill: Bill) => setSelectedReceiptBill(bill);
  const handleCloseReceipt = () => setSelectedReceiptBill(null);

  return (
    <div className="min-h-screen bg-obsidian-900 text-slate-100 flex flex-col antialiased selection:bg-ember selection:text-white">
      {/* Top Fixed Header */}
      <Header />

      {/* Main Content */}
      <main className="flex-1 w-full max-w-2xl mx-auto overflow-x-hidden">
        {currentTab === 'billing' && (
          <BillingTab
            onNavigateToVault={() => setCurrentTab('vault')}
            onOpenReceipt={handleOpenReceipt}
          />
        )}

        {currentTab === 'stock' && <StockTab />}
        {currentTab === 'pl' && <PLTab />}
        {currentTab === 'vault' && <VaultTab onOpenReceipt={handleOpenReceipt} />}
        {currentTab === 'udhaar' && <UdhaarTab />}
      </main>

      {/* Bottom Nav — 5 tabs now */}
      <BottomNav
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        activeBillCount={activeBillItems.reduce((acc, i) => acc + i.qty, 0)}
        udhaarBadgeCount={udhaarBadgeCount}
      />

      {/* Digital Thermal Receipt Modal */}
      <ReceiptModal bill={selectedReceiptBill} onClose={handleCloseReceipt} />

      {/* Toast Alerts */}
      <ToastContainer />
    </div>
  );
};

export default App;
