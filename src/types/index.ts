// ============================================================
// Types for VaniVyapar v3 — Calm Retail OS & Digital Khata
// ============================================================

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
  email?: string;
  createdAt: string;
}

export interface AccountStoreSnapshot {
  settings: StoreSettings;
  catalog: Product[];
  deletedProductIds: string[];
  bills: Bill[];
  udhaarKhata: UdhaarEntry[];
  vendorKhata: VendorEntry[];
  cashBankTransactions: CashBankTransaction[];
  stockLeakage: StockLeakageRecord[];
  stockPurchases: StockPurchaseRecord[];
  walletBalance: number;
  walletTransactions: WalletTransaction[];
  merchantVocabAliases?: Record<string, string>;
}

export interface SavedAccountProfile {
  accountKey: string;
  authUser: AuthUser;
  storeName: string;
  shopCategory: ShopCategory;
  shopSyncId: string;
  lastUsedAt: string;
  snapshot: AccountStoreSnapshot;
}

export type ShopCategory =
  | 'Kirana & Grocery'
  | 'Pharmacy & Medical'
  | 'Clothing & Apparel'
  | 'Electronics & Mobile'
  | 'Hardware & Electrical'
  | 'Stationery & Books'
  | 'Bakery & Dairy'
  | 'Salon & Beauty'
  | 'Cafe & Restaurant'
  | 'General & Other';

export interface Product {
  id: string;
  name: string;
  brand?: string;
  tagId?: string;
  aliases: string[];
  buyingPrice: number;
  sellingPrice: number;
  stock: number;
  lowStockThreshold?: number;
  gstRate?: number; // 0, 3, 5, 12, 18, 28
  hsnCode?: string;
  barcode?: string;
  category?: string;
  lastUpdated?: string;
  unit?: string; // e.g. "kg", "pkt", "pcs"
}

export type BillingStage = 'DRAFT' | 'CONFIRMED' | 'FINALISED';
export type UpiVerificationStatus = 'QR_GENERATED' | 'CUSTOMER_INITIATED' | 'MERCHANT_CONFIRMED';
export type BillTransactionType = 'SALE' | 'RETURN';

export interface BillItem {
  productId: string;
  name: string;
  brand?: string;
  tagId?: string;
  qty: number;
  unit?: string;
  sellingPrice: number;
  buyingPriceSnapshot: number;
  subtotal: number;
  gstRate?: number;
  gstAmount?: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  flagged?: boolean;
  flagReason?: string;
  confirmed?: boolean;
  spokenPhrase?: string;
  matchConfidence?: number;
  matchedByAlias?: boolean;
  matchedByTag?: boolean;
  ambiguityPair?: [number, number];
}

export type BillPaymentMode = 'Cash' | 'UPI' | 'Card' | 'Udhaar';
export type SettlementPaymentMode = 'Cash' | 'UPI' | 'Card';

export interface Bill {
  id: string;
  idempotencyKey?: string;
  billingStage?: BillingStage;
  upiPaymentStatus?: UpiVerificationStatus;
  transactionType?: BillTransactionType;
  createdAt: string;
  paymentMode: BillPaymentMode;
  items: BillItem[];
  subtotalAmount?: number;
  gstAmount?: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  gstRateApplied?: number;
  supplyType?: 'intra' | 'inter';
  totalAmount: number;
  totalCost: number;
  totalProfit: number;
  customerPhone?: string;
  customerName?: string;
  isDelivery?: boolean;
  deliveryAddress?: string;
  udhaarSettled?: boolean;
}

export interface SettlementRecord {
  id: string;
  amount: number;
  paymentMode: SettlementPaymentMode;
  createdAt: string;
  note?: string;
  upiIdUsed?: string;
}

// Customer Udhaar (Selling on Credit — Lena Hai / You Will Get)
export interface UdhaarEntry {
  id: string;
  customerName: string;
  phone?: string;
  upiId?: string;
  creditLimit?: number | null; // optional per-customer credit limit in INR
  bills: Bill[];
  manualCharges?: Array<{ id: string; amount: number; note: string; createdAt: string }>;
  settlements?: SettlementRecord[];
  totalOutstanding: number;
  createdAt: string;
  lastBilledAt?: string;
  lastSettledAt?: string;
  settlementDurationsDays?: number[];
  lastUpdated: string;
}

// Vendor / Supplier Purchase & Udhaar (Buying — Dena Hai / You Will Give)
export interface VendorPurchase {
  id: string;
  createdAt: string;
  description: string;
  amount: number;
  gstRate?: number;
  gstAmount?: number;
  supplyType?: 'intra' | 'inter';
  paymentMode: 'Udhaar' | 'Cash' | 'UPI' | 'Card';
  dueDate?: string;
  skipGstCredit?: boolean;
}

export interface StockPurchaseRecord {
  id: string;
  createdAt: string;
  productId?: string;
  productName: string;
  qty: number;
  baseCost: number;
  gstRate: number;
  gstAmount: number;
  totalPaid: number;
  supplyType?: 'intra' | 'inter';
  includedInAvgBuyPrice: boolean;
  source: 'restock' | 'bill_upload' | 'manual' | 'vendor';
}

