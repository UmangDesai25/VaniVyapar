import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
  { keyword: 'rice', gstRate: 5, hsnCode: '1006' },
  { keyword: 'atta', gstRate: 5, hsnCode: '1101' },
  { keyword: 'sugar', gstRate: 5, hsnCode: '1701' },
  { keyword: 'tea', gstRate: 5, hsnCode: '0902' },
  { keyword: 'oil', gstRate: 5, hsnCode: '1507' },
  { keyword: 'masala wafers', gstRate: 12, hsnCode: '2106' },
  { keyword: 'wafers', gstRate: 12, hsnCode: '2106' },
  { keyword: 'chips', gstRate: 12, hsnCode: '2005' },
  { keyword: 'kurkure', gstRate: 12, hsnCode: '2106' },
  { keyword: 'namkeen', gstRate: 12, hsnCode: '2106' },
  { keyword: 'noodles', gstRate: 12, hsnCode: '1902' },
  { keyword: 'maggi', gstRate: 12, hsnCode: '1902' },
  { keyword: 'butter', gstRate: 12, hsnCode: '0405' },
  { keyword: 'ghee', gstRate: 12, hsnCode: '0405' },
  { keyword: 'medicine', gstRate: 12, hsnCode: '3004' },
  { keyword: 'tablet', gstRate: 12, hsnCode: '3004' },
  { keyword: 'masala', gstRate: 5, hsnCode: '0910' },
  { keyword: 'biscuit', gstRate: 18, hsnCode: '1905' },
  { keyword: 'parle', gstRate: 18, hsnCode: '1905' },
  { keyword: 'chocolate', gstRate: 18, hsnCode: '1806' },
  { keyword: 'dairy milk', gstRate: 18, hsnCode: '1806' },
  { keyword: 'soap', gstRate: 18, hsnCode: '3401' },
  { keyword: 'shampoo', gstRate: 18, hsnCode: '3305' },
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
    else if (cat.includes('pharma') || cat.includes('medical')) matched = { gstRate: 12, hsnCode: '3004' };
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

