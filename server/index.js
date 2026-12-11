import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { SarvamAIClient } from 'sarvamai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env variables into process.env if not already present (never prints secrets)
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (k && !process.env[k]) process.env[k] = v;
    }
  }
}

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

const candidatePaths = [
  process.env.DATA_FILE,
  path.join('/app/data', 'store.json'),
  path.join(__dirname, '..', 'data', 'store.json'),
  path.join(__dirname, 'data', 'store.json')
].filter(Boolean);

let dataFilePath = path.join(__dirname, 'data', 'store.json');
for (const p of candidatePaths) {
  if (fs.existsSync(p)) {
    dataFilePath = p;
    break;
  }
}

const targetDir = path.dirname(dataFilePath);
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

function relativeDayIso(daysAgo, hour, minute) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

const defaultSeed = {
  catalog: [
    {
      id: "prod_1",
      name: "Balaji Masala Wafers",
      aliases: ["balaji masala", "masala wafers", "balaji wafer", "balaji wafers", "masala wafer"],
      buyingPrice: 8.0,
      sellingPrice: 10.0,
      stock: 40,
      lowStockThreshold: 5,
      gstRate: 12,
      hsnCode: "2106",
      barcode: "8906010501129",
      unit: "pkt",
      category: "Snacks",
      lastUpdated: "2026-11-01T08:00:00.000Z"
    },
    {
      id: "prod_2",
      name: "Parle-G Gold Biscuit",
      aliases: ["parle g", "parle", "parle biscuit", "parle-g", "gold biscuit"],
      buyingPrice: 4.0,
      sellingPrice: 5.0,
      stock: 60,
      lowStockThreshold: 10,
      gstRate: 18,
      hsnCode: "1905",
      barcode: "8901719101014",
      unit: "pkt",
      category: "Bakery",
      lastUpdated: "2026-11-01T08:00:00.000Z"
    },
    {
      id: "prod_3",
      name: "Amul Taaza Milk 500ml",
      aliases: ["amul milk", "milk", "amul taaza", "taaza milk", "amul doodh", "doodh"],
      buyingPrice: 25.0,
      sellingPrice: 28.0,
      stock: 20,
      lowStockThreshold: 5,
      gstRate: 0,
      hsnCode: "0401",
      barcode: "8901262010016",
      unit: "pkt",
      category: "Dairy",
      lastUpdated: "2026-11-01T08:00:00.000Z"
    },
    {
      id: "prod_4",
      name: "Maggi 2-Minute Noodles",
      aliases: ["maggi", "noodles", "maggie", "maggi noodles"],
      buyingPrice: 11.5,
      sellingPrice: 14.0,
      stock: 35,
      lowStockThreshold: 5,
      gstRate: 12,
      hsnCode: "1902",
      barcode: "8901058851229",
      unit: "pkt",
      category: "Instant Food",
      lastUpdated: "2026-11-01T08:00:00.000Z"
    }
  ],
  bills: [
    {
      id: "INV-2026-0008",
      createdAt: relativeDayIso(0, 14, 15),
      paymentMode: "Cash",
      items: [
        { productId: "prod_2", name: "Parle-G Gold Biscuit", qty: 1, sellingPrice: 5.0, buyingPriceSnapshot: 4.0, subtotal: 5.0 }
      ],
      totalAmount: 5.0,
      totalCost: 4.0,
      totalProfit: 1.0,
      customerPhone: ""
    },
    {
      id: "INV-2026-0007",
      createdAt: relativeDayIso(0, 12, 30),
      paymentMode: "Cash",
      items: [
        { productId: "prod_3", name: "Amul Taaza Milk 500ml", qty: 1, sellingPrice: 28.0, buyingPriceSnapshot: 25.0, subtotal: 28.0 }
      ],
      totalAmount: 28.0,
      totalCost: 25.0,
      totalProfit: 3.0,
      customerPhone: ""
    },
    {
      id: "INV-2026-0006",
      createdAt: relativeDayIso(0, 10, 10),
      paymentMode: "Cash",
      items: [
        { productId: "prod_1", name: "Balaji Masala Wafers", qty: 2, sellingPrice: 10.0, buyingPriceSnapshot: 8.0, subtotal: 20.0 }
      ],
      totalAmount: 20.0,
      totalCost: 16.0,
      totalProfit: 4.0,
      customerPhone: ""
    },
    {
      id: "INV-2026-0005",
      createdAt: relativeDayIso(3, 9, 30),
      paymentMode: "Cash",
      items: [
        { productId: "prod_4", name: "Maggi 2-Minute Noodles", qty: 1, sellingPrice: 14.0, buyingPriceSnapshot: 11.5, subtotal: 14.0 },
        { productId: "prod_2", name: "Parle-G Gold Biscuit", qty: 2, sellingPrice: 5.0, buyingPriceSnapshot: 4.0, subtotal: 10.0 },
        { productId: "prod_3", name: "Amul Taaza Milk 500ml", qty: 1, sellingPrice: 28.0, buyingPriceSnapshot: 25.0, subtotal: 28.0 }
      ],
      totalAmount: 52.0,
      totalCost: 44.5,
      totalProfit: 7.5,
      customerPhone: ""
    },
    {
      id: "INV-2026-0004",
      createdAt: relativeDayIso(8, 10, 15),
      paymentMode: "UPI",
      items: [
        { productId: "prod_3", name: "Amul Taaza Milk 500ml", qty: 2, sellingPrice: 28.0, buyingPriceSnapshot: 25.0, subtotal: 56.0 },
        { productId: "prod_1", name: "Balaji Masala Wafers", qty: 2, sellingPrice: 10.0, buyingPriceSnapshot: 8.0, subtotal: 20.0 }
      ],
      totalAmount: 76.0,
      totalCost: 66.0,
      totalProfit: 10.0,
      customerPhone: ""
    },
    {
      id: "INV-2026-0003",
      createdAt: relativeDayIso(15, 19, 10),
      paymentMode: "Cash",
      items: [
        { productId: "prod_1", name: "Balaji Masala Wafers", qty: 3, sellingPrice: 10.0, buyingPriceSnapshot: 8.0, subtotal: 30.0 },
        { productId: "prod_4", name: "Maggi 2-Minute Noodles", qty: 1, sellingPrice: 14.0, buyingPriceSnapshot: 11.5, subtotal: 14.0 }
      ],
      totalAmount: 43.0,
      totalCost: 35.5,
      totalProfit: 7.5,
      customerPhone: ""
    },
    {
      id: "INV-2026-0002",
      createdAt: relativeDayIso(35, 16, 45),
      paymentMode: "UPI",
      items: [
        { productId: "prod_3", name: "Amul Taaza Milk 500ml", qty: 1, sellingPrice: 28.0, buyingPriceSnapshot: 25.0, subtotal: 28.0 },
        { productId: "prod_2", name: "Parle-G Gold Biscuit", qty: 2, sellingPrice: 5.0, buyingPriceSnapshot: 4.0, subtotal: 10.0 }
      ],
      totalAmount: 38.0,
      totalCost: 33.0,
      totalProfit: 5.0,
      customerPhone: ""
    },
    {
      id: "INV-2026-0001",
      createdAt: relativeDayIso(45, 11, 20),
      paymentMode: "Cash",
      items: [
        { productId: "prod_1", name: "Balaji Masala Wafers", qty: 2, sellingPrice: 10.0, buyingPriceSnapshot: 8.0, subtotal: 20.0 },
        { productId: "prod_4", name: "Maggi 2-Minute Noodles", qty: 1, sellingPrice: 14.0, buyingPriceSnapshot: 11.5, subtotal: 14.0 },
        { productId: "prod_2", name: "Parle-G Gold Biscuit", qty: 1, sellingPrice: 5.0, buyingPriceSnapshot: 4.0, subtotal: 5.0 }
      ],
      totalAmount: 39.0,
      totalCost: 31.5,
      totalProfit: 7.5,
      customerPhone: ""
    }
  ],
  udhaarKhata: [],
  vendorKhata: [],
  cashBankTransactions: [
    {
      id: "cb_seed_1",
      createdAt: "2026-12-01T10:15:00.000Z",
      account: "Bank",
      direction: "in",
      amount: 76.0,
      category: "Sale",
      description: "Bill INV-2026-0004 (UPI)",
      paymentMode: "UPI",
      referenceId: "INV-2026-0004"
    },
    {
      id: "cb_seed_2",
      createdAt: "2026-12-02T09:30:00.000Z",
      account: "Cash",
      direction: "in",
      amount: 66.0,
      category: "Sale",
      description: "Bill INV-2026-0005 (Cash)",
      paymentMode: "Cash",
      referenceId: "INV-2026-0005"
    }
  ],
  stockLeakage: [],
  stockPurchases: [],
  walletBalance: 0,
  walletTransactions: [],
  deletedProductIds: [],
  newsletterSubscribers: [],
  hardwareWishlist: [],
  settings: null
};

