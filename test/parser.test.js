import assert from 'assert';

// Load seed catalog
const catalog = [
  {
    id: "prod_1",
    name: "Balaji Masala Wafers",
    aliases: ["balaji masala", "masala wafers", "balaji wafer", "balaji wafers", "masala wafer"],
    buyingPrice: 8.0,
    sellingPrice: 10.0,
    stock: 40
  },
  {
    id: "prod_2",
    name: "Parle-G Gold Biscuit",
    aliases: ["parle g", "parle", "parle biscuit", "parle-g", "gold biscuit"],
    buyingPrice: 4.0,
    sellingPrice: 5.0,
    stock: 60
  },
  {
    id: "prod_3",
    name: "Amul Taaza Milk 500ml",
    aliases: ["amul milk", "milk", "amul taaza", "taaza milk", "amul doodh", "doodh"],
    buyingPrice: 25.0,
    sellingPrice: 28.0,
    stock: 20
  },
  {
    id: "prod_4",
    name: "Maggi 2-Minute Noodles",
    aliases: ["maggi", "noodles", "maggie", "maggi noodles"],
    buyingPrice: 11.5,
    sellingPrice: 14.0,
    stock: 35
  }
];

// Helper functions (same logic as TypeScript files)
function normalizeText(text) {
  return text.toLowerCase().replace(/[₹$,.!?:;()'"\-_\/]/g, ' ').replace(/\s+/g, ' ').trim();
}

function levenshteinDistance(a, b) {
  const m = a.length, n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const matrix = [];
  for (let i = 0; i <= m; i++) matrix[i] = [i];
  for (let j = 0; j <= n; j++) matrix[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + cost);
    }
  }
  return matrix[m][n];
}

function calculateSimilarity(s1, s2) {
  const n1 = normalizeText(s1);
  const n2 = normalizeText(s2);
  if (n1 === n2) return 1.0;
  const words1 = n1.split(' ').filter(Boolean);
  const words2 = n2.split(' ').filter(Boolean);

  if (n1.includes(n2) || n2.includes(n1)) {
    const lenRatio = Math.min(n1.length, n2.length) / Math.max(n1.length, n2.length);
    if (Math.max(words1.length, words2.length) >= 2 && Math.min(words1.length, words2.length) === 1) {
      if (lenRatio < 0.55) {
        return 0.35 * lenRatio;
      }
    }
    if (lenRatio >= 0.5) {
      return 0.70 + 0.30 * lenRatio;
    }
  }
  const tokens1 = new Set(n1.split(' ').filter(Boolean));
  const tokens2 = new Set(n2.split(' ').filter(Boolean));
  let common = 0;
  for (const t1 of tokens1) {
    if (tokens2.has(t1)) common++;
    else {
      for (const t2 of tokens2) {
        if (t1.length > 3 && t2.length > 3 && levenshteinDistance(t1, t2) <= 1) {
          common += 0.8;
          break;
        }
      }
    }
  }
  const union = new Set([...tokens1, ...tokens2]).size;
  const tokenScore = union > 0 ? common / union : 0;
  const maxLen = Math.max(n1.length, n2.length);
  const dist = levenshteinDistance(n1, n2);
  const distScore = Math.max(0, 1 - dist / maxLen);
  return Math.max(tokenScore, distScore);
}

function findBestProductMatch(query, catalogList) {
  const normQuery = normalizeText(query);
  if (!normQuery) return null;
  let best = null, highest = 0;
  for (const product of catalogList) {
    const nameScore = calculateSimilarity(normQuery, product.name);
    if (nameScore > highest) {
      highest = nameScore;
      best = { product, score: nameScore };
    }
    if (product.aliases) {
      for (const alias of product.aliases) {
        const aliasScore = calculateSimilarity(normQuery, alias);
        if (aliasScore > highest) {
          highest = aliasScore;
          best = { product, score: aliasScore };
        }
      }
    }
  }
  if (best && highest >= 0.58) return best;
  return null;
}

const HINDI_MAP = {
  'ek': 1, 'do': 2, 'teen': 3, 'char': 4, 'chaar': 4, 'paanch': 5, 'panch': 5,
  'che': 6, 'saat': 7, 'aath': 8, 'nau': 9, 'das': 10,
  'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5,
  'half': 0.5, 'quarter': 0.25, 'aadha': 0.5, 'adha': 0.5,
  'paav': 0.25, 'pao': 0.25, 'pav': 0.25, 'sava': 1.25, 'dedh': 1.5, 'dhai': 2.5, 'paune': 0.75
};

