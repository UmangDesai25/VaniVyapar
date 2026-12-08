import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef, ReactNode } from 'react';
import {
  AuthUser,
  Product,
  Bill,
  BillItem,
  BillPaymentMode,
  SettlementPaymentMode,
  SyncStatus,
  Language,
  RestockResult,
  ToastMessage,
  Locale,
  StoreSettings,
  UdhaarEntry,
  VendorEntry,
  CashBankTransaction,
  CashBankAccount,
  CashBankCategory,
  StockLeakageRecord,
  StockPurchaseRecord,
  WalletTransaction,
  GatewayPaymentMethod,
  PlanId
} from '../types';
import { findBestProductMatch } from '../utils/fuzzyMatch';
import { generateAutoAliases, formatProductName } from '../utils/nlpParser';
import { formatINR } from '../utils/currency';
import { translate, TranslationKey } from '../i18n/translations';
import { applyCategoryPalette } from '../utils/categoryThemes';
import { suggestGstForProduct, analyzeCatalogGst } from '../utils/gstRates';

export interface VendorPurchaseInput {
  vendorName: string;
  phone?: string;
  upiId?: string;
  category?: string;
  description: string;
  amount: number;
  gstRate?: number;
  supplyType?: 'intra' | 'inter';
  paymentMode: 'Udhaar' | 'Cash' | 'UPI' | 'Card';
  dueDate?: string;
  skipGstCredit?: boolean;
}

export interface RestockOptions {
  gstRateOverride?: number;
  gstInclusiveCost?: boolean;
  supplyType?: 'intra' | 'inter';
  source?: StockPurchaseRecord['source'];
  skipInputGstRecord?: boolean;
}

export interface BillCheckoutOptions {
  supplyType?: 'intra' | 'inter';
  isDelivery?: boolean;
  deliveryAddress?: string;
}

export interface CashBankInput {
  account: CashBankAccount;
  direction: 'in' | 'out';
  amount: number;
  category: CashBankCategory;
  description: string;
  partyName?: string;
  paymentMode: 'Cash' | 'UPI' | 'Card' | 'Bank Transfer';
}

interface StoreContextType {
  // Auth, Packages & Onboarding
  authUser: AuthUser | null;
  signIn: (phoneOrEmail: string, name?: string) => void;
  signUp: (name: string, phone: string, email?: string) => void;
  signOut: () => void;
  selectPlan: (plan: PlanId, cycle: 'monthly' | 'yearly') => void;
  completeOnboarding: (profile: Partial<StoreSettings>) => void;

  // Global Modals (rendered at App root outside backdrop-blur)
  isSettingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  isPackagesOpen: boolean;
  setPackagesOpen: (open: boolean) => void;
  isShopCardOpen: boolean;
  setShopCardOpen: (open: boolean) => void;

  // Locale, Translations, Theme & Settings
  locale: Locale;
  language: Language;
  settings: StoreSettings;
  t: (key: TranslationKey) => string;
  updateSettings: (s: Partial<StoreSettings>) => void;
  setLocale: (l: Locale) => void;
  setSecondaryLocale: (l: Locale) => void;
  toggleLanguage: () => void;
  toggleTheme: () => void;

  syncStatus: SyncStatus;
  syncErrorMessage: string | null;
  triggerManualSync: () => Promise<void>;

  // Catalog State
  catalog: Product[];
  createOrUpdateProduct: (product: Partial<Product>, options?: { gstInclusiveBuy?: boolean }) => Product;
  deleteProduct: (productId: string) => void;
  bulkUpdateCatalog: (items: Product[]) => void;
  adjustStockStepper: (productId: string, delta: number) => void;
  applyRestock: (productName: string, qty: number, totalCost?: number, options?: RestockOptions) => RestockResult;
  deductStock: (productName: string, qty: number, isDamage?: boolean) => { success: boolean; message: string };
  recordUnbilledStockReduction: (productId: string, productName: string, qty: number, unitValue: number) => void;

  // Active Bill State
  activeBillItems: BillItem[];
  addItemToBill: (product: Product, qty?: number) => { success: boolean; message?: string };
  addCustomItemToBill: (name: string, price: number, qty?: number, gstRate?: number, unit?: string, barcode?: string) => Product;
  updateBillItemQty: (productId: string, qty: number) => { success: boolean; message?: string };
  removeBillItem: (productId: string) => void;
  clearActiveBill: () => void;
  billSubtotal: number;
  billGstAmount: number;
  grandTotal: number;
  totalCostSnapshot: number;
  checkoutBill: (paymentMode?: BillPaymentMode, customerName?: string, customerPhone?: string, options?: BillCheckoutOptions) => Bill | null;

  // Vault Bills & 3-Year Retention
  bills: Bill[];
  expiringSoonBills: Bill[];
  lastCompletedBill: Bill | null;
  setLastCompletedBill: (bill: Bill | null) => void;
  resetAllData: () => void;

  // Customer Udhaar (Selling / Lena Hai)
  udhaarKhata: UdhaarEntry[];
  addCustomerUdhaar: (customerName: string, amount: number, note: string, phone?: string, upiId?: string, creditLimit?: number) => void;
  updateCustomerCreditLimit: (customerId: string, creditLimit?: number) => void;
  settleUdhaar: (customerId: string, amount?: number, paymentMode?: SettlementPaymentMode, note?: string) => void;

  // Newsletter Subscription
  subscribeNewsletter: (email: string, frequency: 'daily' | 'weekly') => void;
  unsubscribeNewsletter: () => void;

  // Vendor Udhaar & Purchases (Buying / Dena Hai)
  vendorKhata: VendorEntry[];
  recordVendorPurchase: (input: VendorPurchaseInput) => VendorEntry;
  settleVendorPayable: (
    vendorId: string,
    amount: number,
    paymentMode: SettlementPaymentMode,
    upiIdUsed?: string,
    note?: string
  ) => void;
  updateVendorUpi: (vendorId: string, upiId: string) => void;

  // Cash in Hand & Bank Ledger
  cashBankTransactions: CashBankTransaction[];
  cashInHand: number;
  bankBalance: number;
  recordCashBankEntry: (input: CashBankInput) => void;
  recordContraTransfer: (fromAccount: CashBankAccount, amount: number, note?: string) => void;

  // Stock Leakage & Stock Purchases (Input GST Paid Ledger)
  stockLeakage: StockLeakageRecord[];
  stockPurchases: StockPurchaseRecord[];

  // VaniVyapar Wallet & Payment Gateway
  walletBalance: number;
  walletTransactions: WalletTransaction[];
  topUpWallet: (amount: number, method: Exclude<GatewayPaymentMethod, 'Wallet'>, referenceId?: string) => WalletTransaction | null;
  purchasePlanWithGateway: (
    plan: PlanId,
    cycle: 'monthly' | 'yearly',
    method: GatewayPaymentMethod,
    amount: number,
    referenceId?: string
  ) => { success: boolean; message?: string; transaction?: WalletTransaction };
  makeGatewayPayment: (input: {
    title: string;
    amount: number;
    method: GatewayPaymentMethod;
    recipient?: string;
    referenceId?: string;
  }) => { success: boolean; message?: string; transaction?: WalletTransaction };

  // Toasts
  toasts: ToastMessage[];
  addToast: (message: string, type?: 'success' | 'info' | 'warning' | 'error', title?: string) => void;
  removeToast: (id: string) => void;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

const STORAGE_KEY_AUTH      = 'vanivyapar_auth_v1';
const STORAGE_KEY_CATALOG   = 'vanivyapar_catalog_v1';
const STORAGE_KEY_DELETED   = 'vanivyapar_deleted_ids_v1';
const STORAGE_KEY_BILLS     = 'vanivyapar_bills_v1';
const STORAGE_KEY_LANG      = 'vanivyapar_lang_v1';
const STORAGE_KEY_SETTINGS  = 'vanivyapar_settings_v2';
const STORAGE_KEY_UDHAAR    = 'vanivyapar_udhaar_v1';
const STORAGE_KEY_VENDORS   = 'vanivyapar_vendors_v1';
const STORAGE_KEY_CASHBANK        = 'vanivyapar_cashbank_v1';
const STORAGE_KEY_LEAKAGE         = 'vanivyapar_leakage_v1';
const STORAGE_KEY_STOCK_PURCHASES = 'vanivyapar_stock_purchases_v1';
const STORAGE_KEY_WALLET_BALANCE  = 'vanivyapar_wallet_balance_v1';
const STORAGE_KEY_WALLET_TXNS     = 'vanivyapar_wallet_txns_v1';

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'My VaniVyapar Store',
  ownerName: '',
  shopCategory: 'Kirana & Grocery',
  gstNumber: '',
  gstEnabled: true,
  gstRate: 5,
  gstTrackItcSeparately: true,
  storeUpiId: '',
  phone: '',
  address: '',
  city: '',
  openingCash: 5000,
  openingBank: 15000,
  offersDelivery: false,
  deliveryRadiusKm: '',
  newsletterSubscribed: false,
  newsletterEmail: '',
  newsletterFrequency: 'weekly',
  onboardingCompleted: false,
  planSelected: false,
  selectedPlan: 'free',
  planBillingCycle: 'monthly',
  secondaryLocale: 'hi-IN',
  theme: 'light',
  locale: 'en-IN'
};

const DEFAULT_BARCODE_BY_ID: Record<string, string> = {
  prod_1: '8906010501129',
  prod_2: '8901719101014',
  prod_3: '8901262010016',
  prod_4: '8901058851229'
};

function enrichCatalogDefaults(products: Product[]): Product[] {
  return analyzeCatalogGst(products).map(p => ({
    ...p,
    name: p.name ? formatProductName(p.name) : p.name,
    barcode: p.barcode || DEFAULT_BARCODE_BY_ID[p.id]
  }));
}

