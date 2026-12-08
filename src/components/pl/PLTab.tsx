import React, { useState, useMemo } from 'react';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/currency';
import { Bill } from '../../types';
import {
  TrendingUp, DollarSign, PackageCheck, Percent, Info,
  ArrowUpRight, ArrowDownRight, AlertTriangle, Scale,
  Calendar, ArrowRightLeft, PieChart, BarChart3, Download, FileSpreadsheet
} from 'lucide-react';
import {
  exportPLToExcel,
  exportPLCsv,
  exportPLToGoogleSheets,
  exportPLJson,
  PLExportPayload
} from '../../utils/plExport';

type TimeFilter = 'today' | 'this_month' | 'this_quarter' | 'this_year' | 'all';
type ComparisonMode = 'daily' | 'monthly' | 'quarterly' | 'yearly';

interface ProductPLSummary {
  name: string;
  unitsSold: number;
  revenue: number;
  cogs: number;
  profit: number;
  margin: number;
}

interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

function getQuarter(date: Date): number {
  return Math.floor(date.getMonth() / 3) + 1;
}

function summarizeBills(list: Bill[]) {
  const revenue = list.reduce((acc, b) => acc + (b.subtotalAmount ?? b.totalAmount ?? 0), 0);
  const cogs = list.reduce((acc, b) => acc + (b.totalCost || 0), 0);
  const profit = revenue - cogs;
  const margin = revenue > 0 ? (profit / revenue) * 100 : 0;
  return { revenue, cogs, profit, margin, count: list.length };
}

