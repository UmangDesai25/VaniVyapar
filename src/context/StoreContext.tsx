import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import {
  Product, Bill, BillItem, SyncStatus, Language, RestockResult, ToastMessage,
  Locale, StoreSettings, UdhaarEntry, StockLeakageRecord
} from '../types';
import { findBestProductMatch } from '../utils/fuzzyMatch';
import { generateAutoAliases } from '../utils/nlpParser';
import { formatINR } from '../utils/currency';

interface StoreContextType {
  // Locale & Settings
  locale: Locale;
  language: Language; // kept for backward compat
  settings: StoreSettings;
  updateSettings: (s: Partial<StoreSettings>) => void;
  setLocale: (l: Locale) => void;
  toggleLanguage: () => void; // kept for backward compat

  syncStatus: SyncStatus;
  syncErrorMessage: string | null;
  triggerManualSync: () => Promise<void>;

  // Catalog State
  catalog: Product[];
  createOrUpdateProduct: (product: Partial<Product>) => Product;
  bulkUpdateCatalog: (items: Product[]) => void;
  adjustStockStepper: (productId: string, delta: number) => void;
  applyRestock: (productName: string, qty: number, totalCost?: number) => RestockResult;
  deductStock: (productName: string, qty: number, isDamage?: boolean) => { success: boolean; message: string };
  recordUnbilledStockReduction: (productId: string, productName: string, qty: number, unitValue: number) => void;

  // Active Bill State
  activeBillItems: BillItem[];
  addItemToBill: (product: Product, qty?: number) => { success: boolean; message?: string };
  addCustomItemToBill: (name: string, price: number, qty?: number) => Product;
  updateBillItemQty: (productId: string, qty: number) => { success: boolean; message?: string };
  removeBillItem: (productId: string) => void;
  clearActiveBill: () => void;
  grandTotal: number;
  totalCostSnapshot: number;
  checkoutBill: (paymentMode?: 'Cash' | 'UPI' | 'Card' | 'Udhaar', customerName?: string) => Bill | null;

  // Vault Bills
  bills: Bill[];
  lastCompletedBill: Bill | null;
  setLastCompletedBill: (bill: Bill | null) => void;
  resetAllData: () => void;

  // Udhaar Khata
  udhaarKhata: UdhaarEntry[];
  settleUdhaar: (customerId: string) => void;

  // Stock Leakage
  stockLeakage: StockLeakageRecord[];

  // Toasts
  toasts: ToastMessage[];
  addToast: (message: string, type?: 'success' | 'info' | 'warning' | 'error', title?: string) => void;
  removeToast: (id: string) => void;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

const STORAGE_KEY_CATALOG  = 'vanivyapar_catalog_v1';
const STORAGE_KEY_BILLS    = 'vanivyapar_bills_v1';
const STORAGE_KEY_LANG     = 'vanivyapar_lang_v1';
const STORAGE_KEY_SETTINGS = 'vanivyapar_settings_v1';
const STORAGE_KEY_UDHAAR   = 'vanivyapar_udhaar_v1';
const STORAGE_KEY_LEAKAGE  = 'vanivyapar_leakage_v1';

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'My VaniVyapar Store',
  storeUpiId: '',
  locale: 'en-IN'
};