function relativeDayIso(daysAgo: number, hour: number, minute: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

const DEFAULT_CATALOG: Product[] = [
  {
    id: 'prod_1',
    name: 'Balaji Masala Wafers',
    aliases: ['balaji masala', 'masala wafers', 'balaji wafer', 'balaji wafers', 'masala wafer'],
    buyingPrice: 8.0,
    sellingPrice: 10.0,
    stock: 40,
    lowStockThreshold: 5,
    gstRate: 12,
    hsnCode: '2106',
    barcode: '8906010501129',
    unit: 'pkt',
    category: 'Snacks',
    lastUpdated: '2026-11-01T08:00:00.000Z'
  },
  {
    id: 'prod_2',
    name: 'Parle-G Gold Biscuit',
    aliases: ['parle g', 'parle', 'parle biscuit', 'parle-g', 'gold biscuit'],
    buyingPrice: 4.0,
    sellingPrice: 5.0,
    stock: 60,
    lowStockThreshold: 10,
    gstRate: 18,
    hsnCode: '1905',
    barcode: '8901719101014',
    unit: 'pkt',
    category: 'Bakery',
    lastUpdated: '2026-11-01T08:00:00.000Z'
  },
  {
    id: 'prod_3',
    name: 'Amul Taaza Milk 500ml',
    aliases: ['amul milk', 'milk', 'amul taaza', 'taaza milk', 'amul doodh', 'doodh'],
    buyingPrice: 25.0,
    sellingPrice: 28.0,
    stock: 20,
    lowStockThreshold: 5,
    gstRate: 0,
    hsnCode: '0401',
    barcode: '8901262010016',
    unit: 'pkt',
    category: 'Dairy',
    lastUpdated: '2026-11-01T08:00:00.000Z'
  },
  {
    id: 'prod_4',
    name: 'Maggi 2-Minute Noodles',
    aliases: ['maggi', 'noodles', 'maggie', 'maggi noodles'],
    buyingPrice: 11.5,
    sellingPrice: 14.0,
    stock: 35,
    lowStockThreshold: 5,
    gstRate: 12,
    hsnCode: '1902',
    barcode: '8901058851229',
    unit: 'pkt',
    category: 'Instant Food',
    lastUpdated: '2026-11-01T08:00:00.000Z'
  }
];

const DEFAULT_BILLS: Bill[] = [
  {
    id: 'INV-2026-0008',
    createdAt: relativeDayIso(0, 14, 15),
    paymentMode: 'Cash',
    items: [
      { productId: 'prod_2', name: 'Parle-G Gold Biscuit', qty: 1, sellingPrice: 5.0, buyingPriceSnapshot: 4.0, subtotal: 5.0 }
    ],
    totalAmount: 5.0,
    totalCost: 4.0,
    totalProfit: 1.0
  },
  {
    id: 'INV-2026-0007',
    createdAt: relativeDayIso(0, 12, 30),
    paymentMode: 'Cash',
    items: [
      { productId: 'prod_3', name: 'Amul Taaza Milk 500ml', qty: 1, sellingPrice: 28.0, buyingPriceSnapshot: 25.0, subtotal: 28.0 }
    ],
    totalAmount: 28.0,
    totalCost: 25.0,
    totalProfit: 3.0
  },
  {
    id: 'INV-2026-0006',
    createdAt: relativeDayIso(0, 10, 10),
    paymentMode: 'Cash',
    items: [
      { productId: 'prod_1', name: 'Balaji Masala Wafers', qty: 2, sellingPrice: 10.0, buyingPriceSnapshot: 8.0, subtotal: 20.0 }
    ],
    totalAmount: 20.0,
    totalCost: 16.0,
    totalProfit: 4.0
  },
  {
    id: 'INV-2026-0005',
    createdAt: relativeDayIso(3, 9, 30),
    paymentMode: 'Cash',
    items: [
      { productId: 'prod_4', name: 'Maggi 2-Minute Noodles', qty: 1, sellingPrice: 14.0, buyingPriceSnapshot: 11.5, subtotal: 14.0 },
      { productId: 'prod_2', name: 'Parle-G Gold Biscuit', qty: 2, sellingPrice: 5.0, buyingPriceSnapshot: 4.0, subtotal: 10.0 },
      { productId: 'prod_3', name: 'Amul Taaza Milk 500ml', qty: 1, sellingPrice: 28.0, buyingPriceSnapshot: 25.0, subtotal: 28.0 }
    ],
    totalAmount: 52.0,
    totalCost: 44.5,
    totalProfit: 7.5
  },
  {
    id: 'INV-2026-0004',
    createdAt: relativeDayIso(8, 10, 15),
    paymentMode: 'UPI',
    items: [
      { productId: 'prod_3', name: 'Amul Taaza Milk 500ml', qty: 2, sellingPrice: 28.0, buyingPriceSnapshot: 25.0, subtotal: 56.0 },
      { productId: 'prod_1', name: 'Balaji Masala Wafers', qty: 2, sellingPrice: 10.0, buyingPriceSnapshot: 8.0, subtotal: 20.0 }
    ],
    totalAmount: 76.0,
    totalCost: 66.0,
    totalProfit: 10.0
  },
  {
    id: 'INV-2026-0003',
    createdAt: relativeDayIso(15, 19, 10),
    paymentMode: 'Cash',
    items: [
      { productId: 'prod_1', name: 'Balaji Masala Wafers', qty: 3, sellingPrice: 10.0, buyingPriceSnapshot: 8.0, subtotal: 30.0 },
      { productId: 'prod_4', name: 'Maggi 2-Minute Noodles', qty: 1, sellingPrice: 14.0, buyingPriceSnapshot: 11.5, subtotal: 14.0 }
    ],
    totalAmount: 43.0,
    totalCost: 35.5,
    totalProfit: 7.5
  },
  {
    id: 'INV-2026-0002',
    createdAt: relativeDayIso(35, 16, 45),
    paymentMode: 'UPI',
    items: [
      { productId: 'prod_3', name: 'Amul Taaza Milk 500ml', qty: 1, sellingPrice: 28.0, buyingPriceSnapshot: 25.0, subtotal: 28.0 },
      { productId: 'prod_2', name: 'Parle-G Gold Biscuit', qty: 2, sellingPrice: 5.0, buyingPriceSnapshot: 4.0, subtotal: 10.0 }
    ],
    totalAmount: 38.0,
    totalCost: 33.0,
    totalProfit: 5.0
  },
  {
    id: 'INV-2026-0001',
    createdAt: relativeDayIso(45, 11, 20),
    paymentMode: 'Cash',
    items: [
      { productId: 'prod_1', name: 'Balaji Masala Wafers', qty: 2, sellingPrice: 10.0, buyingPriceSnapshot: 8.0, subtotal: 20.0 },
      { productId: 'prod_4', name: 'Maggi 2-Minute Noodles', qty: 1, sellingPrice: 14.0, buyingPriceSnapshot: 11.5, subtotal: 14.0 },
      { productId: 'prod_2', name: 'Parle-G Gold Biscuit', qty: 1, sellingPrice: 5.0, buyingPriceSnapshot: 4.0, subtotal: 5.0 }
    ],
    totalAmount: 39.0,
    totalCost: 31.5,
    totalProfit: 7.5
  }
];

const DEFAULT_CASHBANK: CashBankTransaction[] = [
  {
    id: 'cb_seed_1',
    createdAt: '2026-12-01T10:15:00.000Z',
    account: 'Bank',
    direction: 'in',
    amount: 76.0,
    category: 'Sale',
    description: 'Bill INV-2026-0004 (UPI)',
    paymentMode: 'UPI',
    referenceId: 'INV-2026-0004'
  },
  {
    id: 'cb_seed_2',
    createdAt: '2026-12-02T09:30:00.000Z',
    account: 'Cash',
    direction: 'in',
    amount: 66.0,
    category: 'Sale',
    description: 'Bill INV-2026-0005 (Cash)',
    paymentMode: 'Cash',
    referenceId: 'INV-2026-0005'
  }
];

export const StoreProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => {
    try {
      const s = localStorage.getItem(STORAGE_KEY_AUTH);
      if (s) return JSON.parse(s);
    } catch {}
    return null;
  });

  const [catalog, setCatalog] = useState<Product[]>(() => {
    try {
      const s = localStorage.getItem(STORAGE_KEY_CATALOG);
      if (s) return enrichCatalogDefaults(JSON.parse(s));
    } catch {}
    return DEFAULT_CATALOG;
  });

  const [deletedProductIds, setDeletedProductIds] = useState<string[]>(() => {
    try { const s = localStorage.getItem(STORAGE_KEY_DELETED); if (s) return JSON.parse(s); } catch {}
    return [];
  });

  const [bills, setBills] = useState<Bill[]>(() => {
    try {
      const s = localStorage.getItem(STORAGE_KEY_BILLS);
      if (s) {
        const parsed: Bill[] = JSON.parse(s);
        const threeYearsAgo = Date.now() - 3 * 365 * 24 * 60 * 60 * 1000;
        return parsed.filter(b => new Date(b.createdAt).getTime() >= threeYearsAgo);
      }
    } catch {}
    return DEFAULT_BILLS;
  });

  // Bills within 30 days of reaching 3-year auto-deletion threshold
  const expiringSoonBills = useMemo(() => {
    const nowMs = Date.now();
    const threeYearsMs = 3 * 365 * 24 * 60 * 60 * 1000;
    const warningThresholdMs = threeYearsMs - 30 * 24 * 60 * 60 * 1000;
    return bills.filter(b => {
      const ageMs = nowMs - new Date(b.createdAt).getTime();
      return ageMs >= warningThresholdMs && ageMs < threeYearsMs;
    });
  }, [bills]);

  const [settings, setSettings] = useState<StoreSettings>(() => {
    try {
      const s = localStorage.getItem(STORAGE_KEY_SETTINGS);
      if (s) return { ...DEFAULT_SETTINGS, ...JSON.parse(s) };
      const legacy = localStorage.getItem('vanivyapar_settings_v1');
      if (legacy) return { ...DEFAULT_SETTINGS, ...JSON.parse(legacy) };
    } catch {}
    return DEFAULT_SETTINGS;
  });

  const [udhaarKhata, setUdhaarKhata] = useState<UdhaarEntry[]>(() => {
    try {
      const s = localStorage.getItem(STORAGE_KEY_UDHAAR);
      if (s) {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed)) {
          return parsed.map((e: any) => ({
            ...e,
            creditLimit: e.creditLimit ?? null,
            createdAt: e.createdAt || e.lastUpdated || new Date().toISOString(),
            lastBilledAt: e.lastBilledAt || (Array.isArray(e.bills) && e.bills.length > 0 ? e.bills[e.bills.length - 1]?.createdAt : undefined) || e.createdAt || e.lastUpdated,
            settlementDurationsDays: Array.isArray(e.settlementDurationsDays) ? e.settlementDurationsDays : [],
            bills: Array.isArray(e.bills) ? e.bills : [],
            settlements: Array.isArray(e.settlements) ? e.settlements : []
          }));
        }
      }
    } catch {}
    return [];
  });

  const [vendorKhata, setVendorKhata] = useState<VendorEntry[]>(() => {
    try { const s = localStorage.getItem(STORAGE_KEY_VENDORS); if (s) return JSON.parse(s); } catch {}
    return [];
  });

  const [cashBankTransactions, setCashBankTransactions] = useState<CashBankTransaction[]>(() => {
    try { const s = localStorage.getItem(STORAGE_KEY_CASHBANK); if (s) return JSON.parse(s); } catch {}
    return DEFAULT_CASHBANK;
  });

  const [stockLeakage, setStockLeakage] = useState<StockLeakageRecord[]>(() => {
    try { const s = localStorage.getItem(STORAGE_KEY_LEAKAGE); if (s) return JSON.parse(s); } catch {}
    return [];
  });

  const [stockPurchases, setStockPurchases] = useState<StockPurchaseRecord[]>(() => {
    try { const s = localStorage.getItem(STORAGE_KEY_STOCK_PURCHASES); if (s) return JSON.parse(s); } catch {}
    return [];
  });

  const [walletBalance, setWalletBalance] = useState<number>(() => {
    try {
      const s = localStorage.getItem(STORAGE_KEY_WALLET_BALANCE);
      if (s !== null) {
        const num = Number(s);
        if (!isNaN(num) && num >= 0) return num;
      }
    } catch {}
    return 0;
  });

  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>(() => {
    try {
      const s = localStorage.getItem(STORAGE_KEY_WALLET_TXNS);
      if (s) return JSON.parse(s);
    } catch {}
    return [];
  });

  const [isSettingsOpen, setSettingsOpen] = useState(false);
  const [isPackagesOpen, setPackagesOpen] = useState(false);
  const [isShopCardOpen, setShopCardOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced');
  const [syncErrorMessage, setSyncErrorMessage] = useState<string | null>(null);
  const [activeBillItems, setActiveBillItems] = useState<BillItem[]>([]);
  const [lastCompletedBill, setLastCompletedBill] = useState<Bill | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Live ref prevents stale closure overwrites on periodic sync or post-mutation sync!
  const stateRef = useRef({
    catalog,
    bills,
    deletedProductIds,
    udhaarKhata,
    vendorKhata,
    cashBankTransactions,
    stockLeakage,
    stockPurchases,
    walletBalance,
    walletTransactions,
    settings
  });
  stateRef.current = {
    catalog,
    bills,
    deletedProductIds,
    udhaarKhata,
    vendorKhata,
    cashBankTransactions,
    stockLeakage,
    stockPurchases,
    walletBalance,
    walletTransactions,
    settings
  };

  const mutationVersionRef = useRef(0);

  const language: Language = settings.locale.startsWith('hi') ? 'hi' : 'en';
  const locale = settings.locale;

  const t = useCallback((key: TranslationKey) => translate(settings.locale, key), [settings.locale]);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [settings.theme]);

  useEffect(() => {
    applyCategoryPalette(settings.shopCategory);
  }, [settings.shopCategory]);

  // Persist to localStorage
  useEffect(() => {
    try {
      if (authUser) localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(authUser));
      else localStorage.removeItem(STORAGE_KEY_AUTH);
    } catch {}
  }, [authUser]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY_CATALOG, JSON.stringify(catalog)); } catch {} }, [catalog]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY_DELETED, JSON.stringify(deletedProductIds)); } catch {} }, [deletedProductIds]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY_BILLS, JSON.stringify(bills)); } catch {} }, [bills]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings)); } catch {} }, [settings]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY_UDHAAR, JSON.stringify(udhaarKhata)); } catch {} }, [udhaarKhata]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY_VENDORS, JSON.stringify(vendorKhata)); } catch {} }, [vendorKhata]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY_CASHBANK, JSON.stringify(cashBankTransactions)); } catch {} }, [cashBankTransactions]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY_LEAKAGE, JSON.stringify(stockLeakage)); } catch {} }, [stockLeakage]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY_STOCK_PURCHASES, JSON.stringify(stockPurchases)); } catch {} }, [stockPurchases]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY_WALLET_BALANCE, String(walletBalance)); } catch {} }, [walletBalance]);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY_WALLET_TXNS, JSON.stringify(walletTransactions)); } catch {} }, [walletTransactions]);

  // ----- Toasts -----
  const addToast = useCallback((message: string, type: 'success' | 'info' | 'warning' | 'error' = 'info', title?: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    setToasts(prev => [...prev, { id, message, type, title, duration: 3500 }]);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // ----- Cloud Sync (reads fresh stateRef, aborts overwrite if newer mutation occurred mid-flight) -----
  const syncPayloadNow = useCallback(async (explicitPayload?: Partial<typeof stateRef.current>) => {
    const startVersion = mutationVersionRef.current;
    const payload = { ...stateRef.current, ...explicitPayload };
    setSyncStatus('syncing');
    setSyncErrorMessage(null);
    try {
      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(`Sync server responded with ${res.status}`);
      const data = await res.json();

      // Only apply server merge if no newer local mutation happened during the fetch
      if (mutationVersionRef.current === startVersion) {
        if (Array.isArray(data.catalog)) setCatalog(enrichCatalogDefaults(data.catalog));
        if (Array.isArray(data.bills)) setBills(data.bills);
        if (Array.isArray(data.deletedProductIds)) setDeletedProductIds(data.deletedProductIds);
        if (Array.isArray(data.udhaarKhata)) setUdhaarKhata(data.udhaarKhata);
        if (Array.isArray(data.vendorKhata)) setVendorKhata(data.vendorKhata);
        if (Array.isArray(data.cashBankTransactions)) setCashBankTransactions(data.cashBankTransactions);
        if (Array.isArray(data.stockLeakage)) setStockLeakage(data.stockLeakage);
        if (Array.isArray(data.stockPurchases)) setStockPurchases(data.stockPurchases);
        if (typeof data.walletBalance === 'number') setWalletBalance(data.walletBalance);
        if (Array.isArray(data.walletTransactions)) setWalletTransactions(data.walletTransactions);
      }
      setSyncStatus('synced');
    } catch (err: any) {
      setSyncStatus('offline');
      setSyncErrorMessage(err.message || 'Offline mode active');
    }
  }, []);

  const triggerManualSync = useCallback(async () => {
    await syncPayloadNow();
  }, [syncPayloadNow]);

  useEffect(() => {
    syncPayloadNow();
    const interval = setInterval(() => syncPayloadNow(), 20000);
    return () => clearInterval(interval);
  }, [syncPayloadNow]);

  // Helper to push state to backend right after React flushes
  const scheduleSyncAfterMutation = useCallback(() => {
    mutationVersionRef.current += 1;
    setTimeout(() => {
      syncPayloadNow();
    }, 120);
  }, [syncPayloadNow]);

  // ----- Auth, Plan & Onboarding -----
  const signIn = useCallback((phoneOrEmail: string, name?: string) => {
    const isEmail = phoneOrEmail.includes('@');
    const user: AuthUser = {
      id: `user_${Date.now()}`,
      name: name?.trim() || settings.ownerName || 'Merchant',
      phone: isEmail ? settings.phone : phoneOrEmail,
      email: isEmail ? phoneOrEmail : undefined,
      createdAt: new Date().toISOString()
    };
    setAuthUser(user);
    if (!isEmail && phoneOrEmail && !settings.phone) {
      setSettings(prev => ({ ...prev, phone: phoneOrEmail }));
    }
    addToast(`Welcome back${user.name ? `, ${user.name}` : ''}!`, 'success', 'Signed In');
  }, [settings.ownerName, settings.phone, addToast]);

  const signUp = useCallback((name: string, phone: string, email?: string) => {
    const user: AuthUser = {
      id: `user_${Date.now()}`,
      name: name.trim(),
      phone: phone.trim(),
      email: email?.trim() || undefined,
      createdAt: new Date().toISOString()
    };
    setAuthUser(user);
    setSettings(prev => ({
      ...prev,
      ownerName: name.trim(),
      phone: phone.trim(),
      planSelected: false,
      onboardingCompleted: false
    }));
    addToast(`Account created for ${name}! Choose a plan to begin.`, 'success', 'Welcome to VaniVyapar');
  }, [addToast]);

  const signOut = useCallback(() => {
    setAuthUser(null);
    setSettingsOpen(false);
    setPackagesOpen(false);
    addToast('Signed out safely. Your shop data remains saved.', 'info');
  }, [addToast]);

  const selectPlan = useCallback((plan: PlanId, cycle: 'monthly' | 'yearly') => {
    setSettings(prev => ({
      ...prev,
      selectedPlan: plan,
      planBillingCycle: cycle,
      planSelected: true
    }));
    setPackagesOpen(false);
    const label = plan === 'free' ? 'Starter Free' : plan === 'pro' ? 'Vyapar Pro' : 'Dukaan Max';
    addToast(`${label} plan activated!`, 'success', 'Plan Updated');
    scheduleSyncAfterMutation();
  }, [addToast, scheduleSyncAfterMutation]);

  const completeOnboarding = useCallback((profile: Partial<StoreSettings>) => {
    setSettings(prev => ({
      ...prev,
      ...profile,
      onboardingCompleted: true
    }));
    addToast(`${profile.storeName || 'Your shop'} is ready!`, 'success', 'Shop Profile Saved');
    scheduleSyncAfterMutation();
  }, [addToast, scheduleSyncAfterMutation]);

  // ----- Settings & Language -----
  const updateSettings = useCallback((s: Partial<StoreSettings>) => {
    setSettings(prev => ({ ...prev, ...s }));
    scheduleSyncAfterMutation();
  }, [scheduleSyncAfterMutation]);

  const setLocale = useCallback((l: Locale) => {
    setSettings(prev => ({
      ...prev,
      locale: l,
      secondaryLocale: l !== 'en-IN' ? l : prev.secondaryLocale
    }));
    try { localStorage.setItem(STORAGE_KEY_LANG, l); } catch {}
  }, []);

  const setSecondaryLocale = useCallback((l: Locale) => {
    setSettings(prev => ({
      ...prev,
      secondaryLocale: l === 'en-IN' ? 'hi-IN' : l,
      locale: l
    }));
    try { localStorage.setItem(STORAGE_KEY_LANG, l); } catch {}
  }, []);

  const toggleLanguage = useCallback(() => {
    setSettings(prev => ({
      ...prev,
      locale: prev.locale === 'en-IN' ? (prev.secondaryLocale || 'hi-IN') : 'en-IN'
    }));
  }, []);

  const toggleTheme = useCallback(() => {
    setSettings(prev => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light'
    }));
  }, []);

  // ----- CASH & BANK HELPER -----
  const appendCashBankTx = useCallback((input: CashBankInput & { referenceId?: string }) => {
    const newTx: CashBankTransaction = {
      id: `cb_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
      account: input.account,
      direction: input.direction,
      amount: Math.round(input.amount * 100) / 100,
      category: input.category,
      description: input.description,
      partyName: input.partyName,
      paymentMode: input.paymentMode,
      referenceId: input.referenceId
    };
    setCashBankTransactions(prev => [newTx, ...prev]);
    return newTx;
  }, []);

  const recordCashBankEntry = useCallback((input: CashBankInput) => {
    appendCashBankTx(input);
    addToast(
      `${input.direction === 'in' ? '+' : '-'}${formatINR(input.amount)} recorded in ${input.account}`,
      'success'
    );
    scheduleSyncAfterMutation();
  }, [appendCashBankTx, addToast, scheduleSyncAfterMutation]);

  const recordContraTransfer = useCallback((fromAccount: CashBankAccount, amount: number, note?: string) => {
    if (amount <= 0) return;
    const toAccount: CashBankAccount = fromAccount === 'Cash' ? 'Bank' : 'Cash';
    const now = new Date().toISOString();
    const refId = `contra_${Date.now()}`;
    const desc = note?.trim() || (fromAccount === 'Cash' ? 'Cash deposited to Bank' : 'Cash withdrawn from Bank');

    const outTx: CashBankTransaction = {
      id: `cb_${Date.now()}_out`,
      createdAt: now,
      account: fromAccount,
      direction: 'out',
      amount: Math.round(amount * 100) / 100,
      category: 'Contra Transfer',
      description: `${desc} (to ${toAccount})`,
      paymentMode: fromAccount === 'Cash' ? 'Cash' : 'Bank Transfer',
      referenceId: refId
    };
    const inTx: CashBankTransaction = {
      id: `cb_${Date.now()}_in`,
      createdAt: now,
      account: toAccount,
      direction: 'in',
      amount: Math.round(amount * 100) / 100,
      category: 'Contra Transfer',
      description: `${desc} (from ${fromAccount})`,
      paymentMode: toAccount === 'Cash' ? 'Cash' : 'Bank Transfer',
      referenceId: refId
    };

    setCashBankTransactions(prev => [inTx, outTx, ...prev]);
    addToast(`Transferred ${formatINR(amount)} from ${fromAccount} to ${toAccount}`, 'success', 'Transfer Recorded');
    scheduleSyncAfterMutation();
  }, [addToast, scheduleSyncAfterMutation]);

  const cashInHand = useMemo(() => {
    const delta = cashBankTransactions
      .filter(t => t.account === 'Cash')
      .reduce((acc, t) => acc + (t.direction === 'in' ? t.amount : -t.amount), 0);
    return Math.round(((settings.openingCash || 0) + delta) * 100) / 100;
  }, [cashBankTransactions, settings.openingCash]);

  const bankBalance = useMemo(() => {
    const delta = cashBankTransactions
      .filter(t => t.account === 'Bank')
      .reduce((acc, t) => acc + (t.direction === 'in' ? t.amount : -t.amount), 0);
    return Math.round(((settings.openingBank || 0) + delta) * 100) / 100;
  }, [cashBankTransactions, settings.openingBank]);

  // ----- CATALOG OPERATIONS -----
  const createOrUpdateProduct = useCallback((
    product: Partial<Product>,
    options?: { gstInclusiveBuy?: boolean }
  ): Product => {
    let resultProduct!: Product;
    const now = new Date().toISOString();
    const trackItcSeparately = stateRef.current.settings.gstTrackItcSeparately !== false;

    setCatalog(prev => {
      const existingIdx = prev.findIndex(
        p => p.id === product.id || (product.name && p.name.toLowerCase() === product.name.toLowerCase())
      );
      if (existingIdx >= 0) {
        const existing = prev[existingIdx];
        const nextName = formatProductName(product.name || existing.name);
        const suggestedGst = suggestGstForProduct(nextName, product.category || existing.category);
        const updated = {
          ...existing,
          ...product,
          name: nextName,
          gstRate: typeof product.gstRate === 'number'
            ? product.gstRate
            : typeof existing.gstRate === 'number'
            ? existing.gstRate
            : suggestedGst.gstRate,
          hsnCode: product.hsnCode || existing.hsnCode || suggestedGst.hsnCode,
          lastUpdated: now
        };
        const next = [...prev];
        next[existingIdx] = updated;
        resultProduct = updated;
        return next;
      } else {
        const autoAliases = product.name ? generateAutoAliases(product.name) : [];
        const mergedAliases = Array.from(new Set([...(product.aliases || []), ...autoAliases]));
        const suggestedGst = suggestGstForProduct(product.name || 'New Item', product.category);
        const finalGstRate = typeof product.gstRate === 'number' ? product.gstRate : suggestedGst.gstRate;
        const qty = Math.max(0, Number(product.stock) || 0);
        const rawUnitBuy = Math.max(0, Number(product.buyingPrice) || 0);

        let finalUnitBuy = rawUnitBuy;
        let baseTotal = Math.round(rawUnitBuy * qty * 100) / 100;
        let gstTotal = 0;
        let totalPaid = baseTotal;

        if (rawUnitBuy > 0 && qty > 0 && finalGstRate > 0) {
          if (options?.gstInclusiveBuy) {
            totalPaid = Math.round(rawUnitBuy * qty * 100) / 100;
            baseTotal = Math.round((totalPaid / (1 + finalGstRate / 100)) * 100) / 100;
            gstTotal = Math.round((totalPaid - baseTotal) * 100) / 100;
          } else {
            baseTotal = Math.round(rawUnitBuy * qty * 100) / 100;
            gstTotal = Math.round((baseTotal * (finalGstRate / 100)) * 100) / 100;
            totalPaid = Math.round((baseTotal + gstTotal) * 100) / 100;
          }
          // If ITC is tracked in GST Paid vs GST Collected, Avg Buy stays ex-GST; otherwise add GST into Avg Buy
          finalUnitBuy = trackItcSeparately
            ? Math.round((baseTotal / qty) * 100) / 100
            : Math.round((totalPaid / qty) * 100) / 100;
        }

        const newId = product.id || `prod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        const formattedName = formatProductName(product.name || 'New Item');
        const newItem: Product = {
          id: newId,
          name: formattedName,
          aliases: mergedAliases,
          buyingPrice: finalUnitBuy,
          sellingPrice: Number(product.sellingPrice) || 0,
          stock: qty,
          lowStockThreshold: product.lowStockThreshold ?? 5,
          gstRate: finalGstRate,
          hsnCode: product.hsnCode || suggestedGst.hsnCode,
          barcode: product.barcode?.trim() || undefined,
          category: product.category || 'General',
          unit: product.unit || 'pcs',
          lastUpdated: now
        };

        if (gstTotal > 0 && trackItcSeparately) {
          const purchaseEntry: StockPurchaseRecord = {
            id: `sp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            createdAt: now,
            productId: newId,
            productName: newItem.name,
            qty,
            baseCost: baseTotal,
            gstRate: finalGstRate,
            gstAmount: gstTotal,
            totalPaid,
            supplyType: 'intra',
            includedInAvgBuyPrice: false,
            source: 'manual'
          };
          setStockPurchases(sp => [purchaseEntry, ...sp]);
        }

        resultProduct = newItem;
        return [newItem, ...prev];
      }
    });
    scheduleSyncAfterMutation();
    return resultProduct;
  }, [scheduleSyncAfterMutation]);

  const deleteProduct = useCallback((productId: string) => {
    setCatalog(prev => prev.filter(p => p.id !== productId));
    setDeletedProductIds(prev => (prev.includes(productId) ? prev : [...prev, productId]));
    setActiveBillItems(prev => prev.filter(i => i.productId !== productId));
    fetch(`/api/catalog/${productId}`, { method: 'DELETE' }).catch(() => {});
    addToast('Item removed from stock catalog', 'info');
    scheduleSyncAfterMutation();
  }, [addToast, scheduleSyncAfterMutation]);

  const bulkUpdateCatalog = useCallback((items: Product[]) => {
    const now = new Date().toISOString();
    const keptIds = new Set(items.map(i => i.id));
    setCatalog(prev => {
      const removedIds = prev.filter(p => !keptIds.has(p.id)).map(p => p.id);
      if (removedIds.length > 0) {
        setDeletedProductIds(d => Array.from(new Set([...d, ...removedIds])));
        removedIds.forEach(id => fetch(`/api/catalog/${id}`, { method: 'DELETE' }).catch(() => {}));
      }
      return analyzeCatalogGst(items.map(i => ({ ...i, name: formatProductName(i.name), lastUpdated: now })));
    });
    addToast('Stock catalog changes saved!', 'success');
    scheduleSyncAfterMutation();
  }, [addToast, scheduleSyncAfterMutation]);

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
    scheduleSyncAfterMutation();
  }, [scheduleSyncAfterMutation]);

  const adjustStockStepper = useCallback((productId: string, delta: number) => {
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
    scheduleSyncAfterMutation();
  }, [scheduleSyncAfterMutation]);

  const applyRestock = useCallback((
    productName: string,
    qty: number,
    totalCost?: number,
    options?: RestockOptions
  ): RestockResult => {
    let result!: RestockResult;
    const now = new Date().toISOString();
    const trackItcSeparately = stateRef.current.settings.gstTrackItcSeparately !== false;

    setCatalog(prev => {
      const match = findBestProductMatch(productName, prev);
      if (match) {
        const item = match.product;
        const suggested = suggestGstForProduct(item.name, item.category);
        const itemGstRate = options?.gstRateOverride ?? item.gstRate ?? suggested.gstRate;
        const oldStock = item.stock;
        const oldBuyPrice = item.buyingPrice;
        const newStock = oldStock + qty;
        let newAvgBuyPrice = oldBuyPrice;
        let batchCostPerUnit: number | undefined;
        let gstAmt = 0;

        if (totalCost !== undefined && qty > 0) {
          let baseCost = totalCost;
          let totalPaid = totalCost;
          if (itemGstRate > 0) {
            if (options?.gstInclusiveCost) {
              baseCost = Math.round((totalCost / (1 + itemGstRate / 100)) * 100) / 100;
              gstAmt = Math.round((totalCost - baseCost) * 100) / 100;
              totalPaid = Math.round(totalCost * 100) / 100;
            } else {
              baseCost = Math.round(totalCost * 100) / 100;
              gstAmt = Math.round((baseCost * (itemGstRate / 100)) * 100) / 100;
              totalPaid = Math.round((baseCost + gstAmt) * 100) / 100;
            }
          }

          // Because ITC tracks GST Paid vs GST Collected separately, do NOT add Input GST to Avg Buy Price when ITC tracking is active.
          const costForAvg = trackItcSeparately ? baseCost : totalPaid;
          batchCostPerUnit = costForAvg / qty;
          newAvgBuyPrice = ((oldStock * oldBuyPrice) + costForAvg) / newStock;

          if (!options?.skipInputGstRecord && gstAmt > 0) {
            const purchaseEntry: StockPurchaseRecord = {
              id: `sp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
              createdAt: now,
              productId: item.id,
              productName: item.name,
              qty,
              baseCost,
              gstRate: itemGstRate,
              gstAmount: gstAmt,
              totalPaid,
              supplyType: options?.supplyType || 'intra',
              includedInAvgBuyPrice: !trackItcSeparately,
              source: options?.source || 'restock'
            };
            setStockPurchases(sp => [purchaseEntry, ...sp]);
          }
        }

        const gstNote = gstAmt > 0
          ? trackItcSeparately
            ? ` | GST Paid ${formatINR(gstAmt)} (${itemGstRate}%) logged to ITC (excluded from Avg Buy Price).`
            : ` | Incl. ${formatINR(gstAmt)} (${itemGstRate}%) GST in Avg Buy Price.`
          : '';
        const bannerMessage = totalCost !== undefined
          ? `Updated ${item.name}: Stock +${qty} (Now ${newStock}) | Batch Cost: ${formatINR(batchCostPerUnit || 0)}/unit | New Avg Buying Price: ${formatINR(newAvgBuyPrice)}/unit${gstNote}`
          : `Updated ${item.name}: Stock +${qty} (Now ${newStock}) | Buying Price maintained at ${formatINR(oldBuyPrice)}.`;
        result = {
          productName: item.name,
          oldStock,
          addedStock: qty,
          newStock,
          batchCostPerUnit,
          oldBuyingPrice: oldBuyPrice,
          newAvgBuyingPrice: newAvgBuyPrice,
          bannerMessage,
          isNewItem: false
        };
        return prev.map(p =>
          p.id === item.id
            ? {
                ...p,
                stock: newStock,
                buyingPrice: Math.round(newAvgBuyPrice * 100) / 100,
                gstRate: itemGstRate,
                hsnCode: p.hsnCode || suggested.hsnCode,
                lastUpdated: now
              }
            : p
        );
      } else {
        const suggested = suggestGstForProduct(productName);
        const itemGstRate = options?.gstRateOverride ?? suggested.gstRate;
        let baseCost = totalCost ?? 0;
        let gstAmt = 0;
        let totalPaid = baseCost;
        if (totalCost !== undefined && qty > 0 && itemGstRate > 0) {
          if (options?.gstInclusiveCost) {
            baseCost = Math.round((totalCost / (1 + itemGstRate / 100)) * 100) / 100;
            gstAmt = Math.round((totalCost - baseCost) * 100) / 100;
            totalPaid = Math.round(totalCost * 100) / 100;
          } else {
            baseCost = Math.round(totalCost * 100) / 100;
            gstAmt = Math.round((baseCost * (itemGstRate / 100)) * 100) / 100;
            totalPaid = Math.round((baseCost + gstAmt) * 100) / 100;
          }
        }
        const costForAvg = trackItcSeparately ? baseCost : totalPaid;
        const unitBuyPrice = qty > 0 && totalCost !== undefined ? costForAvg / qty : 0;
        const suggestedSellPrice = Math.round((unitBuyPrice * 1.25) || (unitBuyPrice + 2));
        const autoAliases = generateAutoAliases(productName);
        const formattedName = formatProductName(productName);
        const newId = `prod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        const newItem: Product = {
          id: newId,
          name: formattedName,
          aliases: autoAliases,
          buyingPrice: Math.round(unitBuyPrice * 100) / 100,
          sellingPrice: suggestedSellPrice > 0 ? suggestedSellPrice : Math.round(unitBuyPrice + 2),
          stock: qty,
          lowStockThreshold: 5,
          gstRate: itemGstRate,
          hsnCode: suggested.hsnCode,
          unit: 'pcs',
          category: 'General',
          lastUpdated: now
        };

        if (totalCost !== undefined && qty > 0 && gstAmt > 0 && !options?.skipInputGstRecord) {
          const purchaseEntry: StockPurchaseRecord = {
            id: `sp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            createdAt: now,
            productId: newId,
            productName,
            qty,
            baseCost,
            gstRate: itemGstRate,
            gstAmount: gstAmt,
            totalPaid,
            supplyType: options?.supplyType || 'intra',
            includedInAvgBuyPrice: !trackItcSeparately,
            source: options?.source || 'restock'
          };
          setStockPurchases(sp => [purchaseEntry, ...sp]);
        }

        const bannerMessage = totalCost !== undefined
          ? `Created & Restocked ${productName}: Stock +${qty} | Batch Cost: ${formatINR(unitBuyPrice)}/unit | GST ${itemGstRate}% | Suggested Selling: ${formatINR(newItem.sellingPrice)}.`
          : `Created & Restocked ${productName}: Stock ${qty} units (GST ${itemGstRate}%).`;
        result = {
          productName,
          oldStock: 0,
          addedStock: qty,
          newStock: qty,
          batchCostPerUnit: unitBuyPrice,
          oldBuyingPrice: 0,
          newAvgBuyingPrice: unitBuyPrice,
          bannerMessage,
          isNewItem: true
        };
        return [newItem, ...prev];
      }
    });
    scheduleSyncAfterMutation();
    return result;
  }, [scheduleSyncAfterMutation]);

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
      recordUnbilledStockReductionInner(item.id, item.name, deduction, item.sellingPrice);
      const actionText = isDamage ? `Damaged ${deduction} units logged for` : `Removed ${deduction} units of`;
      result = { success: true, message: `${actionText} ${item.name}. New stock: ${newStock}.` };
      return prev.map(p => p.id === item.id ? { ...p, stock: newStock, lastUpdated: new Date().toISOString() } : p);
    });
    scheduleSyncAfterMutation();
    return result;
  }, [scheduleSyncAfterMutation]);

  // ----- ACTIVE BILL OPERATIONS -----
  const addItemToBill = useCallback((product: Product, qty: number = 1): { success: boolean; message?: string } => {
    const cleanQty = Math.round(qty * 1000) / 1000;
    const alreadyOnBill = activeBillItems.find(i => i.productId === product.id)?.qty ?? 0;
    const totalRequested = Math.round((alreadyOnBill + cleanQty) * 1000) / 1000;
    if (product.stock >= 0 && totalRequested > product.stock) {
      return {
        success: false,
        message: `Only ${product.stock} unit${product.stock === 1 ? '' : 's'} of ${product.name} in stock (${alreadyOnBill} already on bill).`
      };
    }
    const itemGstRate = product.gstRate ?? suggestGstForProduct(product.name, product.category).gstRate;
    setActiveBillItems(prev => {
      const existingIdx = prev.findIndex(item => item.productId === product.id);
      if (existingIdx >= 0) {
        const item = prev[existingIdx];
        const nextQty = Math.round((item.qty + cleanQty) * 1000) / 1000;
        const nextSub = Math.round(nextQty * item.sellingPrice * 100) / 100;
        const updated = {
          ...item,
          qty: nextQty,
          subtotal: nextSub,
          gstRate: itemGstRate,
          gstAmount: Math.round(nextSub * (itemGstRate / 100) * 100) / 100
        };
        const next = [...prev];
        next[existingIdx] = updated;
        return next;
      } else {
        const sub = Math.round(cleanQty * product.sellingPrice * 100) / 100;
        return [...prev, {
          productId: product.id,
          name: product.name,
          qty: cleanQty,
          unit: product.unit,
          sellingPrice: product.sellingPrice,
          buyingPriceSnapshot: product.buyingPrice,
          subtotal: sub,
          gstRate: itemGstRate,
          gstAmount: Math.round(sub * (itemGstRate / 100) * 100) / 100
        }];
      }
    });
    return { success: true };
  }, [activeBillItems]);

  const addCustomItemToBill = useCallback((
    name: string,
    price: number,
    qty: number = 1,
    gstRate?: number,
    unit?: string,
    barcode?: string
  ): Product => {
    const cleanQty = Math.round(qty * 1000) / 1000;
    const formattedName = formatProductName(name);
    const autoAliases = generateAutoAliases(formattedName);
    const suggested = suggestGstForProduct(formattedName);
    const resolvedGstRate = typeof gstRate === 'number' ? gstRate : suggested.gstRate;
    const newProduct: Product = {
      id: `prod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: formattedName,
      aliases: autoAliases,
      buyingPrice: 0,
      sellingPrice: price,
      stock: Math.max(10, Math.ceil(cleanQty)),
      lowStockThreshold: 5,
      gstRate: resolvedGstRate,
      hsnCode: suggested.hsnCode,
      barcode: barcode?.trim() || undefined,
      unit: unit || 'pcs',
      category: 'General',
      lastUpdated: new Date().toISOString()
    };
    const sub = Math.round(cleanQty * price * 100) / 100;
    setCatalog(prev => [newProduct, ...prev]);
    setActiveBillItems(prev => [...prev, {
      productId: newProduct.id,
      name: newProduct.name,
      qty: cleanQty,
      unit: newProduct.unit,
      sellingPrice: price,
      buyingPriceSnapshot: 0,
      subtotal: sub,
      gstRate: resolvedGstRate,
      gstAmount: Math.round(sub * (resolvedGstRate / 100) * 100) / 100
    }]);
    scheduleSyncAfterMutation();
    return newProduct;
  }, [scheduleSyncAfterMutation]);

  const updateBillItemQty = useCallback((productId: string, qty: number): { success: boolean; message?: string } => {
    const cleanQty = Math.round(qty * 1000) / 1000;
    if (cleanQty <= 0) {
      setActiveBillItems(prev => prev.filter(i => i.productId !== productId));
      return { success: true };
    }
    const product = catalog.find(p => p.id === productId);
    if (product && product.stock >= 0 && cleanQty > product.stock) {
      return {
        success: false,
        message: `Only ${product.stock} unit${product.stock === 1 ? '' : 's'} of ${product.name} available in stock.`
      };
    }
    setActiveBillItems(prev => prev.map(item => item.productId === productId
      ? { ...item, qty: cleanQty, subtotal: Math.round(cleanQty * item.sellingPrice * 100) / 100 }
      : item
    ));
    return { success: true };
  }, [catalog]);

  const removeBillItem = useCallback((productId: string) => {
    setActiveBillItems(prev => prev.filter(i => i.productId !== productId));
  }, []);

  const clearActiveBill = useCallback(() => setActiveBillItems([]), []);

  // Enrich active bill items dynamically with each catalog product's GST %
  const activeBillItemsWithGst = useMemo(() => {
    return activeBillItems.map(item => {
      const prod = catalog.find(p => p.id === item.productId);
      const gstRate = prod?.gstRate ?? item.gstRate ?? suggestGstForProduct(item.name, prod?.category).gstRate;
      const gstAmount = Math.round(item.subtotal * (gstRate / 100) * 100) / 100;
      return { ...item, gstRate, gstAmount };
    });
  }, [activeBillItems, catalog]);

  const billSubtotal = Math.round(activeBillItemsWithGst.reduce((acc, item) => acc + item.subtotal, 0) * 100) / 100;
  const billGstAmount = Math.round(activeBillItemsWithGst.reduce((acc, item) => acc + (item.gstAmount || 0), 0) * 100) / 100;
  const grandTotal = Math.round((billSubtotal + billGstAmount) * 100) / 100;
  const totalCostSnapshot = activeBillItemsWithGst.reduce((acc, item) => acc + (item.qty * item.buyingPriceSnapshot), 0);

  // ----- CHECKOUT (Synchronous computation + Immediate atomic backend persistence) -----
  const checkoutBill = useCallback((
    paymentMode: BillPaymentMode = 'Cash',
    customerName?: string,
    customerPhone?: string,
    options?: BillCheckoutOptions
  ): Bill | null => {
    if (activeBillItemsWithGst.length === 0) return null;
    mutationVersionRef.current += 1;

    const year = new Date().getFullYear();
    const count = stateRef.current.bills.length + 1;
    const billId = `INV-${year}-${String(count).padStart(4, '0')}`;
    const now = new Date().toISOString();
    const subtotalAmt = activeBillItemsWithGst.reduce((acc, item) => acc + item.subtotal, 0);
    const gstAmt = Math.round(activeBillItemsWithGst.reduce((acc, item) => acc + (item.gstAmount || 0), 0) * 100) / 100;
    const effectiveRate = subtotalAmt > 0 ? Math.round(((gstAmt / subtotalAmt) * 100) * 100) / 100 : 0;
    const totalAmt = subtotalAmt + gstAmt;
    const totalCost = activeBillItemsWithGst.reduce((acc, item) => acc + (item.qty * item.buyingPriceSnapshot), 0);
    const totalProfit = subtotalAmt - totalCost;

    const newBill: Bill = {
      id: billId,
      createdAt: now,
      paymentMode,
      items: [...activeBillItemsWithGst],
      subtotalAmount: Math.round(subtotalAmt * 100) / 100,
      gstAmount: gstAmt,
      gstRateApplied: effectiveRate,
      supplyType: options?.supplyType || 'intra',
      totalAmount: Math.round(totalAmt * 100) / 100,
      totalCost: Math.round(totalCost * 100) / 100,
      totalProfit: Math.round(totalProfit * 100) / 100,
      customerPhone: customerPhone || undefined,
      customerName: customerName || undefined,
      isDelivery: options?.isDelivery || false,
      deliveryAddress: options?.deliveryAddress || undefined,
      udhaarSettled: false
    };

    // 1. Compute updated stock catalog immediately
    const nextCatalog = stateRef.current.catalog.map(p => {
      const matchingLines = activeBillItemsWithGst.filter(l => l.productId === p.id);
      if (matchingLines.length === 0) return p;
      const deductedQty = matchingLines.reduce((acc, l) => acc + l.qty, 0);
      return {
        ...p,
        stock: Math.max(0, Math.round((p.stock - deductedQty) * 1000) / 1000),
        lastUpdated: now
      };
    });

    // 2. Compute updated leakage
    const nextLeakage = [...stateRef.current.stockLeakage];
    activeBillItemsWithGst.forEach(line => {
      const idx = nextLeakage.findIndex(r => r.productId === line.productId);
      if (idx >= 0) {
        nextLeakage[idx] = {
          ...nextLeakage[idx],
          billedOutflowValue: nextLeakage[idx].billedOutflowValue + line.subtotal
        };
      } else {
        nextLeakage.push({
          productId: line.productId,
          productName: line.name,
          billedOutflowValue: line.subtotal,
          unbildedReductionValue: 0
        });
      }
    });

    // 3. Compute updated Udhaar or Cash/Bank
    let nextUdhaar = [...stateRef.current.udhaarKhata];
    let nextCashBank = [...stateRef.current.cashBankTransactions];

    if (paymentMode === 'Udhaar' && customerName) {
      const idx = nextUdhaar.findIndex(e => e.customerName.toLowerCase() === customerName.toLowerCase());
      if (idx >= 0) {
        const entry = nextUdhaar[idx];
        nextUdhaar[idx] = {
          ...entry,
          phone: customerPhone || entry.phone,
          bills: [...entry.bills, newBill],
          totalOutstanding: Math.round((entry.totalOutstanding + newBill.totalAmount) * 100) / 100,
          lastBilledAt: now,
          lastUpdated: now
        };
      } else {
        nextUdhaar.unshift({
          id: `khata_${Date.now()}`,
          customerName,
          phone: customerPhone,
          creditLimit: null,
          bills: [newBill],
          settlements: [],
          settlementDurationsDays: [],
          totalOutstanding: newBill.totalAmount,
          createdAt: now,
          lastBilledAt: now,
          lastUpdated: now
        });
      }
    } else if (paymentMode === 'Cash') {
      nextCashBank.unshift({
        id: `cb_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        createdAt: now,
        account: 'Cash',
        direction: 'in',
        amount: newBill.totalAmount,
        category: 'Sale',
        description: `Bill ${billId}${customerName ? ` (${customerName})` : ''}`,
        partyName: customerName,
        paymentMode: 'Cash',
        referenceId: billId
      });
    } else if (paymentMode === 'UPI' || paymentMode === 'Card') {
      nextCashBank.unshift({
        id: `cb_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        createdAt: now,
        account: 'Bank',
        direction: 'in',
        amount: newBill.totalAmount,
        category: 'Sale',
        description: `Bill ${billId} via ${paymentMode}${customerName ? ` (${customerName})` : ''}`,
        partyName: customerName,
        paymentMode,
        referenceId: billId
      });
    }

    const nextBills = [newBill, ...stateRef.current.bills];

    // Commit to React state immediately
    setCatalog(nextCatalog);
    setStockLeakage(nextLeakage);
    setUdhaarKhata(nextUdhaar);
    setCashBankTransactions(nextCashBank);
    setBills(nextBills);
    setLastCompletedBill(newBill);
    setActiveBillItems([]);

    // Sync exact fresh snapshot to Express backend right away
    fetch('/api/bills', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newBill)
    }).catch(() => {});

    syncPayloadNow({
      catalog: nextCatalog,
      bills: nextBills,
      udhaarKhata: nextUdhaar,
      cashBankTransactions: nextCashBank,
      stockLeakage: nextLeakage
    });

    addToast(`Bill ${billId} saved! Stock & ledger updated.`, 'success', 'Bill Completed');
    return newBill;
  }, [activeBillItemsWithGst, addToast, syncPayloadNow]);

  // ----- CUSTOMER UDHAAR -----
  const addCustomerUdhaar = useCallback((
    customerName: string,
    amount: number,
    note: string,
    phone?: string,
    upiId?: string,
    creditLimit?: number
  ) => {
    if (!customerName.trim() || amount <= 0) return;
    const now = new Date().toISOString();
    const charge = { id: `chg_${Date.now()}`, amount: Math.round(amount * 100) / 100, note: note || 'Credit entry', createdAt: now };

    setUdhaarKhata(prev => {
      const idx = prev.findIndex(e => e.customerName.toLowerCase() === customerName.trim().toLowerCase());
      if (idx >= 0) {
        const next = [...prev];
        const entry = next[idx];
        next[idx] = {
          ...entry,
          phone: phone || entry.phone,
          upiId: upiId || entry.upiId,
          creditLimit: creditLimit !== undefined ? creditLimit : entry.creditLimit,
          manualCharges: [charge, ...(entry.manualCharges || [])],
          totalOutstanding: Math.round((entry.totalOutstanding + charge.amount) * 100) / 100,
          lastBilledAt: now,
          lastUpdated: now
        };
        return next;
      }
      return [{
        id: `khata_${Date.now()}`,
        customerName: customerName.trim(),
        phone: phone?.trim() || undefined,
        upiId: upiId?.trim() || undefined,
        creditLimit: creditLimit ?? null,
        bills: [],
        manualCharges: [charge],
        settlements: [],
        settlementDurationsDays: [],
        totalOutstanding: charge.amount,
        createdAt: now,
        lastBilledAt: now,
        lastUpdated: now
      }, ...prev];
    });
    addToast(`Added ${formatINR(amount)} credit for ${customerName}`, 'info', 'Customer Khata Updated');
    scheduleSyncAfterMutation();
  }, [addToast, scheduleSyncAfterMutation]);

  const updateCustomerCreditLimit = useCallback((customerId: string, creditLimit?: number) => {
    setUdhaarKhata(prev => prev.map(e => e.id === customerId
      ? { ...e, creditLimit: creditLimit && creditLimit > 0 ? creditLimit : undefined, lastUpdated: new Date().toISOString() }
      : e
    ));
    addToast('Customer credit limit updated', 'success');
    scheduleSyncAfterMutation();
  }, [addToast, scheduleSyncAfterMutation]);

  // ----- NEWSLETTER -----
  const subscribeNewsletter = useCallback((email: string, frequency: 'daily' | 'weekly') => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      addToast('Please enter a valid email address', 'warning');
      return;
    }
    setSettings(prev => ({
      ...prev,
      newsletterSubscribed: true,
      newsletterEmail: cleanEmail,
      newsletterFrequency: frequency
    }));
    fetch('/api/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: cleanEmail,
        frequency,
        category: stateRef.current.settings.shopCategory,
        storeName: stateRef.current.settings.storeName
      })
    }).catch(() => {});
    addToast(`Subscribed ${cleanEmail} for ${frequency} ${settings.shopCategory} updates!`, 'success', 'Newsletter Subscribed');
    scheduleSyncAfterMutation();
  }, [addToast, scheduleSyncAfterMutation, settings.shopCategory]);

  const unsubscribeNewsletter = useCallback(() => {
    setSettings(prev => ({ ...prev, newsletterSubscribed: false }));
    addToast('Newsletter subscription paused', 'info');
  }, [addToast]);

  const settleUdhaar = useCallback((
    customerId: string,
    amount?: number,
    paymentMode: SettlementPaymentMode = 'Cash',
    note?: string
  ) => {
    const target = stateRef.current.udhaarKhata.find(e => e.id === customerId);
    if (!target) return;

    const now = new Date().toISOString();
    const nowMs = Date.now();
    const payAmt = amount !== undefined ? Math.min(target.totalOutstanding, Math.max(0, amount)) : target.totalOutstanding;
    const settledAmt = Math.round(payAmt * 100) / 100;
    const nextOutstanding = Math.max(0, Math.round((target.totalOutstanding - settledAmt) * 100) / 100);

    const refDateStr = target.lastBilledAt || target.createdAt;
    const refMs = refDateStr ? new Date(refDateStr).getTime() : nowMs;
    const durationDays = Math.max(0, Math.round((nowMs - (isNaN(refMs) ? nowMs : refMs)) / (24 * 60 * 60 * 1000)));

    const settlementRecord = {
      id: `stl_${Date.now()}`,
      amount: settledAmt,
      paymentMode,
      createdAt: now,
      note: note || (nextOutstanding === 0 ? 'Full settlement' : 'Partial payment received')
    };

    setUdhaarKhata(prev => prev.map(e => e.id === customerId ? {
      ...e,
      totalOutstanding: nextOutstanding,
      settlements: [settlementRecord, ...(e.settlements || [])],
      settlementDurationsDays: [...(e.settlementDurationsDays || []), durationDays],
      lastSettledAt: now,
      lastUpdated: now
    } : e));

    if (settledAmt > 0) {
      appendCashBankTx({
        account: paymentMode === 'Cash' ? 'Cash' : 'Bank',
        direction: 'in',
        amount: settledAmt,
        category: 'Udhaar Collection',
        description: `Collected from ${target.customerName} (${paymentMode})${note ? ` — ${note}` : ''}`,
        partyName: target.customerName,
        paymentMode,
        referenceId: customerId
      });
      addToast(`Received ${formatINR(settledAmt)} from ${target.customerName} via ${paymentMode}`, 'success', 'Account Settled');
    }
    scheduleSyncAfterMutation();
  }, [appendCashBankTx, addToast, scheduleSyncAfterMutation]);

  // ----- VENDOR KHATA -----
  const recordVendorPurchase = useCallback((input: VendorPurchaseInput): VendorEntry => {
    const now = new Date().toISOString();
    const cleanAmt = Math.round(input.amount * 100) / 100;
    const gstRate = input.gstRate ?? 0;
    const gstAmount = input.skipGstCredit
      ? 0
      : gstRate > 0
      ? Math.round((cleanAmt - cleanAmt / (1 + gstRate / 100)) * 100) / 100
      : 0;
    const purchaseRecord = {
      id: `vp_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      createdAt: now,
      description: input.description || 'Stock purchase',
      amount: cleanAmt,
      gstRate,
      gstAmount,
      supplyType: input.supplyType || 'intra',
      paymentMode: input.paymentMode,
      dueDate: input.dueDate,
      skipGstCredit: input.skipGstCredit
    };

    let updatedEntry!: VendorEntry;
    setVendorKhata(prev => {
      const idx = prev.findIndex(v => v.vendorName.toLowerCase() === input.vendorName.trim().toLowerCase());
      const isUdhaar = input.paymentMode === 'Udhaar';
      if (idx >= 0) {
        const next = [...prev];
        const existing = next[idx];
        updatedEntry = {
          ...existing,
          phone: input.phone || existing.phone,
          upiId: input.upiId || existing.upiId,
          category: input.category || existing.category,
          purchases: [purchaseRecord, ...existing.purchases],
          totalPayable: isUdhaar ? Math.round((existing.totalPayable + cleanAmt) * 100) / 100 : existing.totalPayable,
          totalPaid: !isUdhaar ? Math.round((existing.totalPaid + cleanAmt) * 100) / 100 : existing.totalPaid,
          lastUpdated: now
        };
        next[idx] = updatedEntry;
        return next;
      } else {
        updatedEntry = {
          id: `vendor_${Date.now()}`,
          vendorName: input.vendorName.trim(),
          phone: input.phone?.trim() || undefined,
          upiId: input.upiId?.trim() || undefined,
          category: input.category || 'Supplier',
          purchases: [purchaseRecord],
          settlements: [],
          totalPayable: isUdhaar ? cleanAmt : 0,
          totalPaid: !isUdhaar ? cleanAmt : 0,
          createdAt: now,
          lastUpdated: now
        };
        return [updatedEntry, ...prev];
      }
    });

    if (input.paymentMode !== 'Udhaar') {
      appendCashBankTx({
        account: input.paymentMode === 'Cash' ? 'Cash' : 'Bank',
        direction: 'out',
        amount: cleanAmt,
        category: 'Vendor Purchase',
        description: `Paid ${input.vendorName} (${input.paymentMode}) — ${input.description}`,
        partyName: input.vendorName,
        paymentMode: input.paymentMode,
        referenceId: purchaseRecord.id
      });
    }

    addToast(
      input.paymentMode === 'Udhaar'
        ? `Added ${formatINR(cleanAmt)} Udhaar payable to ${input.vendorName}`
        : `Recorded ${formatINR(cleanAmt)} paid to ${input.vendorName} via ${input.paymentMode}`,
      'success',
      'Supplier Entry Saved'
    );
    scheduleSyncAfterMutation();
    return updatedEntry;
  }, [appendCashBankTx, addToast, scheduleSyncAfterMutation]);

  const settleVendorPayable = useCallback((
    vendorId: string,
    amount: number,
    paymentMode: SettlementPaymentMode,
    upiIdUsed?: string,
    note?: string
  ) => {
    const target = stateRef.current.vendorKhata.find(v => v.id === vendorId);
    if (!target) return;

    const now = new Date().toISOString();
    const paidAmt = Math.round(Math.min(target.totalPayable, Math.max(0, amount)) * 100) / 100;
    const nextPayable = Math.max(0, Math.round((target.totalPayable - paidAmt) * 100) / 100);
    const settlement = {
      id: `vstl_${Date.now()}`,
      amount: paidAmt,
      paymentMode,
      createdAt: now,
      upiIdUsed,
      note: note || (nextPayable === 0 ? 'Full vendor settlement' : 'Partial vendor payment')
    };

    setVendorKhata(prev => prev.map(v => v.id === vendorId ? {
      ...v,
      upiId: upiIdUsed || v.upiId,
      totalPayable: nextPayable,
      totalPaid: Math.round((v.totalPaid + paidAmt) * 100) / 100,
      settlements: [settlement, ...v.settlements],
      lastUpdated: now
    } : v));

    if (paidAmt > 0) {
      appendCashBankTx({
        account: paymentMode === 'Cash' ? 'Cash' : 'Bank',
        direction: 'out',
        amount: paidAmt,
        category: 'Vendor Settlement',
        description: `Paid ${target.vendorName} via ${paymentMode}${upiIdUsed ? ` (${upiIdUsed})` : ''}`,
        partyName: target.vendorName,
        paymentMode,
        referenceId: vendorId
      });
      addToast(`Paid ${formatINR(paidAmt)} to ${target.vendorName} via ${paymentMode}`, 'success', 'Vendor Paid');
    }
    scheduleSyncAfterMutation();
  }, [appendCashBankTx, addToast, scheduleSyncAfterMutation]);

  const updateVendorUpi = useCallback((vendorId: string, upiId: string) => {
    setVendorKhata(prev => prev.map(v => v.id === vendorId ? { ...v, upiId, lastUpdated: new Date().toISOString() } : v));
  }, []);

  // ----- WALLET & PAYMENT GATEWAY -----
  const topUpWallet = useCallback((
    amount: number,
    method: Exclude<GatewayPaymentMethod, 'Wallet'>,
    referenceId?: string
  ): WalletTransaction | null => {
    const cleanAmt = Math.round(Math.max(0, amount) * 100) / 100;
    if (cleanAmt <= 0) return null;
    const now = new Date().toISOString();
    const tx: WalletTransaction = {
      id: `wtx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: now,
      type: 'topup',
      title: `Added money via ${method}`,
      amount: cleanAmt,
      paymentMethod: method,
      status: 'success',
      referenceId: referenceId || `VVPAY${Date.now().toString().slice(-8)}`
    };
    setWalletBalance(prev => Math.round((prev + cleanAmt) * 100) / 100);
    setWalletTransactions(prev => [tx, ...prev]);
    addToast(`${formatINR(cleanAmt)} added to your VaniVyapar Wallet via ${method}!`, 'success', 'Wallet Top-Up');
    scheduleSyncAfterMutation();
    return tx;
  }, [addToast, scheduleSyncAfterMutation]);

  const purchasePlanWithGateway = useCallback((
    plan: PlanId,
    cycle: 'monthly' | 'yearly',
    method: GatewayPaymentMethod,
    amount: number,
    referenceId?: string
  ): { success: boolean; message?: string; transaction?: WalletTransaction } => {
    const cleanAmt = Math.round(Math.max(0, amount) * 100) / 100;
    if (cleanAmt > 0 && method === 'Wallet' && stateRef.current.walletBalance < cleanAmt) {
      return {
        success: false,
        message: `Insufficient wallet balance (${formatINR(stateRef.current.walletBalance)}). Please top up or pay via UPI / Card.`
      };
    }

    const now = new Date().toISOString();
    const label = plan === 'free' ? 'Starter Free' : plan === 'pro' ? 'Vyapar Pro' : 'Dukaan Max';
    const tx: WalletTransaction = {
      id: `wtx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: now,
      type: 'plan_purchase',
      title: `${label} (${cycle === 'monthly' ? 'Monthly' : 'Yearly'} Plan)`,
      amount: cleanAmt,
      paymentMethod: method,
      status: 'success',
      referenceId: referenceId || `VVPAY${Date.now().toString().slice(-8)}`,
      planId: plan,
      billingCycle: cycle
    };

    if (cleanAmt > 0 && method === 'Wallet') {
      setWalletBalance(prev => Math.max(0, Math.round((prev - cleanAmt) * 100) / 100));
    }
    setWalletTransactions(prev => [tx, ...prev]);
    setSettings(prev => ({
      ...prev,
      selectedPlan: plan,
      planBillingCycle: cycle,
      planSelected: true
    }));
    addToast(`${label} plan activated via ${method}!`, 'success', 'Plan Purchased');
    scheduleSyncAfterMutation();
    return { success: true, transaction: tx };
  }, [addToast, scheduleSyncAfterMutation]);

  const makeGatewayPayment = useCallback((input: {
    title: string;
    amount: number;
    method: GatewayPaymentMethod;
    recipient?: string;
    referenceId?: string;
  }): { success: boolean; message?: string; transaction?: WalletTransaction } => {
    const cleanAmt = Math.round(Math.max(0, input.amount) * 100) / 100;
    if (cleanAmt <= 0) {
      return { success: false, message: 'Enter a payment amount greater than ₹0.' };
    }
    if (input.method === 'Wallet' && stateRef.current.walletBalance < cleanAmt) {
      return {
        success: false,
        message: `Insufficient wallet balance (${formatINR(stateRef.current.walletBalance)}). Please add funds or choose UPI / Card.`
      };
    }

    const now = new Date().toISOString();
    const tx: WalletTransaction = {
      id: `wtx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: now,
      type: 'payment',
      title: input.title.trim() || 'Gateway Payment',
      amount: cleanAmt,
      paymentMethod: input.method,
      status: 'success',
      referenceId: input.referenceId || `VVPAY${Date.now().toString().slice(-8)}`,
      recipient: input.recipient?.trim() || undefined
    };

    if (input.method === 'Wallet') {
      setWalletBalance(prev => Math.max(0, Math.round((prev - cleanAmt) * 100) / 100));
    }
    setWalletTransactions(prev => [tx, ...prev]);
    addToast(`Paid ${formatINR(cleanAmt)} via ${input.method} (${tx.referenceId})`, 'success', 'Payment Complete');
    scheduleSyncAfterMutation();
    return { success: true, transaction: tx };
  }, [addToast, scheduleSyncAfterMutation]);

  // ----- RESET -----
  const resetAllData = useCallback(() => {
    mutationVersionRef.current += 1;
    setCatalog(DEFAULT_CATALOG);
    setDeletedProductIds([]);
    setBills(DEFAULT_BILLS);
    setActiveBillItems([]);
    setLastCompletedBill(null);
    setUdhaarKhata([]);
    setVendorKhata([]);
    setCashBankTransactions(DEFAULT_CASHBANK);
    setStockLeakage([]);
    setStockPurchases([]);
    setWalletBalance(0);
    setWalletTransactions([]);
    localStorage.removeItem(STORAGE_KEY_CATALOG);
    localStorage.removeItem(STORAGE_KEY_DELETED);
    localStorage.removeItem(STORAGE_KEY_BILLS);
    localStorage.removeItem(STORAGE_KEY_UDHAAR);
    localStorage.removeItem(STORAGE_KEY_VENDORS);
    localStorage.removeItem(STORAGE_KEY_CASHBANK);
    localStorage.removeItem(STORAGE_KEY_LEAKAGE);
    localStorage.removeItem(STORAGE_KEY_STOCK_PURCHASES);
    localStorage.removeItem(STORAGE_KEY_WALLET_BALANCE);
    localStorage.removeItem(STORAGE_KEY_WALLET_TXNS);
    fetch('/api/reset', { method: 'POST' }).catch(() => {});
    addToast('Store reset to clean demo state', 'info');
  }, [addToast]);

  return (
    <StoreContext.Provider
      value={{
        authUser,
        signIn,
        signUp,
        signOut,
        selectPlan,
        completeOnboarding,
        isSettingsOpen,
        setSettingsOpen,
        isPackagesOpen,
        setPackagesOpen,
        isShopCardOpen,
        setShopCardOpen,
        locale,
        language,
        settings,
        t,
        updateSettings,
        setLocale,
        setSecondaryLocale,
        toggleLanguage,
        toggleTheme,
        syncStatus,
        syncErrorMessage,
        triggerManualSync,
        catalog,
        createOrUpdateProduct,
        deleteProduct,
        bulkUpdateCatalog,
        adjustStockStepper,
        applyRestock,
        deductStock,
        recordUnbilledStockReduction,
        activeBillItems: activeBillItemsWithGst,
        addItemToBill,
        addCustomItemToBill,
        updateBillItemQty,
        removeBillItem,
        clearActiveBill,
        billSubtotal,
        billGstAmount,
        grandTotal,
        totalCostSnapshot,
        checkoutBill,
        bills,
        expiringSoonBills,
        lastCompletedBill,
        setLastCompletedBill,
        resetAllData,
        udhaarKhata,
        addCustomerUdhaar,
        updateCustomerCreditLimit,
        settleUdhaar,
        subscribeNewsletter,
        unsubscribeNewsletter,
        vendorKhata,
        recordVendorPurchase,
        settleVendorPayable,
        updateVendorUpi,
        cashBankTransactions,
        cashInHand,
        bankBalance,
        recordCashBankEntry,
        recordContraTransfer,
        stockLeakage,
        stockPurchases,
        walletBalance,
        walletTransactions,
        topUpWallet,
        purchasePlanWithGateway,
        makeGatewayPayment,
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