export interface VendorEntry {
  id: string;
  vendorName: string;
  phone?: string;
  upiId?: string;
  category?: string;
  purchases: VendorPurchase[];
  settlements: SettlementRecord[];
  totalPayable: number; // Remaining Udhaar owed to vendor
  totalPaid: number;
  createdAt: string;
  lastUpdated: string;
}

// Cash in Hand & Bank / UPI Transactions
export type CashBankAccount = 'Cash' | 'Bank';
export type CashBankCategory =
  | 'Sale'
  | 'Udhaar Collection'
  | 'Vendor Purchase'
  | 'Vendor Settlement'
  | 'Expense'
  | 'Contra Transfer'
  | 'Opening Balance'
  | 'Other';

export interface CashBankTransaction {
  id: string;
  createdAt: string;
  account: CashBankAccount;
  direction: 'in' | 'out';
  amount: number;
  category: CashBankCategory;
  description: string;
  partyName?: string;
  paymentMode: 'Cash' | 'UPI' | 'Card' | 'Bank Transfer';
  referenceId?: string;
}

// Stock Leakage tracking
export interface StockLeakageRecord {
  productId: string;
  productName: string;
  billedOutflowValue: number;
  unbildedReductionValue: number;
}

export type SyncStatus = 'synced' | 'syncing' | 'offline';
export type Locale = string; // Supports all 23 Indian languages (e.g. 'en-IN', 'hi-IN', 'gu-IN', 'mr-IN', etc.)
export type Language = 'en' | 'hi';
export type TabType = 'billing' | 'stock' | 'udhaar' | 'cashbook' | 'pl' | 'gst' | 'vault' | 'manager' | 'terminal' | 'wallet';
export type PlanId = 'free' | 'pro' | 'max';

export type GatewayPaymentMethod = 'Wallet' | 'UPI' | 'Card' | 'NetBanking';

export interface WalletTransaction {
  id: string;
  createdAt: string;
  type: 'topup' | 'plan_purchase' | 'payment' | 'refund';
  title: string;
  amount: number;
  paymentMethod: GatewayPaymentMethod;
  status: 'success' | 'pending' | 'failed';
  referenceId: string;
  recipient?: string;
  planId?: PlanId;
  billingCycle?: 'monthly' | 'yearly';
}

export type CommandType =
  | 'add_item'
  | 'create_and_add'
  | 'update_qty'
  | 'remove_item'
  | 'clear_bill'
  | 'set_udhaar'
  | 'restock'
  | 'deduct_stock'
  | 'damage'
  | 'unknown';

export interface ParsedBillingCommand {
  type: CommandType;
  rawText: string;
  productName?: string;
  spokenQuery?: string;
  matchedProduct?: Product;
  matchScore?: number;
  matchedByMerchantAlias?: boolean;
  matchedByTag?: boolean;
  isReturn?: boolean;
  qty?: number;
  unit?: string;
  price?: number;
  targetQty?: number;
  needsPriceFallback?: boolean;
  udhaarCustomerName?: string;
  anomaly?: {
    originalQty?: number;
    alternateQty?: number;
    reason: string;
  };
}

export interface ShopBackupPayload {
  app: 'VaniVyapar';
  schemaVersion: 1;
  exportedAt: string;
  data: {
    settings: StoreSettings;
    catalog: Product[];
    deletedProductIds: string[];
    bills: Bill[];
    udhaarKhata: UdhaarEntry[];
    vendorKhata: VendorEntry[];
    cashBankTransactions: CashBankTransaction[];
    stockLeakage: StockLeakageRecord[];
    stockPurchases: StockPurchaseRecord[];
    walletBalance: number;
    walletTransactions: WalletTransaction[];
    merchantVocabAliases: Record<string, string>;
  };
}

export interface RestockResult {
  productName: string;
  oldStock: number;
  addedStock: number;
  newStock: number;
  batchCostPerUnit?: number;
  oldBuyingPrice: number;
  newAvgBuyingPrice: number;
  bannerMessage: string;
  isNewItem: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title?: string;
  message: string;
  duration?: number;
}

// Store Profile & Settings
export interface StoreSettings {
  storeName: string;
  ownerName: string;
  shopCategory: ShopCategory;
  shopSyncId?: string;
  gstNumber: string;
  gstEnabled: boolean;
  gstRate: number; // e.g., 5, 12, 18
  gstTrackItcSeparately?: boolean; // When true, purchase GST goes to GST Paid (ITC) instead of inflating Avg Buy Price
  storeUpiId: string;
  phone: string;
  address: string;
  city: string;
  pincode?: string;
  openingCash: number;
  openingBank: number;
  offersDelivery: boolean;
  deliveryRadiusKm?: string;
  newsletterSubscribed: boolean;
  newsletterEmail: string;
  newsletterFrequency: 'daily' | 'weekly';
  onboardingCompleted: boolean;
  planSelected: boolean;
  selectedPlan: PlanId;
  planBillingCycle: 'monthly' | 'yearly';
  secondaryLocale: Locale; // Default 'hi-IN', customizable to any of the 23 Indian languages
  theme: 'light' | 'dark';
  locale: Locale;
  useSarvamNeuralTts?: boolean; // Optional Sarvam Bulbul V4 Flash toggle for AI Manager briefings (default false = ₹0 window.speechSynthesis)
}
