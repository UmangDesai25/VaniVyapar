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
  ShopCategory,
  UdhaarEntry,
  VendorEntry,
  CashBankTransaction,
  CashBankAccount,
  CashBankCategory,
  StockLeakageRecord,
  StockPurchaseRecord,
  WalletTransaction,
  GatewayPaymentMethod,
  PlanId,
  SavedAccountProfile,
  AccountStoreSnapshot,
  UpiVerificationStatus,
  BillTransactionType,
  ShopBackupPayload
} from '../types';
import { findBestProductMatch, normalizeText } from '../utils/fuzzyMatch';
import { generateAutoAliases, formatProductName } from '../utils/nlpParser';
import { formatTagId, generateUniqueTagId, findTagConflict } from '../utils/tagUtils';
import { formatINR } from '../utils/currency';
import {
  toPaisa,
  fromPaisa,
  addRupees,
  subRupees,
  mulQtyPaisa,
  calcExclusiveGstPaisa,
  extractInclusiveGstPaisa,
  calcWeightedAvgBuyRupees,
  generateIdempotencyUUID
} from '../utils/moneyMath';
import {
  migrateAndHydrateFromIndexedDb,
  idbSet,
  idbRemove
} from '../utils/indexedDbStorage';
import { translate, TranslationKey } from '../i18n/translations';
import { applyCategoryPalette } from '../utils/categoryThemes';
import { suggestGstForProduct, analyzeCatalogGst } from '../utils/gstRates';
import {
  getStarterCatalogForCategory,
  getStarterBillsAndLeakageForCategory,
  isAllStarterCatalog,
  isKiranaStarterLeak,
  isKiranaUdhaarLeak,
  filterOutKiranaSeedUdhaar,
  isSeedDemoBills
} from '../utils/categoryCatalogs';
import { signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { firebaseAuth, googleAuthProvider } from '../config/firebase';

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
  idempotencyKey?: string;
  upiPaymentStatus?: UpiVerificationStatus;
  transactionType?: BillTransactionType;
}

export interface AddBillItemMeta {
  spokenPhrase?: string;
  matchConfidence?: number;
  matchedByAlias?: boolean;
  matchedByTag?: boolean;
  ambiguityPair?: [number, number];
  skipStockCheck?: boolean;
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
  // Auth, Multi-Account, Packages & Onboarding
  authUser: AuthUser | null;
  savedAccounts: SavedAccountProfile[];
  signIn: (phoneOrEmail: string, name?: string) => void;
  signInWithGoogle: () => Promise<void>;
  signUp: (name: string, phone: string, email?: string) => void;
  signOut: () => void;
  requestSignOut: () => void;
  switchAccount: (accountKey: string) => void;
  removeSavedAccount: (accountKey: string) => void;
  openAddAccountLogin: () => void;
  selectPlan: (plan: PlanId, cycle: 'monthly' | 'yearly') => void;
  completeOnboarding: (profile: Partial<StoreSettings>) => void;

  // Global Modals (rendered at App root outside backdrop-blur)
  isSettingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  isPackagesOpen: boolean;
  setPackagesOpen: (open: boolean) => void;
  isShopCardOpen: boolean;
  setShopCardOpen: (open: boolean) => void;
  isAccountSwitcherOpen: boolean;
  setAccountSwitcherOpen: (open: boolean) => void;
  isSignOutReminderOpen: boolean;
  setSignOutReminderOpen: (open: boolean) => void;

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
  liveConnectedDevices: number;
  triggerManualSync: () => Promise<void>;
  storageEngine: 'IndexedDB' | 'LocalStorage';
  storageReady: boolean;

  // Merchant Vocabulary Aliases (normalizedSpokenPhrase -> skuId)
  merchantVocabAliases: Record<string, string>;
  saveMerchantVocabAlias: (spokenPhrase: string, productId: string) => void;
  removeMerchantVocabAlias: (spokenPhrase: string) => void;

  // Catalog State
  catalog: Product[];
  createOrUpdateProduct: (product: Partial<Product>, options?: { gstInclusiveBuy?: boolean }) => Product;
  deleteProduct: (productId: string) => void;
  bulkUpdateCatalog: (items: Product[]) => void;
  switchCatalogToCategory: (category: ShopCategory, mode?: 'replace' | 'merge') => void;
  adjustStockStepper: (productId: string, delta: number) => void;
  applyRestock: (productName: string, qty: number, totalCost?: number, options?: RestockOptions) => RestockResult;
  deductStock: (productName: string, qty: number, isDamage?: boolean) => { success: boolean; message: string };
  recordUnbilledStockReduction: (productId: string, productName: string, qty: number, unitValue: number) => void;

  // Active Bill State
  activeBillItems: BillItem[];
  addItemToBill: (product: Product, qty?: number, meta?: AddBillItemMeta) => { success: boolean; message?: string };
  addCustomItemToBill: (
    name: string,
    price: number,
    qty?: number,
    gstRate?: number,
    unit?: string,
    barcode?: string,
    brand?: string,
    tagId?: string
  ) => Product;
  updateBillItemQty: (productId: string, qty: number, options?: { skipStockCheck?: boolean }) => { success: boolean; message?: string };
  swapBillItemSku: (oldProductId: string, newProduct: Product, spokenPhraseOverride?: string) => void;
  resolveBillItemFlag: (productId: string, overrideQty?: number) => void;
  removeBillItem: (productId: string) => void;
  clearActiveBill: () => void;
  billSubtotal: number;
  billGstAmount: number;
  grandTotal: number;
  totalCostSnapshot: number;
  checkoutBill: (paymentMode?: BillPaymentMode, customerName?: string, customerPhone?: string, options?: BillCheckoutOptions) => Bill | null;

  // Vault Bills & 3-Year Retention + Backup/Restore
  bills: Bill[];
  expiringSoonBills: Bill[];
  lastCompletedBill: Bill | null;
  setLastCompletedBill: (bill: Bill | null) => void;
  resetAllData: () => void;
  exportFullBackup: () => ShopBackupPayload;
  importFullBackup: (rawJson: string) => Promise<{ success: boolean; message: string }>;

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
const STORAGE_KEY_PENDING_DELTAS  = 'vanivyapar_pending_deltas_v1';
const STORAGE_KEY_SAVED_ACCOUNTS  = 'vanivyapar_saved_accounts_v1';
const STORAGE_KEY_ALIASES         = 'vanivyapar_merchant_aliases_v1';

const ALL_PERSISTED_KEYS = [
  STORAGE_KEY_AUTH,
  STORAGE_KEY_CATALOG,
  STORAGE_KEY_DELETED,
  STORAGE_KEY_BILLS,
  STORAGE_KEY_LANG,
  STORAGE_KEY_SETTINGS,
  STORAGE_KEY_UDHAAR,
  STORAGE_KEY_VENDORS,
  STORAGE_KEY_CASHBANK,
  STORAGE_KEY_LEAKAGE,
  STORAGE_KEY_STOCK_PURCHASES,
  STORAGE_KEY_WALLET_BALANCE,
  STORAGE_KEY_WALLET_TXNS,
  STORAGE_KEY_SAVED_ACCOUNTS,
  STORAGE_KEY_ALIASES
];

function deriveAccountKey(user: Pick<AuthUser, 'id' | 'phone' | 'email'>): string {
  if (user.email && user.email.trim()) return `email:${user.email.trim().toLowerCase()}`;
  if (user.phone && user.phone.trim()) return `phone:${user.phone.trim()}`;
  return `id:${user.id}`;
}

interface PendingStockDelta {
  id: string;
  productId: string;
  delta: number;
  createdAt: string;
}

function loadPendingDeltas(): PendingStockDelta[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_PENDING_DELTAS);
    if (saved) return JSON.parse(saved);
  } catch {}
  return [];
}