// Seed Catalog Items
const DEFAULT_CATALOG: Product[] = [
  {
    id: "prod_1", name: "Balaji Masala Wafers",
    aliases: ["balaji masala", "masala wafers", "balaji wafer", "balaji wafers", "masala wafer"],
    buyingPrice: 8.0, sellingPrice: 10.0, stock: 40, category: "Snacks",
    lastUpdated: "2026-11-01T08:00:00.000Z"
  },
  {
    id: "prod_2", name: "Parle-G Gold Biscuit",
    aliases: ["parle g", "parle", "parle biscuit", "parle-g", "gold biscuit"],
    buyingPrice: 4.0, sellingPrice: 5.0, stock: 60, category: "Bakery",
    lastUpdated: "2026-11-01T08:00:00.000Z"
  },
  {
    id: "prod_3", name: "Amul Taaza Milk 500ml",
    aliases: ["amul milk", "milk", "amul taaza", "taaza milk", "amul doodh", "doodh"],
    buyingPrice: 25.0, sellingPrice: 28.0, stock: 20, category: "Dairy",
    lastUpdated: "2026-11-01T08:00:00.000Z"
  },
  {
    id: "prod_4", name: "Maggi 2-Minute Noodles",
    aliases: ["maggi", "noodles", "maggie", "maggi noodles"],
    buyingPrice: 11.5, sellingPrice: 14.0, stock: 35, category: "Instant Food",
    lastUpdated: "2026-11-01T08:00:00.000Z"
  }
];

// Historical Bills
const DEFAULT_BILLS: Bill[] = [
  {
    id: "INV-2026-0001", createdAt: "2026-10-12T11:20:00.000Z", paymentMode: "Cash",
    items: [
      { productId: "prod_1", name: "Balaji Masala Wafers", qty: 2, sellingPrice: 10.0, buyingPriceSnapshot: 8.0, subtotal: 20.0 },
      { productId: "prod_4", name: "Maggi 2-Minute Noodles", qty: 1, sellingPrice: 14.0, buyingPriceSnapshot: 11.5, subtotal: 14.0 },
      { productId: "prod_2", name: "Parle-G Gold Biscuit", qty: 1, sellingPrice: 5.0, buyingPriceSnapshot: 4.0, subtotal: 5.0 }
    ],
    totalAmount: 39.0, totalCost: 31.5, totalProfit: 7.5
  },
  {
    id: "INV-2026-0002", createdAt: "2026-10-18T16:45:00.000Z", paymentMode: "UPI",
    items: [
      { productId: "prod_3", name: "Amul Taaza Milk 500ml", qty: 1, sellingPrice: 28.0, buyingPriceSnapshot: 25.0, subtotal: 28.0 },
      { productId: "prod_2", name: "Parle-G Gold Biscuit", qty: 2, sellingPrice: 5.0, buyingPriceSnapshot: 4.0, subtotal: 10.0 }
    ],
    totalAmount: 38.0, totalCost: 33.0, totalProfit: 5.0
  },
  {
    id: "INV-2026-0003", createdAt: "2026-10-25T19:10:00.000Z", paymentMode: "Cash",
    items: [
      { productId: "prod_1", name: "Balaji Masala Wafers", qty: 3, sellingPrice: 10.0, buyingPriceSnapshot: 8.0, subtotal: 30.0 },
      { productId: "prod_4", name: "Maggi 2-Minute Noodles", qty: 1, sellingPrice: 14.0, buyingPriceSnapshot: 11.5, subtotal: 14.0 }
    ],
    totalAmount: 43.0, totalCost: 35.5, totalProfit: 7.5
  },
  {
    id: "INV-2026-0004", createdAt: "2026-11-10T10:15:00.000Z", paymentMode: "UPI",
    items: [
      { productId: "prod_3", name: "Amul Taaza Milk 500ml", qty: 2, sellingPrice: 28.0, buyingPriceSnapshot: 25.0, subtotal: 56.0 },
      { productId: "prod_1", name: "Balaji Masala Wafers", qty: 2, sellingPrice: 10.0, buyingPriceSnapshot: 8.0, subtotal: 20.0 }
    ],
    totalAmount: 76.0, totalCost: 66.0, totalProfit: 10.0
  },
  {
    id: "INV-2026-0005", createdAt: "2026-11-20T14:30:00.000Z", paymentMode: "Cash",
    items: [
      { productId: "prod_4", name: "Maggi 2-Minute Noodles", qty: 1, sellingPrice: 14.0, buyingPriceSnapshot: 11.5, subtotal: 14.0 },
      { productId: "prod_2", name: "Parle-G Gold Biscuit", qty: 2, sellingPrice: 5.0, buyingPriceSnapshot: 4.0, subtotal: 10.0 },
      { productId: "prod_3", name: "Amul Taaza Milk 500ml", qty: 1, sellingPrice: 28.0, buyingPriceSnapshot: 25.0, subtotal: 28.0 }
    ],
    totalAmount: 52.0, totalCost: 44.5, totalProfit: 7.5
  }
];

