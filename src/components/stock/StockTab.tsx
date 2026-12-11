import React, { useState, useMemo } from 'react';
import { useStore } from '../../context/StoreContext';
import { DemoChips } from '../common/DemoChips';
import { RestockResultBanner } from './RestockResultBanner';
import { BulkStockModal } from './BulkStockModal';
import { BillUploadModal } from './BillUploadModal';
import { BarcodeScannerModal } from '../billing/BarcodeScannerModal';
import { useVoiceRecognition } from '../../hooks/useVoiceRecognition';
import { parseRestockCommand, formatProductName } from '../../utils/nlpParser';
import { formatTagId, generateUniqueTagId, findTagConflict } from '../../utils/tagUtils';
import { formatINR } from '../../utils/currency';
import { STANDARD_GST_RATES, suggestGstForProduct } from '../../utils/gstRates';
import { getCategoryExamples } from '../../utils/categoryCatalogs';
import { Product, RestockResult } from '../../types';
import {
  Boxes, Mic, Plus, Minus, Pencil, Check, Layers,
  Search, Trash2, X, PackagePlus, AlertTriangle, Upload, ShieldCheck,
  Tag, ScanBarcode, Sparkles
} from 'lucide-react';

export const StockTab: React.FC = () => {
  const {
    catalog,
    locale,
    settings,
    updateSettings,
    t,
    adjustStockStepper,
    applyRestock,
    deductStock,
    createOrUpdateProduct,
    bulkUpdateCatalog,
    addToast
  } = useStore();
  const categoryExamples = useMemo(() => getCategoryExamples(settings.shopCategory), [settings.shopCategory]);

  const [textInput, setTextInput] = useState('');
  const [gstInclusiveRestock, setGstInclusiveRestock] = useState(false);
  const [restockResult, setRestockResult] = useState<RestockResult | null>(null);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [isBillUploadOpen, setIsBillUploadOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low'>('all');

  // Top-of-list Pencil Edit/Delete Mode
  const [isEditMode, setIsEditMode] = useState(false);
  const [editableCatalog, setEditableCatalog] = useState<Product[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add New Stock Item Modal State
  const [newName, setNewName] = useState('');
  const [newBrand, setNewBrand] = useState('');
  const [newTagId, setNewTagId] = useState('');
  const [tagError, setTagError] = useState<string | null>(null);
  const [newCategory, setNewCategory] = useState('General');
  const [newUnit, setNewUnit] = useState('pcs');
  const [newBuyPrice, setNewBuyPrice] = useState('');
  const [newSellPrice, setNewSellPrice] = useState('');
  const [newStockQty, setNewStockQty] = useState('10');
  const [newLowThreshold, setNewLowThreshold] = useState('5');
  const [newGstRate, setNewGstRate] = useState<number>(18);
  const [newGstManual, setNewGstManual] = useState<boolean>(false);
  const [newBuyIncludesGst, setNewBuyIncludesGst] = useState<boolean>(false);
  const [newBarcode, setNewBarcode] = useState('');
  const [scannerTarget, setScannerTarget] = useState<'new-item' | 'search' | null>(null);

  const handleToggleEditMode = () => {
    if (!isEditMode) {
      setEditableCatalog(JSON.parse(JSON.stringify(catalog)));
      setConfirmDeleteId(null);
      setIsEditMode(true);
    } else {
      const seenTags = new Map<string, string>();
      for (const item of editableCatalog) {
        const cleanTag = item.tagId ? formatTagId(item.tagId) : '';
        if (cleanTag) {
          const existingOwner = seenTags.get(cleanTag);
          if (existingOwner) {
            addToast(`Duplicate Tag "${cleanTag}" on "${item.name}" and "${existingOwner}". Each item must have a unique Tag ID.`, 'warning', 'Duplicate Tag ID');
            return;
          }
          seenTags.set(cleanTag, item.name);
        }
      }
      const normalized = editableCatalog.map(item => ({
        ...item,
        brand: item.brand?.trim() || undefined,
        tagId: item.tagId ? formatTagId(item.tagId) : undefined,
        barcode: item.barcode?.trim() || undefined
      }));
      bulkUpdateCatalog(normalized);
      setConfirmDeleteId(null);
      setIsEditMode(false);
    }
  };

  const handleCancelEdit = () => {
    setConfirmDeleteId(null);
    setIsEditMode(false);
  };

  const handleEditChange = (id: string, field: keyof Product, value: any) => {
    setEditableCatalog(prev =>
      prev.map(item => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveRowInEditMode = (id: string) => {
    setEditableCatalog(prev => prev.filter(item => item.id !== id));
    setConfirmDeleteId(null);
  };

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const cleanTag = formatTagId(newTagId);
    if (cleanTag) {
      const conflict = findTagConflict(cleanTag, catalog);
      if (conflict) {
        setTagError(`Tag "${cleanTag}" is already assigned to ${conflict.name}${conflict.brand ? ` (${conflict.brand})` : ''}.`);
        return;
      }
    }
    const suggestion = suggestGstForProduct(newName.trim(), newCategory.trim());
    const finalGst = newGstManual ? newGstRate : suggestion.gstRate;
    const rawBuy = Math.max(0, parseFloat(newBuyPrice) || 0);
    const created = createOrUpdateProduct(
      {
        name: newName.trim(),
        brand: newBrand.trim() || undefined,
        tagId: cleanTag || undefined,
        category: newCategory.trim() || 'General',
        unit: newUnit.trim() || 'pcs',
        buyingPrice: rawBuy,
        sellingPrice: Math.max(0, parseFloat(newSellPrice) || 0),
        stock: Math.max(0, parseInt(newStockQty, 10) || 0),
        lowStockThreshold: Math.max(0, parseInt(newLowThreshold, 10) || 5),
        gstRate: finalGst,
        hsnCode: suggestion.hsnCode,
        barcode: newBarcode.trim() || undefined
      },
      { gstInclusiveBuy: newBuyIncludesGst }
    );
    addToast(
      `Added "${created.name}"${created.brand ? ` (${created.brand})` : ''} · Tag ${created.tagId} (${finalGst}% GST)`,
      'success'
    );
    setNewName('');
    setNewBrand('');
    setNewTagId('');
    setTagError(null);
    setNewBuyPrice('');
    setNewSellPrice('');
    setNewStockQty('10');
    setNewGstRate(18);
    setNewGstManual(false);
    setNewBuyIncludesGst(false);
    setNewBarcode('');
    setIsAddModalOpen(false);
  };

  const handleProcessRestock = (commandText: string) => {
    if (!commandText || !commandText.trim()) return;
    const parsed = parseRestockCommand(commandText, locale);

    if (parsed.type === 'restock') {
      const result = applyRestock(parsed.productName, parsed.qty, parsed.totalCost, {
        gstInclusiveCost: gstInclusiveRestock,
        source: 'restock'
      });
      setRestockResult(result);
      addToast(`Restocked ${result.productName} (+${result.addedStock})`, 'success');
    } else if (parsed.type === 'deduct') {
      const res = deductStock(parsed.productName, parsed.qty, false);
      addToast(res.message, res.success ? 'info' : 'warning');
    } else if (parsed.type === 'damage') {
      const res = deductStock(parsed.productName, parsed.qty, true);
      addToast(res.message, 'warning', res.success ? 'Damage Logged' : undefined);
    } else {
      addToast(`Could not recognize restock syntax: "${commandText}"`, 'warning');
    }
  };

  const { isListening, toggleListening, simulateVoiceInput } = useVoiceRecognition({
    locale,
    onCommandFinalized: handleProcessRestock
  });

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    handleProcessRestock(textInput);
    setTextInput('');
  };

  const activeList = isEditMode ? editableCatalog : catalog;

  const filteredCatalog = useMemo(() => {
    return activeList.filter(item => {
      const threshold = item.lowStockThreshold ?? 5;
      if (stockFilter === 'low' && item.stock > threshold) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        (item.brand && item.brand.toLowerCase().includes(q)) ||
        (item.tagId && item.tagId.toLowerCase().includes(q)) ||
        (item.barcode && item.barcode.toLowerCase().includes(q)) ||
        (item.category && item.category.toLowerCase().includes(q)) ||
        (item.aliases && item.aliases.some(a => a.toLowerCase().includes(q)))
      );
    });
  }, [activeList, searchQuery, stockFilter]);

  const totalInventoryValue = useMemo(
    () => catalog.reduce((acc, p) => acc + p.stock * p.buyingPrice, 0),
    [catalog]
  );
  const lowStockCount = useMemo(
    () => catalog.filter(p => p.stock <= (p.lowStockThreshold ?? 5)).length,
    [catalog]
  );

  return (
    <div className="pb-28 pt-3 px-4 max-w-3xl mx-auto space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-ink flex items-center gap-2">
            <Boxes className="w-5 h-5 text-calm-600" />
            <span>{t('stock.title')}</span>
          </h2>
          <p className="text-xs text-ink-muted">
            {t('stock.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            data-testid="upload-vendor-bill-button"
            onClick={() => setIsBillUploadOpen(true)}
            className="px-3 py-2 rounded-xl bg-surface hover:bg-surface-subtle text-ink-secondary hover:text-ink border border-line text-xs font-semibold flex items-center gap-1.5 shadow-calm"
          >
            <Upload className="w-3.5 h-3.5 text-calm-600" />
            <span>Upload Bill</span>
          </button>

          <button
            data-testid="bulk-paste-button"
            onClick={() => setIsBulkModalOpen(true)}
            className="px-3 py-2 rounded-xl bg-surface hover:bg-surface-subtle text-ink-secondary hover:text-ink border border-line text-xs font-semibold flex items-center gap-1.5 shadow-calm"
          >
            <Layers className="w-3.5 h-3.5 text-calm-600" />
            <span className="hidden sm:inline">{t('stock.bulkPaste')}</span>
          </button>

          <button
            data-testid="add-stock-item-button"
            onClick={() => setIsAddModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-calm"
          >
            <PackagePlus className="w-4 h-4" />
            <span>{t('stock.addItem')}</span>
          </button>
        </div>
      </div>

      {/* Calm Inventory Summary Cards */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="p-3.5 rounded-2xl bg-surface border border-line shadow-calm">
          <p className="text-[11px] text-ink-muted font-medium">{t('stock.totalItems')}</p>
          <p className="text-lg font-extrabold font-mono text-ink mt-0.5">{catalog.length}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-surface border border-line shadow-calm">
          <p className="text-[11px] text-ink-muted font-medium">{t('stock.stockValue')}</p>
          <p className="text-lg font-extrabold font-mono text-calm-600 mt-0.5 truncate">
            {formatINR(totalInventoryValue, false)}
          </p>
        </div>
        <div className="p-3.5 rounded-2xl bg-surface border border-line shadow-calm">
          <p className="text-[11px] text-ink-muted font-medium">{t('stock.lowStock')}</p>
          <p className={`text-lg font-extrabold font-mono mt-0.5 ${lowStockCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600'}`}>
            {lowStockCount}
          </p>
        </div>
      </div>

      {/* Voice / Text Restock Bar */}
      <div className="p-3.5 rounded-2xl bg-surface border border-line shadow-calm">
        <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              data-testid="stock-restock-input"
              value={textInput}
              onChange={e => setTextInput(e.target.value)}
              placeholder={categoryExamples.stockPlaceholder}
              className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-surface-subtle border border-line focus:border-calm-600 text-xs sm:text-sm text-ink placeholder-ink-muted outline-none"
            />
            <button
              type="button"
              data-testid="stock-voice-mic-button"
              onClick={toggleListening}
              className={`absolute right-1.5 top-1.5 p-1.5 rounded-lg transition-colors ${
                isListening
                  ? 'bg-calm-600 text-white animate-pulse'
                  : 'text-ink-muted hover:text-calm-600 hover:bg-surface-muted'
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
            className="px-4 py-2.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white font-bold text-xs whitespace-nowrap disabled:opacity-40"
          >
            Update
          </button>
        </form>

        {/* Purchase GST & Avg Buy Price Accounting Controls */}
        <div className="mt-2.5 pt-2.5 border-t border-line flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 text-ink-secondary">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              {settings.gstTrackItcSeparately !== false
                ? 'Purchase GST is counted in GST Paid (ITC) & excluded from Avg Buy Price'
                : 'Purchase GST is added to Avg Buy Price (no ITC credit)'}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-ink-secondary cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={gstInclusiveRestock}
                onChange={e => setGstInclusiveRestock(e.target.checked)}
                className="w-3.5 h-3.5 accent-calm-600 rounded"
              />
              <span>Entered cost includes GST</span>
            </label>
            <button
              type="button"
              onClick={() => updateSettings({ gstTrackItcSeparately: settings.gstTrackItcSeparately === false })}
              className="px-2 py-1 rounded-lg bg-surface-subtle hover:bg-surface-muted border border-line text-[10px] font-bold text-calm-700 dark:text-calm-300"
            >
              {settings.gstTrackItcSeparately !== false ? 'Switch: Add GST to Avg Buy' : 'Switch: Count in GST Ledger'}
            </button>
          </div>
        </div>
      </div>

      <DemoChips
        chips={categoryExamples.stockChips}
        onSelectChip={chip => simulateVoiceInput(chip)}
        title="Stock Voice Examples"
      />

      {restockResult && (
        <RestockResultBanner result={restockResult} onDismiss={() => setRestockResult(null)} />
      )}

      {/* Search + Barcode + Filter */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-ink-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search item, brand, tag (e.g. RAY1), or barcode..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface border border-line text-xs text-ink placeholder-ink-muted outline-none focus:border-calm-600"
          />
        </div>
        <button
          type="button"
          onClick={() => setScannerTarget('search')}
          title="Scan barcode or enter Tag ID to locate stock"
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface hover:bg-surface-muted border border-line hover:border-calm-600 text-xs font-semibold text-ink transition-colors shrink-0"
        >
          <ScanBarcode className="w-4 h-4 text-calm-600" />
          <span className="hidden sm:inline">Scan</span>
        </button>
        <div className="flex items-center bg-surface border border-line rounded-xl p-0.5 text-xs">
          <button
            onClick={() => setStockFilter('all')}
            className={`px-3 py-1.5 rounded-lg font-semibold ${
              stockFilter === 'all' ? 'bg-calm-600 text-white' : 'text-ink-muted hover:text-ink'
            }`}
          >
            All
          </button>
          <button
            onClick={() => setStockFilter('low')}
            className={`px-3 py-1.5 rounded-lg font-semibold ${
              stockFilter === 'low' ? 'bg-amber-500 text-white' : 'text-ink-muted hover:text-ink'
            }`}
          >
            Low ({lowStockCount})
          </button>
        </div>
      </div>

      {/* Top-of-List Header with Pencil Icon for Edit & Delete */}
      <div className="flex items-center justify-between px-1 pt-1">
        <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
          {isEditMode ? t('stock.editDelete') : `${t('stock.listHeading')} (${filteredCatalog.length})`}
        </span>

        <div className="flex items-center gap-2">
          {isEditMode && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="px-3 py-1.5 rounded-xl bg-surface border border-line text-xs font-semibold text-ink-secondary hover:text-ink"
            >
              {t('stock.cancel')}
            </button>
          )}
          <button
            type="button"
            data-testid="global-edit-toggle-button"
            onClick={handleToggleEditMode}
            title={isEditMode ? 'Save all edits and deletions' : 'Edit or delete stock items'}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-calm ${
              isEditMode
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-surface hover:bg-surface-muted text-ink border border-line hover:border-calm-600'
            }`}
          >
            {isEditMode ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>{t('stock.saveAll')}</span>
              </>
            ) : (
              <>
                <Pencil className="w-3.5 h-3.5 text-calm-600" />
                <span>{t('stock.editDelete')}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Product List */}
      <div className="space-y-2.5">
        {filteredCatalog.length === 0 && (
          <div className="text-center py-10 rounded-2xl bg-surface border border-dashed border-line text-xs text-ink-muted">
            No matching stock items found. Tap "Add Item" above to create one.
          </div>
        )}

        {filteredCatalog.map((product, idx) => {
          const threshold = product.lowStockThreshold ?? 5;
          const isLowStock = product.stock <= threshold;
          const suggestion = suggestGstForProduct(product.name, product.category);
          const activeGst = product.gstRate ?? suggestion.gstRate;
          const margin = product.sellingPrice > 0
            ? Math.round(((product.sellingPrice - product.buyingPrice) / product.sellingPrice) * 100)
            : 0;

          return (
            <div
              key={product.id}
              data-testid={`stock-product-row-${idx}`}
              className={`p-3.5 rounded-2xl bg-surface border transition-all shadow-calm ${
                isLowStock && !isEditMode ? 'border-amber-500/40' : 'border-line'
              }`}
            >
              {isEditMode ? (
                /* Edit & Delete Mode (triggered by Pencil icon at top of list) */
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={product.name}
                      onChange={e => handleEditChange(product.id, 'name', e.target.value)}
                      placeholder="Stock item name"
                      className="flex-1 px-3 py-2 rounded-xl bg-surface-subtle border border-line text-sm font-bold text-ink outline-none focus:border-calm-600"
                    />
                    {confirmDeleteId === product.id ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          data-testid={`confirm-delete-item-${idx}`}
                          onClick={() => handleRemoveRowInEditMode(product.id)}
                          className="px-2.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="p-2 rounded-xl bg-surface-muted text-ink-secondary text-xs"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid={`delete-stock-item-${idx}`}
                        onClick={() => setConfirmDeleteId(product.id)}
                        className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition-colors shrink-0"
                        title="Remove stock item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div>
                      <label className="text-[10px] text-ink-muted block mb-0.5">Brand Name</label>
                      <input
                        type="text"
                        value={product.brand || ''}
                        onChange={e => handleEditChange(product.id, 'brand', e.target.value)}
                        placeholder="e.g. Raymond"
                        className="w-full px-2.5 py-1.5 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none focus:border-calm-600"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-ink-muted block mb-0.5">Unique Tag ID</label>
                      <input
                        type="text"
                        value={product.tagId || ''}
                        onChange={e => handleEditChange(product.id, 'tagId', formatTagId(e.target.value))}
                        placeholder="e.g. RAY1"
                        className="w-full px-2.5 py-1.5 rounded-xl bg-surface-subtle border border-line text-xs font-mono font-bold uppercase text-calm-600 outline-none focus:border-calm-600"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-ink-muted block mb-0.5">Stock Qty</label>
                      <input
                        type="number"
                        step="any"
                        value={product.stock}
                        onChange={e => handleEditChange(product.id, 'stock', Math.max(0, parseFloat(e.target.value) || 0))}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-surface-subtle border border-line text-xs font-mono text-ink outline-none focus:border-calm-600"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-ink-muted block mb-0.5">Unit</label>
                      <input
                        type="text"
                        value={product.unit || 'pcs'}
                        onChange={e => handleEditChange(product.id, 'unit', e.target.value)}
                        placeholder="pcs / kg / pkt"
                        className="w-full px-2.5 py-1.5 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none focus:border-calm-600"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-ink-muted block mb-0.5">Avg Buy (₹)</label>
                      <input
                        type="number"
                        step="any"
                        value={product.buyingPrice}
                        onChange={e => handleEditChange(product.id, 'buyingPrice', parseFloat(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-surface-subtle border border-line text-xs font-mono text-ink outline-none focus:border-calm-600"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-ink-muted block mb-0.5">Sell Price (₹)</label>
                      <input
                        type="number"
                        step="any"
                        value={product.sellingPrice}
                        onChange={e => handleEditChange(product.id, 'sellingPrice', parseFloat(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-surface-subtle border border-line text-xs font-mono text-ink outline-none focus:border-calm-600"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-ink-muted block mb-0.5">GST %</label>
                      <select
                        value={activeGst}
                        onChange={e => handleEditChange(product.id, 'gstRate', Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-surface-subtle border border-line text-xs font-mono font-bold text-ink outline-none focus:border-calm-600"
                      >
                        {STANDARD_GST_RATES.map(r => (
                          <option key={r} value={r}>{r}% GST</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-ink-muted block mb-0.5">Barcode</label>
                      <input
                        type="text"
                        value={product.barcode || ''}
                        onChange={e => handleEditChange(product.id, 'barcode', e.target.value)}
                        placeholder="EAN/UPC"
                        className="w-full px-2.5 py-1.5 rounded-xl bg-surface-subtle border border-line text-xs font-mono text-ink outline-none focus:border-calm-600"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                /* Clean Calm Stock Row — no delete icons between names */
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4 className="text-sm font-bold text-ink truncate">{formatProductName(product.name)}</h4>
                      {product.brand && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 font-semibold border border-indigo-500/20">
                          {product.brand}
                        </span>
                      )}
                      {product.tagId && (
                        <span
                          title={`Say "2 ${product.tagId}" on Counter Billing to bill this exact product`}
                          className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-calm-600/15 text-calm-700 dark:text-calm-300 font-mono font-bold border border-calm-500/25"
                        >
                          <Tag className="w-2.5 h-2.5" />
                          {product.tagId}
                        </span>
                      )}
                      {product.category && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface-muted text-ink-secondary font-medium">
                          {product.category}
                        </span>
                      )}
                      {isLowStock && (
                        <span
                          data-testid={`low-stock-badge-${idx}`}
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center gap-1"
                        >
                          <AlertTriangle className="w-2.5 h-2.5" />
                          Low Stock
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-[11px] font-mono text-ink-muted mt-1 flex-wrap">
                      <span>Avg Buy: <strong className="text-ink-secondary">{formatINR(product.buyingPrice)}</strong></span>
                      <span>·</span>
                      <span>Sell: <strong className="text-emerald-600 dark:text-emerald-400">{formatINR(product.sellingPrice)}</strong></span>
                      <span>·</span>
                      <span className="text-calm-600 font-semibold">{margin}% margin</span>
                      <span>·</span>
                      <label
                        className="inline-flex items-center gap-1 bg-surface-subtle border border-line hover:border-calm-600 rounded-lg px-1.5 py-0.5 text-[10px] font-bold text-ink transition-colors"
                        title={`Auto-analyzed: ${suggestion.gstRate}% GST (HSN ${product.hsnCode || suggestion.hsnCode}). Tap to change if needed.`}
                      >
                        <span className="text-ink-muted">GST:</span>
                        <select
                          data-testid={`stock-gst-select-${idx}`}
                          value={activeGst}
                          onChange={e => {
                            const rate = Number(e.target.value);
                            createOrUpdateProduct({
                              id: product.id,
                              gstRate: rate,
                              hsnCode: product.hsnCode || suggestion.hsnCode
                            });
                            addToast(`Updated GST for ${product.name} to ${rate}%`, 'success');
                          }}
                          className="bg-transparent font-mono font-extrabold text-calm-700 dark:text-calm-300 outline-none cursor-pointer"
                        >
                          {STANDARD_GST_RATES.map(r => (
                            <option key={r} value={r}>{r}%</option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>

                  {/* Calm - / + Stepper */}
                  <div className="flex items-center bg-surface-subtle border border-line rounded-xl p-1 shrink-0">
                    <button
                      data-testid={`stock-stepper-minus-${idx}`}
                      onClick={() => adjustStockStepper(product.id, -1)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-muted active:scale-90"
                    >
                      <Minus className="w-4 h-4" />
                    </button>

                    <div className="w-12 text-center">
                      <span
                        data-testid={`stock-count-${idx}`}
                        className={`font-mono font-extrabold text-sm block ${
                          isLowStock ? 'text-amber-600 dark:text-amber-400' : 'text-ink'
                        }`}
                      >
                        {product.stock}
                      </span>
                      <span className="text-[9px] uppercase font-mono text-ink-muted block -mt-0.5">
                        {product.unit || 'pcs'}
                      </span>
                    </div>

                    <button
                      data-testid={`stock-stepper-plus-${idx}`}
                      onClick={() => adjustStockStepper(product.id, 1)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-muted active:scale-90"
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

      {/* Add Stock Item Modal */}
      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setIsAddModalOpen(false)}
        >
          <div
            className="bg-surface border border-line rounded-t-3xl sm:rounded-3xl w-full sm:max-w-md p-5 shadow-calm-lg"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-ink">Add New Stock Item</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="p-1.5 rounded-xl text-ink-muted hover:text-ink">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateItem} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Item Name *</label>
                <input
                  type="text"
                  required
                  data-testid="new-stock-name-input"
                  value={newName}
                  onChange={e => {
                    const val = e.target.value;
                    setNewName(val);
                    if (!newGstManual && val.trim()) {
                      setNewGstRate(suggestGstForProduct(val, newCategory).gstRate);
                    }
                  }}
                  placeholder="e.g. Cotton Shirt or Tata Salt 1kg"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm text-ink outline-none focus:border-calm-600"
                  autoFocus
                />
              </div>

              {/* Brand Name + Unique Tag ID */}
              <div className="p-3 rounded-xl bg-calm-50/70 dark:bg-calm-900/20 border border-calm-500/25 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs font-semibold text-ink-secondary block mb-1">
                      Brand Name
                    </label>
                    <input
                      type="text"
                      data-testid="new-stock-brand-input"
                      value={newBrand}
                      onChange={e => setNewBrand(e.target.value)}
                      placeholder="e.g. Raymond / Peter England"
                      className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-xs text-ink outline-none focus:border-calm-600"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-ink-secondary flex items-center gap-1">
                        <Tag className="w-3 h-3 text-calm-600" />
                        Unique Tag ID
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const suggested = generateUniqueTagId(newName || 'Item', newBrand, catalog);
                          setNewTagId(suggested);
                          setTagError(null);
                        }}
                        className="text-[10px] font-bold text-calm-600 hover:underline flex items-center gap-0.5"
                      >
                        <Sparkles className="w-2.5 h-2.5" />
                        Auto-Tag
                      </button>
                    </div>
                    <input
                      type="text"
                      data-testid="new-stock-tag-input"
                      value={newTagId}
                      onChange={e => {
                        const formatted = formatTagId(e.target.value);
                        setNewTagId(formatted);
                        if (formatted) {
                          const conflict = findTagConflict(formatted, catalog);
                          setTagError(
                            conflict
                              ? `Already used by ${conflict.name}${conflict.brand ? ` (${conflict.brand})` : ''}`
                              : null
                          );
                        } else {
                          setTagError(null);
                        }
                      }}
                      placeholder={`Auto (e.g. ${generateUniqueTagId(newName || 'Cotton Shirt', newBrand, catalog)})`}
                      className={`w-full px-3 py-2 rounded-xl bg-surface border text-xs font-mono font-bold uppercase text-ink outline-none ${
                        tagError ? 'border-rose-500 focus:border-rose-600' : 'border-line focus:border-calm-600'
                      }`}
                    />
                  </div>
                </div>
                {tagError ? (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{tagError}</p>
                ) : (
                  <p className="text-[10px] text-ink-muted">
                    Short Tag ID lets different brands share the same product name — just say{' '}
                    <strong className="text-ink">"2 {newTagId || generateUniqueTagId(newName || 'Shirt', newBrand, catalog)}"</strong> at Counter Billing.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">Category</label>
                  <input
                    type="text"
                    value={newCategory}
                    onChange={e => {
                      const val = e.target.value;
                      setNewCategory(val);
                      if (!newGstManual && newName.trim()) {
                        setNewGstRate(suggestGstForProduct(newName, val).gstRate);
                      }
                    }}
                    placeholder="Grocery, Snacks..."
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none focus:border-calm-600"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">Unit</label>
                  <select
                    value={newUnit}
                    onChange={e => setNewUnit(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none focus:border-calm-600"
                  >
                    <option value="pcs">pcs</option>
                    <option value="pkt">pkt</option>
                    <option value="kg">kg</option>
                    <option value="gm">gm</option>
                    <option value="L">L</option>
                    <option value="dz">dozen</option>
                    <option value="box">box</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">
                    GST % {newGstManual ? '' : '(Auto)'}
                  </label>
                  <select
                    data-testid="new-stock-gst-select"
                    value={newGstRate}
                    onChange={e => {
                      setNewGstRate(Number(e.target.value));
                      setNewGstManual(true);
                    }}
                    className="w-full px-2.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs font-mono font-bold text-ink outline-none focus:border-calm-600"
                  >
                    {STANDARD_GST_RATES.map(r => (
                      <option key={r} value={r}>{r}% GST</option>
                    ))}
                  </select>
                </div>
              </div>

              {newName.trim() && (
                <div className="px-3 py-2 rounded-xl bg-calm-50 dark:bg-calm-800/30 border border-calm-500/25 text-[11px] text-ink-secondary flex items-center justify-between gap-2">
                  <span className="truncate">
                    Auto-analyzed: <strong>{suggestGstForProduct(newName, newCategory).gstRate}% GST</strong> (HSN{' '}
                    {suggestGstForProduct(newName, newCategory).hsnCode})
                  </span>
                  {newGstManual && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewGstRate(suggestGstForProduct(newName, newCategory).gstRate);
                        setNewGstManual(false);
                      }}
                      className="text-calm-600 font-bold shrink-0 hover:underline"
                    >
                      Use Auto
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">Buying Price (₹)</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={newBuyPrice}
                    onChange={e => setNewBuyPrice(e.target.value)}
                    placeholder="20"
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm font-mono text-ink outline-none focus:border-calm-600"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">Selling Price (₹) *</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={newSellPrice}
                    onChange={e => setNewSellPrice(e.target.value)}
                    placeholder="25"
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm font-mono text-ink outline-none focus:border-calm-600"
                  />
                </div>
              </div>

              {(parseFloat(newBuyPrice) || 0) > 0 && newGstRate > 0 && (
                <label className="flex items-center justify-between px-3 py-2 rounded-xl bg-surface-subtle border border-line text-[11px] text-ink-secondary cursor-pointer">
                  <span>
                    Buying price includes {newGstRate}% GST
                    <span className="block text-[10px] text-ink-muted">
                      {settings.gstTrackItcSeparately !== false
                        ? 'GST Paid is counted in ITC Ledger (not added to Avg Buy Price)'
                        : 'GST will be added into Avg Buy Price'}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={newBuyIncludesGst}
                    onChange={e => setNewBuyIncludesGst(e.target.checked)}
                    className="w-4 h-4 accent-calm-600"
                  />
                </label>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">Opening Stock</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={newStockQty}
                    onChange={e => setNewStockQty(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm font-mono text-ink outline-none focus:border-calm-600"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">Low Stock Alert</label>
                  <input
                    type="number"
                    min="0"
                    value={newLowThreshold}
                    onChange={e => setNewLowThreshold(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-surface-subtle border border-line text-sm font-mono text-ink outline-none focus:border-calm-600"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs font-semibold text-ink-secondary block mb-1">Barcode (Opt)</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newBarcode}
                      onChange={e => setNewBarcode(e.target.value)}
                      placeholder="Scan / EAN"
                      className="flex-1 min-w-0 px-2.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs font-mono text-ink outline-none focus:border-calm-600"
                    />
                    <button
                      type="button"
                      onClick={() => setScannerTarget('new-item')}
                      title="Scan product barcode with camera"
                      className="p-2.5 rounded-xl bg-surface-muted hover:bg-calm-600/15 border border-line hover:border-calm-600 text-calm-600 transition-colors shrink-0"
                    >
                      <ScanBarcode className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                data-testid="save-new-stock-item"
                className="w-full py-3 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-sm font-bold mt-2"
              >
                Save Item to Stock
              </button>
            </form>
          </div>
        </div>
      )}

      <BulkStockModal isOpen={isBulkModalOpen} onClose={() => setIsBulkModalOpen(false)} />
      <BillUploadModal isOpen={isBillUploadOpen} onClose={() => setIsBillUploadOpen(false)} />
      <BarcodeScannerModal
        isOpen={scannerTarget !== null}
        catalog={catalog}
        mode={scannerTarget === 'new-item' ? 'register' : 'lookup'}
        onClose={() => setScannerTarget(null)}
        onBarcodeDetected={code => {
          const clean = code.trim();
          if (!clean) return;
          if (scannerTarget === 'new-item') {
            setNewBarcode(clean);
            const existing = catalog.find(p => p.barcode === clean);
            if (existing) {
              addToast(
                `Barcode ${clean} already exists on "${existing.name}"${existing.brand ? ` (${existing.brand})` : ''}.`,
                'info',
                'Existing Barcode'
              );
            } else {
              addToast(`Captured barcode: ${clean}`, 'success');
            }
          } else {
            setSearchQuery(clean);
          }
          setScannerTarget(null);
        }}
      />
    </div>
  );
};