function getOrCreateDeviceClientId(): string {
  try {
    const existing = sessionStorage.getItem('vanivyapar_device_client_id');
    if (existing) return existing;
    const generated = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    sessionStorage.setItem('vanivyapar_device_client_id', generated);
    return generated;
  } catch {
    return `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }
}

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'My VaniVyapar Store',
  ownerName: '',
  shopCategory: 'Kirana & Grocery',
  shopSyncId: 'default-shop',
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
  locale: 'en-IN',
  useSarvamNeuralTts: false
};

const DEFAULT_BARCODE_BY_ID: Record<string, string> = {
  prod_1: '8906010501129',
  prod_2: '8901719101014',
  prod_3: '8901262010016',
  prod_4: '8901058851229'
};

const DEFAULT_BRAND_BY_ID: Record<string, string> = {
  prod_1: 'Balaji',
  prod_2: 'Parle',
  prod_3: 'Amul',
  prod_4: 'Nestle'
};

const DEFAULT_TAG_BY_ID: Record<string, string> = {
  prod_1: 'BLJ1',
  prod_2: 'PRL1',
  prod_3: 'AML1',
  prod_4: 'MAG1'
};

function enrichCatalogDefaults(products: Product[]): Product[] {
  const analyzed = analyzeCatalogGst(products);
  const enriched: Product[] = [];
  for (const p of analyzed) {
    const formattedName = p.name ? formatProductName(p.name) : p.name;
    const resolvedBrand = p.brand !== undefined ? p.brand : DEFAULT_BRAND_BY_ID[p.id];
    const existingTag = p.tagId ? formatTagId(p.tagId) : '';
    const candidateTag = existingTag || DEFAULT_TAG_BY_ID[p.id] || '';
    const conflict = candidateTag ? findTagConflict(candidateTag, enriched, p.id) : undefined;
    const resolvedTag = (!candidateTag || conflict)
      ? generateUniqueTagId(formattedName || 'Item', resolvedBrand, enriched, p.id)
      : candidateTag;
    enriched.push({
      ...p,
      name: formattedName,
      brand: resolvedBrand || undefined,
      tagId: resolvedTag,
      barcode: p.barcode || DEFAULT_BARCODE_BY_ID[p.id]
    });
  }
  return enriched;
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
    brand: 'Balaji',
    tagId: 'BLJ1',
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
    brand: 'Parle',
    tagId: 'PRL1',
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
    brand: 'Amul',
    tagId: 'AML1',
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
    brand: 'Nestle',
    tagId: 'MAG1',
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

  const [merchantVocabAliases, setMerchantVocabAliases] = useState<Record<string, string>>(() => {
    try {
      const s = localStorage.getItem(STORAGE_KEY_ALIASES);
      if (s) return JSON.parse(s);
    } catch {}
    return {};
  });

  const [storageEngine, setStorageEngine] = useState<'IndexedDB' | 'LocalStorage'>('IndexedDB');
  const [storageReady, setStorageReady] = useState<boolean>(false);

  const [isSettingsOpen, setSettingsOpen] = useState(false);
  const [isPackagesOpen, setPackagesOpen] = useState(false);
  const [isShopCardOpen, setShopCardOpen] = useState(false);
  const [isAccountSwitcherOpen, setAccountSwitcherOpen] = useState(false);
  const [isSignOutReminderOpen, setSignOutReminderOpen] = useState(false);
  const [savedAccounts, setSavedAccounts] = useState<SavedAccountProfile[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_SAVED_ACCOUNTS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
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
    merchantVocabAliases,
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
    merchantVocabAliases,
    settings
  };

  const mutationVersionRef = useRef(0);
  const processedIdempotencyKeysRef = useRef<Set<string>>(
    new Set(bills.map(b => b.idempotencyKey).filter((k): k is string => Boolean(k)))
  );
  const deviceClientIdRef = useRef<string>(getOrCreateDeviceClientId());
  const [liveConnectedDevices, setLiveConnectedDevices] = useState<number>(1);
  const pendingStockDeltasRef = useRef<PendingStockDelta[]>(loadPendingDeltas());
  const explicitStockOverrideIdsRef = useRef<Set<string>>(new Set());

  const persistPendingDeltas = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PENDING_DELTAS, JSON.stringify(pendingStockDeltasRef.current));
    } catch {}
  }, []);

  const enqueueStockDelta = useCallback((productId: string, delta: number) => {
    if (!productId || !Number.isFinite(delta) || delta === 0) return;
    pendingStockDeltasRef.current.push({
      id: `op_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      productId,
      delta: Math.round(delta * 1000) / 1000,
      createdAt: new Date().toISOString()
    });
    persistPendingDeltas();
  }, [persistPendingDeltas]);

  const applyPendingDeltasOverlay = useCallback((serverCatalog: Product[]): Product[] => {
    if (!pendingStockDeltasRef.current.length) return serverCatalog;
    const deltaByProduct = new Map<string, number>();
    pendingStockDeltasRef.current.forEach(op => {
      deltaByProduct.set(op.productId, (deltaByProduct.get(op.productId) || 0) + op.delta);
    });
    return serverCatalog.map(item => {
      const extra = deltaByProduct.get(item.id);
      if (!extra) return item;
      return {
        ...item,
        stock: Math.max(0, Math.round((item.stock + extra) * 1000) / 1000)
      };
    });
  }, []);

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

  // One-time automatic migration & hydration from IndexedDB on boot
  useEffect(() => {
    let active = true;
    const startVersion = mutationVersionRef.current;
    migrateAndHydrateFromIndexedDb(ALL_PERSISTED_KEYS)
      .then(({ data, engine }) => {
        if (!active) return;
        setStorageEngine(engine);
        setStorageReady(true);
        if (mutationVersionRef.current !== startVersion) return;

        if (data[STORAGE_KEY_AUTH]) setAuthUser(data[STORAGE_KEY_AUTH] as AuthUser);
        if (Array.isArray(data[STORAGE_KEY_CATALOG])) {
          setCatalog(enrichCatalogDefaults(data[STORAGE_KEY_CATALOG] as Product[]));
        }
        if (Array.isArray(data[STORAGE_KEY_DELETED])) {
          setDeletedProductIds(data[STORAGE_KEY_DELETED] as string[]);
        }
        if (Array.isArray(data[STORAGE_KEY_BILLS])) {
          const threeYearsAgo = Date.now() - 3 * 365 * 24 * 60 * 60 * 1000;
          const validBills = (data[STORAGE_KEY_BILLS] as Bill[]).filter(
            b => new Date(b.createdAt).getTime() >= threeYearsAgo
          );
          setBills(validBills);
          validBills.forEach(b => {
            if (b.idempotencyKey) processedIdempotencyKeysRef.current.add(b.idempotencyKey);
          });
        }
        if (data[STORAGE_KEY_SETTINGS] && typeof data[STORAGE_KEY_SETTINGS] === 'object') {
          setSettings({ ...DEFAULT_SETTINGS, ...(data[STORAGE_KEY_SETTINGS] as Partial<StoreSettings>) });
        }
        if (Array.isArray(data[STORAGE_KEY_UDHAAR])) {
          setUdhaarKhata(data[STORAGE_KEY_UDHAAR] as UdhaarEntry[]);
        }
        if (Array.isArray(data[STORAGE_KEY_VENDORS])) {
          setVendorKhata(data[STORAGE_KEY_VENDORS] as VendorEntry[]);
        }
        if (Array.isArray(data[STORAGE_KEY_CASHBANK])) {
          setCashBankTransactions(data[STORAGE_KEY_CASHBANK] as CashBankTransaction[]);
        }
        if (Array.isArray(data[STORAGE_KEY_LEAKAGE])) {
          setStockLeakage(data[STORAGE_KEY_LEAKAGE] as StockLeakageRecord[]);
        }
        if (Array.isArray(data[STORAGE_KEY_STOCK_PURCHASES])) {
          setStockPurchases(data[STORAGE_KEY_STOCK_PURCHASES] as StockPurchaseRecord[]);
        }
        if (data[STORAGE_KEY_WALLET_BALANCE] !== undefined) {
          const bal = Number(data[STORAGE_KEY_WALLET_BALANCE]);
          if (Number.isFinite(bal) && bal >= 0) setWalletBalance(bal);
        }
        if (Array.isArray(data[STORAGE_KEY_WALLET_TXNS])) {
          setWalletTransactions(data[STORAGE_KEY_WALLET_TXNS] as WalletTransaction[]);
        }
        if (Array.isArray(data[STORAGE_KEY_SAVED_ACCOUNTS])) {
          setSavedAccounts(data[STORAGE_KEY_SAVED_ACCOUNTS] as SavedAccountProfile[]);
        }
        if (data[STORAGE_KEY_ALIASES] && typeof data[STORAGE_KEY_ALIASES] === 'object') {
          setMerchantVocabAliases(data[STORAGE_KEY_ALIASES] as Record<string, string>);
        }
      })
      .catch(() => {
        if (active) {
          setStorageEngine('LocalStorage');
          setStorageReady(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Persist to IndexedDB (primary, >5MB safe) + LocalStorage compatibility mirror
  useEffect(() => {
    if (!storageReady) return;
    if (authUser) idbSet(STORAGE_KEY_AUTH, authUser);
    else idbRemove(STORAGE_KEY_AUTH);
    try {
      if (authUser) localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(authUser));
      else localStorage.removeItem(STORAGE_KEY_AUTH);
    } catch {}
  }, [authUser, storageReady]);

  useEffect(() => {
    if (!storageReady) return;
    idbSet(STORAGE_KEY_CATALOG, catalog);
    try { localStorage.setItem(STORAGE_KEY_CATALOG, JSON.stringify(catalog)); } catch {}
  }, [catalog, storageReady]);
  useEffect(() => {
    if (!storageReady) return;
    idbSet(STORAGE_KEY_DELETED, deletedProductIds);
    try { localStorage.setItem(STORAGE_KEY_DELETED, JSON.stringify(deletedProductIds)); } catch {}
  }, [deletedProductIds, storageReady]);
  useEffect(() => {
    if (!storageReady) return;
    idbSet(STORAGE_KEY_BILLS, bills);
    try { localStorage.setItem(STORAGE_KEY_BILLS, JSON.stringify(bills)); } catch {}
  }, [bills, storageReady]);
  useEffect(() => {
    if (!storageReady) return;
    idbSet(STORAGE_KEY_SETTINGS, settings);
    try { localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings)); } catch {}
  }, [settings, storageReady]);
  useEffect(() => {
    if (!storageReady) return;
    idbSet(STORAGE_KEY_UDHAAR, udhaarKhata);
    try { localStorage.setItem(STORAGE_KEY_UDHAAR, JSON.stringify(udhaarKhata)); } catch {}
  }, [udhaarKhata, storageReady]);
  useEffect(() => {
    if (!storageReady) return;
    idbSet(STORAGE_KEY_VENDORS, vendorKhata);
    try { localStorage.setItem(STORAGE_KEY_VENDORS, JSON.stringify(vendorKhata)); } catch {}
  }, [vendorKhata, storageReady]);
  useEffect(() => {
    if (!storageReady) return;
    idbSet(STORAGE_KEY_CASHBANK, cashBankTransactions);
    try { localStorage.setItem(STORAGE_KEY_CASHBANK, JSON.stringify(cashBankTransactions)); } catch {}
  }, [cashBankTransactions, storageReady]);
  useEffect(() => {
    if (!storageReady) return;
    idbSet(STORAGE_KEY_LEAKAGE, stockLeakage);
    try { localStorage.setItem(STORAGE_KEY_LEAKAGE, JSON.stringify(stockLeakage)); } catch {}
  }, [stockLeakage, storageReady]);
  useEffect(() => {
    if (!storageReady) return;
    idbSet(STORAGE_KEY_STOCK_PURCHASES, stockPurchases);
    try { localStorage.setItem(STORAGE_KEY_STOCK_PURCHASES, JSON.stringify(stockPurchases)); } catch {}
  }, [stockPurchases, storageReady]);
  useEffect(() => {
    if (!storageReady) return;
    idbSet(STORAGE_KEY_WALLET_BALANCE, walletBalance);
    try { localStorage.setItem(STORAGE_KEY_WALLET_BALANCE, String(walletBalance)); } catch {}
  }, [walletBalance, storageReady]);
  useEffect(() => {
    if (!storageReady) return;
    idbSet(STORAGE_KEY_WALLET_TXNS, walletTransactions);
    try { localStorage.setItem(STORAGE_KEY_WALLET_TXNS, JSON.stringify(walletTransactions)); } catch {}
  }, [walletTransactions, storageReady]);
  useEffect(() => {
    if (!storageReady) return;
    idbSet(STORAGE_KEY_SAVED_ACCOUNTS, savedAccounts);
    try { localStorage.setItem(STORAGE_KEY_SAVED_ACCOUNTS, JSON.stringify(savedAccounts)); } catch {}
  }, [savedAccounts, storageReady]);
  useEffect(() => {
    if (!storageReady) return;
    idbSet(STORAGE_KEY_ALIASES, merchantVocabAliases);
    try { localStorage.setItem(STORAGE_KEY_ALIASES, JSON.stringify(merchantVocabAliases)); } catch {}
  }, [merchantVocabAliases, storageReady]);

  // Keep active signed-in account's snapshot up to date inside savedAccounts
  useEffect(() => {
    if (!authUser) return;
    const key = deriveAccountKey(authUser);
    const snap: AccountStoreSnapshot = {
      settings,
      catalog,
      deletedProductIds,
      bills,
      udhaarKhata,
      vendorKhata,
      cashBankTransactions,
      stockLeakage,
      stockPurchases,
      walletBalance,
      walletTransactions,
      merchantVocabAliases
    };
    setSavedAccounts(prev => {
      const idx = prev.findIndex(a => a.accountKey === key);
      const nextEntry: SavedAccountProfile = {
        accountKey: key,
        authUser,
        storeName: settings.storeName || authUser.name || 'My Shop',
        shopCategory: settings.shopCategory,
        shopSyncId: settings.shopSyncId || 'default-shop',
        lastUsedAt: new Date().toISOString(),
        snapshot: snap
      };
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = nextEntry;
        return next;
      }
      return [nextEntry, ...prev];
    });
  }, [
    authUser,
    settings,
    catalog,
    deletedProductIds,
    bills,
    udhaarKhata,
    vendorKhata,
    cashBankTransactions,
    stockLeakage,
    stockPurchases,
    walletBalance,
    walletTransactions,
    merchantVocabAliases
  ]);

  // ----- Merchant Vocabulary Aliases -----
  const saveMerchantVocabAlias = useCallback((spokenPhrase: string, productId: string) => {
    const norm = normalizeText(spokenPhrase);
    if (!norm || !productId) return;
    setMerchantVocabAliases(prev => ({ ...prev, [norm]: productId }));
  }, []);

  const removeMerchantVocabAlias = useCallback((spokenPhrase: string) => {
    const norm = normalizeText(spokenPhrase);
    if (!norm) return;
    setMerchantVocabAliases(prev => {
      const next = { ...prev };
      delete next[norm];
      return next;
    });
  }, []);

  // ----- Toasts -----
  const addToast = useCallback((message: string, type: 'success' | 'info' | 'warning' | 'error' = 'info', title?: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    setToasts(prev => [...prev, { id, message, type, title, duration: 3500 }]);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // ----- Cloud Sync (reads fresh stateRef, aborts overwrite if newer mutation occurred mid-flight) -----
  const syncPayloadNow = useCallback(async (explicitPayload?: Partial<typeof stateRef.current> & {
    replaceCatalog?: boolean;
    replaceBills?: boolean;
    replaceUdhaarKhata?: boolean;
    replaceStockLeakage?: boolean;
    shopIdOverride?: string;
  }) => {
    const startVersion = mutationVersionRef.current;
    const activeShopId = explicitPayload?.shopIdOverride || stateRef.current.settings.shopSyncId || 'default-shop';
    const pendingDeltasSnapshot = [...pendingStockDeltasRef.current];
    const overrideIds = Array.from(explicitStockOverrideIdsRef.current);
    const payload = {
      ...stateRef.current,
      ...explicitPayload,
      shopId: activeShopId,
      clientId: deviceClientIdRef.current,
      stockDeltas: pendingDeltasSnapshot,
      stockOverrideIds: overrideIds
    };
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

      // Acknowledge synced atomic deltas & overrides so they never double-apply
      if (Array.isArray(data.ackDeltaIds) && data.ackDeltaIds.length > 0) {
        const ackSet = new Set<string>(data.ackDeltaIds);
        pendingStockDeltasRef.current = pendingStockDeltasRef.current.filter(op => !ackSet.has(op.id));
        persistPendingDeltas();
      } else if (explicitPayload?.replaceCatalog) {
        pendingStockDeltasRef.current = [];
        persistPendingDeltas();
      }
      if (overrideIds.length > 0) {
        overrideIds.forEach(id => explicitStockOverrideIdsRef.current.delete(id));
      }
      if (typeof data.activeDevices === 'number') {
        setLiveConnectedDevices(Math.max(1, data.activeDevices));
      }

      // Only apply server merge if no newer local mutation happened during the fetch
      if (mutationVersionRef.current === startVersion) {
        const activeCat = stateRef.current.settings.shopCategory;
        if (Array.isArray(data.catalog)) {
          const enrichedServerCatalog = enrichCatalogDefaults(data.catalog);
          // Prevent legacy Kirana store.json items from overwriting a non-Kirana store
          if (!isKiranaStarterLeak(enrichedServerCatalog, activeCat)) {
            setCatalog(applyPendingDeltasOverlay(enrichedServerCatalog));
          }
        }
        if (Array.isArray(data.bills)) {
          if (activeCat === 'Kirana & Grocery' || !isSeedDemoBills(data.bills) || isSeedDemoBills(stateRef.current.bills) === false) {
            setBills(data.bills);
          }
        }
        if (Array.isArray(data.deletedProductIds)) setDeletedProductIds(data.deletedProductIds);
        if (Array.isArray(data.udhaarKhata)) {
          setUdhaarKhata(filterOutKiranaSeedUdhaar(data.udhaarKhata, activeCat));
        }
        if (Array.isArray(data.vendorKhata)) setVendorKhata(data.vendorKhata);
        if (Array.isArray(data.cashBankTransactions)) setCashBankTransactions(data.cashBankTransactions);
        if (Array.isArray(data.stockLeakage) && activeCat === 'Kirana & Grocery') {
          setStockLeakage(data.stockLeakage);
        }
        if (Array.isArray(data.stockPurchases)) setStockPurchases(data.stockPurchases);
        if (typeof data.walletBalance === 'number') setWalletBalance(data.walletBalance);
        if (Array.isArray(data.walletTransactions)) setWalletTransactions(data.walletTransactions);
      }
      setSyncStatus('synced');
    } catch (err: any) {
      setSyncStatus('offline');
      setSyncErrorMessage(err.message || 'Offline mode active');
    }
  }, [applyPendingDeltasOverlay, persistPendingDeltas]);

  const triggerManualSync = useCallback(async () => {
    await syncPayloadNow();
  }, [syncPayloadNow]);

  // Real-time Server-Sent Events (SSE) stream per Shop Sync ID + backup polling
  useEffect(() => {
    const activeShopId = settings.shopSyncId || 'default-shop';
    syncPayloadNow({ shopIdOverride: activeShopId });

    let es: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      const url = `/api/events?shopId=${encodeURIComponent(activeShopId)}&clientId=${encodeURIComponent(deviceClientIdRef.current)}`;
      es = new EventSource(url);

      es.addEventListener('connected', (evt: MessageEvent) => {
        try {
          const payload = JSON.parse(evt.data);
          if (typeof payload.activeDevices === 'number') {
            setLiveConnectedDevices(Math.max(1, payload.activeDevices));
          }
          setSyncStatus('synced');
        } catch {}
      });

      es.addEventListener('devices', (evt: MessageEvent) => {
        try {
          const payload = JSON.parse(evt.data);
          if (typeof payload.activeDevices === 'number') {
            setLiveConnectedDevices(Math.max(1, payload.activeDevices));
          }
        } catch {}
      });

      es.addEventListener('sync', (evt: MessageEvent) => {
        try {
          const data = JSON.parse(evt.data);
          if (data.originClientId && data.originClientId === deviceClientIdRef.current) return;
          if (typeof data.activeDevices === 'number') {
            setLiveConnectedDevices(Math.max(1, data.activeDevices));
          }
          const activeCat = stateRef.current.settings.shopCategory;
          if (Array.isArray(data.catalog)) {
            const enriched = enrichCatalogDefaults(data.catalog);
            if (!isKiranaStarterLeak(enriched, activeCat)) {
              setCatalog(applyPendingDeltasOverlay(enriched));
            }
          }
          if (Array.isArray(data.bills)) {
            if (activeCat === 'Kirana & Grocery' || !isSeedDemoBills(data.bills) || isSeedDemoBills(stateRef.current.bills) === false) {
              setBills(data.bills);
            }
          }
          if (Array.isArray(data.deletedProductIds)) setDeletedProductIds(data.deletedProductIds);
          if (Array.isArray(data.udhaarKhata)) {
            setUdhaarKhata(filterOutKiranaSeedUdhaar(data.udhaarKhata, activeCat));
          }
          if (Array.isArray(data.vendorKhata)) setVendorKhata(data.vendorKhata);
          if (Array.isArray(data.cashBankTransactions)) setCashBankTransactions(data.cashBankTransactions);
          if (Array.isArray(data.stockLeakage) && (activeCat === 'Kirana & Grocery' || !isSeedDemoBills(data.bills || []))) {
            setStockLeakage(data.stockLeakage);
          }
          if (Array.isArray(data.stockPurchases)) setStockPurchases(data.stockPurchases);
          if (typeof data.walletBalance === 'number') setWalletBalance(data.walletBalance);
          if (Array.isArray(data.walletTransactions)) setWalletTransactions(data.walletTransactions);
          setSyncStatus('synced');
        } catch {}
      });
    }

    const interval = setInterval(() => syncPayloadNow(), 20000);
    return () => {
      if (es) es.close();
      clearInterval(interval);
    };
  }, [settings.shopSyncId, syncPayloadNow, applyPendingDeltasOverlay]);

  // Helper to push state to backend right after React flushes
  const scheduleSyncAfterMutation = useCallback(() => {
    mutationVersionRef.current += 1;
    setTimeout(() => {
      syncPayloadNow();
    }, 120);
  }, [syncPayloadNow]);

  // ----- Auth, Multi-Account, Plan & Onboarding -----
  const saveActiveAccountNow = useCallback((overrideUser?: AuthUser | null): SavedAccountProfile[] => {
    const targetUser = overrideUser !== undefined ? overrideUser : authUser;
    if (!targetUser) return savedAccounts;
    const key = deriveAccountKey(targetUser);
    const snap: AccountStoreSnapshot = {
      settings: stateRef.current.settings,
      catalog: stateRef.current.catalog,
      deletedProductIds: stateRef.current.deletedProductIds,
      bills: stateRef.current.bills,
      udhaarKhata: stateRef.current.udhaarKhata,
      vendorKhata: stateRef.current.vendorKhata,
      cashBankTransactions: stateRef.current.cashBankTransactions,
      stockLeakage: stateRef.current.stockLeakage,
      stockPurchases: stateRef.current.stockPurchases,
      walletBalance: stateRef.current.walletBalance,
      walletTransactions: stateRef.current.walletTransactions,
      merchantVocabAliases: stateRef.current.merchantVocabAliases
    };
    const nextEntry: SavedAccountProfile = {
      accountKey: key,
      authUser: targetUser,
      storeName: snap.settings.storeName || targetUser.name || 'My Shop',
      shopCategory: snap.settings.shopCategory,
      shopSyncId: snap.settings.shopSyncId || 'default-shop',
      lastUsedAt: new Date().toISOString(),
      snapshot: snap
    };
    const nextList = savedAccounts.some(a => a.accountKey === key)
      ? savedAccounts.map(a => (a.accountKey === key ? nextEntry : a))
      : [nextEntry, ...savedAccounts];
    setSavedAccounts(nextList);
    try { localStorage.setItem(STORAGE_KEY_SAVED_ACCOUNTS, JSON.stringify(nextList)); } catch {}
    return nextList;
  }, [authUser, savedAccounts]);

  const applySnapshotToState = useCallback((snap: AccountStoreSnapshot) => {
    mutationVersionRef.current += 1;
    pendingStockDeltasRef.current = [];
    persistPendingDeltas();
    setCatalog(enrichCatalogDefaults(snap.catalog));
    setDeletedProductIds(snap.deletedProductIds || []);
    setBills(snap.bills || []);
    setSettings(snap.settings);
    setUdhaarKhata(snap.udhaarKhata || []);
    setVendorKhata(snap.vendorKhata || []);
    setCashBankTransactions(snap.cashBankTransactions || []);
    setStockLeakage(snap.stockLeakage || []);
    setStockPurchases(snap.stockPurchases || []);
    setWalletBalance(snap.walletBalance || 0);
    setWalletTransactions(snap.walletTransactions || []);
    setMerchantVocabAliases(snap.merchantVocabAliases || {});
    setActiveBillItems([]);
    setLastCompletedBill(null);
    stateRef.current = {
      ...stateRef.current,
      catalog: snap.catalog,
      deletedProductIds: snap.deletedProductIds || [],
      bills: snap.bills || [],
      settings: snap.settings,
      udhaarKhata: snap.udhaarKhata || [],
      vendorKhata: snap.vendorKhata || [],
      cashBankTransactions: snap.cashBankTransactions || [],
      stockLeakage: snap.stockLeakage || [],
      stockPurchases: snap.stockPurchases || [],
      walletBalance: snap.walletBalance || 0,
      walletTransactions: snap.walletTransactions || [],
      merchantVocabAliases: snap.merchantVocabAliases || {}
    };
  }, [persistPendingDeltas]);

  const activateOrCreateAccount = useCallback((candidateUser: AuthUser, isNewSignup: boolean, toastText: string, toastTitle: string) => {
    const listAfterSave = saveActiveAccountNow();
    const key = deriveAccountKey(candidateUser);
    const existing = listAfterSave.find(
      a =>
        a.accountKey === key ||
        (candidateUser.email && a.authUser.email?.toLowerCase() === candidateUser.email.toLowerCase()) ||
        (candidateUser.phone && a.authUser.phone === candidateUser.phone)
    );

    if (existing && !isNewSignup) {
      setAuthUser(existing.authUser);
      applySnapshotToState(existing.snapshot);
      addToast(`Switched to ${existing.storeName} (${existing.shopCategory})`, 'success', toastTitle);
      return;
    }

    // Creating / signing into a brand-new 2nd+ account: isolate its shop snapshot & sync channel!
    if (listAfterSave.length > 0 && (!existing || isNewSignup)) {
      const freshShopSyncId = `shop_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const freshSettings: StoreSettings = {
        ...DEFAULT_SETTINGS,
        ownerName: candidateUser.name,
        phone: candidateUser.phone,
        shopSyncId: freshShopSyncId,
        planSelected: false,
        onboardingCompleted: false
      };
      const freshSnap: AccountStoreSnapshot = {
        settings: freshSettings,
        catalog: DEFAULT_CATALOG,
        deletedProductIds: [],
        bills: DEFAULT_BILLS,
        udhaarKhata: [],
        vendorKhata: [],
        cashBankTransactions: DEFAULT_CASHBANK,
        stockLeakage: [],
        stockPurchases: [],
        walletBalance: 0,
        walletTransactions: []
      };
      setAuthUser(candidateUser);
      applySnapshotToState(freshSnap);
      addToast(toastText, 'success', toastTitle);
      return;
    }

    // First-ever login on clean state
    setAuthUser(candidateUser);
    setSettings(prev => ({
      ...prev,
      ownerName: candidateUser.name || prev.ownerName,
      phone: candidateUser.phone || prev.phone,
      ...(isNewSignup ? { planSelected: false, onboardingCompleted: false } : {})
    }));
    addToast(toastText, 'success', toastTitle);
  }, [saveActiveAccountNow, applySnapshotToState, addToast]);

  const signIn = useCallback((phoneOrEmail: string, name?: string) => {
    const isEmail = phoneOrEmail.includes('@');
    const user: AuthUser = {
      id: `user_${Date.now()}`,
      name: name?.trim() || (isEmail ? phoneOrEmail.split('@')[0] : settings.ownerName) || 'Merchant',
      phone: isEmail ? '' : phoneOrEmail.trim(),
      email: isEmail ? phoneOrEmail.trim() : undefined,
      createdAt: new Date().toISOString()
    };
    activateOrCreateAccount(user, false, `Welcome back${user.name ? `, ${user.name}` : ''}!`, 'Signed In');
  }, [settings.ownerName, activateOrCreateAccount]);

  const signUp = useCallback((name: string, phone: string, email?: string) => {
    const user: AuthUser = {
      id: `user_${Date.now()}`,
      name: name.trim(),
      phone: phone.trim(),
      email: email?.trim() || undefined,
      createdAt: new Date().toISOString()
    };
    activateOrCreateAccount(user, true, `Account created for ${name}! Choose a plan to begin.`, 'Welcome to VaniVyapar');
  }, [activateOrCreateAccount]);

  const signOut = useCallback(() => {
    saveActiveAccountNow();
    setAuthUser(null);
    setSettingsOpen(false);
    setPackagesOpen(false);
    setAccountSwitcherOpen(false);
    setSignOutReminderOpen(false);
    firebaseSignOut(firebaseAuth).catch(() => {});
    addToast('Signed out safely. Your shop data remains saved.', 'info');
  }, [addToast, saveActiveAccountNow]);

  const requestSignOut = useCallback(() => {
    const hasReceivable = stateRef.current.udhaarKhata.some(e => e.totalOutstanding > 0);
    const hasPayable = stateRef.current.vendorKhata.some(v => v.totalPayable > 0);
    if (hasReceivable || hasPayable) {
      setSignOutReminderOpen(true);
      return;
    }
    signOut();
  }, [signOut]);

  const switchAccount = useCallback((accountKey: string) => {
    const listAfterSave = saveActiveAccountNow();
    const target = listAfterSave.find(a => a.accountKey === accountKey);
    if (!target) return;
    setAuthUser(target.authUser);
    applySnapshotToState(target.snapshot);
    setSettingsOpen(false);
    setAccountSwitcherOpen(false);
    setSignOutReminderOpen(false);
    addToast(`Switched to ${target.storeName} (${target.shopCategory})`, 'success', 'Account Changed');
  }, [saveActiveAccountNow, applySnapshotToState, addToast]);

  const removeSavedAccount = useCallback((accountKey: string) => {
    setSavedAccounts(prev => prev.filter(a => a.accountKey !== accountKey));
    addToast('Saved account removed from quick list', 'info');
  }, [addToast]);

  const openAddAccountLogin = useCallback(() => {
    saveActiveAccountNow();
    setSettingsOpen(false);
    setPackagesOpen(false);
    setAccountSwitcherOpen(false);
    setSignOutReminderOpen(false);
    setAuthUser(null);
    firebaseSignOut(firebaseAuth).catch(() => {});
  }, [saveActiveAccountNow]);

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(firebaseAuth, googleAuthProvider);
    const fbUser = cred.user;
    const displayName = fbUser.displayName?.trim() || 'Merchant';
    const user: AuthUser = {
      id: fbUser.uid,
      name: displayName,
      phone: fbUser.phoneNumber || '',
      email: fbUser.email || undefined,
      createdAt: new Date().toISOString()
    };
    activateOrCreateAccount(user, false, `Signed in with Google as ${displayName}`, 'Welcome to VaniVyapar');
  }, [activateOrCreateAccount]);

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

  const applyStarterCatalogForCategory = useCallback((
    category: ShopCategory,
    nextSettingsOverride?: StoreSettings
  ) => {
    const starterItems = getStarterCatalogForCategory(category).map(p => ({
      ...p,
      name: formatProductName(p.name),
      lastUpdated: new Date().toISOString()
    }));
    const targetIds = new Set(starterItems.map(i => i.id));
    const retiredIds = stateRef.current.catalog
      .map(p => p.id)
      .filter(id => !targetIds.has(id));
    const nextDeleted = Array.from(
      new Set([...stateRef.current.deletedProductIds.filter(id => !targetIds.has(id)), ...retiredIds])
    );

    const shouldSwapDemoBills = isSeedDemoBills(stateRef.current.bills);
    const { bills: catBills, stockLeakage: catLeakage } = getStarterBillsAndLeakageForCategory(category);
    const shouldCleanUdhaar = isKiranaUdhaarLeak(stateRef.current.udhaarKhata, category);
    const cleanedUdhaar = shouldCleanUdhaar
      ? filterOutKiranaSeedUdhaar(stateRef.current.udhaarKhata, category)
      : stateRef.current.udhaarKhata;

    mutationVersionRef.current += 1;
    setCatalog(starterItems);
    setActiveBillItems([]);
    setDeletedProductIds(nextDeleted);
    if (shouldSwapDemoBills) {
      setBills(catBills);
      setStockLeakage(catLeakage);
    }
    if (shouldCleanUdhaar) {
      setUdhaarKhata(cleanedUdhaar);
    }
    setTimeout(() => {
      syncPayloadNow({
        ...(nextSettingsOverride ? { settings: nextSettingsOverride } : {}),
        catalog: starterItems,
        deletedProductIds: nextDeleted,
        replaceCatalog: true,
        ...(shouldCleanUdhaar
          ? { udhaarKhata: cleanedUdhaar, replaceUdhaarKhata: true }
          : {}),
        ...(shouldSwapDemoBills
          ? {
              bills: catBills,
              stockLeakage: catLeakage,
              replaceBills: true,
              replaceStockLeakage: true
            }
          : {})
      });
    }, 0);
    return starterItems.length;
  }, [syncPayloadNow]);

  // Auto-heal if current store category is non-Kirana while Kirana seed items or Udhaar leaked in
  useEffect(() => {
    if (settings.shopCategory !== 'Kirana & Grocery' && isKiranaStarterLeak(catalog, settings.shopCategory)) {
      applyStarterCatalogForCategory(settings.shopCategory);
      return;
    }
    if (settings.shopCategory !== 'Kirana & Grocery' && isKiranaUdhaarLeak(udhaarKhata, settings.shopCategory)) {
      const cleaned = filterOutKiranaSeedUdhaar(udhaarKhata, settings.shopCategory);
      mutationVersionRef.current += 1;
      setUdhaarKhata(cleaned);
      setTimeout(() => {
        syncPayloadNow({ udhaarKhata: cleaned, replaceUdhaarKhata: true });
      }, 0);
    }
  }, [settings.shopCategory, catalog, udhaarKhata, applyStarterCatalogForCategory, syncPayloadNow]);

  const switchCatalogToCategory = useCallback((category: ShopCategory, mode: 'replace' | 'merge' = 'replace') => {
    if (mode === 'replace') {
      const count = applyStarterCatalogForCategory(category);
      addToast(`Loaded ${count} ${category} items with GST rates`, 'success', 'Category Stock Updated');
      return;
    }

    const starterItems = getStarterCatalogForCategory(category).map(p => ({
      ...p,
      name: formatProductName(p.name),
      lastUpdated: new Date().toISOString()
    }));
    const existingNames = new Set(stateRef.current.catalog.map(p => p.name.trim().toLowerCase()));
    const toAdd = starterItems.filter(p => !existingNames.has(p.name.trim().toLowerCase()));
    if (toAdd.length === 0) {
      addToast(`All ${category} starter items are already in your stock`, 'info');
      return;
    }

    const merged = [...stateRef.current.catalog, ...toAdd];
    const toAddIds = new Set(toAdd.map(i => i.id));
    const nextDeleted = stateRef.current.deletedProductIds.filter(id => !toAddIds.has(id));

    mutationVersionRef.current += 1;
    setCatalog(merged);
    setDeletedProductIds(nextDeleted);
    addToast(`Added ${toAdd.length} ${category} items with GST rates`, 'success', 'Stock Updated');
    scheduleSyncAfterMutation();
  }, [addToast, applyStarterCatalogForCategory, scheduleSyncAfterMutation]);

  const completeOnboarding = useCallback((profile: Partial<StoreSettings>) => {
    const prevCategory = stateRef.current.settings.shopCategory;
    const targetCategory: ShopCategory = profile.shopCategory || prevCategory || 'Kirana & Grocery';
    const nextSettings: StoreSettings = {
      ...stateRef.current.settings,
      ...profile,
      onboardingCompleted: true
    };
    setSettings(nextSettings);

    if (
      isAllStarterCatalog(stateRef.current.catalog) ||
      isKiranaStarterLeak(stateRef.current.catalog, targetCategory) ||
      targetCategory !== prevCategory
    ) {
      applyStarterCatalogForCategory(targetCategory, nextSettings);
      addToast(
        `${profile.storeName || 'Your shop'} is ready with ${targetCategory} stock & GST!`,
        'success',
        'Shop Profile Saved'
      );
      return;
    }

    addToast(`${profile.storeName || 'Your shop'} is ready!`, 'success', 'Shop Profile Saved');
    scheduleSyncAfterMutation();
  }, [addToast, applyStarterCatalogForCategory, scheduleSyncAfterMutation]);

  // ----- Settings & Language -----
  const updateSettings = useCallback((s: Partial<StoreSettings>) => {
    // Once shop onboarding is completed, shopCategory stays locked so Stock, GST & Khata cannot break
    const isOnboarded = stateRef.current.settings.onboardingCompleted;
    const sanitized: Partial<StoreSettings> = isOnboarded
      ? (({ shopCategory: _locked, ...rest }) => rest)(s)
      : s;
    const nextSettings: StoreSettings = { ...stateRef.current.settings, ...sanitized };
    setSettings(nextSettings);

    if (sanitized.shopSyncId && sanitized.shopSyncId !== stateRef.current.settings.shopSyncId) {
      addToast(`Connected to real-time sync channel: ${sanitized.shopSyncId}`, 'success', 'Branch Sync Updated');
    }

    scheduleSyncAfterMutation();
  }, [addToast, scheduleSyncAfterMutation]);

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
      amount: fromPaisa(toPaisa(input.amount)),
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
    const cleanAmt = fromPaisa(toPaisa(amount));

    const outTx: CashBankTransaction = {
      id: `cb_${Date.now()}_out`,
      createdAt: now,
      account: fromAccount,
      direction: 'out',
      amount: cleanAmt,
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
      amount: cleanAmt,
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
    const deltaPaisa = cashBankTransactions
      .filter(t => t.account === 'Cash')
      .reduce((acc, t) => acc + (t.direction === 'in' ? toPaisa(t.amount) : -toPaisa(t.amount)), 0);
    return fromPaisa(toPaisa(settings.openingCash || 0) + deltaPaisa);
  }, [cashBankTransactions, settings.openingCash]);

  const bankBalance = useMemo(() => {
    const deltaPaisa = cashBankTransactions
      .filter(t => t.account === 'Bank')
      .reduce((acc, t) => acc + (t.direction === 'in' ? toPaisa(t.amount) : -toPaisa(t.amount)), 0);
    return fromPaisa(toPaisa(settings.openingBank || 0) + deltaPaisa);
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
      const normalizedIncomingTag = product.tagId !== undefined ? formatTagId(product.tagId) : undefined;
      const incomingBrandNorm = (product.brand || '').trim().toLowerCase();
      const existingIdx = prev.findIndex(p => {
        if (product.id && p.id === product.id) return true;
        if (!product.id && product.name && p.name.toLowerCase() === product.name.trim().toLowerCase()) {
          const existingBrandNorm = (p.brand || '').trim().toLowerCase();
          if (existingBrandNorm !== incomingBrandNorm) return false;
          if (normalizedIncomingTag && p.tagId && formatTagId(p.tagId) !== normalizedIncomingTag) return false;
          return true;
        }
        return false;
      });
      if (existingIdx >= 0) {
        const existing = prev[existingIdx];
        if (typeof product.stock === 'number' && product.stock !== existing.stock) {
          explicitStockOverrideIdsRef.current.add(existing.id);
        }
        const nextName = formatProductName(product.name || existing.name);
        const nextBrand = product.brand !== undefined ? (product.brand.trim() || undefined) : existing.brand;
        const requestedTag = normalizedIncomingTag !== undefined ? normalizedIncomingTag : (existing.tagId ? formatTagId(existing.tagId) : '');
        const tagConflict = requestedTag ? findTagConflict(requestedTag, prev, existing.id) : undefined;
        const nextTag = (!requestedTag || tagConflict)
          ? generateUniqueTagId(requestedTag || nextName, nextBrand, prev, existing.id)
          : requestedTag;
        const suggestedGst = suggestGstForProduct(nextName, product.category || existing.category);
        const updated: Product = {
          ...existing,
          ...product,
          name: nextName,
          brand: nextBrand,
          tagId: nextTag,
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
        const cleanBrand = product.brand?.trim() || undefined;
        const formattedName = formatProductName(product.name || 'New Item');
        const requestedTag = normalizedIncomingTag || '';
        const tagConflict = requestedTag ? findTagConflict(requestedTag, prev) : undefined;
        const resolvedTag = (!requestedTag || tagConflict)
          ? generateUniqueTagId(requestedTag || formattedName, cleanBrand, prev)
          : requestedTag;
        const autoAliases = product.name ? generateAutoAliases(product.name) : [];
        const brandAliases = cleanBrand
          ? [`${cleanBrand.toLowerCase()} ${formattedName.toLowerCase()}`, `${formattedName.toLowerCase()} ${cleanBrand.toLowerCase()}`]
          : [];
        const mergedAliases = Array.from(new Set([...(product.aliases || []), ...autoAliases, ...brandAliases, resolvedTag.toLowerCase()]));
        const suggestedGst = suggestGstForProduct(product.name || 'New Item', product.category);
        const finalGstRate = typeof product.gstRate === 'number' ? product.gstRate : suggestedGst.gstRate;
        const qty = Math.max(0, Number(product.stock) || 0);
        const rawUnitBuy = Math.max(0, Number(product.buyingPrice) || 0);

        let finalUnitBuy = rawUnitBuy;
        let basePaisa = mulQtyPaisa(rawUnitBuy, qty);
        let gstPaisa = 0;
        let totalPaidPaisa = basePaisa;

        if (rawUnitBuy > 0 && qty > 0 && finalGstRate > 0) {
          if (options?.gstInclusiveBuy) {
            const extracted = extractInclusiveGstPaisa(basePaisa, finalGstRate, 'intra');
            totalPaidPaisa = extracted.totalPaisa;
            basePaisa = extracted.taxablePaisa;
            gstPaisa = extracted.gstPaisa;
          } else {
            const calc = calcExclusiveGstPaisa(basePaisa, finalGstRate, 'intra');
            basePaisa = calc.taxablePaisa;
            gstPaisa = calc.gstPaisa;
            totalPaidPaisa = calc.totalPaisa;
          }
          finalUnitBuy = trackItcSeparately
            ? fromPaisa(Math.round(basePaisa / qty))
            : fromPaisa(Math.round(totalPaidPaisa / qty));
        }

        const baseTotal = fromPaisa(basePaisa);
        const gstTotal = fromPaisa(gstPaisa);
        const totalPaid = fromPaisa(totalPaidPaisa);

        const newId = product.id || `prod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        const newItem: Product = {
          id: newId,
          name: formattedName,
          brand: cleanBrand,
          tagId: resolvedTag,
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
    items.forEach(nextItem => {
      const oldItem = stateRef.current.catalog.find(p => p.id === nextItem.id);
      if (oldItem && oldItem.stock !== nextItem.stock) {
        explicitStockOverrideIdsRef.current.add(nextItem.id);
      }
    });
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
    enqueueStockDelta(productId, delta);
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
  }, [enqueueStockDelta, scheduleSyncAfterMutation]);

  const applyRestock = useCallback((
    productName: string,
    qty: number,
    totalCost?: number,
    options?: RestockOptions
  ): RestockResult => {
    let result!: RestockResult;
    const now = new Date().toISOString();
    const trackItcSeparately = stateRef.current.settings.gstTrackItcSeparately !== false;
    const preMatch = findBestProductMatch(productName, stateRef.current.catalog);
    if (preMatch && qty !== 0) {
      enqueueStockDelta(preMatch.product.id, qty);
    }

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
          let basePaisa = toPaisa(totalCost);
          let totalPaidPaisa = basePaisa;
          let gstPaisa = 0;
          if (itemGstRate > 0) {
            if (options?.gstInclusiveCost) {
              const extracted = extractInclusiveGstPaisa(basePaisa, itemGstRate, options?.supplyType || 'intra');
              basePaisa = extracted.taxablePaisa;
              gstPaisa = extracted.gstPaisa;
              totalPaidPaisa = extracted.totalPaisa;
            } else {
              const calc = calcExclusiveGstPaisa(basePaisa, itemGstRate, options?.supplyType || 'intra');
              basePaisa = calc.taxablePaisa;
              gstPaisa = calc.gstPaisa;
              totalPaidPaisa = calc.totalPaisa;
            }
          }

          const baseCost = fromPaisa(basePaisa);
          const totalPaid = fromPaisa(totalPaidPaisa);
          gstAmt = fromPaisa(gstPaisa);

          // Because ITC tracks GST Paid vs GST Collected separately, do NOT add Input GST to Avg Buy Price when ITC tracking is active.
          const costForAvgPaisa = trackItcSeparately ? basePaisa : totalPaidPaisa;
          batchCostPerUnit = fromPaisa(Math.round(costForAvgPaisa / qty));
          newAvgBuyPrice = calcWeightedAvgBuyRupees(oldStock, oldBuyPrice, qty, fromPaisa(costForAvgPaisa));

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
        let basePaisa = toPaisa(totalCost ?? 0);
        let gstPaisa = 0;
        let totalPaidPaisa = basePaisa;
        if (totalCost !== undefined && qty > 0 && itemGstRate > 0) {
          if (options?.gstInclusiveCost) {
            const extracted = extractInclusiveGstPaisa(basePaisa, itemGstRate, options?.supplyType || 'intra');
            basePaisa = extracted.taxablePaisa;
            gstPaisa = extracted.gstPaisa;
            totalPaidPaisa = extracted.totalPaisa;
          } else {
            const calc = calcExclusiveGstPaisa(basePaisa, itemGstRate, options?.supplyType || 'intra');
            basePaisa = calc.taxablePaisa;
            gstPaisa = calc.gstPaisa;
            totalPaidPaisa = calc.totalPaisa;
          }
        }
        const baseCost = fromPaisa(basePaisa);
        const gstAmt = fromPaisa(gstPaisa);
        const totalPaid = fromPaisa(totalPaidPaisa);
        const costForAvgPaisa = trackItcSeparately ? basePaisa : totalPaidPaisa;
        const unitBuyPrice = qty > 0 && totalCost !== undefined ? fromPaisa(Math.round(costForAvgPaisa / qty)) : 0;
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
    const preDeductMatch = findBestProductMatch(productName, stateRef.current.catalog);
    if (preDeductMatch) {
      enqueueStockDelta(preDeductMatch.product.id, -Math.abs(qty));
    }
    scheduleSyncAfterMutation();
    return result;
  }, [enqueueStockDelta, scheduleSyncAfterMutation]);

  // ----- ACTIVE BILL OPERATIONS -----
  const addItemToBill = useCallback((
    product: Product,
    qty: number = 1,
    meta?: AddBillItemMeta
  ): { success: boolean; message?: string } => {
    const cleanQty = Math.round(qty * 1000) / 1000;
    const alreadyOnBill = activeBillItems.find(i => i.productId === product.id)?.qty ?? 0;
    const totalRequested = Math.round((alreadyOnBill + cleanQty) * 1000) / 1000;
    if (!meta?.skipStockCheck && product.stock >= 0 && totalRequested > product.stock) {
      return {
        success: false,
        message: `Only ${product.stock} unit${product.stock === 1 ? '' : 's'} of ${product.name} in stock (${alreadyOnBill} already on bill).`
      };
    }
    const itemGstRate = product.gstRate ?? suggestGstForProduct(product.name, product.category).gstRate;
    const isLowConfidence = meta?.matchConfidence !== undefined && meta.matchConfidence < 0.82;
    const hasAmbiguity = Boolean(meta?.ambiguityPair);
    const shouldFlag = isLowConfidence || hasAmbiguity;
    const flagReason = hasAmbiguity
      ? `Ambiguous qty: ${meta!.ambiguityPair![0]} vs ${meta!.ambiguityPair![1]}`
      : isLowConfidence
      ? `Low confidence match (${Math.round((meta?.matchConfidence || 0) * 100)}%) — verify SKU`
      : undefined;

    setActiveBillItems(prev => {
      const existingIdx = prev.findIndex(item => item.productId === product.id);
      if (existingIdx >= 0) {
        const item = prev[existingIdx];
        const nextQty = Math.round((item.qty + cleanQty) * 1000) / 1000;
        const subPaisa = mulQtyPaisa(item.sellingPrice, nextQty);
        const tax = calcExclusiveGstPaisa(subPaisa, itemGstRate, 'intra');
        const updated: BillItem = {
          ...item,
          qty: nextQty,
          subtotal: fromPaisa(subPaisa),
          gstRate: itemGstRate,
          gstAmount: fromPaisa(tax.gstPaisa),
          cgstAmount: fromPaisa(tax.cgstPaisa),
          sgstAmount: fromPaisa(tax.sgstPaisa),
          igstAmount: fromPaisa(tax.igstPaisa),
          spokenPhrase: meta?.spokenPhrase || item.spokenPhrase,
          matchConfidence: meta?.matchConfidence ?? item.matchConfidence,
          matchedByAlias: meta?.matchedByAlias ?? item.matchedByAlias,
          matchedByTag: meta?.matchedByTag ?? item.matchedByTag,
          brand: product.brand || item.brand,
          tagId: product.tagId || item.tagId,
          ambiguityPair: meta?.ambiguityPair || item.ambiguityPair,
          flagged: shouldFlag || item.flagged,
          flagReason: flagReason || item.flagReason
        };
        const next = [...prev];
        next[existingIdx] = updated;
        return next;
      } else {
        const subPaisa = mulQtyPaisa(product.sellingPrice, cleanQty);
        const tax = calcExclusiveGstPaisa(subPaisa, itemGstRate, 'intra');
        return [...prev, {
          productId: product.id,
          name: product.name,
          brand: product.brand,
          tagId: product.tagId,
          qty: cleanQty,
          unit: product.unit,
          sellingPrice: product.sellingPrice,
          buyingPriceSnapshot: product.buyingPrice,
          subtotal: fromPaisa(subPaisa),
          gstRate: itemGstRate,
          gstAmount: fromPaisa(tax.gstPaisa),
          cgstAmount: fromPaisa(tax.cgstPaisa),
          sgstAmount: fromPaisa(tax.sgstPaisa),
          igstAmount: fromPaisa(tax.igstPaisa),
          spokenPhrase: meta?.spokenPhrase,
          matchConfidence: meta?.matchConfidence,
          matchedByAlias: meta?.matchedByAlias,
          matchedByTag: meta?.matchedByTag,
          ambiguityPair: meta?.ambiguityPair,
          flagged: shouldFlag,
          flagReason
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
    barcode?: string,
    brand?: string,
    tagId?: string
  ): Product => {
    const cleanQty = Math.round(qty * 1000) / 1000;
    const formattedName = formatProductName(name);
    const cleanBrand = brand?.trim() || undefined;
    const requestedTag = tagId ? formatTagId(tagId) : '';
    const existingCatalog = stateRef.current.catalog;
    const resolvedTag = (!requestedTag || findTagConflict(requestedTag, existingCatalog))
      ? generateUniqueTagId(requestedTag || formattedName, cleanBrand, existingCatalog)
      : requestedTag;
    const autoAliases = generateAutoAliases(formattedName);
    const brandAliases = cleanBrand
      ? [`${cleanBrand.toLowerCase()} ${formattedName.toLowerCase()}`, `${formattedName.toLowerCase()} ${cleanBrand.toLowerCase()}`]
      : [];
    const suggested = suggestGstForProduct(formattedName);
    const resolvedGstRate = typeof gstRate === 'number' ? gstRate : suggested.gstRate;
    const cleanPrice = fromPaisa(toPaisa(price));
    const newProduct: Product = {
      id: `prod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: formattedName,
      brand: cleanBrand,
      tagId: resolvedTag,
      aliases: Array.from(new Set([...autoAliases, ...brandAliases, resolvedTag.toLowerCase()])),
      buyingPrice: 0,
      sellingPrice: cleanPrice,
      stock: Math.max(10, Math.ceil(cleanQty)),
      lowStockThreshold: 5,
      gstRate: resolvedGstRate,
      hsnCode: suggested.hsnCode,
      barcode: barcode?.trim() || undefined,
      unit: unit || 'pcs',
      category: 'General',
      lastUpdated: new Date().toISOString()
    };
    const subPaisa = mulQtyPaisa(cleanPrice, cleanQty);
    const tax = calcExclusiveGstPaisa(subPaisa, resolvedGstRate, 'intra');
    setCatalog(prev => [newProduct, ...prev]);
    setActiveBillItems(prev => [...prev, {
      productId: newProduct.id,
      name: newProduct.name,
      brand: newProduct.brand,
      tagId: newProduct.tagId,
      qty: cleanQty,
      unit: newProduct.unit,
      sellingPrice: cleanPrice,
      buyingPriceSnapshot: 0,
      subtotal: fromPaisa(subPaisa),
      gstRate: resolvedGstRate,
      gstAmount: fromPaisa(tax.gstPaisa),
      cgstAmount: fromPaisa(tax.cgstPaisa),
      sgstAmount: fromPaisa(tax.sgstPaisa),
      igstAmount: fromPaisa(tax.igstPaisa)
    }]);
    scheduleSyncAfterMutation();
    return newProduct;
  }, [scheduleSyncAfterMutation]);

  const updateBillItemQty = useCallback((
    productId: string,
    qty: number,
    options?: { skipStockCheck?: boolean }
  ): { success: boolean; message?: string } => {
    const cleanQty = Math.round(qty * 1000) / 1000;
    if (cleanQty <= 0) {
      setActiveBillItems(prev => prev.filter(i => i.productId !== productId));
      return { success: true };
    }
    const product = catalog.find(p => p.id === productId);
    if (!options?.skipStockCheck && product && product.stock >= 0 && cleanQty > product.stock) {
      return {
        success: false,
        message: `Only ${product.stock} unit${product.stock === 1 ? '' : 's'} of ${product.name} available in stock.`
      };
    }
    setActiveBillItems(prev => prev.map(item => {
      if (item.productId !== productId) return item;
      const subPaisa = mulQtyPaisa(item.sellingPrice, cleanQty);
      const gstRate = item.gstRate ?? 0;
      const tax = calcExclusiveGstPaisa(subPaisa, gstRate, 'intra');
      return {
        ...item,
        qty: cleanQty,
        subtotal: fromPaisa(subPaisa),
        gstAmount: fromPaisa(tax.gstPaisa),
        cgstAmount: fromPaisa(tax.cgstPaisa),
        sgstAmount: fromPaisa(tax.sgstPaisa),
        igstAmount: fromPaisa(tax.igstPaisa)
      };
    }));
    return { success: true };
  }, [catalog]);

  const swapBillItemSku = useCallback((oldProductId: string, newProduct: Product, spokenPhraseOverride?: string) => {
    const oldItem = activeBillItems.find(i => i.productId === oldProductId);
    if (!oldItem) return;
    const phraseToLearn = spokenPhraseOverride || oldItem.spokenPhrase || oldItem.name;
    if (phraseToLearn && newProduct.id !== oldProductId) {
      saveMerchantVocabAlias(phraseToLearn, newProduct.id);
      addToast(`Learned voice alias: "${normalizeText(phraseToLearn)}" → ${newProduct.name}`, 'info', 'Shop Vocabulary Saved');
    }

    const itemGstRate = newProduct.gstRate ?? suggestGstForProduct(newProduct.name, newProduct.category).gstRate;
    setActiveBillItems(prev => {
      const existingTarget = prev.find(i => i.productId === newProduct.id && i.productId !== oldProductId);
      if (existingTarget) {
        const mergedQty = Math.round((existingTarget.qty + oldItem.qty) * 1000) / 1000;
        const subPaisa = mulQtyPaisa(newProduct.sellingPrice, mergedQty);
        const tax = calcExclusiveGstPaisa(subPaisa, itemGstRate, 'intra');
        return prev
          .filter(i => i.productId !== oldProductId)
          .map(i => i.productId === newProduct.id ? {
            ...i,
            qty: mergedQty,
            subtotal: fromPaisa(subPaisa),
            gstRate: itemGstRate,
            gstAmount: fromPaisa(tax.gstPaisa),
            cgstAmount: fromPaisa(tax.cgstPaisa),
            sgstAmount: fromPaisa(tax.sgstPaisa),
            igstAmount: fromPaisa(tax.igstPaisa),
            flagged: false,
            flagReason: undefined,
            ambiguityPair: undefined
          } : i);
      }
      const subPaisa = mulQtyPaisa(newProduct.sellingPrice, oldItem.qty);
      const tax = calcExclusiveGstPaisa(subPaisa, itemGstRate, 'intra');
      return prev.map(i => i.productId === oldProductId ? {
        ...i,
        productId: newProduct.id,
        name: newProduct.name,
        brand: newProduct.brand,
        tagId: newProduct.tagId,
        unit: newProduct.unit,
        sellingPrice: newProduct.sellingPrice,
        buyingPriceSnapshot: newProduct.buyingPrice,
        subtotal: fromPaisa(subPaisa),
        gstRate: itemGstRate,
        gstAmount: fromPaisa(tax.gstPaisa),
        cgstAmount: fromPaisa(tax.cgstPaisa),
        sgstAmount: fromPaisa(tax.sgstPaisa),
        igstAmount: fromPaisa(tax.igstPaisa),
        flagged: false,
        flagReason: undefined,
        ambiguityPair: undefined,
        matchedByAlias: true,
        matchedByTag: false
      } : i);
    });
  }, [activeBillItems, saveMerchantVocabAlias, addToast]);

  const resolveBillItemFlag = useCallback((productId: string, overrideQty?: number) => {
    setActiveBillItems(prev => prev.map(item => {
      if (item.productId !== productId) return item;
      const nextQty = overrideQty !== undefined ? Math.round(overrideQty * 1000) / 1000 : item.qty;
      const subPaisa = mulQtyPaisa(item.sellingPrice, nextQty);
      const tax = calcExclusiveGstPaisa(subPaisa, item.gstRate ?? 0, 'intra');
      return {
        ...item,
        qty: nextQty,
        subtotal: fromPaisa(subPaisa),
        gstAmount: fromPaisa(tax.gstPaisa),
        cgstAmount: fromPaisa(tax.cgstPaisa),
        sgstAmount: fromPaisa(tax.sgstPaisa),
        igstAmount: fromPaisa(tax.igstPaisa),
        flagged: false,
        flagReason: undefined,
        ambiguityPair: undefined,
        confirmed: true
      };
    }));
  }, []);

  const removeBillItem = useCallback((productId: string) => {
    setActiveBillItems(prev => prev.filter(i => i.productId !== productId));
  }, []);

  const clearActiveBill = useCallback(() => setActiveBillItems([]), []);

  // Enrich active bill items dynamically with each catalog product's GST % using integer-paisa math
  const activeBillItemsWithGst = useMemo(() => {
    return activeBillItems.map(item => {
      const prod = catalog.find(p => p.id === item.productId);
      const gstRate = prod?.gstRate ?? item.gstRate ?? suggestGstForProduct(item.name, prod?.category).gstRate;
      const subPaisa = mulQtyPaisa(item.sellingPrice, item.qty);
      const tax = calcExclusiveGstPaisa(subPaisa, gstRate, 'intra');
      return {
        ...item,
        subtotal: fromPaisa(subPaisa),
        gstRate,
        gstAmount: fromPaisa(tax.gstPaisa),
        cgstAmount: fromPaisa(tax.cgstPaisa),
        sgstAmount: fromPaisa(tax.sgstPaisa),
        igstAmount: fromPaisa(tax.igstPaisa)
      };
    });
  }, [activeBillItems, catalog]);

  const billSubtotal = useMemo(() => {
    const sumPaisa = activeBillItemsWithGst.reduce((acc, item) => acc + toPaisa(item.subtotal), 0);
    return fromPaisa(sumPaisa);
  }, [activeBillItemsWithGst]);

  const billGstAmount = useMemo(() => {
    const sumPaisa = activeBillItemsWithGst.reduce((acc, item) => acc + toPaisa(item.gstAmount || 0), 0);
    return fromPaisa(sumPaisa);
  }, [activeBillItemsWithGst]);

  const grandTotal = useMemo(() => {
    return fromPaisa(toPaisa(billSubtotal) + toPaisa(billGstAmount));
  }, [billSubtotal, billGstAmount]);

  const totalCostSnapshot = useMemo(() => {
    const costPaisa = activeBillItemsWithGst.reduce(
      (acc, item) => acc + mulQtyPaisa(item.buyingPriceSnapshot, item.qty),
      0
    );
    return fromPaisa(costPaisa);
  }, [activeBillItemsWithGst]);

  // ----- CHECKOUT (Idempotent + Integer-Paisa Math + Explicit UPI Verification + Returns) -----
  const checkoutBill = useCallback((
    paymentMode: BillPaymentMode = 'Cash',
    customerName?: string,
    customerPhone?: string,
    options?: BillCheckoutOptions
  ): Bill | null => {
    if (activeBillItemsWithGst.length === 0) return null;

    const idempotencyKey = options?.idempotencyKey || generateIdempotencyUUID();
    const existingDuplicate = stateRef.current.bills.find(b => b.idempotencyKey === idempotencyKey);
    if (existingDuplicate || processedIdempotencyKeysRef.current.has(idempotencyKey)) {
      if (existingDuplicate) {
        setLastCompletedBill(existingDuplicate);
        setActiveBillItems([]);
        return existingDuplicate;
      }
      return null;
    }

    const txType: BillTransactionType = options?.transactionType || 'SALE';
    const supplyType = options?.supplyType || 'intra';

    // Explicit UPI verification guard for sales
    if (paymentMode === 'UPI' && txType === 'SALE' && options?.upiPaymentStatus !== 'MERCHANT_CONFIRMED') {
      addToast('Tap "Confirm Payment Received" after verifying UPI payment.', 'warning', 'UPI Verification Required');
      return null;
    }

    processedIdempotencyKeysRef.current.add(idempotencyKey);
    mutationVersionRef.current += 1;

    const year = new Date().getFullYear();
    const count = stateRef.current.bills.length + 1;
    const devSuffix = deviceClientIdRef.current.slice(-2).toUpperCase();
    const billPrefix = txType === 'RETURN' ? 'RET' : 'INV';
    const billId = `${billPrefix}-${year}-${String(count).padStart(4, '0')}-${devSuffix}`;
    const now = new Date().toISOString();

    let subtotalPaisa = 0;
    let gstPaisa = 0;
    let cgstPaisa = 0;
    let sgstPaisa = 0;
    let igstPaisa = 0;
    let totalCostPaisa = 0;

    const sign = txType === 'RETURN' ? -1 : 1;

    const finalisedItems: BillItem[] = activeBillItemsWithGst.map(item => {
      const lineSubPaisa = mulQtyPaisa(item.sellingPrice, item.qty);
      const lineTax = calcExclusiveGstPaisa(lineSubPaisa, item.gstRate ?? 0, supplyType);
      const lineCostPaisa = mulQtyPaisa(item.buyingPriceSnapshot, item.qty);

      subtotalPaisa += lineSubPaisa;
      gstPaisa += lineTax.gstPaisa;
      cgstPaisa += lineTax.cgstPaisa;
      sgstPaisa += lineTax.sgstPaisa;
      igstPaisa += lineTax.igstPaisa;
      totalCostPaisa += lineCostPaisa;

      return {
        ...item,
        subtotal: fromPaisa(sign * lineSubPaisa),
        gstAmount: fromPaisa(sign * lineTax.gstPaisa),
        cgstAmount: fromPaisa(sign * lineTax.cgstPaisa),
        sgstAmount: fromPaisa(sign * lineTax.sgstPaisa),
        igstAmount: fromPaisa(sign * lineTax.igstPaisa),
        confirmed: true,
        flagged: false
      };
    });

    const totalPaisa = subtotalPaisa + gstPaisa;
    const totalProfitPaisa = subtotalPaisa - totalCostPaisa;
    const effectiveRate = subtotalPaisa > 0 ? Math.round((gstPaisa / subtotalPaisa) * 10000) / 100 : 0;

    const newBill: Bill = {
      id: billId,
      idempotencyKey,
      billingStage: 'FINALISED',
      upiPaymentStatus: paymentMode === 'UPI' ? (options?.upiPaymentStatus || 'MERCHANT_CONFIRMED') : undefined,
      transactionType: txType,
      createdAt: now,
      paymentMode,
      items: finalisedItems,
      subtotalAmount: fromPaisa(sign * subtotalPaisa),
      gstAmount: fromPaisa(sign * gstPaisa),
      cgstAmount: fromPaisa(sign * cgstPaisa),
      sgstAmount: fromPaisa(sign * sgstPaisa),
      igstAmount: fromPaisa(sign * igstPaisa),
      gstRateApplied: effectiveRate,
      supplyType,
      totalAmount: fromPaisa(sign * totalPaisa),
      totalCost: fromPaisa(sign * totalCostPaisa),
      totalProfit: fromPaisa(sign * totalProfitPaisa),
      customerPhone: customerPhone || undefined,
      customerName: customerName || undefined,
      isDelivery: options?.isDelivery || false,
      deliveryAddress: options?.deliveryAddress || undefined,
      udhaarSettled: false
    };

    // 1. Compute updated stock catalog immediately (deduct on SALE, restock on RETURN)
    const nextCatalog = stateRef.current.catalog.map(p => {
      const matchingLines = activeBillItemsWithGst.filter(l => l.productId === p.id);
      if (matchingLines.length === 0) return p;
      const lineQty = matchingLines.reduce((acc, l) => acc + l.qty, 0);
      const nextStock = txType === 'RETURN'
        ? Math.round((p.stock + lineQty) * 1000) / 1000
        : Math.max(0, Math.round((p.stock - lineQty) * 1000) / 1000);
      return {
        ...p,
        stock: nextStock,
        lastUpdated: now
      };
    });

    // 2. Compute updated leakage
    const nextLeakage = [...stateRef.current.stockLeakage];
    activeBillItemsWithGst.forEach(line => {
      const lineSubPaisa = mulQtyPaisa(line.sellingPrice, line.qty);
      const idx = nextLeakage.findIndex(r => r.productId === line.productId);
      if (idx >= 0) {
        const curPaisa = toPaisa(nextLeakage[idx].billedOutflowValue);
        const nextVal = fromPaisa(Math.max(0, curPaisa + sign * lineSubPaisa));
        nextLeakage[idx] = { ...nextLeakage[idx], billedOutflowValue: nextVal };
      } else if (txType === 'SALE') {
        nextLeakage.push({
          productId: line.productId,
          productName: line.name,
          billedOutflowValue: fromPaisa(lineSubPaisa),
          unbildedReductionValue: 0
        });
      }
    });

    // 3. Compute updated Udhaar or Cash/Bank (integer-paisa math)
    let nextUdhaar = [...stateRef.current.udhaarKhata];
    let nextCashBank = [...stateRef.current.cashBankTransactions];
    const absTotalRupees = fromPaisa(totalPaisa);

    if (paymentMode === 'Udhaar' && customerName) {
      const idx = nextUdhaar.findIndex(e => e.customerName.toLowerCase() === customerName.toLowerCase());
      if (txType === 'RETURN') {
        if (idx >= 0) {
          const entry = nextUdhaar[idx];
          const nextOutstandingPaisa = Math.max(0, toPaisa(entry.totalOutstanding) - totalPaisa);
          const creditRecord = {
            id: `ret_${Date.now()}`,
            amount: absTotalRupees,
            paymentMode: 'Cash' as const,
            createdAt: now,
            note: `Wapas Liya Return (${billId})`
          };
          nextUdhaar[idx] = {
            ...entry,
            bills: [...entry.bills, newBill],
            settlements: [creditRecord, ...(entry.settlements || [])],
            totalOutstanding: fromPaisa(nextOutstandingPaisa),
            lastUpdated: now
          };
        }
      } else {
        if (idx >= 0) {
          const entry = nextUdhaar[idx];
          nextUdhaar[idx] = {
            ...entry,
            phone: customerPhone || entry.phone,
            bills: [...entry.bills, newBill],
            totalOutstanding: fromPaisa(toPaisa(entry.totalOutstanding) + totalPaisa),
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
            totalOutstanding: absTotalRupees,
            createdAt: now,
            lastBilledAt: now,
            lastUpdated: now
          });
        }
      }
    } else if (paymentMode === 'Cash') {
      nextCashBank.unshift({
        id: `cb_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        createdAt: now,
        account: 'Cash',
        direction: txType === 'RETURN' ? 'out' : 'in',
        amount: absTotalRupees,
        category: 'Sale',
        description: txType === 'RETURN'
          ? `Wapas Liya Return ${billId}${customerName ? ` (${customerName})` : ''}`
          : `Bill ${billId}${customerName ? ` (${customerName})` : ''}`,
        partyName: customerName,
        paymentMode: 'Cash',
        referenceId: billId
      });
    } else if (paymentMode === 'UPI' || paymentMode === 'Card') {
      nextCashBank.unshift({
        id: `cb_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        createdAt: now,
        account: 'Bank',
        direction: txType === 'RETURN' ? 'out' : 'in',
        amount: absTotalRupees,
        category: 'Sale',
        description: txType === 'RETURN'
          ? `Wapas Liya Return ${billId} via ${paymentMode}${customerName ? ` (${customerName})` : ''}`
          : `Bill ${billId} via ${paymentMode}${customerName ? ` (${customerName})` : ''}`,
        partyName: customerName,
        paymentMode,
        referenceId: billId
      });
    }

    const nextBills = [newBill, ...stateRef.current.bills];

    // Enqueue atomic stock deltas so concurrent sales/returns on multiple devices never overwrite each other
    stateRef.current.catalog.forEach(p => {
      const matchingLines = activeBillItemsWithGst.filter(l => l.productId === p.id);
      if (matchingLines.length > 0) {
        const qty = matchingLines.reduce((acc, l) => acc + l.qty, 0);
        if (qty > 0) enqueueStockDelta(p.id, txType === 'RETURN' ? qty : -qty);
      }
    });

    // Commit to React state immediately
    setCatalog(nextCatalog);
    setStockLeakage(nextLeakage);
    setUdhaarKhata(nextUdhaar);
    setCashBankTransactions(nextCashBank);
    setBills(nextBills);
    setLastCompletedBill(newBill);
    setActiveBillItems([]);

    // Atomic real-time sync to backend + live SSE push to all connected devices
    syncPayloadNow({
      catalog: nextCatalog,
      bills: nextBills,
      udhaarKhata: nextUdhaar,
      cashBankTransactions: nextCashBank,
      stockLeakage: nextLeakage
    });

    addToast(
      txType === 'RETURN'
        ? `Return ${billId} saved! Stock restocked & ${paymentMode} refunded.`
        : `Bill ${billId} saved! Stock & ledger updated.`,
      'success',
      txType === 'RETURN' ? 'Return Completed' : 'Bill Completed'
    );
    return newBill;
  }, [activeBillItemsWithGst, addToast, enqueueStockDelta, syncPayloadNow]);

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
    const cleanAmt = fromPaisa(toPaisa(amount));
    const charge = { id: `chg_${Date.now()}`, amount: cleanAmt, note: note || 'Credit entry', createdAt: now };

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
          totalOutstanding: addRupees(entry.totalOutstanding, charge.amount),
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
    const outstandingPaisa = toPaisa(target.totalOutstanding);
    const requestedPaisa = amount !== undefined ? Math.min(outstandingPaisa, Math.max(0, toPaisa(amount))) : outstandingPaisa;
    const settledAmt = fromPaisa(requestedPaisa);
    const nextOutstanding = fromPaisa(Math.max(0, outstandingPaisa - requestedPaisa));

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
    const cleanPaisa = toPaisa(input.amount);
    const cleanAmt = fromPaisa(cleanPaisa);
    const gstRate = input.gstRate ?? 0;
    const gstAmount = input.skipGstCredit || gstRate <= 0
      ? 0
      : fromPaisa(extractInclusiveGstPaisa(cleanPaisa, gstRate, input.supplyType || 'intra').gstPaisa);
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
          totalPayable: isUdhaar ? addRupees(existing.totalPayable, cleanAmt) : existing.totalPayable,
          totalPaid: !isUdhaar ? addRupees(existing.totalPaid, cleanAmt) : existing.totalPaid,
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
    const payablePaisa = toPaisa(target.totalPayable);
    const paidPaisa = Math.min(payablePaisa, Math.max(0, toPaisa(amount)));
    const paidAmt = fromPaisa(paidPaisa);
    const nextPayable = fromPaisa(Math.max(0, payablePaisa - paidPaisa));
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
      totalPaid: addRupees(v.totalPaid, paidAmt),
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

  // ----- BACKUP & RESTORE (.json with schema validation) -----
  const exportFullBackup = useCallback((): ShopBackupPayload => {
    const s = stateRef.current;
    return {
      app: 'VaniVyapar',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      data: {
        settings: s.settings,
        catalog: s.catalog,
        deletedProductIds: s.deletedProductIds,
        bills: s.bills,
        udhaarKhata: s.udhaarKhata,
        vendorKhata: s.vendorKhata,
        cashBankTransactions: s.cashBankTransactions,
        stockLeakage: s.stockLeakage,
        stockPurchases: s.stockPurchases,
        walletBalance: s.walletBalance,
        walletTransactions: s.walletTransactions,
        merchantVocabAliases: s.merchantVocabAliases
      }
    };
  }, []);

  const importFullBackup = useCallback(async (rawJson: string): Promise<{ success: boolean; message: string }> => {
    try {
      const parsed = JSON.parse(rawJson);
      if (!parsed || typeof parsed !== 'object') {
        return { success: false, message: 'Invalid backup file: expected JSON object.' };
      }
      if (parsed.app !== 'VaniVyapar' || parsed.schemaVersion !== 1 || !parsed.data || typeof parsed.data !== 'object') {
        return { success: false, message: 'Schema mismatch: not a valid VaniVyapar v1 shop backup.' };
      }
      const d = parsed.data;
      if (!d.settings || typeof d.settings !== 'object' || typeof d.settings.storeName !== 'string') {
        return { success: false, message: 'Invalid backup schema: missing store settings.' };
      }
      const requiredArrays = [
        'catalog',
        'bills',
        'udhaarKhata',
        'vendorKhata',
        'cashBankTransactions',
        'stockPurchases'
      ] as const;
      for (const field of requiredArrays) {
        if (!Array.isArray(d[field])) {
          return { success: false, message: `Invalid backup schema: "${field}" must be a list.` };
        }
      }
      if (d.merchantVocabAliases !== undefined && (typeof d.merchantVocabAliases !== 'object' || Array.isArray(d.merchantVocabAliases))) {
        return { success: false, message: 'Invalid backup schema: "merchantVocabAliases" must be a dictionary.' };
      }

      const nextSettings: StoreSettings = { ...DEFAULT_SETTINGS, ...d.settings };
      const nextCatalog = enrichCatalogDefaults(d.catalog);
      const nextDeleted: string[] = Array.isArray(d.deletedProductIds) ? d.deletedProductIds : [];
      const nextBills: Bill[] = d.bills;
      const nextUdhaar: UdhaarEntry[] = d.udhaarKhata;
      const nextVendors: VendorEntry[] = d.vendorKhata;
      const nextCashBank: CashBankTransaction[] = d.cashBankTransactions;
      const nextLeakage: StockLeakageRecord[] = Array.isArray(d.stockLeakage) ? d.stockLeakage : [];
      const nextPurchases: StockPurchaseRecord[] = d.stockPurchases;
      const nextWalletBal = typeof d.walletBalance === 'number' && Number.isFinite(d.walletBalance) ? d.walletBalance : 0;
      const nextWalletTxns: WalletTransaction[] = Array.isArray(d.walletTransactions) ? d.walletTransactions : [];
      const nextAliases: Record<string, string> = d.merchantVocabAliases || {};

      mutationVersionRef.current += 1;
      processedIdempotencyKeysRef.current = new Set(
        nextBills.map(b => b.idempotencyKey).filter((k): k is string => Boolean(k))
      );

      setSettings(nextSettings);
      setCatalog(nextCatalog);
      setDeletedProductIds(nextDeleted);
      setBills(nextBills);
      setUdhaarKhata(nextUdhaar);
      setVendorKhata(nextVendors);
      setCashBankTransactions(nextCashBank);
      setStockLeakage(nextLeakage);
      setStockPurchases(nextPurchases);
      setWalletBalance(nextWalletBal);
      setWalletTransactions(nextWalletTxns);
      setMerchantVocabAliases(nextAliases);
      setActiveBillItems([]);
      setLastCompletedBill(null);

      await Promise.all([
        idbSet(STORAGE_KEY_SETTINGS, nextSettings),
        idbSet(STORAGE_KEY_CATALOG, nextCatalog),
        idbSet(STORAGE_KEY_DELETED, nextDeleted),
        idbSet(STORAGE_KEY_BILLS, nextBills),
        idbSet(STORAGE_KEY_UDHAAR, nextUdhaar),
        idbSet(STORAGE_KEY_VENDORS, nextVendors),
        idbSet(STORAGE_KEY_CASHBANK, nextCashBank),
        idbSet(STORAGE_KEY_LEAKAGE, nextLeakage),
        idbSet(STORAGE_KEY_STOCK_PURCHASES, nextPurchases),
        idbSet(STORAGE_KEY_WALLET_BALANCE, nextWalletBal),
        idbSet(STORAGE_KEY_WALLET_TXNS, nextWalletTxns),
        idbSet(STORAGE_KEY_ALIASES, nextAliases)
      ]);

      addToast(
        `Restored ${nextCatalog.length} SKUs, ${nextBills.length} bills & ${nextUdhaar.length} Udhaar accounts!`,
        'success',
        'Backup Restored'
      );
      scheduleSyncAfterMutation();
      return {
        success: true,
        message: `Restored ${nextCatalog.length} products, ${nextBills.length} bills, and ${nextUdhaar.length} Udhaar entries.`
      };
    } catch {
      return { success: false, message: 'Failed to parse backup JSON file.' };
    }
  }, [addToast, scheduleSyncAfterMutation]);

  // ----- RESET -----
  const resetAllData = useCallback(() => {
    mutationVersionRef.current += 1;
    processedIdempotencyKeysRef.current.clear();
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
    setMerchantVocabAliases({});
    const keysToClear = [
      STORAGE_KEY_CATALOG,
      STORAGE_KEY_DELETED,
      STORAGE_KEY_BILLS,
      STORAGE_KEY_UDHAAR,
      STORAGE_KEY_VENDORS,
      STORAGE_KEY_CASHBANK,
      STORAGE_KEY_LEAKAGE,
      STORAGE_KEY_STOCK_PURCHASES,
      STORAGE_KEY_WALLET_BALANCE,
      STORAGE_KEY_WALLET_TXNS,
      STORAGE_KEY_ALIASES
    ];
    keysToClear.forEach(k => {
      idbRemove(k);
      try { localStorage.removeItem(k); } catch {}
    });
    fetch('/api/reset', { method: 'POST' }).catch(() => {});
    addToast('Store reset to clean demo state', 'info');
  }, [addToast]);

  return (
    <StoreContext.Provider
      value={{
        authUser,
        savedAccounts,
        signIn,
        signInWithGoogle,
        signUp,
        signOut,
        requestSignOut,
        switchAccount,
        removeSavedAccount,
        openAddAccountLogin,
        selectPlan,
        completeOnboarding,
        isSettingsOpen,
        setSettingsOpen,
        isPackagesOpen,
        setPackagesOpen,
        isShopCardOpen,
        setShopCardOpen,
        isAccountSwitcherOpen,
        setAccountSwitcherOpen,
        isSignOutReminderOpen,
        setSignOutReminderOpen,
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
        liveConnectedDevices,
        triggerManualSync,
        storageEngine,
        storageReady,
        merchantVocabAliases,
        saveMerchantVocabAlias,
        removeMerchantVocabAlias,
        catalog,
        createOrUpdateProduct,
        deleteProduct,
        bulkUpdateCatalog,
        switchCatalogToCategory,
        adjustStockStepper,
        applyRestock,
        deductStock,
        recordUnbilledStockReduction,
        activeBillItems: activeBillItemsWithGst,
        addItemToBill,
        addCustomItemToBill,
        updateBillItemQty,
        swapBillItemSku,
        resolveBillItemFlag,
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
        exportFullBackup,
        importFullBackup,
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
