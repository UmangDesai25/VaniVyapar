import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useStore } from '../../context/StoreContext';
import { VoiceOrb } from '../common/VoiceOrb';
import { DemoChips } from '../common/DemoChips';
import { UnknownItemCard } from './UnknownItemCard';
import { useVoiceRecognition } from '../../hooks/useVoiceRecognition';
import { parseBillingCommand } from '../../utils/nlpParser';
import { formatINR } from '../../utils/currency';
import { Bill } from '../../types';
import {
  Send, Plus, Minus, Trash2, Receipt, ArrowRight,
  ShoppingBag, Share2, CheckCircle2, X, AlertCircle,
  UserCheck, AlertTriangle
} from 'lucide-react';
import { getWhatsAppShareUrl } from '../../utils/receiptGen';

const BILLING_DEMO_CHIPS = [
  "2 balaji masala wafers",
  "1 amul milk",
  "Balaji Tomato Twist rupees 10 quantity 2",
  "just tomato twist 2",
  "change tomato twist to 3",
  "remove maggi",
  "3 Dairy Milk Silk",
  "2 notebooks rupees 40 quantity 2",
  "1 USB cable rupees 60",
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

export const BillingTab: React.FC<BillingTabProps> = ({ onNavigateToVault, onOpenReceipt }) => {
  const store = useStore();
  const {
    catalog, locale,
    activeBillItems,
    addItemToBill, addCustomItemToBill,
    updateBillItemQty, removeBillItem, clearActiveBill,
    grandTotal, checkoutBill, addToast
  } = store;

  const [textInput, setTextInput] = useState('');
  const [unknownItemState, setUnknownItemState] = useState<{ name: string; qty: number } | null>(null);
  const [completedBill, setCompletedBill] = useState<Bill | null>(null);
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI' | 'Card' | 'Udhaar'>('Cash');
  const [udhaarName, setUdhaarName] = useState('');
  const [anomalyState, setAnomalyState] = useState<AnomalyState | null>(null);
  const [recentlyAdded, setRecentlyAdded] = useState<string | null>(null);
  // "Clear bill" voice confirmation — prevents accidental clears
  const [pendingClear, setPendingClear] = useState(false);
  const pendingClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep a live ref to store so voice callbacks never capture stale closures
  const storeRef = useRef(store);
  useEffect(() => { storeRef.current = store; });

  const flashAdded = (productId: string) => {
    setRecentlyAdded(productId);
    setTimeout(() => setRecentlyAdded(null), 3000);
  };

  // ── Command processor ──────────────────────────────────────────────
  // Uses storeRef so voice callbacks always see fresh state, not stale closure values
  const handleProcessCommand = useCallback((commandText: string) => {
    if (!commandText || !commandText.trim()) return;

    const { catalog: cat, locale: loc, activeBillItems: items,
            addItemToBill: addItem, addCustomItemToBill: addCustom,
            updateBillItemQty: updateQty, removeBillItem: removeItem,
            clearActiveBill: clearBill, addToast: toast } = storeRef.current;

    const parsed = parseBillingCommand(commandText, cat, loc);

    switch (parsed.type) {
      // ---- Clear bill: REQUIRE CONFIRMATION instead of instant clear ----
      case 'clear_bill': {
        if (pendingClearTimerRef.current) clearTimeout(pendingClearTimerRef.current);
        setPendingClear(true);
        // Auto-dismiss after 5 s if user ignores
        pendingClearTimerRef.current = setTimeout(() => setPendingClear(false), 5000);
        toast('Voice heard "Clear bill" — tap Confirm below to clear, or ignore to keep your bill.', 'warning', 'Confirm Clear?');
        break;
      }

      case 'set_udhaar':
        if (parsed.udhaarCustomerName) {
          setUdhaarName(parsed.udhaarCustomerName);
          setPaymentMode('Udhaar');
          toast(`Udhaar set for ${parsed.udhaarCustomerName}`, 'info');
        } else {
          setPaymentMode('Udhaar');
          toast('Udhaar mode enabled — enter customer name below', 'info');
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
                else toast(r.message || 'Not enough stock', 'error', '⚠ Out of Stock');
              },
              onCorrect: parsed.anomaly.alternateQty !== undefined ? () => {
                const r = updateQty(parsed.matchedProduct!.id, parsed.anomaly!.alternateQty!);
                setAnomalyState(null);
                if (r.success) toast(`Updated ${parsed.matchedProduct!.name} to ${parsed.anomaly!.alternateQty}`, 'success');
                else toast(r.message || 'Not enough stock', 'error', '⚠ Out of Stock');
              } : undefined
            });
          } else {
            const r = updateQty(parsed.matchedProduct.id, parsed.targetQty || 1);
            if (r.success) toast(`Updated ${parsed.matchedProduct.name} to ${parsed.targetQty}`, 'success');
            else toast(r.message || 'Not enough stock', 'error', '⚠ Out of Stock');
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
                const created = addCustom(parsed.productName!, parsed.price!, parsed.qty || 1);
                setAnomalyState(null);
                flashAdded(created.id);
                toast(`Added ${parsed.qty || 1}x ${created.name} @ ${formatINR(parsed.price!)}`, 'success');
              }
            });
          } else {
            const created = addCustom(parsed.productName, parsed.price, parsed.qty || 1);
            flashAdded(created.id);
            toast(`Added ${parsed.qty || 1}x ${created.name} @ ${formatINR(parsed.price)} (Saved to Catalog)`, 'success');
          }
        }
        break;

      case 'add_item':
        if (parsed.matchedProduct) {
          if (parsed.anomaly) {
            setAnomalyState({
              itemName: parsed.matchedProduct.name,
              originalQty: parsed.qty || 1,
              alternateQty: parsed.anomaly.alternateQty,
              reason: parsed.anomaly.reason,
              onConfirm: () => {
                const r = addItem(parsed.matchedProduct!, parsed.qty || 1);
                setAnomalyState(null);
                if (r.success) { flashAdded(parsed.matchedProduct!.id); toast(`Added ${parsed.qty || 1}x ${parsed.matchedProduct!.name}`, 'success'); }
                else toast(r.message || 'Not enough stock', 'error', '⚠ Out of Stock');
              },
              onCorrect: parsed.anomaly.alternateQty !== undefined ? () => {
                const r = addItem(parsed.matchedProduct!, parsed.anomaly!.alternateQty!);
                setAnomalyState(null);
                if (r.success) { flashAdded(parsed.matchedProduct!.id); toast(`Added ${parsed.anomaly!.alternateQty}x ${parsed.matchedProduct!.name}`, 'success'); }
                else toast(r.message || 'Not enough stock', 'error', '⚠ Out of Stock');
              } : undefined
            });
          } else {
            const r = addItem(parsed.matchedProduct, parsed.qty || 1);
            if (r.success) {
              flashAdded(parsed.matchedProduct.id);
              toast(`Added ${parsed.qty || 1}x ${parsed.matchedProduct.name}`, 'success');
            } else {
              // Show a clear error toast — do NOT touch the bill
              toast(r.message || 'Not enough stock', 'error', '⚠ Out of Stock');
            }
          }
        }
        break;

      case 'unknown':
      default:
        if (parsed.needsPriceFallback && parsed.productName) {
          setUnknownItemState({ name: parsed.productName, qty: parsed.qty || 1 });
        } else {
          toast(`Could not recognize: "${commandText}"`, 'warning');
        }
        break;
    }
  }, []); // stable — reads fresh values via storeRef

  // Handle +/- stepper on bill rows with stock validation
  const handleQtyChange = (productId: string, newQty: number) => {
    const r = updateBillItemQty(productId, newQty);
    if (!r.success) addToast(r.message || 'Not enough stock', 'error', '⚠ Out of Stock');
  };

  const { isListening, transcript, interimTranscript, stream, toggleListening, simulateVoiceInput } =
    useVoiceRecognition({ locale, onCommandFinalized: handleProcessCommand });

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    handleProcessCommand(textInput);
    setTextInput('');
  };

  const handleSaveUnknownItem = (name: string, price: number, qty: number) => {
    const product = addCustomItemToBill(name, price, qty);
    setUnknownItemState(null);
    flashAdded(product.id);
    addToast(`Added ${qty}x ${product.name} @ ${formatINR(price)} to bill & catalog`, 'success');
  };

  const handleCheckout = () => {
    const name = paymentMode === 'Udhaar' ? udhaarName : undefined;
    const bill = checkoutBill(paymentMode, name);
    if (bill) setCompletedBill(bill);
  };

  const confirmClear = () => {
    clearActiveBill();
    setPendingClear(false);
    addToast('Bill cleared', 'info');
  };

  return (
    <div className="pb-36 pt-2 px-4 max-w-2xl mx-auto">
      {/* Title */}
      <div className="text-center mb-1">
        <h2 className="text-sm font-semibold tracking-wide text-slate-300 uppercase font-condensed">
          Voice billing for every kind of shop
        </h2>
        <p className="text-[11px] text-slate-400">
          Kirana / grocery, pharmacy, clothing, electronics, stationery &amp; micro-merchants
        </p>
      </div>

      {/* Voice Orb */}
      <VoiceOrb
        isListening={isListening}
        transcript={transcript}
        interimTranscript={interimTranscript}
        stream={stream}
        onToggleListening={toggleListening}
        statusLabel="Tap to Speak Bill"
      />

      {/* Text Input */}
      <form onSubmit={handleTextSubmit} className="relative mt-2">
        <input
          type="text"
          data-testid="billing-text-input"
          value={textInput}
          onChange={e => setTextInput(e.target.value)}
          placeholder='Or type: "2 balaji masala", "Balaji Tomato Twist ₹10 qty 2", "Ramesh ko udhaar"...'
          className="w-full pl-4 pr-12 py-3 rounded-2xl bg-obsidian-800 border border-obsidian-600 focus:border-ember text-sm text-white placeholder-slate-400 outline-none transition-colors shadow-inner"
        />
        <button
          type="submit"
          data-testid="billing-text-submit-button"
          disabled={!textInput.trim()}
          className="absolute right-2 top-2 p-2 rounded-xl bg-ember hover:bg-ember-dark text-white disabled:opacity-30 transition-colors active:scale-95 shadow-sm"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>

      {/* Demo Chips */}
      <DemoChips chips={BILLING_DEMO_CHIPS} onSelectChip={t => simulateVoiceInput(t)} title="Voice Demo Scenarios" />

      {/* ── Pending Clear Confirmation Banner ── */}
      {pendingClear && (
        <div className="mt-3 p-4 rounded-2xl bg-rose-950/50 border border-rose-500/60 shadow-xl animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-rose-500/20 text-rose-400 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold text-rose-300">Clear entire bill?</p>
              <p className="text-xs text-rose-200/60 mt-0.5">Voice command detected — this cannot be undone.</p>
            </div>
          </div>
          <div className="flex gap-2 mt-3">
            <button
              onClick={confirmClear}
              className="flex-1 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl transition-colors active:scale-95"
            >
              ✓ Yes, Clear Bill
            </button>
            <button
              onClick={() => setPendingClear(false)}
              className="flex-1 py-2 bg-obsidian-700 hover:bg-obsidian-600 text-slate-200 text-xs font-bold rounded-xl border border-obsidian-500 transition-colors"
            >
              ✕ Keep Bill
            </button>
          </div>
        </div>
      )}

      {/* ── Anomaly Guardrail Card ── */}
      {anomalyState && (
        <div className="mt-3 p-4 rounded-2xl bg-amber-950/40 border border-amber-500/50 shadow-xl animate-fade-in">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h4 className="font-bold text-sm text-amber-300 mb-0.5">⚠ Confirm Quantity</h4>
              <p className="text-xs text-amber-200/70 mb-3">{anomalyState.reason}</p>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={anomalyState.onConfirm}
                  className="px-3 py-1.5 rounded-lg bg-ember text-white text-xs font-bold hover:bg-ember-dark transition-colors"
                >
                  ✓ Yes, {anomalyState.originalQty}
                </button>
                {anomalyState.onCorrect && anomalyState.alternateQty !== undefined && (
                  <button
                    onClick={anomalyState.onCorrect}
                    className="px-3 py-1.5 rounded-lg bg-obsidian-700 text-white text-xs font-bold hover:bg-obsidian-600 border border-obsidian-500 transition-colors"
                  >
                    No, {anomalyState.alternateQty}
                  </button>
                )}
                <button
                  onClick={() => setAnomalyState(null)}
                  className="px-3 py-1.5 rounded-lg bg-transparent text-slate-400 text-xs hover:text-white transition-colors"
                >
                  ✕ Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unknown Item Fallback Card */}
      {unknownItemState && (
        <UnknownItemCard
          productName={unknownItemState.name}
          initialQty={unknownItemState.qty}
          onAddAndSave={handleSaveUnknownItem}
          onCancel={() => setUnknownItemState(null)}
        />
      )}

      {/* ── Active Bill ── */}
      <div className="mt-5">
        <div className="flex items-center justify-between mb-3 px-1">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-ember" />
            <h3 className="font-condensed font-bold text-lg text-white uppercase tracking-wide">
              Active Customer Bill
            </h3>
            {activeBillItems.length > 0 && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-ember/20 text-ember border border-ember/30">
                {activeBillItems.reduce((acc, i) => acc + i.qty, 0)} items
              </span>
            )}
          </div>
          {activeBillItems.length > 0 && (
            <button
              onClick={() => {
                // Manual clear button — still ask for confirmation
                if (pendingClearTimerRef.current) clearTimeout(pendingClearTimerRef.current);
                setPendingClear(true);
                pendingClearTimerRef.current = setTimeout(() => setPendingClear(false), 5000);
              }}
              className="text-xs text-rose-400 hover:text-rose-300 font-medium transition-colors"
            >
              Clear Bill
            </button>
          )}
        </div>

        {activeBillItems.length === 0 ? (
          <div className="text-center py-8 px-4 rounded-2xl bg-obsidian-800/40 border border-dashed border-obsidian-600">
            <Receipt className="w-8 h-8 text-slate-500 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-300">Active bill is empty</p>
            <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
              Tap the orb or any demo chip above to add items.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {activeBillItems.map((item, idx) => {
              const isNew = recentlyAdded === item.productId;
              // Find current stock for this product to show limit
              const inCatalog = catalog.find(p => p.id === item.productId);
              const availableStock = inCatalog?.stock ?? Infinity;
              const atStockLimit = item.qty >= availableStock;

              return (
                <div
                  key={item.productId || idx}
                  data-testid={`active-bill-row-${idx}`}
                  className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                    isNew
                      ? 'bg-ember/10 border-ember/40 shadow-ember-glow'
                      : 'bg-obsidian-800 border-obsidian-600 hover:border-obsidian-500'
                  }`}
                >
                  <div className="flex-1 min-w-0 pr-3">
                    <h4 className="text-sm font-semibold text-white truncate">{item.name}</h4>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">
                      {formatINR(item.sellingPrice)} / unit
                      {atStockLimit && (
                        <span className="ml-2 text-amber-400 font-bold">· max {availableStock} in stock</span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center bg-obsidian-900 border border-obsidian-600 rounded-lg p-0.5 mr-3">
                    <button
                      data-testid={`bill-qty-minus-${idx}`}
                      onClick={() => handleQtyChange(item.productId, item.qty - 1)}
                      className="w-7 h-7 flex items-center justify-center rounded text-slate-300 hover:text-white hover:bg-obsidian-700 transition-colors"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center font-mono font-bold text-xs text-white">{item.qty}</span>
                    <button
                      data-testid={`bill-qty-plus-${idx}`}
                      onClick={() => handleQtyChange(item.productId, item.qty + 1)}
                      disabled={atStockLimit}
                      className={`w-7 h-7 flex items-center justify-center rounded transition-colors ${
                        atStockLimit
                          ? 'text-slate-600 cursor-not-allowed'
                          : 'text-slate-300 hover:text-white hover:bg-obsidian-700'
                      }`}
                      title={atStockLimit ? `Only ${availableStock} in stock` : undefined}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-white w-20 text-right">
                      {formatINR(item.subtotal)}
                    </span>
                    <button
                      onClick={() => removeBillItem(item.productId)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 transition-colors"
                      title="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Bill Completed Modal ── */}
      {completedBill && (
        <div
          data-testid="bill-completion-modal"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
        >
          <div className="bg-obsidian-800 border border-ember/50 rounded-2xl max-w-sm w-full p-5 shadow-2xl relative">
            <button
              onClick={() => setCompletedBill(null)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-obsidian-700 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto mb-3 shadow-[0_0_15px_#10B98140]">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 font-mono">
                {completedBill.paymentMode === 'Udhaar' ? 'Added to Udhaar Khata' : 'Bill Saved to Vault'}
              </span>
              <h3 className="text-xl font-bold font-condensed uppercase text-white mt-1">{completedBill.id}</h3>
              {completedBill.customerName && (
                <p className="text-xs text-amber-400 mt-0.5 flex items-center justify-center gap-1">
                  <UserCheck className="w-3 h-3" />
                  {completedBill.customerName}
                </p>
              )}
              <p className="text-2xl font-black font-mono text-ember mt-2">{formatINR(completedBill.totalAmount)}</p>
              <p className="text-xs text-slate-400 mt-1">
                {completedBill.items.length} items · Inventory deducted &amp; synced
              </p>
            </div>

            <div className="mt-5 space-y-2">
              <a
                href={getWhatsAppShareUrl(completedBill)}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm"
              >
                <Share2 className="w-4 h-4" />
                Share Receipt via WhatsApp
              </a>

              <button
                onClick={() => { onOpenReceipt(completedBill); setCompletedBill(null); }}
                className="w-full py-2.5 bg-obsidian-700 hover:bg-obsidian-600 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-colors border border-obsidian-600"
              >
                <Receipt className="w-4 h-4 text-ember" />
                View Full Digital Receipt
              </button>

              <button
                onClick={() => setCompletedBill(null)}
                className="w-full py-2.5 bg-ember hover:bg-ember-dark text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all"
              >
                Start New Bill
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Sticky Bottom: Grand Total + Checkout ── */}
      {activeBillItems.length > 0 && (
        <div className="fixed bottom-16 left-0 right-0 z-30 bg-obsidian-900/95 backdrop-blur-md border-t border-obsidian-600 px-4 py-3 shadow-2xl">
          <div className="max-w-2xl mx-auto">
            {/* Payment Mode Pills */}
            <div className="flex items-center gap-1.5 mb-2 flex-wrap">
              {(['Cash', 'UPI', 'Card', 'Udhaar'] as const).map(mode => (
                <button
                  key={mode}
                  onClick={() => setPaymentMode(mode)}
                  className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase transition-colors flex items-center gap-1 ${
                    paymentMode === mode
                      ? mode === 'Udhaar' ? 'bg-amber-500 text-white' : 'bg-ember text-white'
                      : 'bg-obsidian-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {mode === 'Udhaar' && <UserCheck className="w-2.5 h-2.5" />}
                  {mode}
                </button>
              ))}
            </div>

            {/* Udhaar name input */}
            {paymentMode === 'Udhaar' && (
              <div className="mb-2">
                <input
                  type="text"
                  value={udhaarName}
                  onChange={e => setUdhaarName(e.target.value)}
                  placeholder="Customer name (e.g. Ramesh bhai)..."
                  className="w-full px-3 py-1.5 rounded-xl bg-obsidian-800 border border-amber-500/40 text-xs text-white outline-none focus:border-amber-400 transition-colors placeholder-slate-500"
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="text-[10px] text-slate-400 font-mono uppercase block">
                  Grand Total ({activeBillItems.length} lines)
                </span>
                <span
                  data-testid="billing-grand-total"
                  className="text-2xl font-black font-mono text-white tracking-tight"
                >
                  {formatINR(grandTotal)}
                </span>
              </div>

              <button
                data-testid="complete-bill-button"
                onClick={handleCheckout}
                disabled={paymentMode === 'Udhaar' && !udhaarName.trim()}
                className="py-3 px-6 rounded-xl bg-gradient-to-r from-ember to-ember-dark hover:from-ember-light hover:to-ember text-white font-bold font-condensed uppercase tracking-wider text-base flex items-center gap-2 shadow-ember-glow hover:shadow-ember-lg active:scale-95 transition-all disabled:opacity-50"
              >
                <span>Complete Bill &amp; Save</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
