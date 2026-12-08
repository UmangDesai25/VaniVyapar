import React, { useState, useMemo } from 'react';
import { useStore } from '../../context/StoreContext';
import { Bill, BillPaymentMode } from '../../types';
import { formatINR } from '../../utils/currency';
import { exportMonthToCsv } from '../../utils/receiptGen';
import {
  downloadMonthArchiveZip,
  downloadQuarterArchiveZip,
  downloadYearArchiveZip
} from '../../utils/zipBuilder';
import {
  Archive, Folder, FolderOpen, ChevronRight, ChevronDown,
  FileText, Download, Search, AlertTriangle, ShieldCheck, FolderArchive
} from 'lucide-react';

interface VaultTabProps {
  onOpenReceipt: (bill: Bill) => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export const VaultTab: React.FC<VaultTabProps> = ({ onOpenReceipt }) => {
  const { bills, expiringSoonBills, addToast, t } = useStore();

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();

  const [expandedYear, setExpandedYear] = useState<number>(currentYear);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(currentMonth);
  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | BillPaymentMode>('all');
  const [selectedQuarter, setSelectedQuarter] = useState<1 | 2 | 3 | 4>((Math.floor(currentMonth / 3) + 1) as 1 | 2 | 3 | 4);

  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear]);
    bills.forEach(b => {
      const y = new Date(b.createdAt).getFullYear();
      if (!isNaN(y)) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [bills, currentYear]);

  const monthlyStats = useMemo(() => {
    return MONTH_NAMES.map((name, index) => {
      const monthBills = bills.filter(b => {
        const d = new Date(b.createdAt);
        return d.getFullYear() === expandedYear && d.getMonth() === index;
      });
      const totalSales = monthBills.reduce((acc, b) => acc + (b.totalAmount || 0), 0);
      return { monthIndex: index, monthName: name, billCount: monthBills.length, totalSales, bills: monthBills };
    });
  }, [bills, expandedYear]);

  const activeMonthBills = useMemo(() => {
    if (selectedMonth === null) return [];
    const monthData = monthlyStats[selectedMonth];
    if (!monthData) return [];

    let list = monthData.bills;
    if (modeFilter !== 'all') {
      list = list.filter(b => b.paymentMode === modeFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(b =>
        b.id.toLowerCase().includes(q) ||
        (b.customerName && b.customerName.toLowerCase().includes(q)) ||
        b.items.some(i => i.name.toLowerCase().includes(q))
      );
    }
    return [...list].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [selectedMonth, monthlyStats, searchQuery, modeFilter]);

  const totalVaultRevenue = useMemo(
    () => bills.reduce((acc, b) => acc + (b.totalAmount || 0), 0),
    [bills]
  );

  const handleExportMonthCsv = (monthIndex: number) => {
    const data = monthlyStats[monthIndex];
    if (data && data.bills.length > 0) {
      exportMonthToCsv(data.bills, data.monthName, expandedYear);
    }
  };

  const handleDownloadMonthZip = (monthIndex: number) => {
    const count = downloadMonthArchiveZip(bills, monthIndex, expandedYear);
    addToast(`Downloaded ${MONTH_NAMES[monthIndex]} ${expandedYear} folder (${count} bills)`, 'success');
  };

  const handleDownloadQuarterZip = (q: 1 | 2 | 3 | 4) => {
    const count = downloadQuarterArchiveZip(bills, q, expandedYear);
    addToast(`Downloaded Q${q} ${expandedYear} folder with 3 month subfolders (${count} bills)`, 'success');
  };

  const handleDownloadYearZip = (year: number) => {
    const count = downloadYearArchiveZip(bills, year);
    addToast(`Downloaded ${year}/ archive folder with 12 month subfolders (${count} bills)`, 'success');
  };

  return (
    <div className="pb-28 pt-3 px-4 max-w-4xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold text-ink flex items-center gap-2">
            <Archive className="w-5 h-5 text-calm-600" />
            <span>{t('vault.title')}</span>
          </h2>
          <p className="text-xs text-ink-muted">{t('vault.subtitle')}</p>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-full bg-calm-50 dark:bg-calm-800/30 text-calm-700 dark:text-calm-200 border border-calm-200/70 dark:border-calm-700/40">
          <ShieldCheck className="w-3.5 h-3.5" />
          3-Year Auto-Retention Policy
        </span>
      </div>

      {/* 1-Month Pre-Deletion Warning Banner (when any bills are 2y 11m - 3y old) */}
      {expiringSoonBills.length > 0 && (
        <div
          data-testid="vault-expiry-warning"
          className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-amber-800 dark:text-amber-300">
                Action Required: {expiringSoonBills.length} bill{expiringSoonBills.length > 1 ? 's' : ''} expiring within 30 days
              </h4>
              <p className="text-xs text-ink-secondary mt-0.5">
                Bills older than 3 years are automatically deleted. Download your archive folder now before deletion!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleDownloadYearZip(new Date(expiringSoonBills[0].createdAt).getFullYear())}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0"
          >
            Download Archive Now
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <div className="p-3.5 rounded-2xl bg-surface border border-line shadow-calm">
          <p className="text-[11px] text-ink-muted font-medium">{t('vault.archived')}</p>
          <p className="text-lg font-extrabold font-mono text-ink mt-0.5">{bills.length}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-surface border border-line shadow-calm">
          <p className="text-[11px] text-ink-muted font-medium">{t('vault.totalBilled')}</p>
          <p className="text-lg font-extrabold font-mono text-calm-600 mt-0.5">{formatINR(totalVaultRevenue)}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-surface border border-line shadow-calm col-span-2 sm:col-span-1">
          <p className="text-[11px] text-ink-muted font-medium">{t('vault.avgBill')}</p>
          <p className="text-lg font-extrabold font-mono text-ink mt-0.5">
            {formatINR(bills.length > 0 ? totalVaultRevenue / bills.length : 0)}
          </p>
        </div>
      </div>

      {/* Structured Folder Archive Downloader (Month / Quarter / Year ZIP with Subfolders) */}
      <div className="p-4 rounded-3xl bg-surface border border-line shadow-calm space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <FolderArchive className="w-4 h-4 text-calm-600" />
            <div>
              <h3 className="text-sm font-bold text-ink">Download Structured Archive Folders (.zip)</h3>
              <p className="text-[11px] text-ink-muted">
                Year ({expandedYear}/Month/) or Quarter (Q{selectedQuarter}-{expandedYear}/Month/) subfolders
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="download-year-zip-btn"
            onClick={() => handleDownloadYearZip(expandedYear)}
            className="px-3.5 py-2 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Year {expandedYear} Folder</span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap pt-1">
          <span className="text-xs font-semibold text-ink-secondary">Quarter Folders:</span>
          {([1, 2, 3, 4] as const).map(q => (
            <button
              key={q}
              type="button"
              data-testid={`download-q${q}-zip-btn`}
              onClick={() => { setSelectedQuarter(q); handleDownloadQuarterZip(q); }}
              className="px-3 py-1.5 rounded-xl bg-surface-subtle hover:bg-calm-50 dark:hover:bg-calm-800/30 border border-line hover:border-calm-500 text-xs font-bold text-ink flex items-center gap-1.5"
            >
              <Folder className="w-3.5 h-3.5 text-calm-600" />
              <span>Q{q} ({expandedYear})</span>
            </button>
          ))}
        </div>
      </div>

      {/* Year Folders */}
      <div className="space-y-3">
        {availableYears.map(year => {
          const isYearOpen = expandedYear === year;
          const yearBills = bills.filter(b => new Date(b.createdAt).getFullYear() === year);
          const yearTotal = yearBills.reduce((acc, b) => acc + (b.totalAmount || 0), 0);

          return (
            <div
              key={year}
              data-testid={`year-folder-${year}`}
              className="rounded-3xl bg-surface border border-line overflow-hidden shadow-calm"
            >
              <button
                onClick={() => setExpandedYear(isYearOpen ? 0 : year)}
                className="w-full p-4 flex items-center justify-between hover:bg-surface-subtle transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-calm-50 dark:bg-calm-800/30 text-calm-600">
                    <Folder className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-base text-ink">Year {year} Archive</h3>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-surface-muted text-ink-secondary font-mono">
                        {yearBills.length} bills
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted font-mono mt-0.5">
                      Annual Sales: <strong className="text-ink">{formatINR(yearTotal)}</strong>
                    </p>
                  </div>
                </div>
                {isYearOpen ? <ChevronDown className="w-5 h-5 text-ink-muted" /> : <ChevronRight className="w-5 h-5 text-ink-muted" />}
              </button>

              {isYearOpen && (
                <div className="p-3 border-t border-line bg-surface-subtle/60 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {monthlyStats.map(m => {
                    const isSelected = selectedMonth === m.monthIndex;
                    const hasBills = m.billCount > 0;
                    return (
                      <button
                        key={m.monthIndex}
                        data-testid={`month-folder-${m.monthName.toLowerCase()}`}
                        onClick={() => setSelectedMonth(isSelected ? null : m.monthIndex)}
                        className={`p-3 rounded-2xl border text-left transition-all ${
                          isSelected
                            ? 'bg-calm-600 text-white border-calm-600 shadow-calm'
                            : hasBills
                            ? 'bg-surface border-line hover:border-calm-500 text-ink'
                            : 'bg-surface/50 border-line/60 opacity-55 hover:opacity-100 text-ink-muted'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold">{m.monthName.slice(0, 3)}</span>
                          <span className={`text-[10px] font-mono ${isSelected ? 'text-white/80' : 'text-ink-muted'}`}>
                            {m.billCount}
                          </span>
                        </div>
                        <div className="font-mono text-xs font-bold truncate">
                          {formatINR(m.totalSales, false)}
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

      {/* Selected Month Bills */}
      {selectedMonth !== null && (
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between flex-wrap gap-2 px-1">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-calm-600" />
              <h3 className="text-sm font-bold text-ink">
                {MONTH_NAMES[selectedMonth]} {expandedYear} Invoices
              </h3>
            </div>

            {monthlyStats[selectedMonth]?.billCount > 0 && (
              <div className="flex items-center gap-2">
                <button
                  data-testid="download-month-zip-btn"
                  onClick={() => handleDownloadMonthZip(selectedMonth)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold shadow-calm"
                >
                  <FolderArchive className="w-3.5 h-3.5" />
                  <span>Month Folder (.zip)</span>
                </button>
                <button
                  data-testid="export-month-accounting-button"
                  onClick={() => handleExportMonthCsv(selectedMonth)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface border border-line hover:border-calm-600 text-xs font-semibold text-ink shadow-calm"
                >
                  <Download className="w-3.5 h-3.5 text-calm-600" />
                  <span>{t('vault.exportCsv')}</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-ink-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search Bill ID, customer or item..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface border border-line text-xs text-ink placeholder-ink-muted outline-none focus:border-calm-600"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {(['all', 'Cash', 'UPI', 'Card', 'Udhaar'] as const).map(mode => (
                <button
                  key={mode}
                  onClick={() => setModeFilter(mode)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap ${
                    modeFilter === mode
                      ? 'bg-calm-600 border-calm-600 text-white'
                      : 'bg-surface border-line text-ink-secondary'
                  }`}
                >
                  {mode === 'all' ? 'All' : mode}
                </button>
              ))}
            </div>
          </div>

          {activeMonthBills.length === 0 ? (
            <div className="p-8 text-center bg-surface rounded-3xl border border-dashed border-line text-ink-muted">
              <FileText className="w-8 h-8 mx-auto mb-2 opacity-60" />
              <p className="text-sm font-semibold text-ink">
                No bills found for {MONTH_NAMES[selectedMonth]}
              </p>
              <p className="text-xs mt-1">Completed bills will appear here automatically.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {activeMonthBills.map((bill, idx) => {
                const dateStr = new Date(bill.createdAt).toLocaleString('en-IN', {
                  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true
                });

                return (
                  <button
                    key={bill.id}
                    data-testid={`vault-bill-card-${idx}`}
                    onClick={() => onOpenReceipt(bill)}
                    className="w-full p-3.5 rounded-2xl bg-surface border border-line hover:border-calm-500 transition-all text-left flex items-center justify-between group shadow-calm"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="p-2 rounded-xl bg-surface-subtle border border-line text-ink-muted group-hover:text-calm-600">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-sm text-ink group-hover:text-calm-600">
                            {bill.id}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-surface-muted text-ink-secondary">
                            {bill.paymentMode || 'Cash'}
                          </span>
                          {bill.customerName && (
                            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                              · {bill.customerName}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-ink-muted font-mono mt-0.5">{dateStr}</p>
                        <p className="text-xs text-ink-secondary truncate max-w-xs mt-0.5">
                          {bill.items.map(i => `${i.qty}× ${i.name}`).join(', ')}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 pl-2">
                      <span className="text-base font-extrabold font-mono text-ink block">
                        {formatINR(bill.totalAmount)}
                      </span>
                      <span className="text-[10px] text-ink-muted font-mono block">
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
