import React, { useState } from 'react';
import { QuickCalculator } from '../common/QuickCalculator';
import { Plus, Minus, Calculator, PlusCircle, AlertTriangle, X, Tag } from 'lucide-react';
import { formatINR } from '../../utils/currency';
import { STANDARD_GST_RATES, suggestGstForProduct } from '../../utils/gstRates';
import { formatTagId } from '../../utils/tagUtils';

interface UnknownItemCardProps {
  productName: string;
  initialQty: number;
  unit?: string;
  barcode?: string;
  onAddAndSave: (
    name: string,
    price: number,
    qty: number,
    gstRate?: number,
    unit?: string,
    barcode?: string,
    brand?: string,
    tagId?: string
  ) => void;
  onCancel: () => void;
}

export const UnknownItemCard: React.FC<UnknownItemCardProps> = ({
  productName,
  initialQty,
  unit,
  barcode,
  onAddAndSave,
  onCancel
}) => {
  const suggestedGst = suggestGstForProduct(productName);
  const [itemName, setItemName] = useState<string>(productName);
  const [brand, setBrand] = useState<string>('');
  const [tagId, setTagId] = useState<string>('');
  const [price, setPrice] = useState<string>('20');
  const [qty, setQty] = useState<number>(initialQty > 0 ? initialQty : 1);
  const [gstRate, setGstRate] = useState<number>(suggestedGst.gstRate);
  const [showCalculator, setShowCalculator] = useState<boolean>(false);

  const numPrice = parseFloat(price) || 0;
  const subtotal = Math.round(numPrice * qty * 100) / 100;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (numPrice <= 0 || !itemName.trim()) return;
    onAddAndSave(
      itemName.trim(),
      numPrice,
      qty,
      gstRate,
      unit,
      barcode,
      brand.trim() || undefined,
      formatTagId(tagId) || undefined
    );
  };

  return (
    <div
      data-testid="unknown-item-card"
      className="my-4 p-4 rounded-2xl bg-surface border border-amber-500/40 shadow-calm-md animate-fade-in relative"
    >
      <button
        onClick={onCancel}
        className="absolute top-3 right-3 p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="flex items-start gap-2.5 mb-2.5">
        <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            {barcode ? `New Barcode (${barcode})` : 'New Item Detected'}
          </span>
          <input
            type="text"
            value={itemName}
            onChange={e => setItemName(e.target.value)}
            className="mt-0.5 block w-full text-base font-bold text-ink bg-transparent border-b border-dashed border-line focus:border-calm-600 outline-none"
          />
          {unit && (
            <span className="text-[10px] font-mono font-semibold text-calm-600">
              Unit parsed: {qty} {unit}
            </span>
          )}
        </div>
      </div>

      <p className="text-xs text-ink-secondary leading-relaxed mb-4">
        '{productName}' is not in your stock catalog yet. Set its selling price below to add to this bill &amp; save to catalog.
      </p>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
              Brand Name (Opt)
            </label>
            <input
              type="text"
              value={brand}
              onChange={e => setBrand(e.target.value)}
              placeholder="e.g. Raymond / Amul"
              className="w-full px-3 py-2 bg-surface-subtle border border-line focus:border-calm-600 rounded-xl text-xs text-ink outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1 flex items-center gap-1">
              <Tag className="w-3 h-3 text-calm-600" />
              Tag ID (Opt · Auto if blank)
            </label>
            <input
              type="text"
              value={tagId}
              onChange={e => setTagId(formatTagId(e.target.value))}
              placeholder="e.g. RAY1"
              className="w-full px-3 py-2 bg-surface-subtle border border-line focus:border-calm-600 rounded-xl text-xs font-mono font-bold uppercase text-ink outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
              Selling Price (₹)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-ink-muted font-bold text-sm">₹</span>
              <input
                type="number"
                step="any"
                min="0.1"
                data-testid="unknown-item-price-input"
                value={price}
                onChange={e => setPrice(e.target.value)}
                placeholder="0.00"
                className="w-full pl-7 pr-3 py-2 bg-surface-subtle border border-line focus:border-calm-600 rounded-xl text-ink font-mono font-bold text-base outline-none"
                autoFocus
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
              Quantity
            </label>
            <div className="flex items-center h-10 bg-surface-subtle border border-line rounded-xl px-1">
              <button
                type="button"
                onClick={() => setQty(prev => Math.max(1, prev - 1))}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-muted"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="flex-1 text-center font-mono font-bold text-sm text-ink">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty(prev => prev + 1)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-muted"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-subtle border border-line text-xs">
          <div className="min-w-0">
            <span className="font-semibold text-ink-secondary block">
              GST Rate (Auto: {suggestedGst.gstRate}% · HSN {suggestedGst.hsnCode})
            </span>
            <span className="text-[10px] text-ink-muted truncate block">{suggestedGst.note}</span>
          </div>
          <select
            value={gstRate}
            onChange={e => setGstRate(Number(e.target.value))}
            className="px-2.5 py-1.5 rounded-lg bg-surface border border-line font-mono font-bold text-ink outline-none shrink-0"
          >
            {STANDARD_GST_RATES.map(r => (
              <option key={r} value={r}>{r}% GST</option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            data-testid="toggle-quick-calculator"
            onClick={() => setShowCalculator(!showCalculator)}
            className="flex items-center gap-1.5 text-xs font-semibold text-calm-600 py-1.5 px-2.5 rounded-xl bg-surface-subtle border border-line"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>{showCalculator ? 'Hide Calculator' : 'Quick Calculator'}</span>
          </button>

          <div className="text-right">
            <span className="text-[10px] text-ink-muted uppercase font-mono block">Line Total</span>
            <span className="text-sm font-bold text-ink font-mono">
              {formatINR(subtotal)}
            </span>
          </div>
        </div>

        {showCalculator && (
          <div className="pt-2 animate-fade-in">
            <QuickCalculator
              initialValue={numPrice}
              onApplyAmount={val => {
                setPrice(String(val));
                setShowCalculator(false);
              }}
            />
          </div>
        )}

        <button
          type="submit"
          data-testid="add-and-save-unknown-item"
          disabled={numPrice <= 0}
          className="w-full mt-2 py-3 bg-calm-600 hover:bg-calm-700 text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50"
        >
          <PlusCircle className="w-4 h-4" />
          Add to Bill &amp; Save Item
        </button>
      </form>
    </div>
  );
};