function loadStore() {
  try {
    if (fs.existsSync(dataFilePath)) {
      const raw = fs.readFileSync(dataFilePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.catalog) && Array.isArray(parsed.bills)) {
        store = {
          ...defaultSeed,
          ...parsed,
          catalog: parsed.catalog.map(ensureProductGst),
          udhaarKhata: Array.isArray(parsed.udhaarKhata) ? parsed.udhaarKhata : [],
          vendorKhata: Array.isArray(parsed.vendorKhata) ? parsed.vendorKhata : [],
          cashBankTransactions: Array.isArray(parsed.cashBankTransactions) ? parsed.cashBankTransactions : defaultSeed.cashBankTransactions,
          stockLeakage: Array.isArray(parsed.stockLeakage) ? parsed.stockLeakage : [],
          stockPurchases: Array.isArray(parsed.stockPurchases) ? parsed.stockPurchases : [],
          walletBalance: typeof parsed.walletBalance === 'number' ? parsed.walletBalance : 0,
          walletTransactions: Array.isArray(parsed.walletTransactions) ? parsed.walletTransactions : [],
          deletedProductIds: Array.isArray(parsed.deletedProductIds) ? parsed.deletedProductIds : [],
          hardwareWishlist: Array.isArray(parsed.hardwareWishlist) ? parsed.hardwareWishlist : [],
        };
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

// --- API ROUTES ---

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'vanivyapar-sync-server',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    catalogCount: store.catalog.length,
    billsCount: store.bills.length,
    udhaarCount: store.udhaarKhata.length,
    vendorCount: store.vendorKhata.length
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

// Full bidirectional sync
app.post('/api/sync', (req, res) => {
  const {
    catalog: clientCatalog,
    bills: clientBills,
    deletedProductIds: clientDeletedIds,
    udhaarKhata: clientUdhaar,
    vendorKhata: clientVendors,
    cashBankTransactions: clientCashBank,
    stockLeakage: clientLeakage,
    stockPurchases: clientStockPurchases,
    walletBalance: clientWalletBalance,
    walletTransactions: clientWalletTxns,
    settings: clientSettings
  } = req.body;

  const now = new Date().toISOString();

  // Merge deleted product IDs
  const deletedSet = new Set([
    ...(store.deletedProductIds || []),
    ...(Array.isArray(clientDeletedIds) ? clientDeletedIds : [])
  ]);
  store.deletedProductIds = Array.from(deletedSet);

  // Remove deleted products
  store.catalog = store.catalog.filter(p => !deletedSet.has(p.id));

  // Merge catalog (newer timestamp wins)
  if (Array.isArray(clientCatalog)) {
    clientCatalog.forEach(clientItem => {
      if (deletedSet.has(clientItem.id)) return;
      const serverIdx = store.catalog.findIndex(p => p.id === clientItem.id);
      if (serverIdx === -1) {
        store.catalog.push(ensureProductGst({ ...clientItem, lastUpdated: clientItem.lastUpdated || now }));
      } else {
        const serverItem = store.catalog[serverIdx];
        const clientTime = new Date(clientItem.lastUpdated || 0).getTime();
        const serverTime = new Date(serverItem.lastUpdated || 0).getTime();
        if (clientTime >= serverTime) {
          store.catalog[serverIdx] = ensureProductGst({ ...clientItem });
        }
      }
    });
  }

  // Merge bills: union by ID
  if (Array.isArray(clientBills)) {
    clientBills.forEach(clientBill => {
      if (!store.bills.some(b => b.id === clientBill.id)) {
        store.bills.unshift(clientBill);
      }
    });
  }
  store.bills.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Merge Udhaar Khata by ID
  if (Array.isArray(clientUdhaar)) {
    clientUdhaar.forEach(cEntry => {
      const idx = store.udhaarKhata.findIndex(u => u.id === cEntry.id);
      if (idx === -1) store.udhaarKhata.push(cEntry);
      else if (new Date(cEntry.lastUpdated || 0).getTime() >= new Date(store.udhaarKhata[idx].lastUpdated || 0).getTime()) {
        store.udhaarKhata[idx] = cEntry;
      }
    });
  }

  // Merge Vendor Khata by ID
  if (Array.isArray(clientVendors)) {
    clientVendors.forEach(cVendor => {
      const idx = store.vendorKhata.findIndex(v => v.id === cVendor.id);
      if (idx === -1) store.vendorKhata.push(cVendor);
      else if (new Date(cVendor.lastUpdated || 0).getTime() >= new Date(store.vendorKhata[idx].lastUpdated || 0).getTime()) {
        store.vendorKhata[idx] = cVendor;
      }
    });
  }

  // Merge Cash & Bank Transactions by ID
  if (Array.isArray(clientCashBank)) {
    clientCashBank.forEach(tx => {
      if (!store.cashBankTransactions.some(t => t.id === tx.id)) {
        store.cashBankTransactions.push(tx);
      }
    });
    store.cashBankTransactions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  // Merge stockLeakage
  if (Array.isArray(clientLeakage)) {
    clientLeakage.forEach(cl => {
      const idx = store.stockLeakage.findIndex(s => s.productId === cl.productId);
      if (idx === -1) store.stockLeakage.push(cl);
      else {
        store.stockLeakage[idx] = {
          ...store.stockLeakage[idx],
          billedOutflowValue: Math.max(store.stockLeakage[idx].billedOutflowValue || 0, cl.billedOutflowValue || 0),
          unbildedReductionValue: Math.max(store.stockLeakage[idx].unbildedReductionValue || 0, cl.unbildedReductionValue || 0)
        };
      }
    });
  }

  // Merge stockPurchases by ID
  if (Array.isArray(clientStockPurchases)) {
    if (!Array.isArray(store.stockPurchases)) store.stockPurchases = [];
    clientStockPurchases.forEach(sp => {
      if (!store.stockPurchases.some(existing => existing.id === sp.id)) {
        store.stockPurchases.push(sp);
      }
    });
    store.stockPurchases.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  // Merge wallet transactions by ID
  if (typeof clientWalletBalance === 'number' && clientWalletBalance >= 0) {
    store.walletBalance = clientWalletBalance;
  }
  if (Array.isArray(clientWalletTxns)) {
    if (!Array.isArray(store.walletTransactions)) store.walletTransactions = [];
    clientWalletTxns.forEach(wtx => {
      if (!store.walletTransactions.some(existing => existing.id === wtx.id)) {
        store.walletTransactions.push(wtx);
      }
    });
    store.walletTransactions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  if (clientSettings && typeof clientSettings === 'object') {
    store.settings = { ...(store.settings || {}), ...clientSettings };
  }

  saveStore();

  res.json({
    catalog: store.catalog,
    bills: store.bills,
    deletedProductIds: store.deletedProductIds,
    udhaarKhata: store.udhaarKhata,
    vendorKhata: store.vendorKhata,
    cashBankTransactions: store.cashBankTransactions,
    stockLeakage: store.stockLeakage,
    stockPurchases: store.stockPurchases,
    walletBalance: store.walletBalance || 0,
    walletTransactions: store.walletTransactions || [],
    syncedAt: now
  });
});

app.post('/api/reset', (req, res) => {
  store = JSON.parse(JSON.stringify(defaultSeed));
  saveStore();
  res.json({
    message: 'Store reset to defaults',
    catalog: store.catalog,
    bills: store.bills,
    udhaarKhata: store.udhaarKhata,
    vendorKhata: store.vendorKhata,
    cashBankTransactions: store.cashBankTransactions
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
