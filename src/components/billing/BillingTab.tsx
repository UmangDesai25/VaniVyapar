import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { useStore } from '../../context/StoreContext';
import { VoiceOrb } from '../common/VoiceOrb';
import { DemoChips } from '../common/DemoChips';
import { UnknownItemCard } from './UnknownItemCard';
import { useVoiceRecognition } from '../../hooks/useVoiceRecognition';
import { parseBillingCommands } from '../../utils/nlpParser';
import { formatINR } from '../../utils/currency';
import { STANDARD_GST_RATES, suggestGstForProduct } from '../../utils/gstRates';
import { Bill, BillPaymentMode } from '../../types';
import {
  Send, Plus, Minus, Receipt, ArrowRight,
  ShoppingBag, Share2, CheckCircle2, X, AlertCircle,
  UserCheck, AlertTriangle, QrCode, Undo2, Sparkles, Search, PlusCircle, ScanBarcode, Copy
} from 'lucide-react';
import { getWhatsAppShareUrl, generateWhatsAppText } from '../../utils/receiptGen';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { QRCodeSVG } from 'qrcode.react';

const BILLING_DEMO_CHIPS = [
  "2 balaji masala wafers",
  "1 amul milk",
  "paav kilo cheeni",
  "250 gram dal",
  "Balaji Tomato Twist rupees 10 quantity 2",
  "Ramesh bhai ko udhaar"
];

interface BillingTabProps {
  onNavigateToVault: () => void;
  onOpenReceipt: (bill: Bill) => void;
}

interface AnomalyState {
  itemName: string;
  originalQty: number;
  alternateQty?: number;
  reason: string;
  onConfirm: () => void;
  onCorrect?: () => void;
}