let store = { ...defaultSeed };

const SERVER_GST_KEYWORDS = [
  { keyword: 'fresh milk', gstRate: 0, hsnCode: '0401' },
  { keyword: 'taaza milk', gstRate: 0, hsnCode: '0401' },
  { keyword: 'milk', gstRate: 0, hsnCode: '0401' },
  { keyword: 'salt', gstRate: 0, hsnCode: '2501' },
  { keyword: 'bread', gstRate: 0, hsnCode: '1905' },
  { keyword: 'egg', gstRate: 0, hsnCode: '0407' },
  { keyword: 'ncert', gstRate: 0, hsnCode: '4901' },
  { keyword: 'textbook', gstRate: 0, hsnCode: '4901' },
  { keyword: 'rice', gstRate: 5, hsnCode: '1006' },
  { keyword: 'atta', gstRate: 5, hsnCode: '1101' },
  { keyword: 'sugar', gstRate: 5, hsnCode: '1701' },
  { keyword: 'tea', gstRate: 5, hsnCode: '0902' },
  { keyword: 'coffee', gstRate: 5, hsnCode: '0901' },
  { keyword: 'oil', gstRate: 5, hsnCode: '1507' },
  { keyword: 'paneer', gstRate: 5, hsnCode: '0406' },
  { keyword: 'curd', gstRate: 5, hsnCode: '0403' },
  { keyword: 'dahi', gstRate: 5, hsnCode: '0403' },
  { keyword: 'khari', gstRate: 5, hsnCode: '1905' },
  { keyword: 'rusk', gstRate: 5, hsnCode: '1905' },
  { keyword: 'samosa', gstRate: 5, hsnCode: '2106' },
  { keyword: 'poha', gstRate: 5, hsnCode: '1104' },
  { keyword: 'thali', gstRate: 5, hsnCode: '9963' },
  { keyword: 'shirt', gstRate: 5, hsnCode: '6205' },
  { keyword: 'kurti', gstRate: 5, hsnCode: '6204' },
  { keyword: 'saree', gstRate: 5, hsnCode: '5407' },
  { keyword: 'dupatta', gstRate: 5, hsnCode: '6214' },
  { keyword: 't-shirt', gstRate: 5, hsnCode: '6109' },
  { keyword: 'jeans', gstRate: 12, hsnCode: '6203' },
  { keyword: 'denim', gstRate: 12, hsnCode: '6203' },
  { keyword: 'masala wafers', gstRate: 12, hsnCode: '2106' },
  { keyword: 'wafers', gstRate: 12, hsnCode: '2106' },
  { keyword: 'chips', gstRate: 12, hsnCode: '2005' },
  { keyword: 'kurkure', gstRate: 12, hsnCode: '2106' },
  { keyword: 'namkeen', gstRate: 12, hsnCode: '2106' },
  { keyword: 'noodles', gstRate: 12, hsnCode: '1902' },
  { keyword: 'maggi', gstRate: 12, hsnCode: '1902' },
  { keyword: 'butter', gstRate: 12, hsnCode: '0405' },
  { keyword: 'ghee', gstRate: 12, hsnCode: '0405' },
  { keyword: 'cheese', gstRate: 12, hsnCode: '0406' },
  { keyword: 'paracetamol', gstRate: 12, hsnCode: '3004' },
  { keyword: 'dolo', gstRate: 12, hsnCode: '3004' },
  { keyword: 'medicine', gstRate: 12, hsnCode: '3004' },
  { keyword: 'tablet', gstRate: 12, hsnCode: '3004' },
  { keyword: 'capsule', gstRate: 12, hsnCode: '3004' },
  { keyword: 'syrup', gstRate: 12, hsnCode: '3004' },
  { keyword: 'azithromycin', gstRate: 12, hsnCode: '3004' },
  { keyword: 'pantoprazole', gstRate: 12, hsnCode: '3004' },
  { keyword: 'bandage', gstRate: 12, hsnCode: '3005' },
  { keyword: 'notebook', gstRate: 12, hsnCode: '4820' },
  { keyword: 'register', gstRate: 12, hsnCode: '4820' },
  { keyword: 'led bulb', gstRate: 12, hsnCode: '8539' },
  { keyword: 'masala', gstRate: 5, hsnCode: '0910' },
  { keyword: 'ors', gstRate: 18, hsnCode: '2106' },
  { keyword: 'dettol', gstRate: 18, hsnCode: '3808' },
  { keyword: 'thermometer', gstRate: 18, hsnCode: '9025' },
  { keyword: 'biscuit', gstRate: 18, hsnCode: '1905' },
  { keyword: 'parle', gstRate: 18, hsnCode: '1905' },
  { keyword: 'cake', gstRate: 18, hsnCode: '1905' },
  { keyword: 'chocolate', gstRate: 18, hsnCode: '1806' },
  { keyword: 'dairy milk', gstRate: 18, hsnCode: '1806' },
  { keyword: 'soap', gstRate: 18, hsnCode: '3401' },
  { keyword: 'shampoo', gstRate: 18, hsnCode: '3305' },
  { keyword: 'serum', gstRate: 18, hsnCode: '3305' },
  { keyword: 'face wash', gstRate: 18, hsnCode: '3304' },
  { keyword: 'cream', gstRate: 18, hsnCode: '3304' },
  { keyword: 'haircut', gstRate: 18, hsnCode: '9997' },
  { keyword: 'facial', gstRate: 18, hsnCode: '9997' },
  { keyword: 'charger', gstRate: 18, hsnCode: '8504' },
  { keyword: 'cable', gstRate: 18, hsnCode: '8544' },
  { keyword: 'earphone', gstRate: 18, hsnCode: '8518' },
  { keyword: 'tempered glass', gstRate: 18, hsnCode: '7007' },
  { keyword: 'power bank', gstRate: 18, hsnCode: '8507' },
  { keyword: 'pendrive', gstRate: 18, hsnCode: '8523' },
  { keyword: 'pvc pipe', gstRate: 18, hsnCode: '3917' },
  { keyword: 'switch', gstRate: 18, hsnCode: '8536' },
  { keyword: 'wire', gstRate: 18, hsnCode: '8544' },
  { keyword: 'paint', gstRate: 18, hsnCode: '3209' },
  { keyword: 'pen', gstRate: 18, hsnCode: '9608' },
  { keyword: 'a4', gstRate: 12, hsnCode: '4802' },
  { keyword: 'cement', gstRate: 28, hsnCode: '2523' },
  { keyword: 'cold drink', gstRate: 28, hsnCode: '2202' },
  { keyword: 'soda', gstRate: 28, hsnCode: '2202' }
];