const CircularDonutChart: React.FC<{
  slices: DonutSlice[];
  centerTitle: string;
  centerValue: string;
}> = ({ slices, centerTitle, centerValue }) => {
  const total = slices.reduce((acc, s) => acc + Math.max(0, s.value), 0);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex items-center gap-4">
      <div className="relative w-32 h-32 shrink-0">
        <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="16"
            className="text-surface-muted"
          />
          {total > 0 &&
            slices.map((slice, i) => {
              const val = Math.max(0, slice.value);
              if (val === 0) return null;
              const segLen = (val / total) * circumference;
              const dashArray = `${segLen} ${circumference - segLen}`;
              const dashOffset = -offset;
              offset += segLen;
              return (
                <circle
                  key={i}
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth="16"
                  strokeDasharray={dashArray}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="butt"
                  className="transition-all duration-500"
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
          <span className="text-[10px] text-ink-muted font-semibold leading-tight">{centerTitle}</span>
          <span className="text-sm font-extrabold font-mono text-ink mt-0.5">{centerValue}</span>
        </div>
      </div>

      <div className="flex-1 space-y-2 min-w-0">
        {slices.map((s, idx) => {
          const pct = total > 0 ? Math.round((Math.max(0, s.value) / total) * 100) : 0;
          return (
            <div key={idx} className="flex items-center justify-between text-xs gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                <span className="text-ink-secondary truncate">{s.label}</span>
              </div>
              <span className="font-mono font-bold text-ink shrink-0">
                {pct}% <span className="text-ink-muted font-normal">({formatINR(s.value, false)})</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const PLTab: React.FC = () => {
  const {
    bills,
    catalog,
    udhaarKhata,
    vendorKhata,
    cashInHand,
    bankBalance,
    cashBankTransactions,
    stockLeakage,
    settings,
    addToast,
    t
  } = useStore();

  const [filter, setFilter] = useState<TimeFilter>('this_month');
  const [compMode, setCompMode] = useState<ComparisonMode>('daily');
  const [breakdownView, setBreakdownView] = useState<'daily' | 'quarterly'>('daily');
  const [donutRightTab, setDonutRightTab] = useState<'payments' | 'assets'>('payments');
  const [selectedBarIdx, setSelectedBarIdx] = useState<number | null>(null);

  const now = useMemo(() => new Date(), []);

  const filteredBills = useMemo(() => {
    const cy = now.getFullYear();
    const cm = now.getMonth();
    const cd = now.getDate();
    const cq = getQuarter(now);

    return bills.filter(bill => {
      const d = new Date(bill.createdAt);
      if (isNaN(d.getTime())) return false;
      switch (filter) {
        case 'today':
          return d.getFullYear() === cy && d.getMonth() === cm && d.getDate() === cd;
        case 'this_month':
          return d.getFullYear() === cy && d.getMonth() === cm;
        case 'this_quarter':
          return d.getFullYear() === cy && getQuarter(d) === cq;
        case 'this_year':
          return d.getFullYear() === cy;
        case 'all':
        default:
          return true;
      }
    });
  }, [bills, filter, now]);

  const periodExpenses = useMemo(() => {
    const cy = now.getFullYear();
    const cm = now.getMonth();
    const cd = now.getDate();
    const cq = getQuarter(now);

    return cashBankTransactions
      .filter(tx => tx.category === 'Expense' && tx.direction === 'out')
      .filter(tx => {
        const d = new Date(tx.createdAt);
        if (isNaN(d.getTime())) return false;
        switch (filter) {
          case 'today':
            return d.getFullYear() === cy && d.getMonth() === cm && d.getDate() === cd;
          case 'this_month':
            return d.getFullYear() === cy && d.getMonth() === cm;
          case 'this_quarter':
            return d.getFullYear() === cy && getQuarter(d) === cq;
          case 'this_year':
            return d.getFullYear() === cy;
          case 'all':
          default:
            return true;
        }
      })
      .reduce((acc, tx) => acc + tx.amount, 0);
  }, [cashBankTransactions, filter, now]);

  const summary = useMemo(() => summarizeBills(filteredBills), [filteredBills]);
  const netProfitAfterExpenses = summary.profit - periodExpenses;
  const netMargin = summary.revenue > 0 ? (netProfitAfterExpenses / summary.revenue) * 100 : 0;

  // Payment Mode Breakdown for Donut Chart
  const paymentSlices: DonutSlice[] = useMemo(() => {
    const totals = { Cash: 0, UPI: 0, Card: 0, Udhaar: 0 };
    filteredBills.forEach(b => {
      const m = b.paymentMode || 'Cash';
      totals[m] = (totals[m] || 0) + b.totalAmount;
    });
    return [
      { label: 'Cash', value: totals.Cash, color: '#10B981' },
      { label: 'UPI', value: totals.UPI, color: '#0D9488' },
      { label: 'Card', value: totals.Card, color: '#6366F1' },
      { label: 'Udhaar', value: totals.Udhaar, color: '#F59E0B' }
    ];
  }, [filteredBills]);

  // Period Comparison
  const comparison = useMemo(() => {
    const cy = now.getFullYear();
    const cm = now.getMonth();
    const cd = now.getDate();
    const cq = getQuarter(now);

    const yesterday = new Date(now);
    yesterday.setDate(cd - 1);

    const prevMonth = cm === 0 ? 11 : cm - 1;
    const prevMonthYear = cm === 0 ? cy - 1 : cy;

    const prevQuarter = cq === 1 ? 4 : cq - 1;
    const prevQuarterYear = cq === 1 ? cy - 1 : cy;

    let currentLabel = '';
    let prevLabel = '';

    const currentBills = bills.filter(b => {
      const d = new Date(b.createdAt);
      if (isNaN(d.getTime())) return false;
      if (compMode === 'daily') {
        currentLabel = 'Today';
        prevLabel = 'Yesterday';
        return d.getFullYear() === cy && d.getMonth() === cm && d.getDate() === cd;
      }
      if (compMode === 'monthly') {
        currentLabel = 'This Month';
        prevLabel = 'Last Month';
        return d.getFullYear() === cy && d.getMonth() === cm;
      }
      if (compMode === 'quarterly') {
        currentLabel = `Q${cq} ${cy}`;
        prevLabel = `Q${prevQuarter} ${prevQuarterYear}`;
        return d.getFullYear() === cy && getQuarter(d) === cq;
      }
      currentLabel = `${cy}`;
      prevLabel = `${cy - 1}`;
      return d.getFullYear() === cy;
    });

    const previousBills = bills.filter(b => {
      const d = new Date(b.createdAt);
      if (isNaN(d.getTime())) return false;
      if (compMode === 'daily') {
        return (
          d.getFullYear() === yesterday.getFullYear() &&
          d.getMonth() === yesterday.getMonth() &&
          d.getDate() === yesterday.getDate()
        );
      }
      if (compMode === 'monthly') {
        return d.getFullYear() === prevMonthYear && d.getMonth() === prevMonth;
      }
      if (compMode === 'quarterly') {
        return d.getFullYear() === prevQuarterYear && getQuarter(d) === prevQuarter;
      }
      return d.getFullYear() === cy - 1;
    });

    const cur = summarizeBills(currentBills);
    const prev = summarizeBills(previousBills);

    const revDiff = cur.revenue - prev.revenue;
    const revPct = prev.revenue > 0 ? (revDiff / prev.revenue) * 100 : cur.revenue > 0 ? 100 : 0;
    const profDiff = cur.profit - prev.profit;
    const profPct = prev.profit > 0 ? (profDiff / prev.profit) * 100 : cur.profit > 0 ? 100 : 0;

    const itemMap = new Map<string, { curRev: number; prevRev: number }>();
    currentBills.forEach(b =>
      b.items.forEach(it => {
        const e = itemMap.get(it.name) || { curRev: 0, prevRev: 0 };
        e.curRev += it.subtotal;
        itemMap.set(it.name, e);
      })
    );
    previousBills.forEach(b =>
      b.items.forEach(it => {
        const e = itemMap.get(it.name) || { curRev: 0, prevRev: 0 };
        e.prevRev += it.subtotal;
        itemMap.set(it.name, e);
      })
    );
    const itemDrivers = Array.from(itemMap.entries())
      .map(([name, val]) => ({ name, ...val, diff: val.curRev - val.prevRev }))
      .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
      .slice(0, 4);

    return { currentLabel, prevLabel, cur, prev, revDiff, revPct, profDiff, profPct, itemDrivers };
  }, [bills, compMode, now]);

  // Day-by-Day & Quarter-by-Quarter Breakdown
  const dailyRows = useMemo(() => {
    const map = new Map<string, { label: string; sortKey: number; bills: number; revenue: number; cogs: number; profit: number }>();
    bills.forEach(b => {
      const d = new Date(b.createdAt);
      if (isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const existing = map.get(key) || {
        label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        sortKey: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(),
        bills: 0,
        revenue: 0,
        cogs: 0,
        profit: 0
      };
      const rev = b.subtotalAmount ?? b.totalAmount ?? 0;
      const cost = b.totalCost || 0;
      existing.bills += 1;
      existing.revenue += rev;
      existing.cogs += cost;
      existing.profit += rev - cost;
      map.set(key, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.sortKey - a.sortKey).slice(0, 10);
  }, [bills]);

  const quarterlyRows = useMemo(() => {
    const map = new Map<string, { label: string; sortKey: number; bills: number; revenue: number; cogs: number; profit: number }>();
    bills.forEach(b => {
      const d = new Date(b.createdAt);
      if (isNaN(d.getTime())) return;
      const q = getQuarter(d);
      const y = d.getFullYear();
      const key = `${y}-Q${q}`;
      const existing = map.get(key) || {
        label: `Q${q} ${y}`,
        sortKey: y * 10 + q,
        bills: 0,
        revenue: 0,
        cogs: 0,
        profit: 0
      };
      const rev = b.subtotalAmount ?? b.totalAmount ?? 0;
      const cost = b.totalCost || 0;
      existing.bills += 1;
      existing.revenue += rev;
      existing.cogs += cost;
      existing.profit += rev - cost;
      map.set(key, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.sortKey - a.sortKey);
  }, [bills]);

  const itemBreakdown: ProductPLSummary[] = useMemo(() => {
    const map = new Map<string, { unitsSold: number; revenue: number; cogs: number }>();
    filteredBills.forEach(b => {
      b.items?.forEach(item => {
        const existing = map.get(item.name) || { unitsSold: 0, revenue: 0, cogs: 0 };
        const itemRev = item.subtotal || item.qty * item.sellingPrice;
        const itemCost = item.qty * (item.buyingPriceSnapshot || 0);
        map.set(item.name, {
          unitsSold: existing.unitsSold + item.qty,
          revenue: existing.revenue + itemRev,
          cogs: existing.cogs + itemCost
        });
      });
    });

    const list: ProductPLSummary[] = [];
    map.forEach((val, name) => {
      const profit = val.revenue - val.cogs;
      const margin = val.revenue > 0 ? (profit / val.revenue) * 100 : 0;
      list.push({ name, unitsSold: val.unitsSold, revenue: val.revenue, cogs: val.cogs, profit, margin });
    });
    return list.sort((a, b) => b.profit - a.profit);
  }, [filteredBills]);

  // Assets & Liabilities
  const inventoryAssetValue = useMemo(
    () => catalog.reduce((acc, p) => acc + p.stock * p.buyingPrice, 0),
    [catalog]
  );
  const customerReceivableAsset = useMemo(
    () => udhaarKhata.reduce((acc, u) => acc + u.totalOutstanding, 0),
    [udhaarKhata]
  );
  const vendorPayableLiability = useMemo(
    () => vendorKhata.reduce((acc, v) => acc + v.totalPayable, 0),
    [vendorKhata]
  );
  const totalAssets = Math.max(0, cashInHand) + Math.max(0, bankBalance) + inventoryAssetValue + customerReceivableAsset;
  const totalLiabilities = vendorPayableLiability + (cashInHand < 0 ? Math.abs(cashInHand) : 0) + (bankBalance < 0 ? Math.abs(bankBalance) : 0);
  const netBusinessWorth = totalAssets - totalLiabilities;

  const assetSlices: DonutSlice[] = [
    { label: 'Cash in Hand', value: Math.max(0, cashInHand), color: '#10B981' },
    { label: 'Bank / UPI', value: Math.max(0, bankBalance), color: '#0D9488' },
    { label: 'Stock Value', value: inventoryAssetValue, color: '#6366F1' },
    { label: 'Udhaar Lena', value: customerReceivableAsset, color: '#F59E0B' }
  ];

  const revenueSlices: DonutSlice[] = [
    { label: 'Net Profit', value: Math.max(0, netProfitAfterExpenses), color: '#10B981' },
    { label: 'Stock Cost (COGS)', value: summary.cogs, color: '#0D9488' },
    { label: 'Shop Expenses', value: periodExpenses, color: '#F59E0B' }
  ];

  const chartRows = useMemo(
    () => [...(breakdownView === 'daily' ? dailyRows : quarterlyRows)].reverse(),
    [breakdownView, dailyRows, quarterlyRows]
  );
  const maxChartRevenue = Math.max(1, ...chartRows.map(r => r.revenue));
  const cqLabel = `${t('pl.thisQuarter')} (Q${getQuarter(now)})`;

  const buildExportPayload = (): PLExportPayload => ({
    storeName: settings.storeName || 'VaniVyapar Store',
    periodLabel: filter,
    revenue: summary.revenue,
    cogs: summary.cogs,
    expenses: periodExpenses,
    grossProfit: summary.profit,
    netProfit: netProfitAfterExpenses,
    netMargin,
    billCount: summary.count,
    products: itemBreakdown,
    dailyRows,
    balanceSheet: {
      cashInHand: Math.max(0, cashInHand),
      bankBalance: Math.max(0, bankBalance),
      inventoryValue: inventoryAssetValue,
      customerReceivable: customerReceivableAsset,
      totalAssets,
      vendorPayable: vendorPayableLiability,
      totalLiabilities,
      netWorth: netBusinessWorth
    }
  });

  return (
    <div className="pb-28 pt-3 px-4 max-w-4xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold text-ink flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-calm-600" />
            <span>{t('pl.title')}</span>
          </h2>
          <p className="text-xs text-ink-muted">{t('pl.subtitle')}</p>
        </div>

        {/* Export P&L Options: Microsoft Excel, Google Sheets, CSV, JSON */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            data-testid="pl-export-excel"
            onClick={() => {
              exportPLToExcel(buildExportPayload());
              addToast('Downloaded multi-sheet Microsoft Excel (.xls) P&L report', 'success');
            }}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-calm"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel (.xls)</span>
          </button>
          <button
            type="button"
            data-testid="pl-export-gsheets"
            onClick={async () => {
              await exportPLToGoogleSheets(buildExportPayload());
              addToast('Copied P&L data & downloaded CSV — paste straight into Google Sheets!', 'success');
            }}
            className="px-3 py-1.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-calm"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Google Sheets</span>
          </button>
          <button
            type="button"
            data-testid="pl-export-csv"
            onClick={() => {
              exportPLCsv(buildExportPayload());
              addToast('Downloaded P&L CSV', 'success');
            }}
            className="px-2.5 py-1.5 rounded-xl bg-surface border border-line text-ink text-xs font-semibold flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5 text-calm-600" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            data-testid="pl-export-json"
            onClick={() => {
              exportPLJson(buildExportPayload());
              addToast('Downloaded P&L JSON', 'success');
            }}
            className="px-2.5 py-1.5 rounded-xl bg-surface border border-line text-ink text-xs font-semibold"
          >
            JSON
          </button>
        </div>
      </div>

      {/* Time Filter Pills */}
      <div className="flex items-center gap-1.5 p-1 bg-surface rounded-2xl border border-line overflow-x-auto no-scrollbar text-xs font-semibold shadow-calm">
        {[
          { id: 'today' as TimeFilter, label: t('pl.today') },
          { id: 'this_month' as TimeFilter, label: t('pl.thisMonth') },
          { id: 'this_quarter' as TimeFilter, label: cqLabel },
          { id: 'this_year' as TimeFilter, label: `${t('pl.thisYear')} (${now.getFullYear()})` },
          { id: 'all' as TimeFilter, label: t('pl.allTime') }
        ].map(item => (
          <button
            key={item.id}
            data-testid={`pl-filter-${item.id}`}
            onClick={() => setFilter(item.id)}
            className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all ${
              filter === item.id ? 'bg-calm-600 text-white font-bold shadow-calm' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* 2x2 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div data-testid="kpi-total-sales" className="p-4 rounded-2xl bg-surface border border-line shadow-calm">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">{t('pl.salesRevenue')}</span>
            <DollarSign className="w-4 h-4 text-calm-600" />
          </div>
          <p className="text-xl font-extrabold font-mono text-ink">{formatINR(summary.revenue)}</p>
          <p className="text-[11px] text-ink-muted mt-1 font-mono">
            {summary.count} bills
            {filter !== 'all' && ` · Vault: ${bills.length} (${formatINR(bills.reduce((s, b) => s + b.totalAmount, 0), false)})`}
          </p>
        </div>

        <div data-testid="kpi-estimated-cogs" className="p-4 rounded-2xl bg-surface border border-line shadow-calm">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">{t('pl.costCogsExp')}</span>
            <PackageCheck className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-xl font-extrabold font-mono text-ink">{formatINR(summary.cogs + periodExpenses)}</p>
          <p className="text-[11px] text-ink-muted mt-1 font-mono">
            COGS {formatINR(summary.cogs, false)}
          </p>
        </div>

        <div
          data-testid="kpi-net-profit"
          className={`p-4 rounded-2xl border shadow-calm ${
            netProfitAfterExpenses >= 0
              ? 'bg-emerald-500/10 border-emerald-500/30'
              : 'bg-rose-500/10 border-rose-500/30'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">{t('pl.netProfit')}</span>
            {netProfitAfterExpenses >= 0 ? (
              <ArrowUpRight className="w-4 h-4 text-emerald-600" />
            ) : (
              <ArrowDownRight className="w-4 h-4 text-rose-600" />
            )}
          </div>
          <p className={`text-xl font-extrabold font-mono ${
            netProfitAfterExpenses >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
          }`}>
            {formatINR(netProfitAfterExpenses)}
          </p>
          <p className="text-[11px] text-ink-muted mt-1">Gross: {formatINR(summary.profit, false)}</p>
        </div>

        <div data-testid="kpi-profit-margin" className="p-4 rounded-2xl bg-surface border border-line shadow-calm">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">{t('pl.netMargin')}</span>
            <Percent className="w-4 h-4 text-calm-600" />
          </div>
          <p className="text-xl font-extrabold font-mono text-calm-600">{netMargin.toFixed(1)}%</p>
          <p className="text-[11px] text-ink-muted mt-1 font-mono">Gross: {summary.margin.toFixed(1)}%</p>
        </div>
      </div>

      {/* Circular Donut Charts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div data-testid="pl-donut-revenue" className="p-4 rounded-3xl bg-surface border border-line shadow-calm space-y-3">
          <div className="flex items-center gap-2">
            <PieChart className="w-4 h-4 text-calm-600" />
            <h3 className="text-sm font-bold text-ink">{t('pl.revenueSplit')}</h3>
          </div>
          <CircularDonutChart
            slices={revenueSlices}
            centerTitle="Margin"
            centerValue={`${netMargin.toFixed(1)}%`}
          />
        </div>

        <div data-testid="pl-donut-mix" className="p-4 rounded-3xl bg-surface border border-line shadow-calm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PieChart className="w-4 h-4 text-calm-600" />
              <h3 className="text-sm font-bold text-ink">
                {donutRightTab === 'payments' ? t('pl.paymentMix') : 'Asset Mix'}
              </h3>
            </div>
            <div className="flex items-center bg-surface-muted p-0.5 rounded-xl text-[10px]">
              <button
                type="button"
                onClick={() => setDonutRightTab('payments')}
                className={`px-2 py-1 rounded-lg font-bold ${donutRightTab === 'payments' ? 'bg-surface text-ink shadow-calm' : 'text-ink-muted'}`}
              >
                Payments
              </button>
              <button
                type="button"
                onClick={() => setDonutRightTab('assets')}
                className={`px-2 py-1 rounded-lg font-bold ${donutRightTab === 'assets' ? 'bg-surface text-ink shadow-calm' : 'text-ink-muted'}`}
              >
                Assets
              </button>
            </div>
          </div>

          <CircularDonutChart
            slices={donutRightTab === 'payments' ? paymentSlices : assetSlices}
            centerTitle={donutRightTab === 'payments' ? 'Billed' : 'Assets'}
            centerValue={formatINR(donutRightTab === 'payments' ? summary.revenue : totalAssets, false)}
          />
        </div>
      </div>

      {/* Interactive Sales vs Profit Bar Chart + Table */}
      <div className="p-4 rounded-3xl bg-surface border border-line shadow-calm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-calm-600" />
            <h3 className="text-sm font-bold text-ink">{t('pl.trendChart')}</h3>
          </div>
          <div className="flex items-center gap-1 bg-surface-muted p-0.5 rounded-xl text-[11px]">
            <button
              onClick={() => { setBreakdownView('daily'); setSelectedBarIdx(null); }}
              className={`px-2.5 py-1 rounded-lg font-bold ${breakdownView === 'daily' ? 'bg-surface text-ink shadow-calm' : 'text-ink-muted'}`}
            >
              Day-by-Day
            </button>
            <button
              onClick={() => { setBreakdownView('quarterly'); setSelectedBarIdx(null); }}
              className={`px-2.5 py-1 rounded-lg font-bold ${breakdownView === 'quarterly' ? 'bg-surface text-ink shadow-calm' : 'text-ink-muted'}`}
            >
              Quarterly
            </button>
          </div>
        </div>

        {/* Bar Chart */}
        {chartRows.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-end gap-2 h-40 pt-4 px-2 bg-surface-subtle rounded-2xl border border-line overflow-x-auto">
              {chartRows.map((row, idx) => {
                const revH = Math.max(8, Math.round((row.revenue / maxChartRevenue) * 105));
                const profH = Math.max(4, Math.round((Math.max(0, row.profit) / maxChartRevenue) * 105));
                const isSelected = selectedBarIdx === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedBarIdx(isSelected ? null : idx)}
                    className={`flex-1 min-w-[44px] flex flex-col items-center justify-end h-full pb-2 rounded-xl transition-colors ${
                      isSelected ? 'bg-calm-50 dark:bg-calm-800/30' : 'hover:bg-surface-muted/60'
                    }`}
                  >
                    <div className="flex items-end gap-1 h-28">
                      <div
                        className="w-3 sm:w-4 rounded-t-md bg-calm-600 transition-all duration-300"
                        style={{ height: `${revH}px` }}
                        title={`Sales: ${formatINR(row.revenue)}`}
                      />
                      <div
                        className="w-3 sm:w-4 rounded-t-md bg-emerald-500 transition-all duration-300"
                        style={{ height: `${profH}px` }}
                        title={`Profit: ${formatINR(row.profit)}`}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-ink-muted mt-1.5 truncate max-w-[52px]">
                      {row.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-[11px] px-1">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5 text-ink-secondary">
                  <span className="w-2.5 h-2.5 rounded-sm bg-calm-600" /> Sales
                </span>
                <span className="flex items-center gap-1.5 text-ink-secondary">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Profit
                </span>
              </div>
              {selectedBarIdx !== null && chartRows[selectedBarIdx] && (
                <span className="font-mono font-bold text-ink">
                  {chartRows[selectedBarIdx].label}: Sales {formatINR(chartRows[selectedBarIdx].revenue)} · Profit {formatINR(chartRows[selectedBarIdx].profit)}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="text-[11px] text-ink-muted border-b border-line">
              <tr>
                <th className="py-2 pr-2">{breakdownView === 'daily' ? 'Date' : 'Quarter'}</th>
                <th className="py-2 px-2 text-center">Bills</th>
                <th className="py-2 px-2 text-right">Sales</th>
                <th className="py-2 px-2 text-right">Profit</th>
                <th className="py-2 pl-2 text-right">Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {(breakdownView === 'daily' ? dailyRows : quarterlyRows).map((row, idx) => {
                const m = row.revenue > 0 ? (row.profit / row.revenue) * 100 : 0;
                return (
                  <tr key={idx}>
                    <td className="py-2.5 pr-2 font-sans font-semibold text-ink">{row.label}</td>
                    <td className="py-2.5 px-2 text-center text-ink-secondary">{row.bills}</td>
                    <td className="py-2.5 px-2 text-right text-ink">{formatINR(row.revenue)}</td>
                    <td className={`py-2.5 px-2 text-right font-bold ${row.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {formatINR(row.profit)}
                    </td>
                    <td className="py-2.5 pl-2 text-right text-calm-600">{m.toFixed(0)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Period Comparison Section with Visual Comparison Bars */}
      <div className="p-4 rounded-3xl bg-surface border border-line shadow-calm space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-calm-600" />
            <h3 className="text-sm font-bold text-ink">{t('pl.periodComparison')}</h3>
          </div>
          <div className="flex items-center gap-1 bg-surface-muted p-0.5 rounded-xl text-[11px]">
            {[
              { id: 'daily' as ComparisonMode, label: 'Daily' },
              { id: 'monthly' as ComparisonMode, label: 'Monthly' },
              { id: 'quarterly' as ComparisonMode, label: 'Quarterly' },
              { id: 'yearly' as ComparisonMode, label: 'Yearly' }
            ].map(m => (
              <button
                key={m.id}
                data-testid={`pl-compare-${m.id}`}
                onClick={() => setCompMode(m.id)}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  compMode === m.id ? 'bg-surface text-ink shadow-calm' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(() => {
            const maxRev = Math.max(1, comparison.cur.revenue, comparison.prev.revenue);
            const maxProf = Math.max(1, comparison.cur.profit, comparison.prev.profit);
            return (
              <>
                <div className="p-3.5 rounded-2xl bg-surface-subtle border border-line space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-ink-muted">
                    <span>{comparison.currentLabel} vs {comparison.prevLabel} Sales</span>
                    <span className={`font-bold ${comparison.revDiff >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {comparison.revDiff >= 0 ? '+' : ''}{comparison.revPct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="space-y-1.5 text-xs font-mono">
                    <div>
                      <div className="flex justify-between mb-0.5">
                        <span className="text-ink-secondary">{comparison.currentLabel}</span>
                        <span className="font-bold text-ink">{formatINR(comparison.cur.revenue)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
                        <div className="h-full bg-calm-600 rounded-full" style={{ width: `${(comparison.cur.revenue / maxRev) * 100}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between mb-0.5">
                        <span className="text-ink-muted">{comparison.prevLabel}</span>
                        <span className="text-ink-muted">{formatINR(comparison.prev.revenue)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
                        <div className="h-full bg-ink-muted/40 rounded-full" style={{ width: `${(comparison.prev.revenue / maxRev) * 100}%` }} />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-surface-subtle border border-line space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-ink-muted">
                    <span>{comparison.currentLabel} vs {comparison.prevLabel} Profit</span>
                    <span className={`font-bold ${comparison.profDiff >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {comparison.profDiff >= 0 ? '+' : ''}{comparison.profPct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="space-y-1.5 text-xs font-mono">
                    <div>
                      <div className="flex justify-between mb-0.5">
                        <span className="text-ink-secondary">{comparison.currentLabel}</span>
                        <span className="font-bold text-emerald-600">{formatINR(comparison.cur.profit)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${(Math.max(0, comparison.cur.profit) / maxProf) * 100}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between mb-0.5">
                        <span className="text-ink-muted">{comparison.prevLabel}</span>
                        <span className="text-ink-muted">{formatINR(comparison.prev.profit)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
                        <div className="h-full bg-ink-muted/40 rounded-full" style={{ width: `${(Math.max(0, comparison.prev.profit) / maxProf) * 100}%` }} />
                      </div>
                    </div>
                  </div>
                </div>
              </>
            );
          })()}
        </div>

        {comparison.itemDrivers.length > 0 && (
          <div className="pt-2 border-t border-line">
            <p className="text-[11px] font-bold text-ink-muted mb-2">
              What Changed ({comparison.currentLabel} vs {comparison.prevLabel})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {comparison.itemDrivers.map(d => (
                <div key={d.name} className="flex items-center justify-between px-3 py-2 rounded-xl bg-surface-subtle text-xs">
                  <span className="font-semibold text-ink truncate pr-2">{d.name}</span>
                  <span className={`font-mono font-bold shrink-0 ${d.diff >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {d.diff >= 0 ? '+' : ''}{formatINR(d.diff)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Assets & Liabilities Snapshot */}
      <div data-testid="assets-liabilities-card" className="p-4 rounded-3xl bg-surface border border-line shadow-calm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-calm-600" />
            <h3 className="text-sm font-bold text-ink">{t('pl.assetsLiabilities')}</h3>
          </div>
          <span className={`text-xs font-mono font-extrabold px-2.5 py-1 rounded-full ${
            netBusinessWorth >= 0
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
          }`}>
            Net Worth: {formatINR(netBusinessWorth)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 space-y-2 text-xs">
            <div className="flex items-center justify-between font-bold text-emerald-700 dark:text-emerald-300 pb-1.5 border-b border-emerald-500/20">
              <span>ASSETS (Owned)</span>
              <span className="font-mono">{formatINR(totalAssets)}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Cash in Hand</span>
              <span className="font-mono font-semibold text-ink">{formatINR(Math.max(0, cashInHand))}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Bank / UPI Balance</span>
              <span className="font-mono font-semibold text-ink">{formatINR(Math.max(0, bankBalance))}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Closing Stock Value</span>
              <span className="font-mono font-semibold text-ink">{formatINR(inventoryAssetValue)}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Customer Udhaar (Lena Hai)</span>
              <span className="font-mono font-semibold text-ink">{formatINR(customerReceivableAsset)}</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-rose-500/5 border border-rose-500/20 space-y-2 text-xs">
            <div className="flex items-center justify-between font-bold text-rose-700 dark:text-rose-300 pb-1.5 border-b border-rose-500/20">
              <span>LIABILITIES (Owed)</span>
              <span className="font-mono">{formatINR(totalLiabilities)}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Vendor Payables (Dena Hai)</span>
              <span className="font-mono font-semibold text-ink">{formatINR(vendorPayableLiability)}</span>
            </div>
            <div className="pt-2 border-t border-rose-500/15 flex justify-between font-bold text-ink">
              <span>Owner Equity (Net Worth)</span>
              <span className="font-mono text-calm-600">{formatINR(netBusinessWorth)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Product-Wise Profit Contribution */}
      <div>
        <h3 className="text-sm font-bold text-ink mb-2.5 px-1">{t('pl.productProfit')}</h3>
        {itemBreakdown.length === 0 ? (
          <div className="p-6 text-center bg-surface rounded-2xl border border-line text-ink-muted text-xs">
            No sales recorded for this period yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-calm">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-surface-subtle border-b border-line text-ink-muted text-[11px]">
                <tr>
                  <th className="py-3 px-3">Item</th>
                  <th className="py-3 px-2 text-center">Sold</th>
                  <th className="py-3 px-2 text-right">Revenue</th>
                  <th className="py-3 px-2 text-right">COGS</th>
                  <th className="py-3 px-3 text-right">Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {itemBreakdown.map((item, idx) => (
                  <tr key={idx} data-testid={`pl-item-row-${idx}`}>
                    <td className="py-3 px-3 font-sans font-semibold text-ink">
                      <span className="truncate block max-w-[140px]">{item.name}</span>
                      <span className="text-[10px] text-calm-600 font-mono">{item.margin.toFixed(0)}% margin</span>
                    </td>
                    <td className="py-3 px-2 text-center font-bold text-ink-secondary">{item.unitsSold}</td>
                    <td className="py-3 px-2 text-right text-ink-secondary">{formatINR(item.revenue)}</td>
                    <td className="py-3 px-2 text-right text-ink-muted">{formatINR(item.cogs)}</td>
                    <td className={`py-3 px-3 text-right font-bold ${item.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {formatINR(item.profit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Directional Info */}
      <div data-testid="pl-directional-disclaimer" className="p-4 rounded-2xl bg-surface border border-line flex items-start gap-3">
        <Info className="w-4 h-4 text-calm-600 shrink-0 mt-0.5" />
        <p className="text-xs text-ink-secondary leading-relaxed">
          P&amp;L figures combine your recorded app bills, weighted-average buying cost snapshots, and Cashbook expenses.
        </p>
      </div>

      {stockLeakage.some(r => r.unbildedReductionValue > 0) && (() => {
        const leakageItems = stockLeakage.filter(r => r.unbildedReductionValue > 0);
        const totalUnbilled = leakageItems.reduce((acc, r) => acc + r.unbildedReductionValue, 0);
        return (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-rose-700 dark:text-rose-300">Stock Leakage Alert</h3>
                <p className="text-xs text-ink-secondary mt-0.5">
                  Unbilled stock reductions from manual deductions or damage: {formatINR(totalUnbilled)}
                </p>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