export const BillingTab: React.FC<BillingTabProps> = ({ onOpenReceipt }) => {
  const store = useStore();
  const {
    catalog, bills, udhaarKhata, locale, settings, t,
    activeBillItems,
    addItemToBill, addCustomItemToBill,
    updateBillItemQty, removeBillItem, clearActiveBill,
    billSubtotal, billGstAmount, grandTotal, checkoutBill, addToast
  } = store;

  const [textInput, setTextInput] = useState('');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [showCustomItemForm, setShowCustomItemForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [customQty, setCustomQty] = useState('1');
  const [customGstRate, setCustomGstRate] = useState<number>(18);
  const [customGstManual, setCustomGstManual] = useState<boolean>(false);

  const [unknownItemState, setUnknownItemState] = useState<{
    name: string;
    qty: number;
    unit?: string;
    barcode?: string;
  } | null>(null);
  const [completedBill, setCompletedBill] = useState<Bill | null>(null);
  const [modalWhatsappPhone, setModalWhatsappPhone] = useState('');
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [paymentMode, setPaymentMode] = useState<BillPaymentMode>('Cash');
  const [udhaarName, setUdhaarName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [creditLimitOverride, setCreditLimitOverride] = useState(false);
  const [isDeliveryOrder, setIsDeliveryOrder] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [showLiveQr, setShowLiveQr] = useState(false);
  const [anomalyState, setAnomalyState] = useState<AnomalyState | null>(null);
  const [recentlyAdded, setRecentlyAdded] = useState<string | null>(null);
  const [pendingClear, setPendingClear] = useState(false);
  const pendingClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const storeRef = useRef(store);
  useEffect(() => { storeRef.current = store; });

  const flashAdded = (productId: string) => {
    setRecentlyAdded(productId);
    setTimeout(() => setRecentlyAdded(null), 2000);
  };

  const todayStats = useMemo(() => {
    const now = new Date();
    const todayBills = bills.filter(b => {
      const d = new Date(b.createdAt);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    });
    return {
      count: todayBills.length,
      sales: todayBills.reduce((acc, b) => acc + (b.totalAmount || 0), 0)
    };
  }, [bills]);

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    catalog.forEach(p => { if (p.category) set.add(p.category); });
    return Array.from(set);
  }, [catalog]);

  const filteredCatalog = useMemo(() => {
    return catalog.filter(p => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (!catalogSearch.trim()) return true;
      const q = catalogSearch.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        (p.aliases && p.aliases.some(a => a.toLowerCase().includes(q)))
      );
    });
  }, [catalog, selectedCategory, catalogSearch]);

  const handleBarcodeMatch = useCallback((code: string) => {
    const cleanCode = code.trim();
    if (!cleanCode) return;
    const { catalog: cat, addItemToBill: addItem, addToast: toast } = storeRef.current;
    const hit = cat.find(p => p.barcode && p.barcode.trim() === cleanCode);
    if (hit) {
      const r = addItem(hit, 1);
      if (r.success) {
        flashAdded(hit.id);
        toast(`Scanned 1× ${hit.name} (${formatINR(hit.sellingPrice, false)})`, 'success', 'Barcode Added');
      } else {
        toast(r.message || 'Out of stock', 'error', 'Stock Limit');
      }
    } else {
      setIsScannerOpen(false);
      setUnknownItemState({ name: `Barcode ${cleanCode}`, qty: 1, unit: 'pcs', barcode: cleanCode });
      toast(`Barcode ${cleanCode} not in catalog — enter item name & price to save`, 'info');
    }
  }, []);

  const handleProcessCommand = useCallback((commandText: string) => {
    if (!commandText || !commandText.trim()) return;
    const trimmed = commandText.trim();

    // Direct hardware USB/Bluetooth HID barcode scan (8-14 digits)
    if (/^\d{8,14}$/.test(trimmed)) {
      handleBarcodeMatch(trimmed);
      return;
    }

    const {
      catalog: cat, locale: loc, activeBillItems: items,
      addItemToBill: addItem, addCustomItemToBill: addCustom,
      updateBillItemQty: updateQty, removeBillItem: removeItem,
      addToast: toast
    } = storeRef.current;

    const commands = parseBillingCommands(trimmed, cat, loc);

    commands.forEach(parsed => {
      switch (parsed.type) {
        case 'clear_bill': {
          if (pendingClearTimerRef.current) clearTimeout(pendingClearTimerRef.current);
          setPendingClear(true);
          pendingClearTimerRef.current = setTimeout(() => setPendingClear(false), 5000);
          toast('Heard "Clear bill" — tap Confirm below to clear, or ignore to keep.', 'warning', 'Confirm Clear?');
          break;
        }

        case 'set_udhaar':
          if (parsed.udhaarCustomerName) {
            setUdhaarName(parsed.udhaarCustomerName);
            setPaymentMode('Udhaar');
            toast(`Udhaar set for ${parsed.udhaarCustomerName}`, 'info');
          } else {
            setPaymentMode('Udhaar');
            toast('Udhaar mode enabled — enter customer name', 'info');
          }
          break;

        case 'remove_item':
          if (parsed.matchedProduct) {
            removeItem(parsed.matchedProduct.id);
            toast(`Removed ${parsed.matchedProduct.name} from bill`, 'info');
          } else if (parsed.productName) {
            const hit = items.find(i =>
              i.name.toLowerCase().includes(parsed.productName!.toLowerCase())
            );
            if (hit) {
              removeItem(hit.productId);
              toast(`Removed ${hit.name} from bill`, 'info');
            } else {
              toast(`"${parsed.productName}" is not on the active bill`, 'warning');
            }
          }
          break;

        case 'update_qty':
          if (parsed.matchedProduct) {
            if (parsed.anomaly) {
              setAnomalyState({
                itemName: parsed.matchedProduct.name,
                originalQty: parsed.targetQty || 1,
                alternateQty: parsed.anomaly.alternateQty,
                reason: parsed.anomaly.reason,
                onConfirm: () => {
                  const r = updateQty(parsed.matchedProduct!.id, parsed.targetQty || 1);
                  setAnomalyState(null);
                  if (r.success) toast(`Updated ${parsed.matchedProduct!.name} to ${parsed.targetQty}`, 'success');
                  else toast(r.message || 'Not enough stock', 'error', 'Stock Limit');
                },
                onCorrect: parsed.anomaly.alternateQty !== undefined ? () => {
                  const r = updateQty(parsed.matchedProduct!.id, parsed.anomaly!.alternateQty!);
                  setAnomalyState(null);
                  if (r.success) toast(`Updated ${parsed.matchedProduct!.name} to ${parsed.anomaly!.alternateQty}`, 'success');
                  else toast(r.message || 'Not enough stock', 'error', 'Stock Limit');
                } : undefined
              });
            } else {
              const r = updateQty(parsed.matchedProduct.id, parsed.targetQty || 1);
              if (r.success) toast(`Updated ${parsed.matchedProduct.name} to ${parsed.targetQty}`, 'success');
              else toast(r.message || 'Not enough stock', 'error', 'Stock Limit');
            }
          }
          break;

        case 'create_and_add':
          if (parsed.productName && parsed.price !== undefined) {
            if (parsed.anomaly) {
              setAnomalyState({
                itemName: parsed.productName,
                originalQty: parsed.qty || 1,
                reason: parsed.anomaly.reason,
                onConfirm: () => {
                  const created = addCustom(parsed.productName!, parsed.price!, parsed.qty || 1, undefined, parsed.unit);
                  setAnomalyState(null);
                  flashAdded(created.id);
                  toast(`Added ${parsed.qty || 1}${parsed.unit ? ` ${parsed.unit}` : '×'} ${created.name} @ ${formatINR(parsed.price!)}`, 'success');
                }
              });
            } else {
              const created = addCustom(parsed.productName, parsed.price, parsed.qty || 1, undefined, parsed.unit);
              flashAdded(created.id);
              toast(`Added ${parsed.qty || 1}${parsed.unit ? ` ${parsed.unit}` : '×'} ${created.name} @ ${formatINR(parsed.price)} (Saved to Stock)`, 'success');
            }
          }
          break;

        case 'add_item':
          if (parsed.matchedProduct) {
            const unitText = parsed.unit ? ` ${parsed.unit}` : '×';
            if (parsed.anomaly) {
              setAnomalyState({
                itemName: parsed.matchedProduct.name,
                originalQty: parsed.qty || 1,
                alternateQty: parsed.anomaly.alternateQty,
                reason: parsed.anomaly.reason,
                onConfirm: () => {
                  const r = addItem(parsed.matchedProduct!, parsed.qty || 1);
                  setAnomalyState(null);
                  if (r.success) { flashAdded(parsed.matchedProduct!.id); toast(`Added ${parsed.qty || 1}${unitText} ${parsed.matchedProduct!.name}`, 'success'); }
                  else toast(r.message || 'Not enough stock', 'error', 'Stock Limit');
                },
                onCorrect: parsed.anomaly.alternateQty !== undefined ? () => {
                  const r = addItem(parsed.matchedProduct!, parsed.anomaly!.alternateQty!);
                  setAnomalyState(null);
                  if (r.success) { flashAdded(parsed.matchedProduct!.id); toast(`Added ${parsed.anomaly!.alternateQty}${unitText} ${parsed.matchedProduct!.name}`, 'success'); }
                  else toast(r.message || 'Not enough stock', 'error', 'Stock Limit');
                } : undefined
              });
            } else {
              const r = addItem(parsed.matchedProduct, parsed.qty || 1);
              if (r.success) {
                flashAdded(parsed.matchedProduct.id);
                toast(`Added ${parsed.qty || 1}${unitText} ${parsed.matchedProduct.name}`, 'success');
              } else {
                toast(r.message || 'Not enough stock', 'error', 'Stock Limit');
              }
            }
          }
          break;

        case 'unknown':
        default:
          if (parsed.needsPriceFallback && parsed.productName) {
            setUnknownItemState({ name: parsed.productName, qty: parsed.qty || 1, unit: parsed.unit });
          } else {
            toast(`Could not recognize: "${parsed.rawText || trimmed}"`, 'warning');
          }
          break;
      }
    });
  }, [handleBarcodeMatch]);

  const handleQtyChange = (productId: string, newQty: number) => {
    const r = updateBillItemQty(productId, newQty);
    if (!r.success) addToast(r.message || 'Not enough stock', 'error', 'Stock Limit');
  };

  const { isListening, transcript, interimTranscript, stream, toggleListening, simulateVoiceInput } =
    useVoiceRecognition({ locale, onCommandFinalized: handleProcessCommand });

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    handleProcessCommand(textInput);
    setTextInput('');
  };

  const handleSaveUnknownItem = (
    name: string,
    price: number,
    qty: number,
    gstRate?: number,
    unit?: string,
    barcode?: string
  ) => {
    const product = addCustomItemToBill(name, price, qty, gstRate, unit, barcode);
    setUnknownItemState(null);
    flashAdded(product.id);
    addToast(`Added ${qty}${unit ? ` ${unit}` : '×'} ${product.name} (${product.gstRate ?? 0}% GST) to bill & stock`, 'success');
  };

  const handleManualCustomAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseFloat(customPrice) || 0;
    const q = Math.max(1, parseInt(customQty, 10) || 1);
    if (!customName.trim() || p <= 0) return;
    const gstToApply = customGstManual
      ? customGstRate
      : suggestGstForProduct(customName.trim()).gstRate;
    const prod = addCustomItemToBill(customName.trim(), p, q, gstToApply);
    flashAdded(prod.id);
    setCustomName('');
    setCustomPrice('');
    setCustomQty('1');
    setCustomGstRate(18);
    setCustomGstManual(false);
    setShowCustomItemForm(false);
    addToast(`Added ${q}× ${prod.name} @ ${formatINR(p)} (${gstToApply}% GST)`, 'success');
  };

  const matchedUdhaarCustomer = useMemo(() => {
    if (paymentMode !== 'Udhaar' || !udhaarName.trim()) return undefined;
    return udhaarKhata.find(u => u.customerName.toLowerCase() === udhaarName.trim().toLowerCase());
  }, [paymentMode, udhaarName, udhaarKhata]);

  const creditLimitExceeded = Boolean(
    matchedUdhaarCustomer?.creditLimit &&
    matchedUdhaarCustomer.totalOutstanding + grandTotal > matchedUdhaarCustomer.creditLimit
  );

  const allTimeStats = useMemo(() => ({
    count: bills.length,
    sales: bills.reduce((acc, b) => acc + (b.totalAmount || 0), 0)
  }), [bills]);

  const handleCheckout = () => {
    const name = udhaarName.trim() || undefined;
    const phone = customerPhone.trim() || undefined;
    const bill = checkoutBill(paymentMode, name, phone, {
      isDelivery: settings.offersDelivery ? isDeliveryOrder : false,
      deliveryAddress: settings.offersDelivery && isDeliveryOrder ? deliveryAddress.trim() : undefined
    });
    if (bill) {
      setCompletedBill(bill);
      setModalWhatsappPhone(phone || '');
      setShowLiveQr(false);
      setUdhaarName('');
      setCustomerPhone('');
      setIsDeliveryOrder(false);
      setDeliveryAddress('');
    }
  };

  const confirmClear = () => {
    clearActiveBill();
    setPendingClear(false);
    addToast('Active bill cleared', 'info');
  };

  const subtotalAmount = billSubtotal;
  const gstAmount = billGstAmount;

  const liveUpiUri = settings.storeUpiId
    ? `upi://pay?${new URLSearchParams({
        pa: settings.storeUpiId,
        pn: settings.storeName || 'VaniVyapar',
        am: grandTotal.toFixed(2),
        cu: 'INR',
        tn: 'Store Counter Bill'
      }).toString()}`
    : '';

  return (
    <div className="pb-44 lg:pb-12 pt-3 px-4 max-w-5xl mx-auto space-y-4">
      {/* Top Counter Pulse Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="p-3 rounded-2xl bg-surface border border-line shadow-calm">
          <span className="text-[11px] text-ink-muted block">{t('billing.todayBills')}</span>
          <span className="text-lg font-extrabold font-mono text-ink">{todayStats.count}</span>
          <span className="text-[10px] text-ink-muted block font-mono">
            All-time: {allTimeStats.count} bills
          </span>
        </div>
        <div className="p-3 rounded-2xl bg-surface border border-line shadow-calm">
          <span className="text-[11px] text-ink-muted block">{t('billing.todaySales')}</span>
          <span className="text-lg font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
            {formatINR(todayStats.sales, false)}
          </span>
          <span className="text-[10px] text-ink-muted block font-mono">
            Vault: {formatINR(allTimeStats.sales, false)}
          </span>
        </div>
        <div className="p-3 rounded-2xl bg-calm-50 dark:bg-calm-800/30 border border-calm-500/30 shadow-calm">
          <span className="text-[11px] text-calm-700 dark:text-calm-200 block">{t('billing.activeBill')}</span>
          <span className="text-lg font-extrabold font-mono text-calm-700 dark:text-calm-200">
            {formatINR(grandTotal, false)}
          </span>
        </div>
      </div>

      {/* Main 2-Column POS Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN: Voice Counter + Visual Product Catalog */}
        <div className="lg:col-span-7 space-y-4">
          {/* Compact Voice Counter */}
          <div className="bg-surface border border-line rounded-3xl p-4 shadow-calm">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-calm-600 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                {t('billing.voiceTitle')}
              </span>
              <span className="text-[11px] text-ink-muted">{catalog.length} SKUs</span>
            </div>

            <VoiceOrb
              isListening={isListening}
              transcript={transcript}
              interimTranscript={interimTranscript}
              stream={stream}
              onToggleListening={toggleListening}
              statusLabel={t('billing.tapToSpeak')}
            />

            <form onSubmit={handleTextSubmit} className="relative mt-2 flex items-center gap-1.5">
              <div className="relative flex-1">
                <input
                  type="text"
                  data-testid="billing-text-input"
                  value={textInput}
                  onChange={e => setTextInput(e.target.value)}
                  placeholder='Voice, item, loose wt ("paav kilo cheeni"), or scan barcode...'
                  className="w-full pl-4 pr-11 py-2.5 rounded-2xl bg-surface-subtle border border-line focus:border-calm-600 text-xs sm:text-sm text-ink placeholder-ink-muted outline-none"
                />
                <button
                  type="submit"
                  data-testid="billing-text-submit-button"
                  disabled={!textInput.trim()}
                  className="absolute right-1.5 top-1.5 p-2 rounded-xl bg-calm-600 hover:bg-calm-700 text-white disabled:opacity-30"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                data-testid="open-barcode-scanner-btn"
                onClick={() => setIsScannerOpen(true)}
                className="px-3 py-2.5 rounded-2xl bg-surface-subtle hover:bg-surface-muted border border-line text-ink-secondary hover:text-calm-600 text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors"
                title="Scan Barcode / Camera"
              >
                <ScanBarcode className="w-4 h-4 text-calm-600" />
                <span className="hidden sm:inline">Scan</span>
              </button>
            </form>

            <div className="mt-2">
              <DemoChips chips={BILLING_DEMO_CHIPS} onSelectChip={v => simulateVoiceInput(v)} />
            </div>
          </div>

          {/* Visual Quick Product Catalog (Manual POS Grid) */}
          <div className="bg-surface border border-line rounded-3xl p-4 shadow-calm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-ink">{t('billing.quickCatalog')}</h3>
              <button
                type="button"
                onClick={() => setShowCustomItemForm(!showCustomItemForm)}
                className="text-xs font-bold text-calm-600 hover:text-calm-700 flex items-center gap-1 px-2.5 py-1 rounded-xl bg-calm-50 dark:bg-calm-800/30"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                {t('billing.addCustom')}
              </button>
            </div>

            {/* Inline Quick Custom Item Form */}
            {showCustomItemForm && (
              <form onSubmit={handleManualCustomAdd} className="p-3 rounded-2xl bg-surface-subtle border border-line grid grid-cols-12 gap-2 animate-fade-in">
                <input
                  type="text"
                  required
                  value={customName}
                  onChange={e => {
                    const val = e.target.value;
                    setCustomName(val);
                    if (!customGstManual && val.trim()) {
                      setCustomGstRate(suggestGstForProduct(val).gstRate);
                    }
                  }}
                  placeholder="Item name"
                  className="col-span-4 px-2.5 py-2 rounded-xl bg-surface border border-line text-xs text-ink outline-none"
                />
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={customPrice}
                  onChange={e => setCustomPrice(e.target.value)}
                  placeholder="₹ Price"
                  className="col-span-2 px-2 py-2 rounded-xl bg-surface border border-line text-xs font-mono text-ink outline-none"
                />
                <input
                  type="number"
                  min="1"
                  value={customQty}
                  onChange={e => setCustomQty(e.target.value)}
                  placeholder="Qty"
                  className="col-span-2 px-2 py-2 rounded-xl bg-surface border border-line text-xs font-mono text-ink outline-none"
                />
                <select
                  value={customGstRate}
                  onChange={e => {
                    setCustomGstRate(Number(e.target.value));
                    setCustomGstManual(true);
                  }}
                  title="GST Rate"
                  className="col-span-2 px-1.5 py-2 rounded-xl bg-surface border border-line text-[11px] font-mono font-bold text-ink outline-none"
                >
                  {STANDARD_GST_RATES.map(r => (
                    <option key={r} value={r}>{r}%</option>
                  ))}
                </select>
                <button type="submit" className="col-span-2 rounded-xl bg-calm-600 text-white text-xs font-bold">
                  Add
                </button>
              </form>
            )}

            {/* Search & Category Pills */}
            <div className="relative">
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" />
              <input
                type="text"
                value={catalogSearch}
                onChange={e => setCatalogSearch(e.target.value)}
                placeholder={t('billing.searchProducts')}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface-subtle border border-line text-xs text-ink placeholder-ink-muted outline-none focus:border-calm-600"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {categories.map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border transition-colors ${
                    selectedCategory === cat
                      ? 'bg-calm-600 border-calm-600 text-white'
                      : 'bg-surface-subtle border-line text-ink-secondary hover:text-ink'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Product Cards Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {filteredCatalog.map(product => {
                const cartLine = activeBillItems.find(i => i.productId === product.id);
                const qtyInCart = cartLine?.qty || 0;
                const outOfStock = product.stock <= 0;
                const atLimit = qtyInCart >= product.stock;

                return (
                  <div
                    key={product.id}
                    className={`p-3 rounded-2xl border transition-all flex flex-col justify-between ${
                      qtyInCart > 0
                        ? 'bg-calm-50/70 dark:bg-calm-800/20 border-calm-500/60'
                        : 'bg-surface-subtle border-line hover:border-line-strong'
                    } ${outOfStock ? 'opacity-55' : ''}`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="text-[10px] font-semibold text-ink-muted truncate">
                          {product.category || 'General'}
                        </span>
                        <span className={`text-[10px] font-mono font-bold ${
                          product.stock <= (product.lowStockThreshold ?? 5)
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-ink-muted'
                        }`}>
                          {product.stock} {product.unit || 'pcs'}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-ink line-clamp-2 min-h-[2rem]">
                        {product.name}
                      </h4>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-1">
                      <span className="text-sm font-extrabold font-mono text-calm-700 dark:text-calm-200">
                        {formatINR(product.sellingPrice, false)}
                      </span>

                      {qtyInCart > 0 ? (
                        <div className="flex items-center bg-surface border border-calm-500 rounded-xl p-0.5">
                          <button
                            type="button"
                            onClick={() => handleQtyChange(product.id, qtyInCart - 1)}
                            className="w-6 h-6 rounded-lg flex items-center justify-center text-ink hover:bg-surface-muted"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-mono font-bold text-ink">
                            {qtyInCart}
                          </span>
                          <button
                            type="button"
                            disabled={atLimit}
                            onClick={() => handleQtyChange(product.id, qtyInCart + 1)}
                            className="w-6 h-6 rounded-lg flex items-center justify-center text-calm-600 hover:bg-surface-muted disabled:opacity-30"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={outOfStock}
                          onClick={() => {
                            const r = addItemToBill(product, 1);
                            if (r.success) flashAdded(product.id);
                            else addToast(r.message || t('billing.outOfStock'), 'error');
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-calm-600 hover:bg-calm-700 text-white text-[11px] font-bold disabled:opacity-40"
                        >
                          {outOfStock ? 'Out' : '+ Add'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Guardrails + Active Customer Bill + Desktop Checkout */}
        <div className="lg:col-span-5 space-y-3 lg:sticky lg:top-20">
          {pendingClear && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 animate-fade-in">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-bold text-rose-700 dark:text-rose-300">Clear entire active bill?</p>
                  <p className="text-xs text-ink-secondary">Confirm to remove all items.</p>
                </div>
              </div>
              <div className="flex gap-2 mt-3">
                <button onClick={confirmClear} className="flex-1 py-2 bg-rose-600 text-white text-xs font-bold rounded-xl">
                  Yes, Clear
                </button>
                <button onClick={() => setPendingClear(false)} className="flex-1 py-2 bg-surface border border-line text-ink text-xs font-bold rounded-xl">
                  Keep
                </button>
              </div>
            </div>
          )}

          {anomalyState && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 animate-fade-in">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="font-bold text-sm text-ink mb-0.5">Confirm Quantity</h4>
                  <p className="text-xs text-ink-secondary mb-3">{anomalyState.reason}</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button onClick={anomalyState.onConfirm} className="px-3.5 py-1.5 rounded-xl bg-calm-600 text-white text-xs font-bold">
                      Yes, {anomalyState.originalQty}
                    </button>
                    {anomalyState.onCorrect && anomalyState.alternateQty !== undefined && (
                      <button onClick={anomalyState.onCorrect} className="px-3.5 py-1.5 rounded-xl bg-surface text-ink text-xs font-bold border border-line">
                        No, {anomalyState.alternateQty}
                      </button>
                    )}
                    <button onClick={() => setAnomalyState(null)} className="px-3 py-1.5 text-ink-muted text-xs">
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {unknownItemState && (
            <UnknownItemCard
              productName={unknownItemState.name}
              initialQty={unknownItemState.qty}
              unit={unknownItemState.unit}
              barcode={unknownItemState.barcode}
              onAddAndSave={handleSaveUnknownItem}
              onCancel={() => setUnknownItemState(null)}
            />
          )}

          {/* Active Bill Card */}
          <div className="bg-surface border border-line rounded-3xl p-4 shadow-calm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-calm-600" />
                <h3 className="text-sm font-extrabold text-ink">{t('billing.activeBill')}</h3>
                {activeBillItems.length > 0 && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-calm-50 dark:bg-calm-800/40 text-calm-700 dark:text-calm-200">
                    {activeBillItems.reduce((acc, i) => acc + i.qty, 0)} {t('billing.items')}
                  </span>
                )}
              </div>
              {activeBillItems.length > 0 && (
                <button
                  onClick={() => {
                    if (pendingClearTimerRef.current) clearTimeout(pendingClearTimerRef.current);
                    setPendingClear(true);
                    pendingClearTimerRef.current = setTimeout(() => setPendingClear(false), 5000);
                  }}
                  className="text-xs text-rose-600 hover:text-rose-700 font-semibold"
                >
                  {t('billing.clearBill')}
                </button>
              )}
            </div>

            {activeBillItems.length === 0 ? (
              <div className="text-center py-8 px-4 rounded-2xl bg-surface-subtle border border-dashed border-line">
                <Receipt className="w-8 h-8 text-ink-muted mx-auto mb-2" />
                <p className="text-sm font-semibold text-ink">{t('billing.emptyTitle')}</p>
                <p className="text-xs text-ink-muted mt-1">{t('billing.emptyDesc')}</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {activeBillItems.map((item, idx) => {
                  const isNew = recentlyAdded === item.productId;
                  const inCatalog = catalog.find(p => p.id === item.productId);
                  const availableStock = inCatalog?.stock ?? Infinity;
                  const atStockLimit = item.qty >= availableStock;

                  return (
                    <div
                      key={item.productId || idx}
                      data-testid={`active-bill-row-${idx}`}
                      className={`flex items-center justify-between p-3 rounded-2xl bg-surface-subtle border transition-all ${
                        isNew ? 'border-calm-500 ring-2 ring-calm-500/15' : 'border-line'
                      }`}
                    >
                      <div className="flex-1 min-w-0 pr-2">
                        <h4 className="text-xs font-bold text-ink truncate">{item.name}</h4>
                        <p className="text-[11px] text-ink-muted font-mono">
                          {formatINR(item.sellingPrice)} × {item.qty}{item.unit ? ` ${item.unit}` : ''}
                          {typeof item.gstRate === 'number' && (
                            <span className="ml-1.5 text-[10px] text-calm-600 dark:text-calm-300 font-semibold">
                              · GST {item.gstRate}%
                            </span>
                          )}
                          {atStockLimit && <span className="ml-1.5 text-amber-600 font-semibold">(max)</span>}
                        </p>
                      </div>

                      <div className="flex items-center bg-surface border border-line rounded-xl p-0.5 mr-2">
                        <button
                          data-testid={`bill-qty-minus-${idx}`}
                          onClick={() => {
                            const step = (item.unit === 'kg' || item.unit === 'L') && (item.qty <= 1 || item.qty % 1 !== 0) ? 0.25 : 1;
                            handleQtyChange(item.productId, Math.round((item.qty - step) * 1000) / 1000);
                          }}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-ink-secondary hover:bg-surface-muted"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="min-w-[28px] px-1 text-center font-mono font-bold text-xs text-ink">{item.qty}</span>
                        <button
                          data-testid={`bill-qty-plus-${idx}`}
                          onClick={() => {
                            const step = (item.unit === 'kg' || item.unit === 'L') && item.qty % 1 !== 0 ? 0.25 : 1;
                            handleQtyChange(item.productId, Math.round((item.qty + step) * 1000) / 1000);
                          }}
                          disabled={atStockLimit}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-ink-secondary hover:bg-surface-muted disabled:opacity-30"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-xs text-ink w-16 text-right">
                          {formatINR(item.subtotal)}
                        </span>
                        <button
                          onClick={() => removeBillItem(item.productId)}
                          className="p-1.5 rounded-lg text-ink-muted hover:text-rose-600"
                          title="Undo / Remove"
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Desktop Inline Checkout Panel */}
            {activeBillItems.length > 0 && (
              <div className="hidden lg:block pt-3 border-t border-line space-y-3">
                {showLiveQr && liveUpiUri && (
                  <div className="p-3 rounded-2xl bg-surface-subtle border border-line flex items-center gap-3">
                    <div className="p-1.5 bg-white rounded-xl border border-slate-200 shrink-0">
                      <QRCodeSVG value={liveUpiUri} size={80} level="M" />
                    </div>
                    <div className="text-xs min-w-0">
                      <p className="font-bold text-ink">Scan to Pay {formatINR(grandTotal)}</p>
                      <p className="font-mono text-[11px] text-ink-muted truncate">{settings.storeUpiId}</p>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(['Cash', 'UPI', 'Card', 'Udhaar'] as const).map(mode => (
                      <button
                        key={mode}
                        onClick={() => {
                          setPaymentMode(mode);
                          if (mode !== 'UPI') setShowLiveQr(false);
                        }}
                        className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 ${
                          paymentMode === mode
                            ? mode === 'Udhaar' ? 'bg-amber-500 text-white' : 'bg-calm-600 text-white'
                            : 'bg-surface-muted text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {mode === 'Udhaar' && <UserCheck className="w-3 h-3" />}
                        {mode}
                      </button>
                    ))}
                  </div>
                  {paymentMode === 'UPI' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!settings.storeUpiId) addToast('Add Shop UPI ID in Settings first', 'warning');
                        else setShowLiveQr(!showLiveQr);
                      }}
                      className="text-xs font-semibold text-calm-600 flex items-center gap-1"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      {showLiveQr ? 'Hide QR' : 'Show QR'}
                    </button>
                  )}
                </div>

                {paymentMode === 'Udhaar' && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={udhaarName}
                      onChange={e => setUdhaarName(e.target.value)}
                      placeholder="Customer name * (e.g. Ramesh bhai)"
                      className="w-full px-3 py-2 rounded-xl bg-surface-subtle border border-amber-500/40 text-xs text-ink outline-none"
                    />
                    {creditLimitExceeded && matchedUdhaarCustomer && (
                      <div
                        data-testid="credit-limit-alert-desktop"
                        className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2"
                      >
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span>
                          <strong>Credit Limit Alert:</strong> {matchedUdhaarCustomer.customerName}'s Udhaar will reach{' '}
                          <strong className="font-mono">{formatINR(matchedUdhaarCustomer.totalOutstanding + grandTotal)}</strong>{' '}
                          (exceeds <strong className="font-mono">{formatINR(matchedUdhaarCustomer.creditLimit!)}</strong> limit).
                        </span>
                      </div>
                    )}
                    {udhaarKhata.length > 0 && (
                      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                        {udhaarKhata.slice(0, 5).map(u => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => { setUdhaarName(u.customerName); setCustomerPhone(u.phone || ''); setCreditLimitOverride(false); }}
                            className="px-2.5 py-1 rounded-full bg-surface-muted text-[11px] font-semibold text-ink-secondary hover:text-ink shrink-0"
                          >
                            {u.customerName}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {paymentMode !== 'Udhaar' && (
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={e => setCustomerPhone(e.target.value)}
                    placeholder="Customer WhatsApp no. (optional — for 1-tap receipt)"
                    className="w-full px-3 py-2 rounded-xl bg-surface-subtle border border-line text-xs text-ink placeholder-ink-muted outline-none focus:border-calm-600"
                  />
                )}

                {settings.offersDelivery && (
                  <div className="p-2.5 rounded-xl bg-surface-subtle border border-line space-y-2">
                    <label className="flex items-center justify-between text-xs font-semibold text-ink cursor-pointer">
                      <span>Home Delivery Order?</span>
                      <input
                        type="checkbox"
                        checked={isDeliveryOrder}
                        onChange={e => setIsDeliveryOrder(e.target.checked)}
                        className="w-4 h-4 accent-calm-600"
                      />
                    </label>
                    {isDeliveryOrder && (
                      <input
                        type="text"
                        value={deliveryAddress}
                        onChange={e => setDeliveryAddress(e.target.value)}
                        placeholder="Delivery address / flat no..."
                        className="w-full px-3 py-1.5 rounded-lg bg-surface border border-line text-xs text-ink outline-none"
                      />
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <div>
                    <span className="text-[11px] text-ink-muted block">
                      {gstAmount > 0
                        ? `Sub ${formatINR(subtotalAmount)} + GST ${formatINR(gstAmount)}`
                        : t('billing.grandTotal')}
                    </span>
                    <span className="text-2xl font-extrabold font-mono text-ink">{formatINR(grandTotal)}</span>
                  </div>
                  <button
                    onClick={handleCheckout}
                    disabled={paymentMode === 'Udhaar' && !udhaarName.trim()}
                    className="py-3 px-5 rounded-2xl bg-calm-600 hover:bg-calm-700 text-white font-bold text-sm flex items-center gap-2 shadow-calm-md disabled:opacity-45"
                  >
                    <span>{t('billing.completeBill')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bill Completed Modal */}
      {completedBill && (
        <div
          data-testid="bill-completion-modal"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
        >
          <div className="bg-surface border border-line rounded-3xl max-w-sm w-full p-6 shadow-calm-lg relative">
            <button
              onClick={() => setCompletedBill(null)}
              className="absolute top-4 right-4 p-1.5 rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                {completedBill.paymentMode === 'Udhaar' ? 'Saved to Customer Khata' : `Paid via ${completedBill.paymentMode}`}
              </span>
              <h3 className="text-lg font-extrabold text-ink mt-1">{completedBill.id}</h3>
              {completedBill.customerName && (
                <p className="text-xs text-ink-secondary mt-0.5 flex items-center justify-center gap-1">
                  <UserCheck className="w-3.5 h-3.5 text-amber-600" />
                  {completedBill.customerName}
                </p>
              )}
              <p className="text-3xl font-extrabold font-mono text-calm-600 mt-2">
                {formatINR(completedBill.totalAmount)}
              </p>
              {completedBill.gstAmount && completedBill.gstAmount > 0 ? (
                <p className="text-[11px] font-mono text-ink-secondary mt-1">
                  Sub {formatINR(completedBill.subtotalAmount ?? completedBill.totalAmount - completedBill.gstAmount)} + GST {formatINR(completedBill.gstAmount)}
                </p>
              ) : null}
              <p className="text-xs text-ink-muted mt-1">
                {completedBill.items.length} items · Stock &amp; ledger updated
              </p>
            </div>

            <div className="mt-4 space-y-2.5">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                  Customer WhatsApp (Optional)
                </label>
                <input
                  type="tel"
                  data-testid="completed-bill-whatsapp-input"
                  value={modalWhatsappPhone}
                  onChange={e => setModalWhatsappPhone(e.target.value)}
                  placeholder="Enter 10-digit WhatsApp no. or leave blank to pick contact"
                  className="w-full px-3 py-2 rounded-xl bg-surface-subtle border border-line text-xs font-mono text-ink outline-none focus:border-calm-600"
                />
              </div>

              <div className="flex gap-2">
                <a
                  data-testid="whatsapp-one-tap-btn"
                  href={getWhatsAppShareUrl(
                    completedBill,
                    modalWhatsappPhone || completedBill.customerPhone,
                    settings.storeName,
                    settings.storeUpiId
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-calm"
                >
                  <Share2 className="w-4 h-4 shrink-0" />
                  <span>One-Tap WhatsApp + UPI Link</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const txt = generateWhatsAppText(completedBill, settings.storeName, settings.storeUpiId);
                    navigator.clipboard?.writeText(txt);
                    addToast('WhatsApp receipt & UPI link copied!', 'success');
                  }}
                  title="Copy Receipt Text"
                  className="px-3 py-2.5 rounded-xl bg-surface-subtle hover:bg-surface-muted border border-line text-ink-secondary hover:text-ink text-xs font-bold flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                onClick={() => { onOpenReceipt(completedBill); setCompletedBill(null); }}
                className="w-full py-2.5 bg-surface-subtle hover:bg-surface-muted text-ink text-xs font-bold rounded-xl flex items-center justify-center gap-2 border border-line"
              >
                <Receipt className="w-4 h-4 text-calm-600" />
                View Receipt &amp; UPI QR
              </button>

              <button
                onClick={() => setCompletedBill(null)}
                className="w-full py-2.5 bg-calm-600 hover:bg-calm-700 text-white text-xs font-bold rounded-xl"
              >
                Start Next Bill
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile / Tablet Sticky Bottom Checkout Bar */}
      {activeBillItems.length > 0 && (
        <div className="lg:hidden fixed bottom-16 md:bottom-0 left-0 md:left-52 right-0 z-30 bg-surface/95 backdrop-blur-md border-t border-line px-4 py-3 shadow-calm-lg">
          <div className="max-w-3xl mx-auto space-y-2.5">
            {showLiveQr && liveUpiUri && (
              <div className="p-3 rounded-2xl bg-surface-subtle border border-line flex items-center gap-4 animate-fade-in">
                <div className="p-2 bg-white rounded-xl border border-slate-200 shrink-0">
                  <QRCodeSVG value={liveUpiUri} size={84} level="M" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-ink">Scan to Pay {formatINR(grandTotal)}</p>
                  <p className="text-[11px] font-mono text-ink-muted truncate">{settings.storeUpiId}</p>
                </div>
                <button onClick={() => setShowLiveQr(false)} className="p-1 text-ink-muted hover:text-ink">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(['Cash', 'UPI', 'Card', 'Udhaar'] as const).map(mode => (
                  <button
                    key={mode}
                    onClick={() => {
                      setPaymentMode(mode);
                      if (mode !== 'UPI') setShowLiveQr(false);
                    }}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1 ${
                      paymentMode === mode
                        ? mode === 'Udhaar' ? 'bg-amber-500 text-white' : 'bg-calm-600 text-white'
                        : 'bg-surface-muted text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {mode === 'Udhaar' && <UserCheck className="w-3 h-3" />}
                    {mode}
                  </button>
                ))}
              </div>

              {paymentMode === 'UPI' && (
                <button
                  type="button"
                  onClick={() => {
                    if (!settings.storeUpiId) addToast('Add your Shop UPI ID in Settings to show live QR', 'warning');
                    else setShowLiveQr(!showLiveQr);
                  }}
                  className="text-xs font-semibold text-calm-600 flex items-center gap-1"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  {showLiveQr ? 'Hide QR' : 'Show QR'}
                </button>
              )}
            </div>

            {paymentMode === 'Udhaar' && (
              <div className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={udhaarName}
                    onChange={e => setUdhaarName(e.target.value)}
                    placeholder="Customer name * (e.g. Ramesh bhai)"
                    className="px-3 py-2 rounded-xl bg-surface-subtle border border-amber-500/40 text-xs text-ink outline-none"
                  />
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={e => setCustomerPhone(e.target.value)}
                    placeholder="WhatsApp phone (optional)"
                    className="px-3 py-2 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none"
                  />
                </div>
                {creditLimitExceeded && matchedUdhaarCustomer && (
                  <div
                    data-testid="credit-limit-alert-mobile"
                    className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Credit Limit Alert:</strong> {matchedUdhaarCustomer.customerName}'s Udhaar will reach{' '}
                      <strong className="font-mono">{formatINR(matchedUdhaarCustomer.totalOutstanding + grandTotal)}</strong>{' '}
                      (exceeds <strong className="font-mono">{formatINR(matchedUdhaarCustomer.creditLimit!)}</strong> limit).
                    </span>
                  </div>
                )}
              </div>
            )}

            {settings.offersDelivery && (
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-ink shrink-0 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isDeliveryOrder}
                    onChange={e => setIsDeliveryOrder(e.target.checked)}
                    className="w-3.5 h-3.5 accent-calm-600"
                  />
                  Delivery
                </label>
                {isDeliveryOrder && (
                  <input
                    type="text"
                    value={deliveryAddress}
                    onChange={e => setDeliveryAddress(e.target.value)}
                    placeholder="Delivery address..."
                    className="flex-1 px-2.5 py-1.5 rounded-xl bg-surface-subtle border border-line text-xs text-ink outline-none"
                  />
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="text-[11px] text-ink-muted block">
                  {gstAmount > 0
                    ? `Subtotal ${formatINR(subtotalAmount)} + GST ${formatINR(gstAmount)}`
                    : `${t('billing.grandTotal')} (${activeBillItems.length})`}
                </span>
                <span data-testid="billing-grand-total" className="text-2xl font-extrabold font-mono text-ink tracking-tight">
                  {formatINR(grandTotal)}
                </span>
              </div>

              <button
                data-testid="complete-bill-button"
                onClick={handleCheckout}
                disabled={paymentMode === 'Udhaar' && !udhaarName.trim()}
                className="py-3 px-5 rounded-2xl bg-calm-600 hover:bg-calm-700 text-white font-bold text-sm flex items-center gap-2 shadow-calm-md active:scale-95 disabled:opacity-45"
              >
                <span>{t('billing.completeBill')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        catalog={catalog}
        onClose={() => setIsScannerOpen(false)}
        onBarcodeDetected={handleBarcodeMatch}
      />
    </div>
  );
};