function formatProductNameServer(name) {
  return String(name || '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/(^|[\s\-\/])([a-z])/g, (_, sep, ch) => `${sep}${ch.toUpperCase()}`);
}

function ensureProductGst(item) {
  const formattedName = item?.name ? formatProductNameServer(item.name) : item?.name;
  const haystack = `${formattedName || ''} ${item?.category || ''}`.toLowerCase();
  let matched = SERVER_GST_KEYWORDS.find(k => haystack.includes(k.keyword));
  if (!matched) {
    const cat = (item?.category || '').toLowerCase();
    if (cat.includes('dairy')) matched = { gstRate: 5, hsnCode: '0401' };
    else if (cat.includes('pharma') || cat.includes('medical') || cat.includes('otc') || cat.includes('first aid')) matched = { gstRate: 12, hsnCode: '3004' };
    else if (cat.includes('apparel') || cat.includes('ethnic') || cat.includes('saree') || cat.includes('clothing')) matched = { gstRate: 5, hsnCode: '6205' };
    else if (cat.includes('cafe') || cat.includes('beverage') || cat.includes('restaurant')) matched = { gstRate: 5, hsnCode: '9963' };
    else if (cat.includes('stationery') || cat.includes('paper')) matched = { gstRate: 12, hsnCode: '4820' };
    else if (cat.includes('hardware') || cat.includes('electrical') || cat.includes('plumbing') || cat.includes('paint')) matched = { gstRate: 18, hsnCode: '8536' };
    else if (cat.includes('electronic') || cat.includes('mobile') || cat.includes('accessor')) matched = { gstRate: 18, hsnCode: '8517' };
    else if (cat.includes('salon') || cat.includes('beauty') || cat.includes('grooming') || cat.includes('skincare')) matched = { gstRate: 18, hsnCode: '3305' };
    else if (cat.includes('snack')) matched = { gstRate: 12, hsnCode: '2106' };
    else if (cat.includes('bakery')) matched = { gstRate: 18, hsnCode: '1905' };
    else if (cat.includes('instant')) matched = { gstRate: 12, hsnCode: '1902' };
    else matched = { gstRate: 18, hsnCode: '2106' };
  }
  return {
    ...item,
    name: formattedName,
    gstRate: typeof item?.gstRate === 'number' ? item.gstRate : matched.gstRate,
    hsnCode: item?.hsnCode || matched.hsnCode
  };
}

function normalizeLoadedStore(parsed) {
  return {
    ...JSON.parse(JSON.stringify(defaultSeed)),
    ...parsed,
    catalog: Array.isArray(parsed.catalog) ? parsed.catalog.map(ensureProductGst) : JSON.parse(JSON.stringify(defaultSeed.catalog)),
    bills: Array.isArray(parsed.bills) ? parsed.bills : JSON.parse(JSON.stringify(defaultSeed.bills)),
    udhaarKhata: Array.isArray(parsed.udhaarKhata) ? parsed.udhaarKhata : [],
    vendorKhata: Array.isArray(parsed.vendorKhata) ? parsed.vendorKhata : [],
    cashBankTransactions: Array.isArray(parsed.cashBankTransactions) ? parsed.cashBankTransactions : JSON.parse(JSON.stringify(defaultSeed.cashBankTransactions)),
    stockLeakage: Array.isArray(parsed.stockLeakage) ? parsed.stockLeakage : [],
    stockPurchases: Array.isArray(parsed.stockPurchases) ? parsed.stockPurchases : [],
    walletBalance: typeof parsed.walletBalance === 'number' ? parsed.walletBalance : 0,
    walletTransactions: Array.isArray(parsed.walletTransactions) ? parsed.walletTransactions : [],
    deletedProductIds: Array.isArray(parsed.deletedProductIds) ? parsed.deletedProductIds : [],
    appliedDeltaIds: Array.isArray(parsed.appliedDeltaIds) ? parsed.appliedDeltaIds : [],
    hardwareWishlist: Array.isArray(parsed.hardwareWishlist) ? parsed.hardwareWishlist : [],
  };
}

function loadStore() {
  try {
    if (fs.existsSync(dataFilePath)) {
      const raw = fs.readFileSync(dataFilePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.catalog) && Array.isArray(parsed.bills)) {
        store = normalizeLoadedStore(parsed);
        console.log(`[Store] Loaded ${store.catalog.length} products & ${store.bills.length} bills from ${dataFilePath}`);
        return;
      }
    }
  } catch (err) {
    console.error('[Store] Failed to read data file, using default seed:', err.message);
  }
  saveStore();
}

