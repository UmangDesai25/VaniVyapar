import React, { useState } from 'react';
import { QuickCalculator } from '../common/QuickCalculator';
import { Plus, Minus, Calculator, PlusCircle, AlertTriangle, X } from 'lucide-react';
import { formatINR } from '../../utils/currency';

interface UnknownItemCardProps {
  productName: string;
  initialQty: number;
  onAddAndSave: (name: string, price: number, qty: number) => void;
  onCancel: () => void;
}

export const UnknownItemCard: React.FC<UnknownItemCardProps> = ({
  productName,
  initialQty,
  onAddAndSave,
  onCancel
}) => {
  const [price, setPrice] = useState<string>('20');
  const [qty, setQty] = useState<number>(initialQty > 0 ? initialQty : 1);
  const [showCalculator, setShowCalculator] = useState<boolean>(false);

  const numPrice = parseFloat(price) || 0;
  const subtotal = numPrice * qty;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (numPrice <= 0) return;
    onAddAndSave(productName, numPrice, qty);
  };

  return (
    <div
      data-testid="unknown-item-card"
      className="my-4 p-4 rounded-2xl bg-gradient-to-b from-amber-950/40 via-obsidian-800 to-obsidian-900 border border-amber-600/40 shadow-xl backdrop-blur-md animate-fade-in relative"
    >
      {/* Close button */}
      <button
        onClick={onCancel}
        className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-obsidian-700 transition-colors"
      >
        <X className="w-4 h-4" />
      </button>

      {/* Header Badge & Title */}
      <div className="flex items-start gap-2.5 mb-2.5">
        <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 font-mono">
            New Item Detected
          </span>
          <h3 className="text-base font-bold text-white leading-tight">
            "{productName}"
          </h3>
        </div>
      </div>

      {/* Warm Explanatory Prompt Message */}
      <p className="text-xs text-amber-200/90 leading-relaxed mb-4">
        '{productName}' is not in your product list yet. Enter its selling price below to add to bill & catalog, or use the quick calculator.
      </p>

      {/* Form Controls */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          {/* Selling Price Input */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wide mb-1">
              Selling Price (₹)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-sm">₹</span>
              <input
                type="number"
                step="any"
                min="0.1"
                data-testid="unknown-item-price-input"
                value={price}
                onChange={e => setPrice(e.target.value)}
                placeholder="0.00"
                className="w-full pl-7 pr-3 py-2 bg-obsidian-900 border border-obsidian-600 focus:border-ember rounded-xl text-white font-mono font-bold text-base outline-none transition-colors"
                autoFocus
              />
            </div>
          </div>

          {/* Qty Stepper */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wide mb-1">
              Quantity
            </label>
            <div className="flex items-center h-10 bg-obsidian-900 border border-obsidian-600 rounded-xl px-1">
              <button
                type="button"
                onClick={() => setQty(prev => Math.max(1, prev - 1))}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-obsidian-700 transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="flex-1 text-center font-mono font-bold text-sm text-white">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty(prev => prev + 1)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-obsidian-700 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Subtotal Preview & Quick Calculator Toggle */}
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            data-testid="toggle-quick-calculator"
            onClick={() => setShowCalculator(!showCalculator)}
            className="flex items-center gap-1.5 text-xs font-semibold text-ember hover:text-ember-light transition-colors py-1 px-2 rounded-lg bg-obsidian-800/80 border border-obsidian-600 hover:border-ember/40"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>{showCalculator ? 'Hide Calculator' : 'Quick Calculator'}</span>
          </button>

          <div className="text-right">
            <span className="text-[10px] text-slate-400 uppercase font-mono block">Line Total</span>
            <span className="text-sm font-bold text-white font-mono">
              {formatINR(subtotal)}
            </span>
          </div>
        </div>

        {/* Collapsible Calculator */}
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

        {/* Action Button */}
        <button
          type="submit"
          data-testid="add-and-save-unknown-item"
          disabled={numPrice <= 0}
          className="w-full mt-2 py-3 bg-gradient-to-r from-ember to-ember-dark text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 hover:shadow-ember-glow transition-all active:scale-[0.98] disabled:opacity-50"
        >
          <PlusCircle className="w-4 h-4" />
          Add to Bill & Save Item
        </button>
      </form>
    </div>
  );
};
