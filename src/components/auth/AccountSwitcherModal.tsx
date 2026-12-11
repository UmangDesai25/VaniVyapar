import React from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/currency';
import {
  X, Users, PlusCircle, Check, Store, LogOut, AlertTriangle,
  ArrowDownLeft, ArrowUpRight, BookOpen, RefreshCw, Trash2
} from 'lucide-react';

interface AccountSwitcherModalProps {
  onNavigateToUdhaar: () => void;
}

export const AccountSwitcherModal: React.FC<AccountSwitcherModalProps> = ({ onNavigateToUdhaar }) => {
  const {
    authUser,
    savedAccounts,
    settings,
    udhaarKhata,
    vendorKhata,
    isAccountSwitcherOpen,
    setAccountSwitcherOpen,
    isSignOutReminderOpen,
    setSignOutReminderOpen,
    switchAccount,
    removeSavedAccount,
    openAddAccountLogin,
    signOut
  } = useStore();

  const activeKey = authUser?.email?.trim()
    ? `email:${authUser.email.trim().toLowerCase()}`
    : authUser?.phone?.trim()
    ? `phone:${authUser.phone.trim()}`
    : `id:${authUser?.id || ''}`;

  const pendingBuyers = udhaarKhata.filter(u => u.totalOutstanding > 0);
  const pendingVendors = vendorKhata.filter(v => v.totalPayable > 0);
  const totalCollect = pendingBuyers.reduce((sum, u) => sum + u.totalOutstanding, 0);
  const totalPay = pendingVendors.reduce((sum, v) => sum + v.totalPayable, 0);

  return (
    <>
      {/* 1. Change Account / Multi-Shop Switcher Modal (no Udhaar warning needed!) */}
      {isAccountSwitcherOpen &&
        createPortal(
          <div
            data-testid="account-switcher-modal"
            className="fixed inset-0 z-[120] bg-slate-900/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
            onClick={() => setAccountSwitcherOpen(false)}
          >
            <div
              className="bg-surface border border-line w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-calm-lg overflow-hidden max-h-[88vh] flex flex-col"
              onClick={e => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-line flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-calm-600/10 text-calm-600">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-ink">Change Account</h3>
                    <p className="text-[11px] text-ink-muted">
                      Switch between your Grocery, Pharma, or other shop accounts — all Udhaar &amp; stock stays saved per account.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAccountSwitcherOpen(false)}
                  className="p-2 rounded-xl hover:bg-surface-muted text-ink-muted"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-2.5 overflow-y-auto">
                {savedAccounts.map(acct => {
                  const isCurrent = acct.accountKey === activeKey;
                  const identity = acct.authUser.email || acct.authUser.phone || acct.authUser.name;
                  return (
                    <div
                      key={acct.accountKey}
                      data-testid={`saved-account-row-${acct.accountKey}`}
                      className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-2.5 ${
                        isCurrent
                          ? 'bg-calm-50 dark:bg-calm-800/30 border-calm-600'
                          : 'bg-surface-subtle hover:bg-surface-muted border-line'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (!isCurrent) switchAccount(acct.accountKey);
                          else setAccountSwitcherOpen(false);
                        }}
                        className="flex items-center gap-3 text-left flex-1 min-w-0"
                      >
                        <div className="w-9 h-9 rounded-xl bg-calm-600 text-white flex items-center justify-center shrink-0">
                          <Store className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-extrabold text-ink truncate">
                              {acct.storeName || acct.authUser.name}
                            </p>
                            {isCurrent && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-calm-600 text-white text-[9px] font-bold shrink-0">
                                <Check className="w-2.5 h-2.5" /> Active
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-ink-secondary truncate">{identity}</p>
                          <p className="text-[10px] font-semibold text-calm-700 dark:text-calm-300 mt-0.5">
                            {acct.shopCategory}
                          </p>
                        </div>
                      </button>

                      {!isCurrent && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => switchAccount(acct.accountKey)}
                            className="px-2.5 py-1.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-[11px] font-bold"
                          >
                            Switch
                          </button>
                          <button
                            type="button"
                            onClick={() => removeSavedAccount(acct.accountKey)}
                            title="Remove from quick list"
                            className="p-1.5 rounded-lg text-ink-muted hover:text-rose-600 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}

                <button
                  type="button"
                  data-testid="add-another-account-btn"
                  onClick={openAddAccountLogin}
                  className="w-full py-3 rounded-2xl border-2 border-dashed border-calm-600/40 hover:border-calm-600 bg-calm-50/40 dark:bg-calm-800/20 text-calm-700 dark:text-calm-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Add or Sign In to Another Account (Google / Phone)</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* 2. Sign Out Udhaar & Vendor Payable Reminder Modal */}
      {isSignOutReminderOpen &&
        createPortal(
          <div
            data-testid="signout-udhaar-reminder-modal"
            className="fixed inset-0 z-[125] bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
            onClick={() => setSignOutReminderOpen(false)}
          >
            <div
              className="bg-surface border border-line w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-calm-lg overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-ink">
                        Pending Udhaar Reminder
                      </h3>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {settings.storeName} ({settings.shopCategory}) still has unsettled Udhaar balances before signing out.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSignOutReminderOpen(false)}
                    className="p-1.5 rounded-xl hover:bg-surface-muted text-ink-muted"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Receivable from Buyers */}
                {pendingBuyers.length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                        <ArrowDownLeft className="w-4 h-4" />
                        Collect from Buyers ({pendingBuyers.length})
                      </span>
                      <span className="text-sm font-extrabold font-mono text-emerald-700 dark:text-emerald-300">
                        {formatINR(totalCollect)}
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-secondary">
                      {pendingBuyers
                        .slice(0, 3)
                        .map(b => `${b.customerName} (${formatINR(b.totalOutstanding)})`)
                        .join(', ')}
                      {pendingBuyers.length > 3 ? ` +${pendingBuyers.length - 3} more` : ''}
                    </p>
                  </div>
                )}

                {/* Payable to Vendors */}
                {pendingVendors.length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                        <ArrowUpRight className="w-4 h-4" />
                        Pay to Vendors ({pendingVendors.length})
                      </span>
                      <span className="text-sm font-extrabold font-mono text-rose-700 dark:text-rose-300">
                        {formatINR(totalPay)}
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-secondary">
                      {pendingVendors
                        .slice(0, 3)
                        .map(v => `${v.vendorName} (${formatINR(v.totalPayable)})`)
                        .join(', ')}
                      {pendingVendors.length > 3 ? ` +${pendingVendors.length - 3} more` : ''}
                    </p>
                  </div>
                )}

                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    data-testid="reminder-review-udhaar-btn"
                    onClick={() => {
                      setSignOutReminderOpen(false);
                      onNavigateToUdhaar();
                    }}
                    className="w-full py-2.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold flex items-center justify-center gap-2"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Review Udhaar &amp; Vendor Khata</span>
                  </button>

                  <button
                    type="button"
                    data-testid="reminder-change-account-btn"
                    onClick={() => {
                      setSignOutReminderOpen(false);
                      setAccountSwitcherOpen(true);
                    }}
                    className="w-full py-2.5 rounded-xl bg-surface-subtle hover:bg-surface-muted border border-line text-ink text-xs font-bold flex items-center justify-center gap-2"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-calm-600" />
                    <span>Just Switching Shops? Change Account (Keep Data)</span>
                  </button>

                  <button
                    type="button"
                    data-testid="reminder-confirm-signout-btn"
                    onClick={signOut}
                    className="w-full py-2.5 rounded-xl text-rose-600 hover:bg-rose-500/10 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out Anyway</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