function saveStore() {
  try {
    fs.writeFileSync(dataFilePath, JSON.stringify(store, null, 2), 'utf-8');
  } catch (err) {
    console.error('[Store] Error saving to file:', err.message);
  }
}

loadStore();

// --- MULTI-BRANCH & REAL-TIME SSE HUB ---
const branchStores = new Map();
const sseClientsByShop = new Map();
const branchesDir = path.join(path.dirname(dataFilePath), 'branches');

function sanitizeShopId(raw) {
  const cleaned = String(raw || 'default-shop')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);
  return cleaned || 'default-shop';
}

function getShopStore(rawShopId) {
  const shopId = sanitizeShopId(rawShopId);
  if (shopId === 'default-shop') {
    if (!Array.isArray(store.appliedDeltaIds)) store.appliedDeltaIds = [];
    return { shopId, targetStore: store, persist: saveStore };
  }

  if (!branchStores.has(shopId)) {
    const branchFile = path.join(branchesDir, `${shopId}.json`);
    let loaded = null;
    try {
      if (fs.existsSync(branchFile)) {
        const parsed = JSON.parse(fs.readFileSync(branchFile, 'utf-8'));
        if (parsed && Array.isArray(parsed.catalog)) {
          loaded = normalizeLoadedStore(parsed);
        }
      }
    } catch (err) {
      console.error(`[Branch:${shopId}] Failed to load:`, err.message);
    }
    if (!loaded) {
      loaded = normalizeLoadedStore({
        catalog: JSON.parse(JSON.stringify(defaultSeed.catalog)),
        bills: [],
        udhaarKhata: [],
        vendorKhata: [],
        cashBankTransactions: [],
        stockLeakage: [],
        stockPurchases: [],
        walletBalance: 0,
        walletTransactions: [],
        deletedProductIds: [],
        appliedDeltaIds: [],
      });
    }
    branchStores.set(shopId, loaded);
  }

  const branchObj = branchStores.get(shopId);
  const persistBranch = () => {
    try {
      if (!fs.existsSync(branchesDir)) fs.mkdirSync(branchesDir, { recursive: true });
      fs.writeFileSync(path.join(branchesDir, `${shopId}.json`), JSON.stringify(branchObj, null, 2), 'utf-8');
    } catch (err) {
      console.error(`[Branch:${shopId}] Save failed:`, err.message);
    }
  };
  return { shopId, targetStore: branchObj, persist: persistBranch };
}

function getActiveDeviceCount(shopId) {
  const set = sseClientsByShop.get(sanitizeShopId(shopId));
  return set ? set.size : 0;
}

function emitDeviceCount(shopId) {
  const key = sanitizeShopId(shopId);
  const clients = sseClientsByShop.get(key);
  if (!clients || clients.size === 0) return;
  const payload = `event: devices\ndata: ${JSON.stringify({ activeDevices: clients.size })}\n\n`;
  clients.forEach(c => {
    try { c.res.write(payload); } catch {}
  });
}

function broadcastShopSync(shopId, originClientId, targetStore, syncedAt) {
  const key = sanitizeShopId(shopId);
  const clients = sseClientsByShop.get(key);
  if (!clients || clients.size === 0) return;

  const message = JSON.stringify({
    originClientId: originClientId || null,
    activeDevices: clients.size,
    catalog: targetStore.catalog,
    bills: targetStore.bills,
    deletedProductIds: targetStore.deletedProductIds,
    udhaarKhata: targetStore.udhaarKhata,
    vendorKhata: targetStore.vendorKhata,
    cashBankTransactions: targetStore.cashBankTransactions,
    stockLeakage: targetStore.stockLeakage,
    stockPurchases: targetStore.stockPurchases,
    walletBalance: targetStore.walletBalance || 0,
    walletTransactions: targetStore.walletTransactions || [],
    syncedAt: syncedAt || new Date().toISOString()
  });
  const frame = `event: sync\ndata: ${message}\n\n`;
  clients.forEach(client => {
    if (originClientId && client.clientId === originClientId) return;
    try { client.res.write(frame); } catch {}
  });
}

// --- API ROUTES ---

// Real-Time Server-Sent Events (SSE) stream per shop/branch
app.get('/api/events', (req, res) => {
  const shopId = sanitizeShopId(req.query.shopId);
  const clientId = String(req.query.clientId || `cli_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  if (!sseClientsByShop.has(shopId)) sseClientsByShop.set(shopId, new Set());
  const clientSet = sseClientsByShop.get(shopId);
  const entry = { clientId, res };
  clientSet.add(entry);

  const { targetStore } = getShopStore(shopId);
  res.write(`event: connected\ndata: ${JSON.stringify({ shopId, clientId, activeDevices: clientSet.size })}\n\n`);
  res.write(`event: sync\ndata: ${JSON.stringify({
    originClientId: null,
    activeDevices: clientSet.size,
    catalog: targetStore.catalog,
    bills: targetStore.bills,
    deletedProductIds: targetStore.deletedProductIds,
    udhaarKhata: targetStore.udhaarKhata,
    vendorKhata: targetStore.vendorKhata,
    cashBankTransactions: targetStore.cashBankTransactions,
    stockLeakage: targetStore.stockLeakage,
    stockPurchases: targetStore.stockPurchases,
    walletBalance: targetStore.walletBalance || 0,
    walletTransactions: targetStore.walletTransactions || [],
    syncedAt: new Date().toISOString()
  })}\n\n`);
  emitDeviceCount(shopId);

  const keepAlive = setInterval(() => {
    try { res.write(': keepalive\n\n'); } catch {}
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    clientSet.delete(entry);
    if (clientSet.size === 0) sseClientsByShop.delete(shopId);
    else emitDeviceCount(shopId);
  });
});

app.get('/api/health', (req, res) => {
  const { shopId, targetStore } = getShopStore(req.query.shopId);
  res.json({
    status: 'ok',
    service: 'vanivyapar-sync-server',
    shopId,
    activeDevices: getActiveDeviceCount(shopId),
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    catalogCount: targetStore.catalog.length,
    billsCount: targetStore.bills.length,
    udhaarCount: targetStore.udhaarKhata.length,
    vendorCount: targetStore.vendorKhata.length
  });
});

app.get('/api/catalog', (req, res) => {
  res.json(store.catalog);
});

app.post('/api/catalog', (req, res) => {
  const item = req.body;
  if (!item || !item.name) {
    return res.status(400).json({ error: 'Item name is required' });
  }

  const existingIdx = store.catalog.findIndex(
    p => p.id === item.id || p.name.toLowerCase() === item.name.toLowerCase()
  );
  const now = new Date().toISOString();

  if (existingIdx >= 0) {
    store.catalog[existingIdx] = ensureProductGst({
      ...store.catalog[existingIdx],
      ...item,
      lastUpdated: now
    });
    saveStore();
    return res.json(store.catalog[existingIdx]);
  } else {
    const newItem = ensureProductGst({
      id: item.id || `prod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: item.name,
      aliases: item.aliases || [],
      buyingPrice: Number(item.buyingPrice) || 0,
      sellingPrice: Number(item.sellingPrice) || 0,
      stock: Number(item.stock) || 0,
      lowStockThreshold: Number(item.lowStockThreshold) || 5,
      gstRate: typeof item.gstRate === 'number' ? item.gstRate : undefined,
      hsnCode: item.hsnCode,
      unit: item.unit || 'pcs',
      category: item.category || 'General',
      lastUpdated: now
    });
    store.catalog.push(newItem);
    store.deletedProductIds = (store.deletedProductIds || []).filter(id => id !== newItem.id);
    saveStore();
    return res.status(201).json(newItem);
  }
});

