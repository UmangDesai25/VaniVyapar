import React, { useState, useMemo } from 'react';
import { useStore } from '../../context/StoreContext';
import { Bill } from '../../types';
import { formatINR } from '../../utils/currency';
import { exportMonthToCsv } from '../../utils/receiptGen';
import {
  Archive,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  FileText,
  Calendar,
  Download,
  Search,
  ExternalLink,
  Layers
} from 'lucide-react';

interface VaultTabProps {
  onOpenReceipt: (bill: Bill) => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export const VaultTab: React.FC<VaultTabProps> = ({ onOpenReceipt }) => {
  const { bills } = useStore();

  const [expandedYear, setExpandedYear] = useState<number>(2026);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(10); // Default open November (index 10)
  const [searchQuery, setSearchQuery] = useState('');

  // Extract all distinct years from bills (ensure 2026 is always included)
  const availableYears = useMemo(() => {
    const years = new Set<number>([2026]);
    bills.forEach(b => {
      const y = new Date(b.createdAt).getFullYear();
      if (!isNaN(y)) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [bills]);

  // Aggregate monthly counts and sales for the active year
  const monthlyStats = useMemo(() => {
    const stats = MONTH_NAMES.map((name, index) => {
      const monthBills = bills.filter(b => {
        const d = new Date(b.createdAt);
        return d.getFullYear() === expandedYear && d.getMonth() === index;
      });

      const totalSales = monthBills.reduce((acc, b) => acc + (b.totalAmount || 0), 0);
      return {
        monthIndex: index,
        monthName: name,
        billCount: monthBills.length,
        totalSales,
        bills: monthBills
      };
    });

    return stats;
  }, [bills, expandedYear]);

  // Active month bills filtered by search query
  const activeMonthBills = useMemo(() => {
    if (selectedMonth === null) return [];
    const monthData = monthlyStats[selectedMonth];
    if (!monthData) return [];

    let list = monthData.bills;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(b =>
        b.id.toLowerCase().includes(q) ||
        b.items.some(i => i.name.toLowerCase().includes(q))
      );
    }

    // Sort newest first
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [selectedMonth, monthlyStats, searchQuery]);

  const handleExportMonth = (monthIndex: number) => {
    const data = monthlyStats[monthIndex];
    if (data && data.bills.length > 0) {
      exportMonthToCsv(data.bills, data.monthName, expandedYear);
    }
  };

  return (
    <div className="pb-32 pt-2 px-4 max-w-2xl mx-auto">
      {/* Tab Header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div>
          <h2 className="font-condensed font-black text-xl text-white uppercase tracking-wide flex items-center gap-2">
            <Archive className="w-5 h-5 text-ember" />
            <span>Cloud Bill Vault</span>
          </h2>
          <p className="text-[11px] text-slate-400 font-medium">
            Permanent archive of all itemized store bills and digital receipts
          </p>
        </div>
      </div>

      {/* Year Folder Accordion ("2026") */}
      <div className="space-y-3 mb-4">
        {availableYears.map(year => {
          const isYearOpen = expandedYear === year;
          const yearBills = bills.filter(b => new Date(b.createdAt).getFullYear() === year);
          const yearTotal = yearBills.reduce((acc, b) => acc + (b.totalAmount || 0), 0);

          return (
            <div
              key={year}
              data-testid={`year-folder-${year}`}
              className="rounded-2xl bg-obsidian-800 border border-obsidian-600 overflow-hidden shadow-xl"
            >
              {/* Year Folder Header */}
              <button
                onClick={() => setExpandedYear(isYearOpen ? 0 : year)}
                className="w-full p-4 flex items-center justify-between hover:bg-obsidian-750 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-ember/20 text-ember border border-ember/30">
                    <Folder className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-condensed font-bold text-lg text-white uppercase tracking-wider flex items-center gap-2">
                      <span>Year {year} Archive</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-obsidian-900 text-slate-300 font-mono font-normal border border-obsidian-600">
                        {yearBills.length} bills
                      </span>
                    </h3>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">
                      Total Annual Sales: <strong className="text-white">{formatINR(yearTotal)}</strong>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-slate-400">
                  {isYearOpen ? (
                    <ChevronDown className="w-5 h-5" />
                  ) : (
                    <ChevronRight className="w-5 h-5" />
                  )}
                </div>
              </button>

              {/* 12 Monthly Folders Grid / List */}
              {isYearOpen && (
                <div className="p-3 border-t border-obsidian-700 bg-obsidian-900/60 grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {monthlyStats.map(m => {
                    const isSelected = selectedMonth === m.monthIndex;
                    const hasBills = m.billCount > 0;

                    return (
                      <button
                        key={m.monthIndex}
                        data-testid={`month-folder-${m.monthName.toLowerCase()}`}
                        onClick={() => setSelectedMonth(isSelected ? null : m.monthIndex)}
                        className={`p-3 rounded-xl border text-left transition-all relative ${
                          isSelected
                            ? 'bg-ember/15 border-ember shadow-ember-glow'
                            : hasBills
                            ? 'bg-obsidian-800 border-obsidian-600 hover:border-slate-500'
                            : 'bg-obsidian-850/40 border-obsidian-700/50 opacity-60 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span
                            className={`text-xs font-bold uppercase tracking-wider font-condensed ${
                              isSelected ? 'text-ember' : 'text-white'
                            }`}
                          >
                            {m.monthName}
                          </span>
                          <span
                            className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full ${
                              hasBills
                                ? 'bg-obsidian-900 text-slate-200 border border-obsidian-600'
                                : 'text-slate-600'
                            }`}
                          >
                            {m.billCount} {m.billCount === 1 ? 'bill' : 'bills'}
                          </span>
                        </div>

                        <div className="font-mono text-xs font-bold text-slate-300">
                          {formatINR(m.totalSales)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Selected Month Detail View */}
      {selectedMonth !== null && (
        <div className="mt-5 animate-fade-in">
          {/* Month Header Banner */}
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-ember" />
              <h3 className="font-condensed font-bold text-lg text-white uppercase tracking-wide">
                {MONTH_NAMES[selectedMonth]} {expandedYear} Bills
              </h3>
            </div>

            {monthlyStats[selectedMonth]?.billCount > 0 && (
              <button
                data-testid="export-month-accounting-button"
                onClick={() => handleExportMonth(selectedMonth)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-obsidian-800 hover:bg-obsidian-700 text-slate-200 hover:text-white border border-obsidian-600 hover:border-ember text-xs font-semibold transition-colors"
                title="Export Month for accounting (CSV)"
              >
                <Download className="w-3.5 h-3.5 text-ember" />
                <span>Export for Accounting</span>
              </button>
            )}
          </div>

          {/* Search Bills Bar */}
          <div className="relative mb-3">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search by Bill ID (e.g. INV-2026-0001) or item name..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-obsidian-800 border border-obsidian-600 text-xs text-white placeholder-slate-500 outline-none focus:border-ember"
            />
          </div>

          {/* Month's Bill List */}
          {activeMonthBills.length === 0 ? (
            <div className="p-8 text-center bg-obsidian-800 rounded-2xl border border-obsidian-600 text-slate-400">
              <FileText className="w-8 h-8 mx-auto mb-2 text-slate-600" />
              <p className="text-sm font-semibold text-slate-300">
                No bills found for {MONTH_NAMES[selectedMonth]}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Completed customer bills will automatically appear in this month.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {activeMonthBills.map((bill, idx) => {
                const dateStr = new Date(bill.createdAt).toLocaleString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: true
                });

                return (
                  <button
                    key={bill.id}
                    data-testid={`vault-bill-card-${idx}`}
                    onClick={() => onOpenReceipt(bill)}
                    className="w-full p-3.5 rounded-xl bg-obsidian-800 border border-obsidian-600 hover:border-ember transition-all text-left flex items-center justify-between group active:scale-[0.99] shadow-sm"
                  >
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-lg bg-obsidian-900 border border-obsidian-700 text-slate-400 group-hover:text-ember group-hover:border-ember/40 transition-colors">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-sm text-white group-hover:text-ember transition-colors">
                            {bill.id}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-obsidian-900 text-slate-400 border border-obsidian-700">
                            {bill.paymentMode || 'Cash'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 font-mono mt-0.5">
                          {dateStr}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate max-w-xs mt-0.5">
                          {bill.items.map(i => `${i.qty}x ${i.name}`).join(', ')}
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-base font-black font-mono text-white block">
                        {formatINR(bill.totalAmount)}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono block">
                        {bill.items.reduce((acc, i) => acc + i.qty, 0)} items
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
