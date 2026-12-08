import React, { useState, useMemo } from 'react';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/currency';
import { CashBankAccount, CashBankCategory } from '../../types';
import {
  Wallet, Landmark, ArrowDownLeft, ArrowUpRight, ArrowLeftRight,
  Plus, Search, X
} from 'lucide-react';

export const CashBookTab: React.FC = () => {
  const {
    settings,
    cashBankTransactions,
    cashInHand,
    bankBalance,
    recordCashBankEntry,
    recordContraTransfer,
    t
  } = useStore();

  const [accountFilter, setAccountFilter] = useState<'all' | 'Cash' | 'Bank'>('all');
  const [directionFilter, setDirectionFilter] = useState<'all' | 'in' | 'out'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [showEntryModal, setShowEntryModal] = useState(false);
  const [entryAccount, setEntryAccount] = useState<CashBankAccount>('Cash');
  const [entryDirection, setEntryDirection] = useState<'in' | 'out'>('out');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryCategory, setEntryCategory] = useState<CashBankCategory>('Expense');
  const [entryDesc, setEntryDesc] = useState('');
  const [entryParty, setEntryParty] = useState('');

  const [showTransferModal, setShowTransferModal] = useState(false);
  const [fromAcc, setFromAcc] = useState<CashBankAccount>('Cash');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferNote, setTransferNote] = useState('');

  const filteredTx = useMemo(() => {
    return cashBankTransactions.filter(tx => {
      if (accountFilter !== 'all' && tx.account !== accountFilter) return false;
      if (directionFilter !== 'all' && tx.direction !== directionFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          tx.description.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q) ||
          (tx.partyName && tx.partyName.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [cashBankTransactions, accountFilter, directionFilter, searchQuery]);

  const totalLiquid = cashInHand + bankBalance;
  const cashNetDelta = cashInHand - (settings.openingCash || 0);
  const bankNetDelta = bankBalance - (settings.openingBank || 0);

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(entryAmount) || 0;
    if (amt <= 0) return;
    recordCashBankEntry({
      account: entryAccount,
      direction: entryDirection,
      amount: amt,
      category: entryCategory,
      description: entryDesc.trim() || `${entryCategory} (${entryAccount})`,
      partyName: entryParty.trim() || undefined,
      paymentMode: entryAccount === 'Cash' ? 'Cash' : 'Bank Transfer'
    });
    setEntryAmount('');
    setEntryDesc('');
    setEntryParty('');
    setShowEntryModal(false);
  };

  const handleSaveTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(transferAmount) || 0;
    if (amt <= 0) return;
    recordContraTransfer(fromAcc, amt, transferNote.trim() || undefined);
    setTransferAmount('');
    setTransferNote('');
    setShowTransferModal(false);
  };

  return (
    <div className="pb-28 pt-3 px-4 max-w-4xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold text-ink flex items-center gap-2">
            <Wallet className="w-5 h-5 text-calm-600" />
            <span>{t('cash.title')}</span>
          </h2>
          <p className="text-xs text-ink-muted">{t('cash.subtitle')}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            data-testid="contra-transfer-btn"
            onClick={() => setShowTransferModal(true)}
            className="px-3 py-2 rounded-xl bg-surface border border-line hover:border-calm-600 text-xs font-semibold text-ink flex items-center gap-1.5 shadow-calm"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-calm-600" />
            <span>{t('cash.transfer')}</span>
          </button>
          <button
            data-testid="add-cashbank-entry-btn"
            onClick={() => setShowEntryModal(true)}
            className="px-3.5 py-2 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-calm"
          >
            <Plus className="w-4 h-4" />
            <span>{t('cash.cashInOut')}</span>
          </button>
        </div>
      </div>

      {/* 3 Balance Cards — Cash in Hand & Bank Balance both highlighted green when positive/increased */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-surface border border-emerald-500/25 shadow-calm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-muted">{t('cash.cashInHand')}</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <p
            data-testid="cash-in-hand-value"
            className={`text-2xl font-extrabold font-mono mt-1.5 ${
              cashInHand >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatINR(cashInHand)}
          </p>
          <div className="flex items-center justify-between text-[11px] font-mono mt-1">
            <span className="text-ink-muted">Open: {formatINR(settings.openingCash || 0, false)}</span>
            <span className={`font-bold ${cashNetDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
              {cashNetDelta >= 0 ? '+' : ''}{formatINR(cashNetDelta)}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-emerald-500/25 shadow-calm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-muted">{t('cash.bankBalance')}</span>
            <Landmark className="w-4 h-4 text-emerald-600" />
          </div>
          <p
            data-testid="bank-balance-value"
            className={`text-2xl font-extrabold font-mono mt-1.5 ${
              bankBalance >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatINR(bankBalance)}
          </p>
          <div className="flex items-center justify-between text-[11px] font-mono mt-1">
            <span className="text-ink-muted">Open: {formatINR(settings.openingBank || 0, false)}</span>
            <span className={`font-bold ${bankNetDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
              {bankNetDelta >= 0 ? '+' : ''}{formatINR(bankNetDelta)}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 shadow-calm">
          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">{t('cash.totalLiquid')}</span>
          <p className="text-2xl font-extrabold font-mono text-emerald-700 dark:text-emerald-300 mt-1.5">
            {formatINR(totalLiquid)}
          </p>
          <p className="text-[11px] text-ink-muted mt-1">
            {cashBankTransactions.length} recorded transactions
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-ink-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search party, description or category..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface border border-line text-xs text-ink placeholder-ink-muted outline-none focus:border-calm-600"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {([
            { id: 'all', label: t('cash.allAccounts') },
            { id: 'Cash', label: t('cash.cashOnly') },
            { id: 'Bank', label: t('cash.bankOnly') }
          ] as const).map(acc => (
            <button
              key={acc.id}
              onClick={() => setAccountFilter(acc.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap ${
                accountFilter === acc.id
                  ? 'bg-calm-600 border-calm-600 text-white'
                  : 'bg-surface border-line text-ink-secondary'
              }`}
            >
              {acc.label}
            </button>
          ))}

          {(['all', 'in', 'out'] as const).map(dir => (
            <button
              key={dir}
              onClick={() => setDirectionFilter(dir)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap ${
                directionFilter === dir
                  ? 'bg-ink text-canvas border-ink'
                  : 'bg-surface border-line text-ink-secondary'
              }`}
            >
              {dir === 'all' ? 'All Flow' : dir === 'in' ? 'In (+)' : 'Out (-)'}
            </button>
          ))}
        </div>
      </div>

      {/* Transactions List */}
      <div className="space-y-2">
        {filteredTx.length === 0 ? (
          <div className="text-center py-10 rounded-3xl bg-surface border border-dashed border-line text-xs text-ink-muted">
            No Cash or Bank transactions match your filter yet.
          </div>
        ) : (
          filteredTx.map(tx => {
            const isIn = tx.direction === 'in';
            return (
              <div
                key={tx.id}
                className="p-3.5 rounded-2xl bg-surface border border-line shadow-calm flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isIn
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  }`}>
                    {isIn ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-sm font-bold text-ink truncate">{tx.description}</p>
                      <span className={`text-[10px] font-bold px-2 py-0.2 rounded-full ${
                        tx.account === 'Cash'
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'bg-calm-500/15 text-calm-700 dark:text-calm-200'
                      }`}>
                        {tx.account}
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-muted font-mono mt-0.5">
                      {tx.category} · {tx.paymentMode} ·{' '}
                      {new Date(tx.createdAt).toLocaleString('en-IN', {
                        day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
                      })}
                    </p>
                  </div>
                </div>

                <span className={`font-mono font-extrabold text-sm shrink-0 ${
                  isIn ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                }`}>
                  {isIn ? '+' : '-'}{formatINR(tx.amount)}
                </span>
              </div>
            );
          })
        )}
      </div>

      {showEntryModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4" onClick={() => setShowEntryModal(false)}>
          <div className="bg-surface border border-line rounded-t-3xl sm:rounded-3xl w-full sm:max-w-md p-5 shadow-calm-lg" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-ink">Record Cash / Bank Transaction</h3>
              <button onClick={() => setShowEntryModal(false)} className="p-1.5 text-ink-muted hover:text-ink"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSaveEntry} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEntryDirection('in')}
                  className={`py-2.5 rounded-xl text-xs font-bold border ${
                    entryDirection === 'in' ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-surface-subtle border-line text-ink-secondary'
                  }`}
                >
                  + Money In
                </button>
                <button
                  type="button"
                  onClick={() => setEntryDirection('out')}
                  className={`py-2.5 rounded-xl text-xs font-bold border ${
                    entryDirection === 'out' ? 'bg-rose-600 border-rose-600 text-white' : 'bg-surface-subtle border-line text-ink-secondary'
                  }`}
                >
                  - Money Out / Expense
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEntryAccount('Cash')}
                  className={`py-2 rounded-xl text-xs font-bold border ${
                    entryAccount === 'Cash' ? 'bg-calm-600 border-calm-600 text-white' : 'bg-surface-subtle border-line text-ink-secondary'
                  }`}
                >
                  Cash in Hand
                </button>
                <button
                  type="button"
                  onClick={() => setEntryAccount('Bank')}
                  className={`py-2 rounded-xl text-xs font-bold border ${
                    entryAccount === 'Bank' ? 'bg-calm-600 border-calm-600 text-white' : 'bg-surface-subtle border-line text-ink-secondary'
                  }`}
                >
                  Bank / UPI
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="any"
                    value={entryAmount}
                    onChange={e => setEntryAmount(e.target.value)}
                    placeholder="500"
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm font-mono text-ink outline-none"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">Category</label>
                  <select
                    value={entryCategory}
                    onChange={e => setEntryCategory(e.target.value as CashBankCategory)}
                    className="w-full px-2.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none"
                  >
                    <option value="Expense">Shop Expense (Rent/Light/Staff)</option>
                    <option value="Vendor Purchase">Vendor Purchase</option>
                    <option value="Sale">Other Sale / Income</option>
                    <option value="Opening Balance">Capital / Deposit</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Description *</label>
                <input
                  type="text"
                  required
                  value={entryDesc}
                  onChange={e => setEntryDesc(e.target.value)}
                  placeholder="e.g. Shop electricity bill, Staff tea..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm text-ink outline-none"
                />
              </div>

              <button type="submit" className="w-full py-3 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-sm font-bold">
                Save Transaction
              </button>
            </form>
          </div>
        </div>
      )}

      {showTransferModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4" onClick={() => setShowTransferModal(false)}>
          <div className="bg-surface border border-line rounded-t-3xl sm:rounded-3xl w-full sm:max-w-md p-5 shadow-calm-lg" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-ink">Cash ⇄ Bank Transfer</h3>
              <button onClick={() => setShowTransferModal(false)} className="p-1.5 text-ink-muted hover:text-ink"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSaveTransfer} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFromAcc('Cash')}
                  className={`py-2.5 rounded-xl text-xs font-bold border ${
                    fromAcc === 'Cash' ? 'bg-calm-600 border-calm-600 text-white' : 'bg-surface-subtle border-line text-ink-secondary'
                  }`}
                >
                  Cash → Bank Deposit
                </button>
                <button
                  type="button"
                  onClick={() => setFromAcc('Bank')}
                  className={`py-2.5 rounded-xl text-xs font-bold border ${
                    fromAcc === 'Bank' ? 'bg-calm-600 border-calm-600 text-white' : 'bg-surface-subtle border-line text-ink-secondary'
                  }`}
                >
                  Bank → Cash Withdraw
                </button>
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={transferAmount}
                  onChange={e => setTransferAmount(e.target.value)}
                  placeholder="2000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm font-mono text-ink outline-none"
                  autoFocus
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Note</label>
                <input
                  type="text"
                  value={transferNote}
                  onChange={e => setTransferNote(e.target.value)}
                  placeholder="Evening cash bank deposit"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm text-ink outline-none"
                />
              </div>
              <button type="submit" className="w-full py-3 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-sm font-bold">
                Confirm Transfer
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