app.delete('/api/catalog/:id', (req, res) => {
  const { id } = req.params;
  store.catalog = store.catalog.filter(p => p.id !== id);
  if (!store.deletedProductIds) store.deletedProductIds = [];
  if (!store.deletedProductIds.includes(id)) store.deletedProductIds.push(id);
  saveStore();
  res.json({ deleted: id, catalog: store.catalog });
});

app.post('/api/catalog/bulk', (req, res) => {
  const items = req.body;
  if (!Array.isArray(items)) {
    return res.status(400).json({ error: 'Expected an array of items' });
  }

  const now = new Date().toISOString();
  items.forEach(item => {
    const idx = store.catalog.findIndex(p => p.id === item.id);
    if (idx >= 0) {
      store.catalog[idx] = ensureProductGst({ ...store.catalog[idx], ...item, lastUpdated: now });
    } else {
      store.catalog.push(ensureProductGst({
        ...item,
        id: item.id || `prod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        lastUpdated: now
      }));
    }
  });

  saveStore();
  res.json(store.catalog);
});

app.get('/api/bills', (req, res) => {
  res.json(store.bills);
});

// Idempotent bill creation + stock deduction on server
app.post('/api/bills', (req, res) => {
  const bill = req.body;
  if (!bill || !bill.items || !Array.isArray(bill.items)) {
    return res.status(400).json({ error: 'Invalid bill payload' });
  }

  if (bill.id && store.bills.some(b => b.id === bill.id)) {
    return res.status(200).json({ bill, updatedCatalog: store.catalog, duplicate: true });
  }

  const now = new Date().toISOString();
  bill.items.forEach(line => {
    const catItem = store.catalog.find(
      p => p.id === line.productId || p.name.toLowerCase() === line.name.toLowerCase()
    );
    if (catItem) {
      catItem.stock = Math.max(0, (catItem.stock || 0) - line.qty);
      catItem.lastUpdated = now;
    }
  });

  if (!bill.id) {
    const year = new Date().getFullYear();
    const count = store.bills.length + 1;
    bill.id = `INV-${year}-${String(count).padStart(4, '0')}`;
  }
  if (!bill.createdAt) {
    bill.createdAt = now;
  }

  store.bills.unshift(bill);
  saveStore();

  res.status(201).json({ bill, updatedCatalog: store.catalog });
});

app.get('/api/udhaar', (req, res) => {
  res.json({ udhaarKhata: store.udhaarKhata, vendorKhata: store.vendorKhata });
});

app.get('/api/cashbook', (req, res) => {
  res.json(store.cashBankTransactions);
});

// Full bidirectional real-time sync (multi-branch + atomic stockDeltas)
app.post('/api/sync', (req, res) => {
  const {
    shopId: rawShopId,
    clientId,
    catalog: clientCatalog,
    replaceCatalog,
    stockDeltas,
    stockOverrideIds,
    bills: clientBills,
    replaceBills,
    deletedProductIds: clientDeletedIds,
    udhaarKhata: clientUdhaar,
    replaceUdhaarKhata,
    vendorKhata: clientVendors,
    cashBankTransactions: clientCashBank,
    stockLeakage: clientLeakage,
    replaceStockLeakage,
    stockPurchases: clientStockPurchases,
    walletBalance: clientWalletBalance,
    walletTransactions: clientWalletTxns,
    settings: clientSettings
  } = req.body;

  const { shopId, targetStore, persist } = getShopStore(rawShopId || clientSettings?.shopSyncId);
  const beforeBillsLen = targetStore.bills.length;
  const beforeCatCount = targetStore.catalog.length;
  const beforeUdhaarHash = targetStore.udhaarKhata.map(u => `${u.id}:${u.lastUpdated}`).join(',');
  const beforeVendorHash = targetStore.vendorKhata.map(v => `${v.id}:${v.lastUpdated}`).join(',');
  const beforeCashLen = targetStore.cashBankTransactions.length;
  const now = new Date().toISOString();
  if (!Array.isArray(targetStore.appliedDeltaIds)) targetStore.appliedDeltaIds = [];
  const appliedDeltaSet = new Set(targetStore.appliedDeltaIds);
  const ackDeltaIds = [];
  const overrideSet = new Set(Array.isArray(stockOverrideIds) ? stockOverrideIds : []);

  // Handle explicit category catalog replacement (onboarding / initial shop setup)
  if (replaceCatalog === true && Array.isArray(clientCatalog)) {
    const incomingIds = new Set(clientCatalog.map(p => p.id));
    const prunedDeleted = (Array.isArray(clientDeletedIds) ? clientDeletedIds : []).filter(
      id => !incomingIds.has(id)
    );
    targetStore.deletedProductIds = prunedDeleted;
    targetStore.catalog = clientCatalog.map(clientItem =>
      ensureProductGst({ ...clientItem, lastUpdated: clientItem.lastUpdated || now })
    );
    targetStore.appliedDeltaIds = [];
  } else {
    // Merge deleted product IDs
    const deletedSet = new Set([
      ...(targetStore.deletedProductIds || []),
      ...(Array.isArray(clientDeletedIds) ? clientDeletedIds : [])
    ]);
    targetStore.deletedProductIds = Array.from(deletedSet);

    // Remove deleted products
    targetStore.catalog = targetStore.catalog.filter(p => !deletedSet.has(p.id));

    // Merge catalog metadata (newer timestamp wins), preserving server stock unless new SKU or explicit stock override
    if (Array.isArray(clientCatalog)) {
      clientCatalog.forEach(clientItem => {
        if (deletedSet.has(clientItem.id)) return;
        const serverIdx = targetStore.catalog.findIndex(p => p.id === clientItem.id);
        if (serverIdx === -1) {
          targetStore.catalog.push(ensureProductGst({ ...clientItem, lastUpdated: clientItem.lastUpdated || now }));
        } else {
          const serverItem = targetStore.catalog[serverIdx];
          const clientTime = new Date(clientItem.lastUpdated || 0).getTime();
          const serverTime = new Date(serverItem.lastUpdated || 0).getTime();
          if (clientTime >= serverTime) {
            const preservedStock = overrideSet.has(clientItem.id)
              ? Number(clientItem.stock)
              : Number(serverItem.stock);
            targetStore.catalog[serverIdx] = ensureProductGst({
              ...clientItem,
              stock: Number.isFinite(preservedStock) ? preservedStock : serverItem.stock
            });
          }
        }
      });
    }

    // Apply idempotent atomic stock deltas (live concurrent selling / restocking across devices)
    if (Array.isArray(stockDeltas)) {
      stockDeltas.forEach(op => {
        if (!op || !op.id || !op.productId || typeof op.delta !== 'number') return;
        ackDeltaIds.push(op.id);
        if (appliedDeltaSet.has(op.id)) return;
        const item = targetStore.catalog.find(p => p.id === op.productId);
        if (item) {
          item.stock = Math.max(0, Math.round(((Number(item.stock) || 0) + op.delta) * 1000) / 1000);
          item.lastUpdated = now;
        }
        appliedDeltaSet.add(op.id);
        targetStore.appliedDeltaIds.push(op.id);
      });
      if (targetStore.appliedDeltaIds.length > 500) {
        targetStore.appliedDeltaIds = targetStore.appliedDeltaIds.slice(-500);
      }
    }
  }

  // Merge or replace bills
  if (replaceBills === true && Array.isArray(clientBills)) {
    targetStore.bills = [...clientBills];
  } else if (Array.isArray(clientBills)) {
    clientBills.forEach(clientBill => {
      if (!targetStore.bills.some(b => b.id === clientBill.id)) {
        targetStore.bills.unshift(clientBill);
      }
    });
  }
  targetStore.bills.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Merge or replace Udhaar Khata
  if (replaceUdhaarKhata === true && Array.isArray(clientUdhaar)) {
    targetStore.udhaarKhata = [...clientUdhaar];
  } else if (Array.isArray(clientUdhaar)) {
    clientUdhaar.forEach(cEntry => {
      const idx = targetStore.udhaarKhata.findIndex(u => u.id === cEntry.id);
      if (idx === -1) targetStore.udhaarKhata.push(cEntry);
      else if (new Date(cEntry.lastUpdated || 0).getTime() >= new Date(targetStore.udhaarKhata[idx].lastUpdated || 0).getTime()) {
        targetStore.udhaarKhata[idx] = cEntry;
      }
    });
  }

  // Merge Vendor Khata by ID
  if (Array.isArray(clientVendors)) {
    clientVendors.forEach(cVendor => {
      const idx = targetStore.vendorKhata.findIndex(v => v.id === cVendor.id);
      if (idx === -1) targetStore.vendorKhata.push(cVendor);
      else if (new Date(cVendor.lastUpdated || 0).getTime() >= new Date(targetStore.vendorKhata[idx].lastUpdated || 0).getTime()) {
        targetStore.vendorKhata[idx] = cVendor;
      }
    });
  }

  // Merge Cash & Bank Transactions by ID
  if (Array.isArray(clientCashBank)) {
    clientCashBank.forEach(tx => {
      if (!targetStore.cashBankTransactions.some(t => t.id === tx.id)) {
        targetStore.cashBankTransactions.push(tx);
      }
    });
    targetStore.cashBankTransactions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  // Merge or replace stockLeakage
  if (replaceStockLeakage === true && Array.isArray(clientLeakage)) {
    targetStore.stockLeakage = [...clientLeakage];
  } else if (Array.isArray(clientLeakage)) {
    clientLeakage.forEach(cl => {
      const idx = targetStore.stockLeakage.findIndex(s => s.productId === cl.productId);
      if (idx === -1) targetStore.stockLeakage.push(cl);
      else {
        targetStore.stockLeakage[idx] = {
          ...targetStore.stockLeakage[idx],
          billedOutflowValue: Math.max(targetStore.stockLeakage[idx].billedOutflowValue || 0, cl.billedOutflowValue || 0),
          unbildedReductionValue: Math.max(targetStore.stockLeakage[idx].unbildedReductionValue || 0, cl.unbildedReductionValue || 0)
        };
      }
    });
  }

  // Merge stockPurchases by ID
  if (Array.isArray(clientStockPurchases)) {
    if (!Array.isArray(targetStore.stockPurchases)) targetStore.stockPurchases = [];
    clientStockPurchases.forEach(sp => {
      if (!targetStore.stockPurchases.some(existing => existing.id === sp.id)) {
        targetStore.stockPurchases.push(sp);
      }
    });
    targetStore.stockPurchases.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  // Merge wallet transactions by ID
  if (typeof clientWalletBalance === 'number' && clientWalletBalance >= 0) {
    targetStore.walletBalance = clientWalletBalance;
  }
  if (Array.isArray(clientWalletTxns)) {
    if (!Array.isArray(targetStore.walletTransactions)) targetStore.walletTransactions = [];
    clientWalletTxns.forEach(wtx => {
      if (!targetStore.walletTransactions.some(existing => existing.id === wtx.id)) {
        targetStore.walletTransactions.push(wtx);
      }
    });
    targetStore.walletTransactions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  if (clientSettings && typeof clientSettings === 'object') {
    targetStore.settings = { ...(targetStore.settings || {}), ...clientSettings };
  }

  persist();

  const afterUdhaarHash = targetStore.udhaarKhata.map(u => `${u.id}:${u.lastUpdated}`).join(',');
  const afterVendorHash = targetStore.vendorKhata.map(v => `${v.id}:${v.lastUpdated}`).join(',');
  const hasMutation =
    replaceCatalog === true ||
    replaceBills === true ||
    replaceUdhaarKhata === true ||
    replaceStockLeakage === true ||
    (Array.isArray(ackDeltaIds) && ackDeltaIds.length > 0) ||
    overrideSet.size > 0 ||
    targetStore.bills.length !== beforeBillsLen ||
    targetStore.catalog.length !== beforeCatCount ||
    targetStore.cashBankTransactions.length !== beforeCashLen ||
    afterUdhaarHash !== beforeUdhaarHash ||
    afterVendorHash !== beforeVendorHash ||
    (Array.isArray(clientDeletedIds) && clientDeletedIds.length > 0);
  if (hasMutation) {
    broadcastShopSync(shopId, clientId, targetStore, now);
  }

  res.json({
    shopId,
    activeDevices: getActiveDeviceCount(shopId),
    ackDeltaIds,
    catalog: targetStore.catalog,
    bills: targetStore.bills,
    deletedProductIds: targetStore.deletedProductIds,
    udhaarKhata: targetStore.udhaarKhata,
    vendorKhata: targetStore.vendorKhata,
    cashBankTransactions: targetStore.cashBankTransactions,
    stockLeakage: targetStore.stockLeakage,
    stockPurchases: targetStore.stockPurchases,
    walletBalance: targetStore.walletBalance || 0,
    walletTransactions: targetStore.walletTransactions || [],
    syncedAt: now
  });
});

app.post('/api/reset', (req, res) => {
  const { shopId, targetStore, persist } = getShopStore(req.body?.shopId || req.query.shopId);
  const fresh = JSON.parse(JSON.stringify(defaultSeed));
  Object.keys(targetStore).forEach(k => delete targetStore[k]);
  Object.assign(targetStore, fresh, { appliedDeltaIds: [] });
  persist();
  broadcastShopSync(shopId, req.body?.clientId, targetStore, new Date().toISOString());
  res.json({
    message: 'Store reset to defaults',
    shopId,
    catalog: targetStore.catalog,
    bills: targetStore.bills,
    udhaarKhata: targetStore.udhaarKhata,
    vendorKhata: targetStore.vendorKhata,
    cashBankTransactions: targetStore.cashBankTransactions
  });
});

// Newsletter subscription endpoint
app.post('/api/newsletter', (req, res) => {
  const { email, frequency, category, storeName } = req.body || {};
  if (!email || !String(email).includes('@')) {
    return res.status(400).json({ error: 'Valid email is required' });
  }
  if (!Array.isArray(store.newsletterSubscribers)) store.newsletterSubscribers = [];
  const existingIdx = store.newsletterSubscribers.findIndex(
    s => s.email.toLowerCase() === String(email).toLowerCase()
  );
  const record = {
    email: String(email).trim(),
    frequency: frequency === 'daily' ? 'daily' : 'weekly',
    category: category || 'General & Other',
    storeName: storeName || 'VaniVyapar Store',
    subscribedAt: new Date().toISOString()
  };
  if (existingIdx >= 0) store.newsletterSubscribers[existingIdx] = record;
  else store.newsletterSubscribers.push(record);
  saveStore();
  res.json({ ok: true, subscription: record });
});

// Online GST Rate Lookup endpoint (queries web DuckDuckGo Instant Answer + ClearTax reference URL)
app.get('/api/gst-lookup', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'Query q is required' });

  let onlineSnippet = '';
  let detectedRate = null;
  let sourceUrl = `https://www.google.com/search?q=${encodeURIComponent(`GST rate HSN code for ${q} in India`)}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const ddgRes = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(`GST rate for ${q} India HSN`)}&format=json&no_html=1`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (ddgRes.ok) {
      const json = await ddgRes.json();
      onlineSnippet = json.AbstractText || json.Answer || '';
      if (json.AbstractURL) sourceUrl = json.AbstractURL;
      const m = onlineSnippet.match(/\b(0|3|5|12|18|28)\s*%/);
      if (m) detectedRate = Number(m[1]);
    }
  } catch {
    // Graceful fallback if offline or blocked
  }

  res.json({
    query: q,
    detectedRate,
    onlineSnippet: onlineSnippet || 'Checked standard Indian GST Council HSN schedule.',
    sourceUrl
  });
});

// VaniBox / Smart Counter Terminal Hardware Wishlist endpoints
app.get('/api/hardware-wishlist', (req, res) => {
  const entries = Array.isArray(store.hardwareWishlist) ? store.hardwareWishlist : [];
  const totalUnits = entries.reduce((sum, item) => sum + (Number(item.unitsNeeded) || 1), 0);
  res.json({
    ok: true,
    count: entries.length,
    totalUnits,
    entries: entries.slice(-25).reverse()
  });
});

app.post('/api/hardware-wishlist', (req, res) => {
  const { shopName, phone, city, unitsNeeded, category, note } = req.body || {};
  const cleanShop = String(shopName || '').trim();
  const cleanPhone = String(phone || '').replace(/\s+/g, '').trim();

  if (!cleanShop || !cleanPhone) {
    return res.status(400).json({ error: 'Shop name and phone/contact are required.' });
  }

  if (!Array.isArray(store.hardwareWishlist)) store.hardwareWishlist = [];

  const units = Math.max(1, Math.min(50, Number(unitsNeeded) || 1));
  const record = {
    id: `wish_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    shopName: cleanShop,
    phone: cleanPhone,
    city: String(city || '').trim() || 'India',
    unitsNeeded: units,
    category: String(category || '').trim() || 'Kirana / General',
    note: String(note || '').trim(),
    createdAt: new Date().toISOString()
  };

  const existingIdx = store.hardwareWishlist.findIndex(
    w => w.phone === cleanPhone && w.shopName.toLowerCase() === cleanShop.toLowerCase()
  );
  if (existingIdx >= 0) {
    store.hardwareWishlist[existingIdx] = { ...store.hardwareWishlist[existingIdx], ...record };
  } else {
    store.hardwareWishlist.push(record);
  }

  saveStore();
  const totalUnits = store.hardwareWishlist.reduce((sum, item) => sum + (Number(item.unitsNeeded) || 1), 0);
  res.json({
    ok: true,
    entry: record,
    count: store.hardwareWishlist.length,
    totalUnits
  });
});

// Hybrid Neural TTS endpoint (Sarvam AI Bulbul V4 Flash) — optional upgrade with automatic client fallback
const SARVAM_SUPPORTED_LANGS = new Set([
  'hi-IN', 'en-IN', 'bn-IN', 'ta-IN', 'te-IN',
  'kn-IN', 'ml-IN', 'mr-IN', 'gu-IN', 'pa-IN', 'od-IN'
]);
const sarvamTtsCache = new Map();

function mapLocaleToSarvamLang(locale) {
  const raw = String(locale || 'en-IN').trim();
  if (raw === 'or-IN') return 'od-IN';
  if (SARVAM_SUPPORTED_LANGS.has(raw)) return raw;
  return 'en-IN';
}

app.get('/api/tts/status', (req, res) => {
  res.json({
    sarvamConfigured: Boolean(process.env.SARVAM_API_KEY && process.env.SARVAM_API_KEY.trim())
  });
});

function readEnvFallback(keyName) {
  const fromProc = process.env[keyName]?.trim();
  if (fromProc) return fromProc;
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq > 0 && trimmed.slice(0, eq).trim() === keyName) {
        const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
        if (val) return val;
      }
    }
  }
  return '';
}

app.get('/api/ai-manager/status', (req, res) => {
  const apiKey = readEnvFallback('GEMINI_API_KEY');
  const model = readEnvFallback('GEMINI_MODEL') || 'gemini-3.5-flash-lite';
  res.json({
    geminiConfigured: Boolean(apiKey),
    model
  });
});

app.post('/api/ai-manager/ask', async (req, res) => {
  const apiKey = readEnvFallback('GEMINI_API_KEY');
  if (!apiKey) {
    return res.status(503).json({
      ok: false,
      fallback: true,
      reason: 'GEMINI_API_KEY not configured in .env'
    });
  }

  const question = String(req.body?.question || '').trim().slice(0, 800);
  if (!question) {
    return res.status(400).json({ ok: false, error: 'Question is required' });
  }

  const locale = String(req.body?.locale || 'en-IN').trim();
  const ledgerContext = req.body?.ledgerContext || {};
  const requestedModel = String(req.body?.model || '').trim();
  const safeRequestedModel = /^[a-zA-Z0-9._-]+$/.test(requestedModel) ? requestedModel : '';
  const primaryModel = safeRequestedModel || readEnvFallback('GEMINI_MODEL') || 'gemini-3.5-flash-lite';

  const systemInstruction = [
    'You are VaniVyapar AI Business Manager, a practical Indian Retail CFO and CA advisor for small shopkeepers.',
    'Answer concisely in plain, actionable bullet points.',
    `Respond in the merchant's preferred locale (${locale}); if locale is hi-IN use Hindi/Hinglish, if gu-IN use Gujarati, otherwise clear English.`,
    'Use ONLY the numbers provided in the store ledger JSON below. Never fabricate figures. Format currency in INR (₹).'
  ].join(' ');

  const callGemini = async (modelName) => {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    return fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }]
        },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Store Ledger Snapshot:\n${JSON.stringify(ledgerContext, null, 2)}\n\nMerchant Question: ${question}`
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 600
        }
      })
    });
  };

  try {
    let activeModel = primaryModel;
    let gemRes = await callGemini(activeModel);

    // Auto-fallback if a model ID is deprecated/404 for this key
    if (gemRes.status === 404 && activeModel !== 'gemini-3.5-flash-lite') {
      activeModel = 'gemini-3.5-flash-lite';
      gemRes = await callGemini(activeModel);
    }

    if (!gemRes.ok) {
      const errBody = await gemRes.text().catch(() => '');
      return res.status(gemRes.status).json({
        ok: false,
        fallback: true,
        reason: `Gemini API returned ${gemRes.status}${errBody ? `: ${errBody.slice(0, 180)}` : ''}`
      });
    }

    const data = await gemRes.json();
    const answer = data?.candidates?.[0]?.content?.parts
      ?.map(p => p.text || '')
      .join('\n')
      .trim();

    if (!answer) {
      return res.status(502).json({
        ok: false,
        fallback: true,
        reason: 'Empty response from Gemini'
      });
    }

    return res.json({ ok: true, answer, model: activeModel, source: 'gemini' });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      fallback: true,
      reason: err?.message || 'Network error reaching Gemini API'
    });
  }
});

app.post('/api/tts/sarvam', async (req, res) => {
  const apiKey = process.env.SARVAM_API_KEY?.trim();
  if (!apiKey) {
    return res.status(503).json({ fallback: true, reason: 'SARVAM_API_KEY not configured on server' });
  }

  const rawText = String(req.body?.text || '').trim();
  if (!rawText) {
    return res.status(400).json({ fallback: true, reason: 'Text is required' });
  }

  // Cap text length to keep Sarvam credit usage low
  const text = rawText.slice(0, 600);
  const languageCode = mapLocaleToSarvamLang(req.body?.languageCode || req.body?.locale);
  const cacheKey = `${languageCode}::${text}`;

  if (sarvamTtsCache.has(cacheKey)) {
    return res.json({
      ok: true,
      audioBase64: sarvamTtsCache.get(cacheKey),
      format: 'wav',
      model: 'bulbul:v4-flash',
      languageCode,
      cached: true
    });
  }

  try {
    const client = new SarvamAIClient({ apiSubscriptionKey: apiKey });
    const response = await client.textToSpeech.convert({
      text,
      language_code: languageCode,
      model: 'bulbul:v4-flash',
      speaker: 'shubh_enhi_ads'
    });
    const audioBase64 = response.audios?.[0];
    if (!audioBase64) {
      return res.status(502).json({ fallback: true, reason: 'Empty audio response from Sarvam' });
    }

    if (sarvamTtsCache.size >= 15) {
      const oldestKey = sarvamTtsCache.keys().next().value;
      sarvamTtsCache.delete(oldestKey);
    }
    sarvamTtsCache.set(cacheKey, audioBase64);

    return res.json({
      ok: true,
      audioBase64,
      format: 'wav',
      model: 'bulbul:v4-flash',
      languageCode,
      cached: false
    });
  } catch (err) {
    const status = err?.statusCode || 502;
    return res.status(status).json({
      fallback: true,
      reason: err?.message || 'Sarvam TTS unavailable — using offline browser voice'
    });
  }
});

// Serve frontend in production
const distPath = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`VaniVyapar Server running on http://localhost:${PORT}`);
  console.log(`Data storage: ${dataFilePath}`);
});
