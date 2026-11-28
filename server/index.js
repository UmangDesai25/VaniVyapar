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

// Determine data storage directory & file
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

// Ensure directory exists
const targetDir = path.dirname(dataFilePath);
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

// Initial seed template
const defaultSeed = {
  catalog: [
    {
      id: "prod_1",
      name: "Balaji Masala Wafers",
      aliases: ["balaji masala", "masala wafers", "balaji wafer", "balaji wafers", "masala wafer"],
      buyingPrice: 8.0,
      sellingPrice: 10.0,
      stock: 40,
      category: "Snacks",
      lastUpdated: new Date().toISOString()
    },
    {
      id: "prod_2",
      name: "Parle-G Gold Biscuit",
      aliases: ["parle g", "parle", "parle biscuit", "parle-g", "gold biscuit"],
      buyingPrice: 4.0,
      sellingPrice: 5.0,
      stock: 60,
      category: "Bakery",
      lastUpdated: new Date().toISOString()
    },
    {
      id: "prod_3",
      name: "Amul Taaza Milk 500ml",
      aliases: ["amul milk", "milk", "amul taaza", "taaza milk", "amul doodh", "doodh"],
      buyingPrice: 25.0,
      sellingPrice: 28.0,
      stock: 20,
      category: "Dairy",
      lastUpdated: new Date().toISOString()
    },
    {
      id: "prod_4",
      name: "Maggi 2-Minute Noodles",
      aliases: ["maggi", "noodles", "maggie", "maggi noodles"],
      buyingPrice: 11.5,
      sellingPrice: 14.0,
      stock: 35,
      category: "Instant Food",
      lastUpdated: new Date().toISOString()
    }
  ],
  bills: [
    {
      id: "INV-2026-0001",
      createdAt: "2026-10-12T11:20:00.000Z",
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
    },
    {
      id: "INV-2026-0002",
      createdAt: "2026-10-18T16:45:00.000Z",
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
      id: "INV-2026-0003",
      createdAt: "2026-10-25T19:10:00.000Z",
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
      id: "INV-2026-0004",
      createdAt: "2026-11-10T10:15:00.000Z",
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
      id: "INV-2026-0005",
      createdAt: "2026-11-20T14:30:00.000Z",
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
    }
  ]
};

// In-memory store
let store = { ...defaultSeed };

function loadStore() {
  try {
    if (fs.existsSync(dataFilePath)) {
      const raw = fs.readFileSync(dataFilePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.catalog) && Array.isArray(parsed.bills)) {
        store = parsed;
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

// Healthcheck endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'vanivyapar-sync-server',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    catalogCount: store.catalog.length,
    billsCount: store.bills.length
  });
});

// Catalog endpoints
app.get('/api/catalog', (req, res) => {
  res.json(store.catalog);
});

app.post('/api/catalog', (req, res) => {
  const item = req.body;
  if (!item || !item.name) {
    return res.status(400).json({ error: 'Item name is required' });
  }

  const existingIdx = store.catalog.findIndex(p => p.id === item.id || p.name.toLowerCase() === item.name.toLowerCase());
  const now = new Date().toISOString();

  if (existingIdx >= 0) {
    store.catalog[existingIdx] = {
      ...store.catalog[existingIdx],
      ...item,
      lastUpdated: now
    };
    saveStore();
    return res.json(store.catalog[existingIdx]);
  } else {
    const newItem = {
      id: item.id || `prod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: item.name,
      aliases: item.aliases || [],
      buyingPrice: Number(item.buyingPrice) || 0,
      sellingPrice: Number(item.sellingPrice) || 0,
      stock: Number(item.stock) || 0,
      category: item.category || 'General',
      lastUpdated: now
    };
    store.catalog.push(newItem);
    saveStore();
    return res.status(201).json(newItem);
  }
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
      store.catalog[idx] = { ...store.catalog[idx], ...item, lastUpdated: now };
    } else {
      store.catalog.push({
        ...item,
        id: item.id || `prod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        lastUpdated: now
      });
    }
  });

  saveStore();
  res.json(store.catalog);
});

// Bills endpoints
app.get('/api/bills', (req, res) => {
  res.json(store.bills);
});

app.post('/api/bills', (req, res) => {
  const bill = req.body;
  if (!bill || !bill.items || !Array.isArray(bill.items)) {
    return res.status(400).json({ error: 'Invalid bill payload' });
  }

  // Deduct stock in catalog
  bill.items.forEach(line => {
    const catItem = store.catalog.find(p => p.id === line.productId || p.name.toLowerCase() === line.name.toLowerCase());
    if (catItem) {
      catItem.stock = Math.max(0, (catItem.stock || 0) - line.qty);
      catItem.lastUpdated = new Date().toISOString();
    }
  });

  // Assign bill ID if not provided
  if (!bill.id) {
    const year = new Date().getFullYear();
    const count = store.bills.length + 1;
    bill.id = `INV-${year}-${String(count).padStart(4, '0')}`;
  }

  if (!bill.createdAt) {
    bill.createdAt = new Date().toISOString();
  }

  store.bills.unshift(bill);
  saveStore();

  res.status(201).json({
    bill,
    updatedCatalog: store.catalog
  });
});

// Full Sync endpoint (bidirectional merge)
app.post('/api/sync', (req, res) => {
  const { catalog: clientCatalog, bills: clientBills } = req.body;
  const now = new Date().toISOString();

  // Merge catalog: if client item is newer or doesn't exist on server, update server
  if (Array.isArray(clientCatalog)) {
    clientCatalog.forEach(clientItem => {
      const serverIdx = store.catalog.findIndex(p => p.id === clientItem.id);
      if (serverIdx === -1) {
        store.catalog.push({ ...clientItem, lastUpdated: clientItem.lastUpdated || now });
      } else {
        const serverItem = store.catalog[serverIdx];
        const clientTime = new Date(clientItem.lastUpdated || 0).getTime();
        const serverTime = new Date(serverItem.lastUpdated || 0).getTime();
        if (clientTime > serverTime) {
          store.catalog[serverIdx] = { ...clientItem };
        }
      }
    });
  }

  // Merge bills: union by ID
  if (Array.isArray(clientBills)) {
    clientBills.forEach(clientBill => {
      const exists = store.bills.some(b => b.id === clientBill.id);
      if (!exists) {
        store.bills.unshift(clientBill);
      }
    });
  }

  // Sort bills newest first
  store.bills.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  saveStore();

  res.json({
    catalog: store.catalog,
    bills: store.bills,
    syncedAt: now
  });
});

// Reset endpoint
app.post('/api/reset', (req, res) => {
  store = JSON.parse(JSON.stringify(defaultSeed));
  saveStore();
  res.json({ message: 'Store reset to defaults', catalog: store.catalog, bills: store.bills });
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
  console.log(`🚀 VaniVyapar Server running on http://localhost:${PORT}`);
  console.log(`📁 Data storage: ${dataFilePath}`);
});