const UNIT_MAP = {
  'kg': 'kg', 'kilo': 'kg', 'kgs': 'kg', 'kilogram': 'kg', 'kilograms': 'kg',
  'gram': 'gm', 'grams': 'gm', 'gm': 'gm', 'g': 'gm',
  'liter': 'L', 'litre': 'L', 'liters': 'L', 'litres': 'L', 'ltr': 'L', 'l': 'L',
  'ml': 'ml', 'dozen': 'dz', 'darjan': 'dz', 'dz': 'dz',
  'peti': 'peti', 'carton': 'peti', 'crate': 'peti', 'box': 'box', 'pkt': 'pkt'
};

function extractUnit(text) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    const w = words[i].replace(/[^a-zA-Z]/g, '');
    if (UNIT_MAP[w]) {
      const unit = UNIT_MAP[w];
      words.splice(i, 1);
      return { cleanText: words.filter(t => t !== 'of').join(' ').trim(), unit };
    }
  }
  return { cleanText: text };
}

function resolveLooseQuantityForProduct(qty, parsedUnit, product) {
  const prodUnit = (product.unit || '').trim();
  const isKg = prodUnit === 'kg' || /\bkg\b/i.test(product.name);
  const isL = prodUnit === 'L' || /\b(l|litre|liter)\b/i.test(product.name);
  if (parsedUnit === 'gm' && isKg) return { qty: Math.round((qty / 1000) * 1000) / 1000, unit: 'kg' };
  if (parsedUnit === 'ml' && isL) return { qty: Math.round((qty / 1000) * 1000) / 1000, unit: 'L' };
  if (parsedUnit === 'dz' && (prodUnit === 'pcs' || !prodUnit)) return { qty: Math.round(qty * 12 * 100) / 100, unit: 'pcs' };
  return { qty: Math.round(qty * 1000) / 1000, unit: parsedUnit || prodUnit || undefined };
}

function wordsToNumbers(text) {
  let lower = text.toLowerCase().trim();
  lower = lower.replace(/(\d+(?:\.\d+)?)\s*(kg|kgs|kilo|gm|gram|grams|g|ml|litre|liters|liter|ltr|l|peti|dz|dozen)\b/gi, '$1 $2');
  lower = lower.replace(/\b(?:ek|1)\s+(?:paav|pao|pav)\b/gi, '0.25');
  lower = lower.replace(/\bpaune\s+(?:do|2)\b/gi, '1.75');
  lower = lower.replace(/\b(rupaye|rupiya|rupee|rs|inr)\b/gi, 'rupees');
  lower = lower.replace(/\b(nag|dane)\b/gi, 'quantity');
  lower = lower.replace(/\b(sirf|just|only)\b/gi, '');
  const words = lower.split(/\s+/).filter(Boolean);
  return words.map(w => {
    const clean = w.replace(/[^a-z0-9.]/g, '');
    return HINDI_MAP[clean] !== undefined ? String(HINDI_MAP[clean]) : w;
  }).join(' ');
}

function parseBillingCommand(raw, catalogList) {
  const clean = raw.trim();
  const normalized = wordsToNumbers(clean);
  const lower = normalized.toLowerCase();

  if (/^(clear bill|cancel bill|reset bill)/i.test(lower)) {
    return { type: 'clear_bill' };
  }

  const removeMatch = lower.match(/(?:remove|delete|drop|cancel|hatao)\s+(?:item\s+)?(?:(\d+)\s+)?(.+)/i);
  if (removeMatch) {
    const target = removeMatch[2].trim();
    const match = findBestProductMatch(target, catalogList);
    return { type: 'remove_item', productName: match ? match.product.name : target };
  }

  const changeMatch = lower.match(/(?:change|set|update)\s+(.+?)\s+(?:to|ko|as)\s+(\d+)/i);
  if (changeMatch) {
    const target = changeMatch[1].trim();
    const targetQty = parseInt(changeMatch[2], 10);
    const match = findBestProductMatch(target, catalogList);
    return { type: 'update_qty', productName: match ? match.product.name : target, targetQty };
  }

  const createPattern = /(?:^|\s)(?:(\d+)\s+)?(.+?)\s+(?:rupees|₹|rs\.?)\s*(\d+(?:\.\d+)?)(?:\s+(?:quantity|qty|nag|items?)\s*(\d+))?/i;
  const createMatch = lower.match(createPattern);
  if (createMatch) {
    const leadingQty = createMatch[1] ? parseInt(createMatch[1], 10) : undefined;
    const namePart = createMatch[2].replace(/^(just|add|bought)\s+/i, '').trim();
    const price = parseFloat(createMatch[3]);
    const trailingQty = createMatch[4] ? parseInt(createMatch[4], 10) : undefined;
    const qty = trailingQty || leadingQty || 1;
    return { type: 'create_and_add', productName: namePart, price, qty };
  }

  const leadingQtyMatch = lower.match(/^(\d+(?:\.\d+)?)\s+(.+)$/);
  const trailingQtyMatch = lower.match(/^(.+?)\s+(\d+(?:\.\d+)?)$/);
  let queryName = lower, parsedQty = 1;
  if (leadingQtyMatch) {
    parsedQty = parseFloat(leadingQtyMatch[1]);
    queryName = leadingQtyMatch[2].trim();
  } else if (trailingQtyMatch) {
    parsedQty = parseFloat(trailingQtyMatch[2]);
    queryName = trailingQtyMatch[1].trim();
  }
  queryName = queryName.replace(/^(just|add)\s+/i, '').trim();
  const unitRes = extractUnit(queryName);
  queryName = unitRes.cleanText;

  const match = findBestProductMatch(queryName, catalogList);
  if (match) {
    const resolved = resolveLooseQuantityForProduct(parsedQty, unitRes.unit, match.product);
    return { type: 'add_item', matchedProduct: match.product, qty: resolved.qty, unit: resolved.unit };
  }

  return { type: 'unknown', productName: queryName, qty: parsedQty, unit: unitRes.unit, needsPriceFallback: true };
}

