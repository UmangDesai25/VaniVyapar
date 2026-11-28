// ============================================================
// Updated Types for VaniVyapar v2 — All 7 production features
// ============================================================

export interface Product {
  id: string;
  name: string;
  aliases: string[];
  buyingPrice: number;
  sellingPrice: number;
  stock: number;
  category?: string;
  lastUpdated?: string;
  unit?: string; // e.g. "kg", "pkt", "pcs"
}

export interface BillItem {
  productId: string;
  name: string;
  qty: number;
  unit?: string;
  sellingPrice: number;
  buyingPriceSnapshot: number;
  subtotal: number;
  flagged?: boolean; // Anomaly guardrail flag
  flagReason?: string;
  confirmed?: boolean; // User confirmed the flagged quantity/price
}

export interface Bill {
  id: string;
  createdAt: string;
  paymentMode: 'Cash' | 'UPI' | 'Card' | 'Udhaar';
  items: BillItem[];
  totalAmount: number;
  totalCost: number;
  totalProfit: number;
  customerPhone?: string;
  customerName?: string; // For Udhaar bills
  udhaarSettled?: boolean;
}

// Udhaar / Credit Khata
export interface UdhaarEntry {
  id: string;
  customerName: string;
  bills: Bill[];
  totalOutstanding: number;
  createdAt: string;
  lastUpdated: string;
}

// Stock Leakage tracking
export interface StockLeakageRecord {
  productId: string;
  productName: string;
  billedOutflowValue: number;    // Value sold through bills
  unbildedReductionValue: number; // Value of manual deductions (-/damaged/removed)
}

export type SyncStatus = 'synced' | 'syncing' | 'offline';
export type Locale = 'en-IN' | 'hi-IN' | 'gu-IN';
export type Language = 'en' | 'hi'; // keep for backward compat
export type TabType = 'billing' | 'stock' | 'pl' | 'vault' | 'udhaar';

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
  matchedProduct?: Product;
  qty?: number;
  unit?: string;
  price?: number;
  targetQty?: number;
  needsPriceFallback?: boolean;
  udhaarCustomerName?: string; // when "Ramesh ko udhaar" is detected
  anomaly?: {
    originalQty?: number;
    alternateQty?: number;
    reason: string;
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

// Store settings
export interface StoreSettings {
  storeName: string;
  storeUpiId: string;
  locale: Locale;
}
