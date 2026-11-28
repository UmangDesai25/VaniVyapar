import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { DemoChips } from '../common/DemoChips';
import { RestockResultBanner } from './RestockResultBanner';
import { BulkStockModal } from './BulkStockModal';
import { useVoiceRecognition } from '../../hooks/useVoiceRecognition';
import { parseRestockCommand } from '../../utils/nlpParser';
import { formatINR } from '../../utils/currency';
import { Product, RestockResult } from '../../types';
import {
  Boxes,
  Mic,
  Plus,
  Minus,
  AlertTriangle,
  Edit3,
  Check,
  Layers,
  Search,
  Sparkles,
  ArrowUpDown
} from 'lucide-react';

const STOCK_DEMO_CHIPS = [
  "Bought 10 Balaji masala wafers for 100 rupees",
  "Added 20 Parle-G for 80 rupees",
  "Bought 15 Balaji masala wafers",
  "Removed 3 Amul milk",
  "Damaged 2 Maggi",
  "Bought 20 Kurkure Masala Munch for 160 rupees"
];

const MARQUEE_TICKER_TEXT =
  '⚡ Restock Examples: "Bought 10 Balaji masala wafers for 100 rupees"  •  "Added 20 Parle-G for 80 rupees"  •  "Bought 15 Balaji wafers"  •  "Removed 3 Amul milk"  •  "Damaged 2 Maggi"  •  "Bought 20 Kurkure for 160 rupees"';