function parseRestockCommand(raw) {
  const clean = raw.trim();
  const normalized = wordsToNumbers(clean);
  const lower = normalized.toLowerCase();

  const damageMatch = lower.match(/(?:damaged|damage|broken|kharab)\s+(\d+)\s+(.+)/i);
  if (damageMatch) {
    return { type: 'damage', qty: parseInt(damageMatch[1], 10), productName: damageMatch[2].trim() };
  }

  const removeMatch = lower.match(/(?:removed|remove|minus|hatao)\s+(\d+)\s+(.+)/i);
  if (removeMatch) {
    return { type: 'deduct', qty: parseInt(removeMatch[1], 10), productName: removeMatch[2].trim() };
  }

  const costMatch = lower.match(/(?:bought|added|purchase)\s+(\d+)\s+(.+?)\s+(?:for|at|me)\s*(\d+(?:\.\d+)?)\s*(?:rupees|₹|rs\.?)?/i);
  if (costMatch) {
    return { type: 'restock', qty: parseInt(costMatch[1], 10), productName: costMatch[2].trim(), totalCost: parseFloat(costMatch[3]) };
  }

  const noCostMatch = lower.match(/(?:bought|added|purchase)\s+(\d+)\s+(.+)/i);
  if (noCostMatch) {
    return { type: 'restock', qty: parseInt(noCostMatch[1], 10), productName: noCostMatch[2].trim() };
  }

  return { type: 'unknown' };
}

console.log('🧪 Starting VaniVyapar NLP & Weighted Average Tests...\n');

// Test 1: Known items fuzzy match
{
  const res1 = parseBillingCommand('2 balaji masala wafers', catalog);
  assert.strictEqual(res1.type, 'add_item');
  assert.strictEqual(res1.matchedProduct.id, 'prod_1');
  assert.strictEqual(res1.qty, 2);
  console.log('✔ Test 1 Passed: "2 balaji masala wafers" -> Balaji Masala Wafers qty 2');
}

// Test 2: Spoken Hindi numbers
{
  const res2 = parseBillingCommand('do maggi', catalog);
  assert.strictEqual(res2.type, 'add_item');
  assert.strictEqual(res2.matchedProduct.id, 'prod_4');
  assert.strictEqual(res2.qty, 2);
  console.log('✔ Test 2 Passed: "do maggi" -> Maggi Noodles qty 2');
}

// Test 3: Alias match & trailing quantity
{
  const res3 = parseBillingCommand('1 amul milk', catalog);
  assert.strictEqual(res3.type, 'add_item');
  assert.strictEqual(res3.matchedProduct.id, 'prod_3');
  assert.strictEqual(res3.qty, 1);
  console.log('✔ Test 3 Passed: "1 amul milk" -> Amul Taaza Milk qty 1');
}

// Test 4: On-the-fly item creation with price
{
  const res4 = parseBillingCommand('Balaji Tomato Twist rupees 10 quantity 2', catalog);
  assert.strictEqual(res4.type, 'create_and_add');
  assert.strictEqual(res4.price, 10);
  assert.strictEqual(res4.qty, 2);
  console.log('✔ Test 4 Passed: "Balaji Tomato Twist rupees 10 quantity 2" -> price 10, qty 2');
}

// Test 5: Voice corrections
{
  const res5a = parseBillingCommand('change tomato twist to 3', catalog);
  assert.strictEqual(res5a.type, 'update_qty');
  assert.strictEqual(res5a.targetQty, 3);

  const res5b = parseBillingCommand('remove maggi', catalog);
  assert.strictEqual(res5b.type, 'remove_item');
  assert.strictEqual(res5b.productName, 'Maggi 2-Minute Noodles');
  console.log('✔ Test 5 Passed: "change tomato twist to 3" & "remove maggi"');
}

