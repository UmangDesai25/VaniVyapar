import React, { useState, useMemo } from 'react';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/currency';
import {
  TrendingUp,
  DollarSign,
  PackageCheck,
  Percent,
  Info,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  Layers
} from 'lucide-react';

type TimeFilter = 'all' | 'this_month' | 'last_month' | 'today';

interface ProductPLSummary {
  name: string;
  unitsSold: number;
  revenue: number;
  cogs: number;
  profit: number;
  margin: number;
}

export const PLTab: React.FC = () => {
  const { bills, stockLeakage } = useStore();
  const [filter, setFilter] = useState<TimeFilter>('all');

  // Filter bills based on selected time window
  const filteredBills = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth(); // 0-indexed

    return bills.filter(bill => {
      const billDate = new Date(bill.createdAt);
      if (isNaN(billDate.getTime())) return true;

      switch (filter) {
        case 'today': {
          return (
            billDate.getFullYear() === currentYear &&
            billDate.getMonth() === currentMonth &&
            billDate.getDate() === now.getDate()
          );
        }
        case 'this_month': {
          return (
            billDate.getFullYear() === currentYear &&
            billDate.getMonth() === currentMonth
          );
        }
        case 'last_month': {
          const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
          const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;
          return (
            billDate.getFullYear() === prevYear &&
            billDate.getMonth() === prevMonth
          );
        }
        case 'all':
        default:
          return true;
      }
    });
  }, [bills, filter]);

  // Aggregate 2x2 KPI metrics
  const totalRevenue = useMemo(() => {
    return filteredBills.reduce((acc, b) => acc + (b.totalAmount || 0), 0);
  }, [filteredBills]);

  const totalCOGS = useMemo(() => {
    return filteredBills.reduce((acc, b) => acc + (b.totalCost || 0), 0);
  }, [filteredBills]);

  const netProfit = totalRevenue - totalCOGS;
  const profitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

  // Item-wise breakdown table calculation
  const itemBreakdown: ProductPLSummary[] = useMemo(() => {
    const map = new Map<string, { unitsSold: number; revenue: number; cogs: number }>();

    filteredBills.forEach(b => {
      if (b.items && Array.isArray(b.items)) {
        b.items.forEach(item => {
          const existing = map.get(item.name) || { unitsSold: 0, revenue: 0, cogs: 0 };
          const itemRev = item.subtotal || item.qty * item.sellingPrice;
          const itemCost = item.qty * (item.buyingPriceSnapshot || 0);

          map.set(item.name, {
            unitsSold: existing.unitsSold + item.qty,
            revenue: existing.revenue + itemRev,
            cogs: existing.cogs + itemCost
          });
        });
      }
    });

    const list: ProductPLSummary[] = [];
    map.forEach((val, name) => {
      const profit = val.revenue - val.cogs;
      const margin = val.revenue > 0 ? (profit / val.revenue) * 100 : 0;
      list.push({
        name,
        unitsSold: val.unitsSold,
        revenue: val.revenue,
        cogs: val.cogs,
        profit,
        margin
      });
    });

    // Sort by profit descending
    return list.sort((a, b) => b.profit - a.profit);
  }, [filteredBills]);

  return (
    <div className="pb-28 pt-2 px-4 max-w-2xl mx-auto">
      {/* Title Header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div>
          <h2 className="font-condensed font-black text-xl text-white uppercase tracking-wide flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-ember" />
            <span>Estimated P&L Analytics</span>
          </h2>
          <p className="text-[11px] text-slate-400 font-medium">
            Real-time margins based on weighted average buying cost snapshots
          </p>
        </div>
      </div>

      {/* Time Filter Pills */}
      <div className="flex items-center gap-1.5 p-1 bg-obsidian-800 rounded-xl border border-obsidian-600 mb-4 overflow-x-auto text-xs font-semibold">
        {[
          { id: 'all' as TimeFilter, label: 'All Time' },
          { id: 'this_month' as TimeFilter, label: 'Nov 2026 (Current)' },
          { id: 'last_month' as TimeFilter, label: 'Oct 2026' },
          { id: 'today' as TimeFilter, label: 'Today' }
        ].map(item => (
          <button
            key={item.id}
            data-testid={`pl-filter-${item.id}`}
            onClick={() => setFilter(item.id)}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-all ${
              filter === item.id
                ? 'bg-ember text-white shadow-ember-glow font-bold'
                : 'text-slate-400 hover:text-white hover:bg-obsidian-700'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* 2×2 KPI Cards Grid */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        {/* KPI 1: Total Sales Revenue */}
        <div
          data-testid="kpi-total-sales"
          className="p-4 rounded-2xl bg-obsidian-800 border border-obsidian-600 shadow-xl"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-condensed font-bold uppercase tracking-wider text-slate-400">
              Total Sales Revenue
            </span>
            <div className="p-1.5 rounded-lg bg-ember/20 text-ember">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black font-mono text-white tracking-tight">
            {formatINR(totalRevenue)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1 font-mono">
            {filteredBills.length} recorded bills
          </p>
        </div>

        {/* KPI 2: Estimated COGS */}
        <div
          data-testid="kpi-estimated-cogs"
          className="p-4 rounded-2xl bg-obsidian-800 border border-obsidian-600 shadow-xl"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-condensed font-bold uppercase tracking-wider text-slate-400">
              Estimated COGS
            </span>
            <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400">
              <PackageCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black font-mono text-slate-200 tracking-tight">
            {formatINR(totalCOGS)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Weighted avg buying cost
          </p>
        </div>

        {/* KPI 3: Net Profit (Green / Red) */}
        <div
          data-testid="kpi-net-profit"
          className={`p-4 rounded-2xl bg-obsidian-800 border shadow-xl ${
            netProfit >= 0
              ? 'border-emerald-500/40 bg-gradient-to-br from-obsidian-800 to-emerald-950/20'
              : 'border-rose-500/40 bg-gradient-to-br from-obsidian-800 to-rose-950/20'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-condensed font-bold uppercase tracking-wider text-slate-400">
              Net Profit
            </span>
            <div
              className={`p-1.5 rounded-lg ${
                netProfit >= 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
              }`}
            >
              {netProfit >= 0 ? (
                <ArrowUpRight className="w-4 h-4" />
              ) : (
                <ArrowDownRight className="w-4 h-4" />
              )}
            </div>
          </div>
          <p
            className={`text-2xl font-black font-mono tracking-tight ${
              netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatINR(netProfit)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {netProfit >= 0 ? 'Store is profitable' : 'Store is running at loss'}
          </p>
        </div>

        {/* KPI 4: Profit Margin % */}
        <div
          data-testid="kpi-profit-margin"
          className="p-4 rounded-2xl bg-obsidian-800 border border-obsidian-600 shadow-xl"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-condensed font-bold uppercase tracking-wider text-slate-400">
              Profit Margin %
            </span>
            <div className="p-1.5 rounded-lg bg-ember/20 text-ember">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black font-mono text-ember tracking-tight">
            {profitMargin.toFixed(1)}%
          </p>
          <p className="text-[11px] text-slate-400 mt-1 font-mono">
            Return on sales
          </p>
        </div>
      </div>

      {/* Transparent Directional Banner (Exact Prompt Requirement) */}
      <div
        data-testid="pl-directional-disclaimer"
        className="my-4 p-4 rounded-2xl bg-obsidian-800/90 border border-obsidian-600 backdrop-blur-md flex items-start gap-3 shadow-md"
      >
        <div className="p-2 rounded-xl bg-ember/15 text-ember shrink-0 mt-0.5 border border-ember/30">
          <Info className="w-4 h-4" />
        </div>
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider font-mono text-ember block mb-0.5">
            Merchant Intelligence Note
          </span>
          <p className="text-xs text-slate-300 leading-relaxed">
            Note: Profit & Loss figures are directional estimates based on recorded app bills and weighted average buying prices. Even if occasional cash sales or stock entries happen outside the app, this gives you a clear daily pulse on your store's margins.
          </p>
        </div>
      </div>

      {/* Item-wise Breakdown Table */}
      <div className="mt-5">
        <h3 className="font-condensed font-bold text-base text-white uppercase tracking-wider mb-2.5 px-1">
          Product-Wise Profit Contribution
        </h3>

        {itemBreakdown.length === 0 ? (
          <div className="p-6 text-center bg-obsidian-800 rounded-xl border border-obsidian-600 text-slate-400 text-xs">
            No sales recorded for this period yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-obsidian-600 bg-obsidian-800 shadow-xl">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-obsidian-900 border-b border-obsidian-700 text-slate-400 font-condensed font-bold uppercase text-[11px] tracking-wider">
                <tr>
                  <th className="py-3 px-3">Item</th>
                  <th className="py-3 px-2 text-center">Sold</th>
                  <th className="py-3 px-2 text-right">Revenue</th>
                  <th className="py-3 px-2 text-right">COGS</th>
                  <th className="py-3 px-3 text-right">Net Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-obsidian-700/60">
                {itemBreakdown.map((item, idx) => (
                  <tr
                    key={idx}
                    data-testid={`pl-item-row-${idx}`}
                    className="hover:bg-obsidian-700/40 transition-colors"
                  >
                    <td className="py-3 px-3 font-sans font-semibold text-white">
                      <span className="truncate block max-w-[140px]">{item.name}</span>
                      <span className="text-[10px] text-amber-400 font-mono">
                        {item.margin.toFixed(0)}% margin
                      </span>
                    </td>
                    <td className="py-3 px-2 text-center font-bold text-slate-300">
                      {item.unitsSold}
                    </td>
                    <td className="py-3 px-2 text-right text-slate-300 font-medium">
                      {formatINR(item.revenue)}
                    </td>
                    <td className="py-3 px-2 text-right text-slate-400">
                      {formatINR(item.cogs)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-bold ${
                        item.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {formatINR(item.profit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Stock Leakage & Shrinkage Alert Card */}
      {stockLeakage.length > 0 && (() => {
        const totalUnbilled = stockLeakage.reduce((acc, r) => acc + r.unbildedReductionValue, 0);
        const leakageItems = stockLeakage.filter(r => r.unbildedReductionValue > 0);
        if (leakageItems.length === 0) return null;
        return (
          <div className="mt-5 p-4 rounded-2xl bg-rose-950/30 border border-rose-500/40 shadow-xl">
            <div className="flex items-start gap-3 mb-3">
              <div className="p-2 rounded-xl bg-rose-500/20 text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-condensed font-bold text-base text-rose-300 uppercase tracking-wide">Stock Leakage Alert</h3>
                <p className="text-xs text-rose-200/60 mt-0.5">
                  Unbilled stock reductions detected — manual deductions, damage, or voice removals outside of bills.
                </p>
              </div>
            </div>
            <div className="rounded-xl overflow-hidden border border-rose-500/20">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-rose-950/40 text-rose-300/70 font-condensed font-bold uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="py-2 px-3">Product</th>
                    <th className="py-2 px-2 text-right">Billed Outflow</th>
                    <th className="py-2 px-3 text-right">Unbilled Loss</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rose-900/40">
                  {leakageItems.map((r, idx) => (
                    <tr key={idx} className="hover:bg-rose-950/20">
                      <td className="py-2 px-3 font-sans text-white truncate max-w-[140px]">{r.productName}</td>
                      <td className="py-2 px-2 text-right text-slate-400">{formatINR(r.billedOutflowValue)}</td>
                      <td className="py-2 px-3 text-right text-rose-400 font-bold">{formatINR(r.unbildedReductionValue)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-rose-950/30 border-t border-rose-500/30">
                  <tr>
                    <td className="py-2 px-3 font-sans font-bold text-rose-300" colSpan={2}>Total Shrinkage</td>
                    <td className="py-2 px-3 text-right font-black font-mono text-rose-400">{formatINR(totalUnbilled)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