export const StockTab: React.FC = () => {
  const {
    catalog,
    locale,
    adjustStockStepper,
    applyRestock,
    deductStock,
    bulkUpdateCatalog,
    addToast
  } = useStore();

  const [textInput, setTextInput] = useState('');
  const [restockResult, setRestockResult] = useState<RestockResult | null>(null);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Global Edit Mode State
  const [isEditMode, setIsEditMode] = useState(false);
  const [editableCatalog, setEditableCatalog] = useState<Product[]>([]);

  // Toggle Global Edit
  const handleToggleEdit = () => {
    if (!isEditMode) {
      setEditableCatalog(JSON.parse(JSON.stringify(catalog)));
      setIsEditMode(true);
    } else {
      // Save changes
      bulkUpdateCatalog(editableCatalog);
      setIsEditMode(false);
    }
  };

  const handleEditChange = (id: string, field: keyof Product, value: any) => {
    setEditableCatalog(prev =>
      prev.map(item => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  // Command handler
  const handleProcessRestock = (commandText: string) => {
    if (!commandText || !commandText.trim()) return;

    const parsed = parseRestockCommand(commandText, locale);

    if (parsed.type === 'restock') {
      const result = applyRestock(parsed.productName, parsed.qty, parsed.totalCost);
      setRestockResult(result);
      addToast(
        `Restocked ${result.productName} (+${result.addedStock})`,
        'success'
      );
    } else if (parsed.type === 'deduct') {
      const res = deductStock(parsed.productName, parsed.qty, false);
      if (res.success) {
        addToast(res.message, 'info');
      } else {
        addToast(res.message, 'warning');
      }
    } else if (parsed.type === 'damage') {
      const res = deductStock(parsed.productName, parsed.qty, true);
      if (res.success) {
        addToast(res.message, 'warning', 'Damage Logged');
      } else {
        addToast(res.message, 'warning');
      }
    } else {
      addToast(`Could not recognize restock syntax: "${commandText}"`, 'warning');
    }
  };

  // Voice hook
  const {
    isListening,
    transcript,
    toggleListening,
    simulateVoiceInput
  } = useVoiceRecognition({
    locale,
    onCommandFinalized: text => {
      handleProcessRestock(text);
    }
  });

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    handleProcessRestock(textInput);
    setTextInput('');
  };

  const filteredCatalog = (isEditMode ? editableCatalog : catalog).filter(item => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      (item.aliases && item.aliases.some(a => a.toLowerCase().includes(q)))
    );
  });

  return (
    <div className="pb-32 pt-2 px-4 max-w-2xl mx-auto">
      {/* Tab Header with Global Edit ⇄ Done Toggle */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div>
          <h2 className="font-condensed font-black text-xl text-white uppercase tracking-wide flex items-center gap-2">
            <Boxes className="w-5 h-5 text-ember" />
            <span>Stock & Inventory</span>
          </h2>
          <p className="text-[11px] text-slate-400 font-medium">
            Natural voice restocking with weighted average buying prices
          </p>
        </div>

        {/* Edit ⇄ Done Toggle in Header */}
        <div className="flex items-center gap-2">
          <button
            data-testid="bulk-paste-button"
            onClick={() => setIsBulkModalOpen(true)}
            className="p-2 rounded-xl bg-obsidian-800 hover:bg-obsidian-700 text-slate-300 hover:text-white border border-obsidian-600 transition-colors"
            title="Bulk paste purchase list"
          >
            <Layers className="w-4 h-4 text-ember" />
          </button>

          <button
            data-testid="global-edit-toggle-button"
            onClick={handleToggleEdit}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs font-condensed uppercase tracking-wider transition-all shadow-sm ${
              isEditMode
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950/40'
                : 'bg-obsidian-800 hover:bg-obsidian-700 text-white border border-obsidian-600 hover:border-ember'
            }`}
          >
            {isEditMode ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Save All Changes</span>
              </>
            ) : (
              <>
                <Edit3 className="w-3.5 h-3.5 text-ember" />
                <span>Edit ⇄ Done</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Restock Bar at Top */}
      <div className="p-3.5 rounded-2xl bg-obsidian-800 border border-obsidian-600 shadow-xl mb-2">
        <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              data-testid="stock-restock-input"
              value={textInput}
              onChange={e => setTextInput(e.target.value)}
              placeholder="Bought 10 cold drinks for 240 rupees"
              className="w-full pl-3 pr-10 py-2.5 rounded-xl bg-obsidian-900 border border-obsidian-600 focus:border-ember text-xs sm:text-sm text-white placeholder-slate-400 outline-none transition-colors"
            />
            <button
              type="button"
              data-testid="stock-voice-mic-button"
              onClick={toggleListening}
              className={`absolute right-1.5 top-1.5 p-1.5 rounded-lg transition-colors ${
                isListening
                  ? 'bg-ember text-white animate-pulse shadow-ember-glow'
                  : 'text-slate-400 hover:text-ember hover:bg-obsidian-800'
              }`}
              title="Voice restock"
            >
              <Mic className="w-4 h-4" />
            </button>
          </div>

          <button
            type="submit"
            data-testid="stock-update-button"
            disabled={!textInput.trim()}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-ember to-ember-dark hover:from-ember-light hover:to-ember text-white font-bold font-condensed uppercase tracking-wider text-xs whitespace-nowrap shadow-ember-glow disabled:opacity-40 transition-all active:scale-95"
          >
            Update Stock
          </button>
        </form>

        {/* Auto-scrolling horizontal marquee ticker below input */}
        <div className="mt-2.5 pt-2 border-t border-obsidian-700/60 overflow-hidden whitespace-nowrap">
          <div className="inline-block animate-marquee text-[11px] font-mono text-slate-400 font-medium tracking-tight">
            <span>{MARQUEE_TICKER_TEXT}</span>
            <span className="mx-6 text-slate-600">✦</span>
            <span>{MARQUEE_TICKER_TEXT}</span>
          </div>
        </div>
      </div>

      {/* Demo Chips for Stock */}
      <DemoChips
        chips={STOCK_DEMO_CHIPS}
        onSelectChip={chip => simulateVoiceInput(chip)}
        title="Stock Voice Demo Scenarios"
      />

      {/* Weighted Average Math Result Banner */}
      {restockResult && (
        <RestockResultBanner
          result={restockResult}
          onDismiss={() => setRestockResult(null)}
        />
      )}

      {/* Search & Stock Filter Bar */}
      <div className="flex items-center justify-between gap-2 mt-4 mb-3">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search items or brand aliases..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-obsidian-800/80 border border-obsidian-600 text-xs text-white placeholder-slate-500 outline-none focus:border-ember"
          />
        </div>

        <button
          onClick={() => setIsBulkModalOpen(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-obsidian-800 border border-obsidian-600 hover:border-ember text-xs font-semibold text-slate-300 hover:text-white transition-colors"
        >
          <Layers className="w-3.5 h-3.5 text-ember" />
          <span className="hidden sm:inline">Bulk Paste Purchase</span>
          <span className="sm:hidden">Bulk</span>
        </button>
      </div>

      {/* Product List Rows */}
      <div className="space-y-2">
        {filteredCatalog.map((product, idx) => {
          const isLowStock = product.stock <= 5;
          const margin = product.sellingPrice > 0
            ? Math.round(((product.sellingPrice - product.buyingPrice) / product.sellingPrice) * 100)
            : 0;

          return (
            <div
              key={product.id}
              data-testid={`stock-product-row-${idx}`}
              className={`p-3.5 rounded-2xl bg-obsidian-800 border transition-all ${
                isLowStock
                  ? 'border-amber-500/40 bg-gradient-to-r from-amber-950/20 to-obsidian-800'
                  : 'border-obsidian-600 hover:border-obsidian-600'
              }`}
            >
              {isEditMode ? (
                /* Global Edit Mode Inline Inputs */
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={product.name}
                      onChange={e => handleEditChange(product.id, 'name', e.target.value)}
                      placeholder="Item name"
                      className="flex-1 px-3 py-1.5 rounded-lg bg-obsidian-900 border border-obsidian-600 text-sm text-white font-semibold outline-none focus:border-ember"
                    />
                    <div className="w-24">
                      <input
                        type="number"
                        value={product.stock}
                        onChange={e => handleEditChange(product.id, 'stock', Math.max(0, parseInt(e.target.value) || 0))}
                        placeholder="Stock"
                        className="w-full px-2 py-1.5 rounded-lg bg-obsidian-900 border border-obsidian-600 text-sm text-white font-mono text-center outline-none focus:border-ember"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="text-[10px] text-slate-400 font-mono uppercase block mb-0.5">
                        Buy Price (Avg)
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={product.buyingPrice}
                        onChange={e => handleEditChange(product.id, 'buyingPrice', parseFloat(e.target.value) || 0)}
                        className="w-full px-2 py-1.5 rounded-lg bg-obsidian-900 border border-obsidian-600 text-xs text-white font-mono outline-none focus:border-ember"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 font-mono uppercase block mb-0.5">
                        Sell Price
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={product.sellingPrice}
                        onChange={e => handleEditChange(product.id, 'sellingPrice', parseFloat(e.target.value) || 0)}
                        className="w-full px-2 py-1.5 rounded-lg bg-obsidian-900 border border-obsidian-600 text-xs text-white font-mono outline-none focus:border-ember"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                /* Standard Product View: ONLY big -/+ steppers around stock count (no per-row edit button) */
                <div className="flex items-center justify-between gap-3">
                  {/* Left: Product Info & Price Tags */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="text-sm font-bold text-white truncate">
                        {product.name}
                      </h4>
                      {isLowStock && (
                        <span
                          data-testid={`low-stock-badge-${idx}`}
                          className="px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-rose-500/20 text-rose-400 border border-rose-500/30 font-mono"
                        >
                          LOW
                        </span>
                      )}
                    </div>

                    {/* Price and Margin Tags */}
                    <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                      <span>Buy: <strong className="text-slate-200">{formatINR(product.buyingPrice)}</strong></span>
                      <span className="text-slate-600">•</span>
                      <span>Sell: <strong className="text-emerald-400">{formatINR(product.sellingPrice)}</strong></span>
                      <span className="text-slate-600">•</span>
                      <span className="text-amber-400/90 font-semibold">{margin}% margin</span>
                    </div>

                    {/* Aliases pill (if available) */}
                    {product.aliases && product.aliases.length > 0 && (
                      <p className="text-[10px] text-slate-500 truncate mt-1">
                        Aliases: {product.aliases.slice(0, 3).join(', ')}
                      </p>
                    )}
                  </div>

                  {/* Right: Big -/+ One-Tap Steppers around Stock Count */}
                  <div className="flex items-center bg-obsidian-900 border border-obsidian-600 rounded-xl p-1 shadow-inner shrink-0">
                    <button
                      data-testid={`stock-stepper-minus-${idx}`}
                      onClick={() => adjustStockStepper(product.id, -1)}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-obsidian-700 active:scale-90 transition-all"
                      title="Decrease stock by 1"
                    >
                      <Minus className="w-4 h-4" />
                    </button>

                    <div className="w-12 text-center">
                      <span
                        data-testid={`stock-count-${idx}`}
                        className={`font-mono font-black text-base block ${
                          isLowStock ? 'text-rose-400' : 'text-white'
                        }`}
                      >
                        {product.stock}
                      </span>
                      <span className="text-[9px] uppercase font-mono text-slate-500 block -mt-0.5">
                        units
                      </span>
                    </div>

                    <button
                      data-testid={`stock-stepper-plus-${idx}`}
                      onClick={() => adjustStockStepper(product.id, 1)}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-obsidian-700 active:scale-90 transition-all"
                      title="Increase stock by 1"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bulk Stock Entry Sheet / Modal */}
      <BulkStockModal
        isOpen={isBulkModalOpen}
        onClose={() => setIsBulkModalOpen(false)}
      />
    </div>
  );
};
