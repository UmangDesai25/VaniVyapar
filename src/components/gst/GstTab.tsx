import React, { useState, useMemo } from 'react';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/currency';
import {
  toPaisa,
  fromPaisa,
  calcExclusiveGstPaisa,
  extractInclusiveGstPaisa
} from '../../utils/moneyMath';
import { suggestGstForProduct } from '../../utils/gstRates';
import { getCategoryExamples } from '../../utils/categoryCatalogs';
import { triggerFileDownload } from '../../utils/receiptGen';
import {
  Calculator, FileText, Globe, Search, CheckCircle2, ArrowRightLeft,
  Download, ShieldCheck, ExternalLink, Sparkles
} from 'lucide-react';

const GST_RATES = [0, 3, 5, 12, 18, 28];

export const GstTab: React.FC = () => {
  const {
    settings,
    updateSettings,
    bills,
    vendorKhata,
    stockPurchases,
    catalog,
    createOrUpdateProduct,
    addToast
  } = useStore();

  // GST Calculator state
  const [calcAmount, setCalcAmount] = useState('1000');
  const [calcRate, setCalcRate] = useState<number>(settings.gstRate || 18);
  const [calcMode, setCalcMode] = useState<'exclusive' | 'inclusive'>('exclusive');
  const [calcSupply, setCalcSupply] = useState<'intra' | 'inter'>('intra');
  const [calcSide, setCalcSide] = useState<'selling' | 'buying'>('selling');

  // Inline GSTIN quick activation
  const [gstInput, setGstInput] = useState(settings.gstNumber || '');

  // Internet GST Lookup state
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResult, setLookupResult] = useState<{
    query: string;
    detectedRate: number | null;
    onlineSnippet: string;
    sourceUrl: string;
    localHint: ReturnType<typeof suggestGstForProduct>;
  } | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);

  const hasGstNumber = Boolean(settings.gstNumber && settings.gstNumber.trim().length >= 5);

  // Calculator math (deterministic integer-paisa)
  const calc = useMemo(() => {
    const raw = Math.max(0, parseFloat(calcAmount) || 0);
    const rawPaisa = toPaisa(raw);
    const breakdown = calcMode === 'exclusive'
      ? calcExclusiveGstPaisa(rawPaisa, calcRate, calcSupply)
      : extractInclusiveGstPaisa(rawPaisa, calcRate, calcSupply);

    return {
      base: fromPaisa(breakdown.taxablePaisa),
      totalGst: fromPaisa(breakdown.gstPaisa),
      total: fromPaisa(breakdown.totalPaisa),
      cgst: fromPaisa(breakdown.cgstPaisa),
      sgst: fromPaisa(breakdown.sgstPaisa),
      igst: fromPaisa(breakdown.igstPaisa)
    };
  }, [calcAmount, calcRate, calcMode, calcSupply]);

  // Output GST Collected (Selling Bills) vs Input GST Paid (Stock Purchases + Vendor Purchases) — integer-paisa
  const taxSummary = useMemo(() => {
    let outCgstPaisa = 0;
    let outSgstPaisa = 0;
    let outIgstPaisa = 0;
    let outTaxablePaisa = 0;

    bills.forEach(b => {
      const subPaisa = toPaisa(b.subtotalAmount ?? b.totalAmount);
      const gstPaisa = toPaisa(b.gstAmount ?? 0);
      outTaxablePaisa += subPaisa;
      if (b.supplyType === 'inter') {
        outIgstPaisa += b.igstAmount !== undefined ? toPaisa(b.igstAmount) : gstPaisa;
      } else if (b.cgstAmount !== undefined && b.sgstAmount !== undefined) {
        outCgstPaisa += toPaisa(b.cgstAmount);
        outSgstPaisa += toPaisa(b.sgstAmount);
      } else {
        const cgst = Math.floor(gstPaisa / 2);
        outCgstPaisa += cgst;
        outSgstPaisa += gstPaisa - cgst;
      }
    });

    let inCgstPaisa = 0;
    let inSgstPaisa = 0;
    let inIgstPaisa = 0;
    let inTaxablePaisa = 0;

    // 1. Input GST Paid on Stock Restocks & Uploaded Bills
    stockPurchases.forEach(sp => {
      const gstPaisa = toPaisa(sp.gstAmount || 0);
      inTaxablePaisa += toPaisa(sp.baseCost || 0);
      if (sp.supplyType === 'inter') {
        inIgstPaisa += gstPaisa;
      } else {
        const cgst = Math.floor(gstPaisa / 2);
        inCgstPaisa += cgst;
        inSgstPaisa += gstPaisa - cgst;
      }
    });

    // 2. Direct Vendor Purchases (skip those already counted line-by-line via Bill Upload)
    vendorKhata.forEach(v => {
      v.purchases.forEach(p => {
        if (p.skipGstCredit) return;
        const rate = p.gstRate ?? 0;
        const amtPaisa = toPaisa(p.amount);
        const gstPaisa = p.gstAmount !== undefined
          ? toPaisa(p.gstAmount)
          : rate > 0
          ? extractInclusiveGstPaisa(amtPaisa, rate, p.supplyType || 'intra').gstPaisa
          : 0;
        inTaxablePaisa += amtPaisa - gstPaisa;
        if (p.supplyType === 'inter') {
          inIgstPaisa += gstPaisa;
        } else {
          const cgst = Math.floor(gstPaisa / 2);
          inCgstPaisa += cgst;
          inSgstPaisa += gstPaisa - cgst;
        }
      });
    });

    const totalOutputPaisa = outCgstPaisa + outSgstPaisa + outIgstPaisa;
    const totalInputPaisa = inCgstPaisa + inSgstPaisa + inIgstPaisa;
    const netPayablePaisa = totalOutputPaisa - totalInputPaisa;

    return {
      outTaxable: fromPaisa(outTaxablePaisa),
      outCgst: fromPaisa(outCgstPaisa),
      outSgst: fromPaisa(outSgstPaisa),
      outIgst: fromPaisa(outIgstPaisa),
      totalOutput: fromPaisa(totalOutputPaisa),
      inTaxable: fromPaisa(inTaxablePaisa),
      inCgst: fromPaisa(inCgstPaisa),
      inSgst: fromPaisa(inSgstPaisa),
      inIgst: fromPaisa(inIgstPaisa),
      totalInput: fromPaisa(totalInputPaisa),
      netPayable: fromPaisa(netPayablePaisa)
    };
  }, [bills, vendorKhata, stockPurchases]);

  // Idea #4: GSTR-1 Monthly Slab Summary (grouped by item-level GST rates in integer-paisa)
  const gstr1Slabs = useMemo(() => {
    const now = new Date();
    const monthBills = bills.filter(b => {
      const d = new Date(b.createdAt);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });

    const map = new Map<number, { rate: number; bills: number; taxablePaisa: number; cgstPaisa: number; sgstPaisa: number; igstPaisa: number }>();
    monthBills.forEach(b => {
      const hasPerItemGst = Array.isArray(b.items) && b.items.some(it => typeof it.gstRate === 'number');
      if (hasPerItemGst) {
        const seenSlabsInBill = new Set<number>();
        b.items.forEach(it => {
          const rate = it.gstRate ?? 0;
          const subPaisa = toPaisa(it.subtotal);
          const gstPaisa = it.gstAmount !== undefined
            ? toPaisa(it.gstAmount)
            : calcExclusiveGstPaisa(subPaisa, rate, b.supplyType || 'intra').gstPaisa;
          const entry = map.get(rate) || { rate, bills: 0, taxablePaisa: 0, cgstPaisa: 0, sgstPaisa: 0, igstPaisa: 0 };
          if (!seenSlabsInBill.has(rate)) {
            entry.bills += 1;
            seenSlabsInBill.add(rate);
          }
          entry.taxablePaisa += subPaisa;
          if (b.supplyType === 'inter') {
            entry.igstPaisa += it.igstAmount !== undefined ? toPaisa(it.igstAmount) : gstPaisa;
          } else if (it.cgstAmount !== undefined && it.sgstAmount !== undefined) {
            entry.cgstPaisa += toPaisa(it.cgstAmount);
            entry.sgstPaisa += toPaisa(it.sgstAmount);
          } else {
            const cgst = Math.floor(gstPaisa / 2);
            entry.cgstPaisa += cgst;
            entry.sgstPaisa += gstPaisa - cgst;
          }
          map.set(rate, entry);
        });
      } else {
        const rate = b.gstRateApplied ?? (b.gstAmount && b.gstAmount > 0 ? settings.gstRate : 0);
        const gstPaisa = toPaisa(b.gstAmount ?? 0);
        const taxablePaisa = toPaisa(b.subtotalAmount ?? b.totalAmount) - (b.subtotalAmount === undefined ? gstPaisa : 0);
        const entry = map.get(rate) || { rate, bills: 0, taxablePaisa: 0, cgstPaisa: 0, sgstPaisa: 0, igstPaisa: 0 };
        entry.bills += 1;
        entry.taxablePaisa += taxablePaisa;
        if (b.supplyType === 'inter') entry.igstPaisa += gstPaisa;
        else {
          const cgst = Math.floor(gstPaisa / 2);
          entry.cgstPaisa += cgst;
          entry.sgstPaisa += gstPaisa - cgst;
        }
        map.set(rate, entry);
      }
    });
    return Array.from(map.values())
      .map(e => ({
        rate: e.rate,
        bills: e.bills,
        taxable: fromPaisa(e.taxablePaisa),
        cgst: fromPaisa(e.cgstPaisa),
        sgst: fromPaisa(e.sgstPaisa),
        igst: fromPaisa(e.igstPaisa)
      }))
      .sort((a, b) => a.rate - b.rate);
  }, [bills, settings.gstRate]);

  const handleSaveGstNumber = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gstInput.trim()) return;
    updateSettings({
      gstNumber: gstInput.trim().toUpperCase(),
      gstEnabled: true
    });
    addToast('GSTIN saved! GST ITC & GSTR-1 compliance unlocked.', 'success');
  };

  const handleOnlineGstCheck = async (queryText: string) => {
    const q = queryText.trim();
    if (!q) return;
    setIsLookingUp(true);
    const localHint = suggestGstForProduct(q);
    try {
      const res = await fetch(`/api/gst-lookup?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const data = await res.json();
        setLookupResult({
          query: q,
          detectedRate: data.detectedRate ?? localHint.gstRate,
          onlineSnippet: data.onlineSnippet,
          sourceUrl: data.sourceUrl,
          localHint
        });
      } else {
        setLookupResult({
          query: q,
          detectedRate: localHint.gstRate,
          onlineSnippet: localHint.note,
          sourceUrl: `https://www.google.com/search?q=${encodeURIComponent(`GST rate HSN code ${q} India`)}`,
          localHint
        });
      }
    } catch {
      setLookupResult({
        query: q,
        detectedRate: localHint.gstRate,
        onlineSnippet: localHint.note,
        sourceUrl: `https://www.google.com/search?q=${encodeURIComponent(`GST rate HSN code ${q} India`)}`,
        localHint
      });
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleExportGstr1Csv = () => {
    const header = ['GST Slab (%)', 'Invoice Count', 'Taxable Value (INR)', 'CGST (INR)', 'SGST (INR)', 'IGST (INR)', 'Total Tax (INR)'];
    const rows = gstr1Slabs.map(r => [
      `${r.rate}%`,
      r.bills,
      r.taxable.toFixed(2),
      r.cgst.toFixed(2),
      r.sgst.toFixed(2),
      r.igst.toFixed(2),
      (r.cgst + r.sgst + r.igst).toFixed(2)
    ].join(','));
    const csv = '\uFEFF' + [header.join(','), ...rows].join('\n');
    triggerFileDownload(`VaniVyapar_GSTR1_Summary_${settings.gstNumber || 'Store'}.csv`, csv, 'text/csv;charset=utf-8');
    addToast('GSTR-1 summary CSV downloaded!', 'success');
  };

  return (
    <div className="pb-28 pt-3 px-4 max-w-4xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-ink flex items-center gap-2">
            <Calculator className="w-5 h-5 text-calm-600" />
            <span>GST Calculator, ITC &amp; Tax Center</span>
          </h2>
          <p className="text-xs text-ink-muted">
            IGST / CGST / SGST calculator, Input vs Output credit &amp; stock GST rates
          </p>
        </div>

        {hasGstNumber && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-mono font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            GSTIN: {settings.gstNumber}
          </span>
        )}
      </div>

      {/* SECTION 1: Interactive GST Calculator (IGST / CGST / SGST for Selling & Buying) */}
      <div data-testid="gst-calculator-card" className="p-4 sm:p-5 rounded-3xl bg-surface border border-line shadow-calm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm font-extrabold text-ink">GST Calculator (Selling &amp; Buying)</h3>
          <div className="flex items-center gap-1 bg-surface-muted p-0.5 rounded-xl text-xs">
            <button
              type="button"
              onClick={() => setCalcSide('selling')}
              className={`px-3 py-1 rounded-lg font-bold ${calcSide === 'selling' ? 'bg-calm-600 text-white' : 'text-ink-muted'}`}
            >
              Selling (Output)
            </button>
            <button
              type="button"
              onClick={() => setCalcSide('buying')}
              className={`px-3 py-1 rounded-lg font-bold ${calcSide === 'buying' ? 'bg-calm-600 text-white' : 'text-ink-muted'}`}
            >
              Buying (Input)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-ink-secondary block mb-1">
              Amount (₹) — {calcMode === 'exclusive' ? 'Before GST' : 'MRP / Including GST'}
            </label>
            <input
              type="number"
              min="0"
              step="any"
              data-testid="gst-calc-amount"
              value={calcAmount}
              onChange={e => setCalcAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-base font-mono font-bold text-ink outline-none focus:border-calm-600"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-ink-secondary block mb-1">GST Slab %</label>
            <div className="grid grid-cols-6 gap-1">
              {GST_RATES.map(r => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setCalcRate(r)}
                  className={`py-2.5 rounded-xl text-xs font-mono font-bold border ${
                    calcRate === r
                      ? 'bg-calm-600 border-calm-600 text-white'
                      : 'bg-surface-subtle border-line text-ink-secondary'
                  }`}
                >
                  {r}%
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex items-center gap-1.5 bg-surface-subtle p-1 rounded-xl border border-line text-xs">
            <button
              type="button"
              onClick={() => setCalcMode('exclusive')}
              className={`flex-1 py-2 rounded-lg font-bold ${calcMode === 'exclusive' ? 'bg-surface text-ink shadow-calm' : 'text-ink-muted'}`}
            >
              Exclusive (+ GST)
            </button>
            <button
              type="button"
              onClick={() => setCalcMode('inclusive')}
              className={`flex-1 py-2 rounded-lg font-bold ${calcMode === 'inclusive' ? 'bg-surface text-ink shadow-calm' : 'text-ink-muted'}`}
            >
              Inclusive (Extract GST)
            </button>
          </div>

          <div className="flex items-center gap-1.5 bg-surface-subtle p-1 rounded-xl border border-line text-xs">
            <button
              type="button"
              onClick={() => setCalcSupply('intra')}
              className={`flex-1 py-2 rounded-lg font-bold ${calcSupply === 'intra' ? 'bg-surface text-ink shadow-calm' : 'text-ink-muted'}`}
            >
              Same State (CGST + SGST)
            </button>
            <button
              type="button"
              onClick={() => setCalcSupply('inter')}
              className={`flex-1 py-2 rounded-lg font-bold ${calcSupply === 'inter' ? 'bg-surface text-ink shadow-calm' : 'text-ink-muted'}`}
            >
              Inter-State (IGST)
            </button>
          </div>
        </div>

        {/* Result Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2">
          <div className="p-3 rounded-2xl bg-surface-subtle border border-line">
            <span className="text-[10px] text-ink-muted block">Taxable Value</span>
            <span className="text-sm font-extrabold font-mono text-ink">{formatINR(calc.base)}</span>
          </div>
          <div className="p-3 rounded-2xl bg-surface-subtle border border-line">
            <span className="text-[10px] text-ink-muted block">CGST ({calcSupply === 'intra' ? calcRate / 2 : 0}%)</span>
            <span className="text-sm font-extrabold font-mono text-calm-600">{formatINR(calc.cgst)}</span>
          </div>
          <div className="p-3 rounded-2xl bg-surface-subtle border border-line">
            <span className="text-[10px] text-ink-muted block">SGST ({calcSupply === 'intra' ? calcRate / 2 : 0}%)</span>
            <span className="text-sm font-extrabold font-mono text-calm-600">{formatINR(calc.sgst)}</span>
          </div>
          <div className="p-3 rounded-2xl bg-surface-subtle border border-line">
            <span className="text-[10px] text-ink-muted block">IGST ({calcSupply === 'inter' ? calcRate : 0}%)</span>
            <span className="text-sm font-extrabold font-mono text-calm-600">{formatINR(calc.igst)}</span>
          </div>
          <div className="p-3 rounded-2xl bg-calm-50 dark:bg-calm-800/30 border border-calm-500/30 col-span-2 sm:col-span-1">
            <span className="text-[10px] text-calm-700 dark:text-calm-200 block font-bold">
              {calcSide === 'selling' ? 'Invoice Total' : 'Purchase Total'}
            </span>
            <span className="text-sm font-extrabold font-mono text-ink">{formatINR(calc.total)}</span>
          </div>
        </div>
      </div>

      {/* SECTION 2: GST Paid vs GST Collected & Total Payable / Collectable (Always Visible) */}
      <div data-testid="gst-itc-summary" className="p-4 sm:p-5 rounded-3xl bg-surface border border-line shadow-calm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-calm-600" />
            <h3 className="text-sm font-extrabold text-ink">GST Collected vs GST Paid (Net Payable / Collectable)</h3>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-mono font-extrabold ${
            taxSummary.netPayable > 0
              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
          }`}>
            {taxSummary.netPayable > 0
              ? `Payable to Govt: ${formatINR(taxSummary.netPayable)}`
              : `Collectable / ITC Credit: ${formatINR(Math.abs(taxSummary.netPayable))}`}
          </span>
        </div>

        {/* ITC vs Avg Buy Price Rule Explanation & Toggle */}
        <div className="p-3 rounded-2xl bg-calm-50 dark:bg-calm-800/30 border border-calm-500/30 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-ink-secondary">
            {settings.gstTrackItcSeparately !== false
              ? 'Because stock purchase GST is counted under GST Paid (ITC) here, Avg Buy Price stays ex-GST so profit is never understated.'
              : 'ITC Credit mode is off — purchase GST is added directly into each product Avg Buy Price instead.'}
          </span>
          <button
            type="button"
            onClick={() => updateSettings({ gstTrackItcSeparately: settings.gstTrackItcSeparately === false })}
            className="px-2.5 py-1 rounded-lg bg-surface border border-line font-bold text-calm-700 dark:text-calm-200 hover:border-calm-600 shrink-0"
          >
            {settings.gstTrackItcSeparately !== false ? 'Exclude from Avg Buy: ON' : 'Include in Avg Buy: ON'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {/* Selling Output GST */}
          <div className="p-3.5 rounded-2xl bg-surface-subtle border border-line space-y-2">
            <div className="flex justify-between font-bold text-ink pb-1.5 border-b border-line">
              <span>Selling (GST Collected)</span>
              <span className="font-mono">{formatINR(taxSummary.totalOutput)}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>CGST</span>
              <span className="font-mono font-semibold">{formatINR(taxSummary.outCgst)}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>SGST</span>
              <span className="font-mono font-semibold">{formatINR(taxSummary.outSgst)}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>IGST</span>
              <span className="font-mono font-semibold">{formatINR(taxSummary.outIgst)}</span>
            </div>
          </div>

          {/* Buying Input GST */}
          <div className="p-3.5 rounded-2xl bg-surface-subtle border border-line space-y-2">
            <div className="flex justify-between font-bold text-ink pb-1.5 border-b border-line">
              <span>Buying (GST Paid / ITC)</span>
              <span className="font-mono text-emerald-600">{formatINR(taxSummary.totalInput)}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Input CGST</span>
              <span className="font-mono font-semibold">{formatINR(taxSummary.inCgst)}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Input SGST</span>
              <span className="font-mono font-semibold">{formatINR(taxSummary.inSgst)}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Input IGST</span>
              <span className="font-mono font-semibold">{formatINR(taxSummary.inIgst)}</span>
            </div>
          </div>
        </div>

        {stockPurchases.length > 0 && (
          <div className="pt-2 border-t border-line">
            <p className="text-[11px] font-bold text-ink-muted mb-2">
              Recent Stock Purchases Logged in GST Paid ({stockPurchases.length})
            </p>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {stockPurchases.slice(0, 6).map(sp => (
                <div
                  key={sp.id}
                  className="px-3 py-2 rounded-xl bg-surface-subtle border border-line flex items-center justify-between text-[11px]"
                >
                  <span className="font-semibold text-ink truncate pr-2">
                    {sp.qty} × {sp.productName} <span className="text-ink-muted font-mono">({sp.gstRate}%)</span>
                  </span>
                  <span className="font-mono text-emerald-600 font-bold shrink-0">
                    +{formatINR(sp.gstAmount)} ITC
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* SECTION 3: Optional GSTIN Card for Portal Filing OR GSTR-1 Export */}
      {!hasGstNumber ? (
        <div className="p-4 sm:p-5 rounded-3xl bg-surface border border-dashed border-calm-500/50 space-y-3">
          <div className="flex items-start gap-3">
            <FileText className="w-5 h-5 text-calm-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-ink">Add Your GSTIN for GSTR-1 Filing &amp; Tax Invoices</h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Enter your 15-digit GSTIN to print it on customer receipts and export monthly GSTR-1 slab summaries.
              </p>
            </div>
          </div>
          <form onSubmit={handleSaveGstNumber} className="flex gap-2">
            <input
              type="text"
              maxLength={15}
              data-testid="gst-inline-gstin-input"
              value={gstInput}
              onChange={e => setGstInput(e.target.value.toUpperCase())}
              placeholder="Enter 15-digit GSTIN (e.g. 24AABCU9603R1ZM)"
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs font-mono uppercase text-ink outline-none focus:border-calm-600"
            />
            <button
              type="submit"
              data-testid="gst-inline-save-btn"
              className="px-4 py-2.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold"
            >
              Save GSTIN
            </button>
          </form>
        </div>
      ) : null}

      {/* SECTION 4: GSTR-1 Monthly Tax-Ready Summary & Stock Goods GST Checker (Always Accessible) */}
      <div data-testid="gstr1-summary-card" className="p-4 sm:p-5 rounded-3xl bg-surface border border-line shadow-calm space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-ink flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-calm-600" />
              GSTR-1 Monthly Tax-Ready Summary
            </h3>
            <p className="text-[11px] text-ink-muted">Grouped by item GST slab for your CA / GST portal filing</p>
          </div>
          <button
            type="button"
            onClick={handleExportGstr1Csv}
            className="px-3 py-1.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export GSTR-1 CSV
          </button>
        </div>

        {gstr1Slabs.length === 0 ? (
          <p className="text-xs text-ink-muted py-3 text-center">No sales bills recorded this month yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="text-[11px] text-ink-muted border-b border-line">
                <tr>
                  <th className="py-2 pr-2">Slab</th>
                  <th className="py-2 px-2 text-center">Bills</th>
                  <th className="py-2 px-2 text-right">Taxable</th>
                  <th className="py-2 px-2 text-right">CGST</th>
                  <th className="py-2 px-2 text-right">SGST</th>
                  <th className="py-2 pl-2 text-right">IGST</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {gstr1Slabs.map(row => (
                  <tr key={row.rate}>
                    <td className="py-2 pr-2 font-bold text-ink">{row.rate}%</td>
                    <td className="py-2 px-2 text-center text-ink-secondary">{row.bills}</td>
                    <td className="py-2 px-2 text-right text-ink">{formatINR(row.taxable)}</td>
                    <td className="py-2 px-2 text-right text-calm-600">{formatINR(row.cgst)}</td>
                    <td className="py-2 px-2 text-right text-calm-600">{formatINR(row.sgst)}</td>
                    <td className="py-2 pl-2 text-right text-calm-600">{formatINR(row.igst)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Stock Goods GST Finder (Shopkeeper Input + Internet Check) */}
      <div data-testid="stock-gst-lookup-card" className="p-4 sm:p-5 rounded-3xl bg-surface border border-line shadow-calm space-y-4">
        <div>
          <h3 className="text-sm font-extrabold text-ink flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-calm-600" />
            Stock Goods GST Rate Checker &amp; HSN Finder
          </h3>
          <p className="text-[11px] text-ink-muted">
            Review auto-analyzed GST % per stock item, adjust if needed, or verify rates online
          </p>
        </div>

        {/* Online Search Bar */}
        <form
          onSubmit={e => { e.preventDefault(); handleOnlineGstCheck(lookupQuery); }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" />
            <input
              type="text"
              value={lookupQuery}
              onChange={e => setLookupQuery(e.target.value)}
              placeholder={getCategoryExamples(settings.shopCategory).gstSearchPlaceholder}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none focus:border-calm-600"
            />
          </div>
          <button
            type="submit"
            disabled={isLookingUp || !lookupQuery.trim()}
            className="px-4 py-2 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold disabled:opacity-45"
          >
            {isLookingUp ? 'Checking...' : 'Check Online'}
          </button>
        </form>

        {lookupResult && (
          <div className="p-3.5 rounded-2xl bg-calm-50 dark:bg-calm-800/30 border border-calm-500/30 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-ink flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-calm-600" />
                GST Result for &quot;{lookupResult.query}&quot;:{' '}
                <strong className="text-calm-700 dark:text-calm-200">{lookupResult.detectedRate}% GST</strong>
                <span className="font-mono text-[11px] text-ink-muted">(HSN {lookupResult.localHint.hsnCode})</span>
              </span>
              <a
                href={lookupResult.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-bold text-calm-600 flex items-center gap-1 hover:underline"
              >
                Verify Online <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <p className="text-ink-secondary">{lookupResult.onlineSnippet}</p>
          </div>
        )}

        {/* Catalog Items GST Mapping */}
        <div className="space-y-2">
          {catalog.map(item => {
            const suggestion = suggestGstForProduct(item.name, item.category);
            const activeGst = item.gstRate ?? suggestion.gstRate;
            return (
              <div
                key={item.id}
                className="p-3 rounded-2xl bg-surface-subtle border border-line flex items-center justify-between gap-3 flex-wrap"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold text-ink truncate">{item.name}</p>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface text-ink-muted border border-line">
                      HSN {item.hsnCode || suggestion.hsnCode}
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-muted truncate mt-0.5">{suggestion.note}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={activeGst}
                    onChange={e => {
                      const rate = Number(e.target.value);
                      createOrUpdateProduct({
                        id: item.id,
                        gstRate: rate,
                        hsnCode: item.hsnCode || suggestion.hsnCode
                      });
                      addToast(`Set ${item.name} GST to ${rate}%`, 'success');
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-surface border border-line text-xs font-mono font-bold text-ink outline-none focus:border-calm-600"
                  >
                    {GST_RATES.map(r => (
                      <option key={r} value={r}>{r}% GST</option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      setLookupQuery(item.name);
                      handleOnlineGstCheck(item.name);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-surface border border-line hover:border-calm-600 text-[11px] font-semibold text-calm-600 flex items-center gap-1"
                    title="Check GST rate on internet"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    Check
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
