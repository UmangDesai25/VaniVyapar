import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/currency';
import { UdhaarEntry } from '../../types';
import {
  HandCoins, UserCheck, CheckCircle2, ChevronDown, ChevronUp,
  Calendar, Receipt, IndianRupee
} from 'lucide-react';

export const UdhaarTab: React.FC = () => {
  const { udhaarKhata, settleUdhaar } = useStore();
  const [expanded, setExpanded] = useState<string | null>(null);

  const totalOutstanding = udhaarKhata.reduce((acc, e) => acc + e.totalOutstanding, 0);
  const activeEntries = udhaarKhata.filter(e => e.totalOutstanding > 0);
  const settledEntries = udhaarKhata.filter(e => e.totalOutstanding <= 0);

  return (
    <div className="pb-28 pt-2 px-4 max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-2 mb-4 px-1">
        <HandCoins className="w-5 h-5 text-amber-400" />
        <div>
          <h2 className="font-condensed font-black text-xl text-white uppercase tracking-wide">
            Udhaar Khata
          </h2>
          <p className="text-[11px] text-slate-400 font-medium">
            Credit book — track customer balances & settlements
          </p>
        </div>
      </div>

      {/* Total Outstanding Banner */}
      {totalOutstanding > 0 && (
        <div className="mb-4 p-4 rounded-2xl bg-amber-950/40 border border-amber-500/40 shadow-xl">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400 font-mono">
                Total Outstanding Credit
              </p>
              <p className="text-3xl font-black font-mono text-amber-300 mt-1">
                {formatINR(totalOutstanding)}
              </p>
              <p className="text-xs text-amber-200/60 mt-0.5">
                {activeEntries.length} customer{activeEntries.length !== 1 ? 's' : ''} have outstanding udhaar
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-amber-500/20 text-amber-400">
              <IndianRupee className="w-8 h-8" />
            </div>
          </div>
        </div>
      )}

      {/* Empty State */}
      {udhaarKhata.length === 0 && (
        <div className="text-center py-12 px-4 rounded-2xl bg-obsidian-800/40 border border-dashed border-obsidian-600">
          <HandCoins className="w-10 h-10 text-slate-500 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-300">No Udhaar entries yet</p>
          <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
            Say "Ramesh bhai ko udhaar" on the billing tab, or select "Udhaar" as payment mode when checking out.
          </p>
        </div>
      )}

      {/* Active Udhaar Entries */}
      {activeEntries.length > 0 && (
        <div className="space-y-3 mb-4">
          <h3 className="font-condensed font-bold text-sm text-amber-400 uppercase tracking-wider px-1">
            Outstanding
          </h3>
          {activeEntries.map(entry => (
            <UdhaarCard
              key={entry.id}
              entry={entry}
              isExpanded={expanded === entry.id}
              onToggle={() => setExpanded(expanded === entry.id ? null : entry.id)}
              onSettle={() => settleUdhaar(entry.id)}
            />
          ))}
        </div>
      )}

      {/* Settled Entries */}
      {settledEntries.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-condensed font-bold text-sm text-emerald-400 uppercase tracking-wider px-1">
            Settled
          </h3>
          {settledEntries.map(entry => (
            <UdhaarCard
              key={entry.id}
              entry={entry}
              isExpanded={expanded === entry.id}
              onToggle={() => setExpanded(expanded === entry.id ? null : entry.id)}
              settled
            />
          ))}
        </div>
      )}
    </div>
  );
};

interface UdhaarCardProps {
  entry: UdhaarEntry;
  isExpanded: boolean;
  onToggle: () => void;
  onSettle?: () => void;
  settled?: boolean;
}

const UdhaarCard: React.FC<UdhaarCardProps> = ({ entry, isExpanded, onToggle, onSettle, settled = false }) => {
  return (
    <div className={`rounded-2xl border shadow-xl overflow-hidden ${
      settled ? 'bg-obsidian-800/60 border-obsidian-600' : 'bg-obsidian-800 border-amber-500/30'
    }`}>
      {/* Header Row */}
      <div
        className="flex items-center justify-between p-4 cursor-pointer hover:bg-obsidian-700/40 transition-colors"
        onClick={onToggle}
      >
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-base uppercase ${
            settled ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
          }`}>
            {entry.customerName.charAt(0)}
          </div>
          <div>
            <h4 className="font-semibold text-sm text-white">{entry.customerName}</h4>
            <p className="text-[11px] text-slate-400 font-mono">
              {entry.bills.length} bill{entry.bills.length !== 1 ? 's' : ''} ·{' '}
              <span className="text-[11px]">
                Last: {new Date(entry.lastUpdated).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className={`font-black font-mono text-base ${settled ? 'text-emerald-400' : 'text-amber-300'}`}>
              {settled ? '✓ Settled' : formatINR(entry.totalOutstanding)}
            </p>
            {settled && (
              <p className="text-[10px] text-slate-500 font-mono">₹0 outstanding</p>
            )}
          </div>
          {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </div>
      </div>

      {/* Expanded Bills List */}
      {isExpanded && (
        <div className="border-t border-obsidian-700 px-4 pb-4">
          <div className="pt-3 space-y-2 max-h-60 overflow-y-auto pr-1 scrollbar-thin">
            {entry.bills.map(bill => (
              <div key={bill.id} className="flex items-center justify-between py-2 border-b border-obsidian-700/50 last:border-0">
                <div>
                  <p className="text-xs font-semibold text-white font-mono">{bill.id}</p>
                  <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                    <Calendar className="w-3 h-3" />
                    {new Date(bill.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })}
                    · {bill.items.length} items
                  </p>
                </div>
                <span className="font-mono font-bold text-sm text-amber-300">{formatINR(bill.totalAmount)}</span>
              </div>
            ))}
          </div>

          {!settled && onSettle && (
            <button
              onClick={onSettle}
              className="mt-3 w-full py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm active:scale-95"
            >
              <CheckCircle2 className="w-4 h-4" />
              Mark as Settled — {formatINR(entry.totalOutstanding)}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