export const StoreProvider: React.FC<{ children: ReactNode }> = ({ children }) => {

  const [catalog, setCatalog] = useState<Product[]>(() => {
    try { const s = localStorage.getItem(STORAGE_KEY_CATALOG); if (s) return JSON.parse(s); } catch {}
    return DEFAULT_CATALOG;
  });

  const [bills, setBills] = useState<Bill[]>(() => {
    try { const s = localStorage.getItem(STORAGE_KEY_BILLS); if (s) return JSON.parse(s); } catch {}
    return DEFAULT_BILLS;
  });

  const [settings, setSettings] = useState<StoreSettings>(() => {
    try { const s = localStorage.getItem(STORAGE_KEY_SETTINGS); if (s) return { ...DEFAULT_SETTINGS, ...JSON.parse(s) }; } catch {}
    return DEFAULT_SETTINGS;
  });

  const [udhaarKhata, setUdhaarKhata] = useState<UdhaarEntry[]>(() => {
    try { const s = localStorage.getItem(STORAGE_KEY_UDHAAR); if (s) return JSON.parse(s); } catch {}
    return [];
  });

  const [stockLeakage, setStockLeakage] = useState<StockLeakageRecord[]>(() => {
    try { const s = localStorage.getItem(STORAGE_KEY_LEAKAGE); if (s) return JSON.parse(s); } catch {}
    return [];
  });

  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced');
  const [syncErrorMessage, setSyncErrorMessage] = useState<string | null>(null);
  const [activeBillItems, setActiveBillItems] = useState<BillItem[]>([]);
  const [lastCompletedBill, setLastCompletedBill] = useState<Bill | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // ----- Derived: backward-compat language -----
  const language: Language = settings.locale.startsWith('hi') ? 'hi' : 'en';
  const locale = settings.locale;

  // ----- Persist to localStorage -----
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY_CATALOG, JSON.stringify(catalog)); } catch {} }, [catalog]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY_BILLS, JSON.stringify(bills)); } catch {} }, [bills]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings)); } catch {} }, [settings]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY_UDHAAR, JSON.stringify(udhaarKhata)); } catch {} }, [udhaarKhata]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY_LEAKAGE, JSON.stringify(stockLeakage)); } catch {} }, [stockLeakage]);

  // ----- Toasts -----
  const addToast = useCallback((message: string, type: 'success' | 'info' | 'warning' | 'error' = 'info', title?: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    setToasts(prev => [...prev, { id, message, type, title, duration: 3500 }]);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // ----- Settings -----
  const updateSettings = useCallback((s: Partial<StoreSettings>) => {
    setSettings(prev => ({ ...prev, ...s }));
  }, []);

  const setLocale = useCallback((l: Locale) => {
    setSettings(prev => ({ ...prev, locale: l }));
    try { localStorage.setItem(STORAGE_KEY_LANG, l); } catch {}
  }, []);

  const toggleLanguage = useCallback(() => {
    setSettings(prev => ({
      ...prev,
      locale: prev.locale === 'en-IN' ? 'hi-IN' : 'en-IN'
    }));
  }, []);

  // ----- Cloud Sync -----
  const triggerManualSync = useCallback(async () => {
    setSyncStatus('syncing');
    setSyncErrorMessage(null);
    try {
      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ catalog, bills })
      });
      if (!res.ok) throw new Error(`Sync server responded with ${res.status}`);
      const data = await res.json();
      if (data.catalog && Array.isArray(data.catalog)) setCatalog(data.catalog);
      if (data.bills && Array.isArray(data.bills)) setBills(data.bills);
      setSyncStatus('synced');
    } catch (err: any) {
      console.warn('Backend sync failed, running in local-first offline mode:', err.message);
      setSyncStatus('offline');
      setSyncErrorMessage(err.message || 'Offline mode active');
    }
  }, [catalog, bills]);

  useEffect(() => {
    triggerManualSync();
    const interval = setInterval(() => triggerManualSync(), 20000);
    return () => clearInterval(interval);
  }, []);

  // ----- CATALOG OPERATIONS -----
  const createOrUpdateProduct = useCallback((product: Partial<Product>): Product => {
    let resultProduct: Product;
    const now = new Date().toISOString();
    setCatalog(prev => {
      const existingIdx = prev.findIndex(p => p.id === product.id || (product.name && p.name.toLowerCase() === product.name.toLowerCase()));
      if (existingIdx >= 0) {
        const updated = { ...prev[existingIdx], ...product, lastUpdated: now };
        const next = [...prev];
        next[existingIdx] = updated;
        resultProduct = updated;
        return next;
      } else {
        const autoAliases = product.name ? generateAutoAliases(product.name) : [];
        const mergedAliases = Array.from(new Set([...(product.aliases || []), ...autoAliases]));
        const newItem: Product = {
          id: product.id || `prod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          name: product.name || 'New Item',
          aliases: mergedAliases,
          buyingPrice: Number(product.buyingPrice) || 0,
          sellingPrice: Number(product.sellingPrice) || 0,
          stock: Number(product.stock) || 0,
          category: product.category || 'General',
          unit: product.unit,
          lastUpdated: now
        };
        resultProduct = newItem;
        return [newItem, ...prev];
      }
    });
    return resultProduct!;
  }, []);

  const bulkUpdateCatalog = useCallback((items: Product[]) => {
    const now = new Date().toISOString();
    setCatalog(items.map(i => ({ ...i, lastUpdated: now })));
    addToast('All catalog changes saved successfully!', 'success');
  }, [addToast]);

  const adjustStockStepper = useCallback((productId: string, delta: number) => {
    // Record unbilled reduction for leakage tracking if delta is negative
    if (delta < 0) {
      setCatalog(prev => {
        const item = prev.find(p => p.id === productId);
        if (item) {
          recordUnbilledStockReductionInner(productId, item.name, Math.abs(delta), item.sellingPrice);
        }
        return prev.map(p => p.id === productId
          ? { ...p, stock: Math.max(0, p.stock + delta), lastUpdated: new Date().toISOString() }
          : p
        );
      });
    } else {
      setCatalog(prev => prev.map(p => p.id === productId
        ? { ...p, stock: Math.max(0, p.stock + delta), lastUpdated: new Date().toISOString() }
        : p
      ));
    }
  }, []);

  // Helper — record unbilled reductions
  const recordUnbilledStockReductionInner = (productId: string, productName: string, qty: number, unitValue: number) => {
    const value = qty * unitValue;
    setStockLeakage(prev => {
      const idx = prev.findIndex(r => r.productId === productId);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], unbildedReductionValue: next[idx].unbildedReductionValue + value };
        return next;
      }
      return [...prev, { productId, productName, billedOutflowValue: 0, unbildedReductionValue: value }];
    });
  };

  const recordUnbilledStockReduction = useCallback((productId: string, productName: string, qty: number, unitValue: number) => {
    recordUnbilledStockReductionInner(productId, productName, qty, unitValue);
  }, []);

  // Natural Restock with Weighted Average Buying Price
  const applyRestock = useCallback((productName: string, qty: number, totalCost?: number): RestockResult => {
    let result: RestockResult;
    setCatalog(prev => {
      const match = findBestProductMatch(productName, prev);
      const now = new Date().toISOString();
      if (match) {
        const item = match.product;
        const oldStock = item.stock;
        const oldBuyPrice = item.buyingPrice;
        const newStock = oldStock + qty;
        let newAvgBuyPrice = oldBuyPrice;
        let batchCostPerUnit: number | undefined;
        if (totalCost !== undefined && qty > 0) {
          batchCostPerUnit = totalCost / qty;
          newAvgBuyPrice = ((oldStock * oldBuyPrice) + totalCost) / newStock;
        }
        const bannerMessage = totalCost !== undefined
          ? `Updated ${item.name}: Stock +${qty} (Now ${newStock}) | Batch Cost: ${formatINR(batchCostPerUnit || 0)}/unit | New Avg Buying Price: ${formatINR(newAvgBuyPrice)}/unit.`
          : `Updated ${item.name}: Stock +${qty} (Now ${newStock}) | Buying Price maintained at ${formatINR(oldBuyPrice)}.`;
        result = { productName: item.name, oldStock, addedStock: qty, newStock, batchCostPerUnit, oldBuyingPrice: oldBuyPrice, newAvgBuyingPrice: newAvgBuyPrice, bannerMessage, isNewItem: false };
        return prev.map(p => p.id === item.id ? { ...p, stock: newStock, buyingPrice: Math.round(newAvgBuyPrice * 100) / 100, lastUpdated: now } : p);
      } else {
        const unitBuyPrice = totalCost !== undefined && qty > 0 ? totalCost / qty : 0;
        const suggestedSellPrice = Math.round((unitBuyPrice * 1.25) || (unitBuyPrice + 2));
        const autoAliases = generateAutoAliases(productName);
        const newItem: Product = {
          id: `prod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          name: productName, aliases: autoAliases,
          buyingPrice: Math.round(unitBuyPrice * 100) / 100,
          sellingPrice: suggestedSellPrice > 0 ? suggestedSellPrice : Math.round(unitBuyPrice + 2),
          stock: qty, category: 'General', lastUpdated: now
        };
        const bannerMessage = totalCost !== undefined
          ? `Created & Restocked ${productName}: Stock +${qty} | Batch Cost: ${formatINR(unitBuyPrice)}/unit | Suggested Selling: ${formatINR(newItem.sellingPrice)}.`
          : `Created & Restocked ${productName}: Stock ${qty} units.`;
        result = { productName, oldStock: 0, addedStock: qty, newStock: qty, batchCostPerUnit: unitBuyPrice, oldBuyingPrice: 0, newAvgBuyingPrice: unitBuyPrice, bannerMessage, isNewItem: true };
        return [newItem, ...prev];
      }
    });
    return result!;
  }, []);

  const deductStock = useCallback((productName: string, qty: number, isDamage: boolean = false): { success: boolean; message: string } => {
    let result = { success: false, message: '' };
    setCatalog(prev => {
      const match = findBestProductMatch(productName, prev);
      if (!match) {
        result = { success: false, message: `Could not find "${productName}" in stock.` };
        return prev;
      }
      const item = match.product;
      const deduction = Math.abs(qty);
      const newStock = Math.max(0, item.stock - deduction);
      // Track as unbilled leakage
      recordUnbilledStockReductionInner(item.id, item.name, deduction, item.sellingPrice);
      const actionText = isDamage ? `Damaged ${deduction} units logged for` : `Removed ${deduction} units of`;
      result = { success: true, message: `${actionText} ${item.name}. New stock: ${newStock}.` };
      return prev.map(p => p.id === item.id ? { ...p, stock: newStock, lastUpdated: new Date().toISOString() } : p);
    });
    return result;
  }, []);

  // ----- ACTIVE BILL OPERATIONS -----
  const addItemToBill = useCallback((product: Product, qty: number = 1): { success: boolean; message?: string } => {
    // ---- Stock check ----
    // Find how many units are already on the bill for this product
    const alreadyOnBill = activeBillItems.find(i => i.productId === product.id)?.qty ?? 0;
    const totalRequested = alreadyOnBill + qty;
    if (product.stock >= 0 && totalRequested > product.stock) {
      return {
        success: false,
        message: `Only ${product.stock} unit${product.stock === 1 ? '' : 's'} of ${product.name} in stock (${alreadyOnBill} already on bill).`
      };
    }
    // ---- Add / increment ----
    setActiveBillItems(prev => {
      const existingIdx = prev.findIndex(item => item.productId === product.id);
      if (existingIdx >= 0) {
        const item = prev[existingIdx];
        const nextQty = item.qty + qty;
        const updated = { ...item, qty: nextQty, subtotal: Math.round(nextQty * item.sellingPrice * 100) / 100 };
        const next = [...prev];
        next[existingIdx] = updated;
        return next;
      } else {
        return [...prev, {
          productId: product.id,
          name: product.name,
          qty,
          sellingPrice: product.sellingPrice,
          buyingPriceSnapshot: product.buyingPrice,
          subtotal: Math.round(qty * product.sellingPrice * 100) / 100
        }];
      }
    });
    return { success: true };
  }, [activeBillItems, catalog]);

  const addCustomItemToBill = useCallback((name: string, price: number, qty: number = 1): Product => {
    const autoAliases = generateAutoAliases(name);
    const newProduct: Product = {
      id: `prod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name, aliases: autoAliases, buyingPrice: 0, sellingPrice: price,
      stock: 10, category: 'General', lastUpdated: new Date().toISOString()
    };
    setCatalog(prev => [newProduct, ...prev]);
    setActiveBillItems(prev => [...prev, {
      productId: newProduct.id, name: newProduct.name, qty,
      sellingPrice: price, buyingPriceSnapshot: 0,
      subtotal: Math.round(qty * price * 100) / 100
    }]);
    return newProduct;
  }, []);

  const updateBillItemQty = useCallback((productId: string, qty: number): { success: boolean; message?: string } => {
    if (qty <= 0) {
      setActiveBillItems(prev => prev.filter(i => i.productId !== productId));
      return { success: true };
    }
    // Check stock limit
    const product = catalog.find(p => p.id === productId);
    if (product && product.stock >= 0 && qty > product.stock) {
      return {
        success: false,
        message: `Only ${product.stock} unit${product.stock === 1 ? '' : 's'} of ${product.name} available in stock.`
      };
    }
    setActiveBillItems(prev => prev.map(item => item.productId === productId
      ? { ...item, qty, subtotal: Math.round(qty * item.sellingPrice * 100) / 100 }
      : item
    ));
    return { success: true };
  }, [catalog]);

  const removeBillItem = useCallback((productId: string) => {
    setActiveBillItems(prev => prev.filter(i => i.productId !== productId));
  }, []);

  const clearActiveBill = useCallback(() => setActiveBillItems([]), []);

  const grandTotal = activeBillItems.reduce((acc, item) => acc + item.subtotal, 0);
  const totalCostSnapshot = activeBillItems.reduce((acc, item) => acc + (item.qty * item.buyingPriceSnapshot), 0);

  // ----- CHECKOUT -----
  const checkoutBill = useCallback((paymentMode: 'Cash' | 'UPI' | 'Card' | 'Udhaar' = 'Cash', customerName?: string): Bill | null => {
    if (activeBillItems.length === 0) return null;
    const year = new Date().getFullYear();
    const count = bills.length + 1;
    const billId = `INV-${year}-${String(count).padStart(4, '0')}`;
    const now = new Date().toISOString();
    const totalAmt = activeBillItems.reduce((acc, item) => acc + item.subtotal, 0);
    const totalCost = activeBillItems.reduce((acc, item) => acc + (item.qty * item.buyingPriceSnapshot), 0);
    const totalProfit = totalAmt - totalCost;

    const newBill: Bill = {
      id: billId, createdAt: now, paymentMode,
      items: [...activeBillItems],
      totalAmount: Math.round(totalAmt * 100) / 100,
      totalCost: Math.round(totalCost * 100) / 100,
      totalProfit: Math.round(totalProfit * 100) / 100,
      customerName: customerName || undefined,
      udhaarSettled: false
    };

    // Track billed outflow for leakage detection
    activeBillItems.forEach(line => {
      setStockLeakage(prev => {
        const idx = prev.findIndex(r => r.productId === line.productId);
        const addedValue = line.subtotal;
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], billedOutflowValue: next[idx].billedOutflowValue + addedValue };
          return next;
        }
        return [...prev, { productId: line.productId, productName: line.name, billedOutflowValue: addedValue, unbildedReductionValue: 0 }];
      });
    });

    // Deduct stock in catalog
    setCatalog(prev => {
      const updated = [...prev];
      activeBillItems.forEach(line => {
        const idx = updated.findIndex(p => p.id === line.productId);
        if (idx >= 0) {
          updated[idx] = { ...updated[idx], stock: Math.max(0, updated[idx].stock - line.qty), lastUpdated: now };
        }
      });
      return updated;
    });

    // If udhaar, track in khata
    if (paymentMode === 'Udhaar' && customerName) {
      setUdhaarKhata(prev => {
        const idx = prev.findIndex(e => e.customerName.toLowerCase() === customerName.toLowerCase());
        if (idx >= 0) {
          const next = [...prev];
          const entry = next[idx];
          next[idx] = {
            ...entry,
            bills: [...entry.bills, newBill],
            totalOutstanding: entry.totalOutstanding + newBill.totalAmount,
            lastUpdated: now
          };
          return next;
        }
        return [...prev, {
          id: `khata_${Date.now()}`,
          customerName,
          bills: [newBill],
          totalOutstanding: newBill.totalAmount,
          createdAt: now,
          lastUpdated: now
        }];
      });
    }

    setBills(prev => [newBill, ...prev]);
    setLastCompletedBill(newBill);
    setActiveBillItems([]);
    addToast(`Bill ${billId} saved! Total: ${formatINR(newBill.totalAmount)}`, 'success', 'Bill Completed');
    setTimeout(() => triggerManualSync(), 100);
    return newBill;
  }, [activeBillItems, bills.length, addToast, triggerManualSync]);

  // ----- UDHAAR -----
  const settleUdhaar = useCallback((customerId: string) => {
    setUdhaarKhata(prev => prev.map(e => e.id === customerId
      ? { ...e, totalOutstanding: 0, lastUpdated: new Date().toISOString() }
      : e
    ));
    addToast('Udhaar marked as settled!', 'success');
  }, [addToast]);

  // ----- RESET -----
  const resetAllData = useCallback(() => {
    setCatalog(DEFAULT_CATALOG);
    setBills(DEFAULT_BILLS);
    setActiveBillItems([]);
    setLastCompletedBill(null);
    setUdhaarKhata([]);
    setStockLeakage([]);
    localStorage.removeItem(STORAGE_KEY_CATALOG);
    localStorage.removeItem(STORAGE_KEY_BILLS);
    localStorage.removeItem(STORAGE_KEY_UDHAAR);
    localStorage.removeItem(STORAGE_KEY_LEAKAGE);
    addToast('Store reset to factory demo values', 'info');
  }, [addToast]);

  return (
    <StoreContext.Provider
      value={{
        locale,
        language,
        settings,
        updateSettings,
        setLocale,
        toggleLanguage,
        syncStatus,
        syncErrorMessage,
        triggerManualSync,
        catalog,
        createOrUpdateProduct,
        bulkUpdateCatalog,
        adjustStockStepper,
        applyRestock,
        deductStock,
        recordUnbilledStockReduction,
        activeBillItems,
        addItemToBill,
        addCustomItemToBill,
        updateBillItemQty,
        removeBillItem,
        clearActiveBill,
        grandTotal,
        totalCostSnapshot,
        checkoutBill,
        bills,
        lastCompletedBill,
        setLastCompletedBill,
        resetAllData,
        udhaarKhata,
        settleUdhaar,
        stockLeakage,
        toasts,
        addToast,
        removeToast
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore must be used within a StoreProvider');
  return context;
};