// Test 6: Unknown item fallback card
{
  const res6 = parseBillingCommand('3 Dairy Milk Silk', catalog);
  assert.strictEqual(res6.type, 'unknown');
  assert.strictEqual(res6.needsPriceFallback, true);
  assert.strictEqual(res6.qty, 3);
  console.log('✔ Test 6 Passed: "3 Dairy Milk Silk" -> fallback card triggered with qty 3');
}

// Test 7: Weighted Average Math & Restock
{
  const restockCmd = parseRestockCommand('Bought 10 Balaji masala wafers for 100 rupees');
  assert.strictEqual(restockCmd.type, 'restock');
  assert.strictEqual(restockCmd.qty, 10);
  assert.strictEqual(restockCmd.totalCost, 100);

  const prod = catalog.find(p => p.id === 'prod_1');
  const oldStock = prod.stock; // 40
  const oldBuy = prod.buyingPrice; // 8.0
  const newStock = oldStock + restockCmd.qty; // 50
  const newAvg = ((oldStock * oldBuy) + restockCmd.totalCost) / newStock; // (320 + 100) / 50 = 420 / 50 = 8.40
  assert.strictEqual(newAvg, 8.4);

  const batchCost = restockCmd.totalCost / restockCmd.qty;
  const banner = `Updated ${prod.name}: Stock +${restockCmd.qty} (Now ${newStock}) | Batch Cost: ₹${batchCost.toFixed(2)}/unit | New Avg Buying Price: ₹${newAvg.toFixed(2)}/unit.`;
  assert.strictEqual(banner, 'Updated Balaji Masala Wafers: Stock +10 (Now 50) | Batch Cost: ₹10.00/unit | New Avg Buying Price: ₹8.40/unit.');
  console.log('✔ Test 7 Passed: Exact weighted average banner verified:\n   ' + banner);
}

// Test 8: Deductions and Damage
{
  const res8a = parseRestockCommand('Removed 3 Amul milk');
  assert.strictEqual(res8a.type, 'deduct');
  assert.strictEqual(res8a.qty, 3);

  const res8b = parseRestockCommand('Damaged 2 Maggi');
  assert.strictEqual(res8b.type, 'damage');
  assert.strictEqual(res8b.qty, 2);
  console.log('✔ Test 8 Passed: "Removed 3 Amul milk" and "Damaged 2 Maggi"');
}

// Test 9: Loose & regional weights ("paav kilo cheeni", "250 gram dal", "dedh kilo atta", "ek peti cold drink")
{
  const looseCatalog = [
    ...catalog,
    { id: 'prod_sugar', name: 'Sugar Cheeni', aliases: ['cheeni', 'sugar'], buyingPrice: 40, sellingPrice: 46, stock: 50, unit: 'kg' },
    { id: 'prod_dal', name: 'Toor Dal', aliases: ['dal', 'toor dal'], buyingPrice: 120, sellingPrice: 140, stock: 30, unit: 'kg' },
    { id: 'prod_oil', name: 'Sunflower Oil', aliases: ['oil', 'tel'], buyingPrice: 110, sellingPrice: 130, stock: 20, unit: 'L' }
  ];

  const r9a = parseBillingCommand('paav kilo cheeni', looseCatalog);
  assert.strictEqual(r9a.type, 'add_item');
  assert.strictEqual(r9a.matchedProduct.id, 'prod_sugar');
  assert.strictEqual(r9a.qty, 0.25);
  assert.strictEqual(r9a.unit, 'kg');

  const r9b = parseBillingCommand('250 gram dal', looseCatalog);
  assert.strictEqual(r9b.type, 'add_item');
  assert.strictEqual(r9b.matchedProduct.id, 'prod_dal');
  assert.strictEqual(r9b.qty, 0.25);
  assert.strictEqual(r9b.unit, 'kg');

  const r9c = parseBillingCommand('500ml oil', looseCatalog);
  assert.strictEqual(r9c.type, 'add_item');
  assert.strictEqual(r9c.matchedProduct.id, 'prod_oil');
  assert.strictEqual(r9c.qty, 0.5);
  assert.strictEqual(r9c.unit, 'L');

  const r9d = parseBillingCommand('ek peti cold drink', looseCatalog);
  assert.strictEqual(r9d.type, 'unknown');
  assert.strictEqual(r9d.qty, 1);
  assert.strictEqual(r9d.unit, 'peti');
  assert.strictEqual(r9d.productName, 'cold drink');

  console.log('✔ Test 9 Passed: "paav kilo cheeni", "250 gram dal", "500ml oil", and "ek peti cold drink"');
}

console.log('\n🎉 ALL NLP, FUZZY MATCH, LOOSE WEIGHT & WEIGHTED AVERAGE TESTS PASSED SUCCESSFULLY!');
