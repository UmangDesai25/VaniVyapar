import { Product, ParsedBillingCommand, Locale } from '../types';
import { findBestProductMatch, normalizeText } from './fuzzyMatch';

// ============================================================
// Extended Number Word Maps — Hindi + Gujarati + English
// ============================================================
const NUMBER_MAP: Record<string, number> = {
  // English
  'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5,
  'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10,
  'eleven': 11, 'twelve': 12, 'thirteen': 13, 'fourteen': 14, 'fifteen': 15,
  'sixteen': 16, 'seventeen': 17, 'eighteen': 18, 'nineteen': 19, 'twenty': 20,
  'twenty-five': 25, 'thirty': 30, 'forty': 40, 'fifty': 50, 'hundred': 100,
  'half': 0.5, 'quarter': 0.25, 'dozen': 12,

  // Hindi
  'ek': 1, 'do': 2, 'teen': 3, 'char': 4, 'chaar': 4,
  'paanch': 5, 'panch': 5, 'chhah': 6, 'che': 6,
  'saat': 7, 'sat': 7, 'aath': 8, 'ath': 8, 'nau': 9, 'das': 10,
  'gyarah': 11, 'barah': 12, 'terah': 13, 'choudah': 14, 'pandrah': 15,
  'solah': 16, 'satrah': 17, 'atharah': 18, 'unnees': 19, 'bees': 20,
  'pachees': 25, 'tees': 30, 'chalis': 40, 'pachas': 50, 'sau': 100,
  'aadha': 0.5, 'paav': 0.25, 'sava': 1.25, 'dedh': 1.5, 'dhai': 2.5,

  // Gujarati
  'ek\u0aa1': 1, 'be': 2, 'tran': 3, 'char_gu': 4,
  '\u0a8f\u0a95': 1, '\u0aac\u0ac7': 2, '\u0aa4\u0acd\u0ab0\u0aa3': 3, '\u0a9a\u0abe\u0ab0': 4, '\u0aaa\u0abe\u0a82\u0a9a': 5,
  '\u0a9b': 6, '\u0ab8\u0abe\u0aa4': 7, '\u0a86\u0a9e': 8, '\u0aa8\u0ab5': 9, '\u0aa6\u0ab8': 10,
  '\u0a85\u0aa1\u0aa7\u0acb': 0.5, '\u0a85\u0aa2\u0ac0': 2.5, '\u0aaa\u0abe': 0.25, '\u0ab8\u0ab5\u0abe': 1.25, '\u0aa6\u0acb\u0aa2': 1.5,
};

// Lookalike ambiguous number pairs (phonetically similar in Indian languages)
const LOOKALIKE_PAIRS: Array<[number, number]> = [
  [12, 20], [13, 30], [14, 40], [15, 50],
  [16, 60], [17, 70], [18, 80], [19, 90],
];

function isLookalikeAmbiguous(n: number): [number, number] | null {
  for (const pair of LOOKALIKE_PAIRS) {
    if (pair[0] === n || pair[1] === n) return pair;
  }
  return null;
}

// ============================================================
// Unit Normalization
// ============================================================
const UNIT_MAP: Record<string, string> = {
  'kg': 'kg', 'kilo': 'kg', 'kgs': 'kg', 'kilogram': 'kg', 'kilograms': 'kg',
  'gram': 'gm', 'grams': 'gm', 'gm': 'gm', 'g': 'gm',
  'liter': 'L', 'litre': 'L', 'liters': 'L', 'litres': 'L', 'l': 'L',
  'ml': 'ml', 'milliliter': 'ml', 'millilitre': 'ml',
  'dozen': 'dz', 'dz': 'dz',
  'packet': 'pkt', 'packets': 'pkt', 'pkt': 'pkt', 'pkts': 'pkt',
  'piece': 'pcs', 'pieces': 'pcs', 'pcs': 'pcs', 'pc': 'pcs',
  'half': 'half',
  // Gujarati / Hindi units
  'kilo_gu': 'kg', '\u0ab5\u0abe\u0aa1\u0a95\u0ac0': 'pkt',
};

function extractUnit(text: string): { cleanText: string; unit?: string } {
  const lowerWords = text.toLowerCase().split(/\s+/);
  for (let i = 0; i < lowerWords.length; i++) {
    const w = lowerWords[i].replace(/[^a-zA-Z\u0900-\u097F\u0A80-\u0AFF]/g, '');
    if (UNIT_MAP[w]) {
      const unit = UNIT_MAP[w];
      lowerWords.splice(i, 1);
      return { cleanText: lowerWords.join(' '), unit };
    }
  }
  return { cleanText: text };
}

// ============================================================
// Multilingual word-to-number normalizer
// ============================================================
export function wordsToNumbers(text: string, _locale?: Locale): string {
  let lower = text.toLowerCase();

  // Normalize currency words across all 3 languages
  lower = lower.replace(/\b(rupaye|rupiya|rupee|rs|inr|rupees|\u0ab0\u0ac2\u0aaa\u0abf\u0aaf\u0abe|\u0ab0\u0ac2\u0aaa\u0abf\u0aaa\u0acd\u0ab0\u0a9c\u0abe)\b/gi, 'rupees');
  lower = lower.replace(/\b(piece|pieces|packets|packet|pkt|pkts|nag|dane)\b/gi, 'quantity');
  lower = lower.replace(/\b(sirf|just|only|please)\b/gi, '');

  // Gujarati / Hindi bought/sold markers
  lower = lower.replace(/\b(khareeda|kharideyu|khareedya|\u0a96\u0ab0\u0ac0\u0aa6\u0acd\u0aaf\u0abe|\u0a96\u0ab0\u0ac0\u0aa6\u0abf\u0aaf\u0abe)\b/gi, 'bought');
  lower = lower.replace(/\b(becha|vecheyu|\u0ab5\u0ac7\u0a9a\u0acd\u0aaf\u0abe)\b/gi, 'sold');
  lower = lower.replace(/\b(hatao|kadho|hatavo|\u0a95\u0abe\u0aa2\u0acb)\b/gi, 'remove');
  lower = lower.replace(/\b(udhaar|udhar|\u0a89\u0aa7\u0abe\u0ab0)\b/gi, 'udhaar');

  // Replace number words with digits
  const words = lower.split(/\s+/);
  const transformed = words.map(w => {
    const cleanWord = w.replace(/[^a-z0-9\u0900-\u097F\u0A80-\u0AFF]/g, '');
    if (NUMBER_MAP[cleanWord] !== undefined) {
      return String(NUMBER_MAP[cleanWord]);
    }
    return w;
  });

  return transformed.join(' ');
}

// ============================================================
// Auto-alias generator
// ============================================================
export function generateAutoAliases(productName: string): string[] {
  const norm = normalizeText(productName);
  const words = norm.split(' ').filter(Boolean);
  const aliases = new Set<string>();

  aliases.add(norm);

  if (words.length >= 2) {
    aliases.add(words.slice(1).join(' '));
    aliases.add(words.slice(0, words.length - 1).join(' '));
  }

  if (words.length >= 3) {
    aliases.add(`${words[0]} ${words[words.length - 1]}`);
    aliases.add(words.slice(1).join(' '));
  }

  return Array.from(aliases).filter(a => a.length >= 3);
}

// ============================================================
// Udhaar voice command detector
// ============================================================
function detectUdhaarCommand(lower: string): { isUdhaar: boolean; customerName?: string } {
  // "Ramesh bhai ko udhaar" / "udhaar Ramesh" / "Add to Ramesh bhai udhaar"
  const patterns = [
    /(?:udhaar|udhar)\s+(?:karo\s+)?(.+)/i,
    /(.+?)\s+(?:ko|ne|na)\s+(?:udhaar|udhar)/i,
    /(?:add\s+to|set\s+to)\s+(.+?)\s+(?:udhaar|udhar)/i,
  ];

  for (const p of patterns) {
    const m = lower.match(p);
    if (m) {
      let name = m[1].replace(/\b(ko|ke|ki|ne|na|bhai|ben|bhen|ji|jee)\b/gi, ' ').trim();
      name = capitalizeWords(name);
      return { isUdhaar: true, customerName: name || undefined };
    }
  }

  if (/\budhaar\b/.test(lower)) {
    return { isUdhaar: true };
  }

  return { isUdhaar: false };
}

// ============================================================
// Billing command parser (fully extended v2)
// ============================================================
export function parseBillingCommand(rawInput: string, catalog: Product[], locale?: Locale): ParsedBillingCommand {
  const clean = rawInput.trim();
  if (!clean) return { type: 'unknown', rawText: rawInput };

  const normalizedText = wordsToNumbers(clean, locale);
  const lower = normalizedText.toLowerCase();

  // --- Udhaar detection (can appear in any command) ---
  const udhaarResult = detectUdhaarCommand(lower);
  if (udhaarResult.isUdhaar && !lower.includes('rupees') && !lower.match(/\d+/)) {
    return {
      type: 'set_udhaar',
      rawText: clean,
      udhaarCustomerName: udhaarResult.customerName
    };
  }

  // --- Clear bill ---
  if (/^(clear bill|cancel bill|reset bill|bill clear|khali karo|new bill|bill reset|naya bill)/i.test(lower)) {
    return { type: 'clear_bill', rawText: clean };
  }

  // --- Remove item ---
  const removeMatch = lower.match(/(?:remove|delete|drop|cancel|hatao|hata do|kadho)\s+(?:item\s+)?(?:(\d+)\s+)?(.+)/i);
  if (removeMatch) {
    const targetName = removeMatch[2].replace(/\b(ko|hatao|hata do|kadho)\b/gi, '').trim();
    const matched = findBestProductMatch(targetName, catalog);
    return {
      type: 'remove_item',
      rawText: clean,
      productName: matched ? matched.product.name : targetName,
      matchedProduct: matched?.product
    };
  }

  // --- Update qty ---
  const changeMatch1 = lower.match(/(?:change|set|update|make)\s+(.+?)\s+(?:to|ko|as)\s+(\d+(?:\.\d+)?)/i);
  const changeMatch2 = lower.match(/(.+?)\s+(\d+(?:\.\d+)?)\s+(?:kar do|karo|set karo)/i);
  if (changeMatch1 || changeMatch2) {
    const match = changeMatch1 || changeMatch2;
    if (match) {
      const targetName = match[1].trim();
      const targetQty = parseFloat(match[2]);
      const matched = findBestProductMatch(targetName, catalog);

      const anomaly = isLookalikeAmbiguous(targetQty)
        ? { originalQty: targetQty, alternateQty: isLookalikeAmbiguous(targetQty)![0] === targetQty ? isLookalikeAmbiguous(targetQty)![1] : isLookalikeAmbiguous(targetQty)![0], reason: 'Ambiguous number' }
        : undefined;

      return {
        type: 'update_qty',
        rawText: clean,
        productName: matched ? matched.product.name : targetName,
        matchedProduct: matched?.product,
        targetQty: isNaN(targetQty) ? 1 : targetQty,
        anomaly
      };
    }
  }

  // --- On-the-fly item creation WITH price ---
  const createPattern1 = /(?:^|\s)(?:(\d+(?:\.\d+)?)\s+)?(.+?)\s+(?:rupees|₹|rs\.?)\s*(\d+(?:\.\d+)?)(?:\s+(?:quantity|qty|nag|items?)\s*(\d+(?:\.\d+)?))?/i;
  const createPattern2 = /(?:^|\s)(?:(\d+(?:\.\d+)?)\s+)?(.+?)\s+(\d+(?:\.\d+)?)\s*(?:rupees|₹|rs\.?)(?:\s+(?:quantity|qty|nag|items?)\s*(\d+(?:\.\d+)?))?/i;

  const createMatch = lower.match(createPattern1) || lower.match(createPattern2);
  if (createMatch) {
    const leadingQty = createMatch[1] ? parseFloat(createMatch[1]) : undefined;
    let namePart = createMatch[2].replace(/^(just|add|bought|plus)\s+/i, '').trim();
    const price = parseFloat(createMatch[3]);
    const trailingQty = createMatch[4] ? parseFloat(createMatch[4]) : undefined;
    const qty = trailingQty || leadingQty || 1;

    // Extract unit from name part
    const { cleanText, unit } = extractUnit(namePart);
    namePart = cleanText;

    // Check if already in catalog — if yes, use catalog price (Catalogue-Locked Pricing)
    const existing = findBestProductMatch(namePart, catalog);
    if (existing && existing.score >= 0.85) {
      const anomaly = isLookalikeAmbiguous(qty) ? {
        originalQty: qty,
        alternateQty: isLookalikeAmbiguous(qty)![0] === qty ? isLookalikeAmbiguous(qty)![1] : isLookalikeAmbiguous(qty)![0],
        reason: 'Ambiguous quantity'
      } : undefined;
      return {
        type: 'add_item',
        rawText: clean,
        productName: existing.product.name,
        matchedProduct: existing.product,
        qty,
        unit,
        price: existing.product.sellingPrice, // CATALOGUE-LOCKED
        anomaly
      };
    }

    // Check price anomaly (> 30% deviation from catalog average)
    const avgCatalogPrice = catalog.length > 0
      ? catalog.reduce((s, p) => s + p.sellingPrice, 0) / catalog.length
      : 0;
    const priceAnomaly = avgCatalogPrice > 0 && Math.abs(price - avgCatalogPrice) / avgCatalogPrice > 0.3;

    return {
      type: 'create_and_add',
      rawText: clean,
      productName: capitalizeWords(namePart),
      price,
      qty,
      unit,
      anomaly: priceAnomaly ? { reason: `Price ₹${price} deviates significantly from catalog average ₹${avgCatalogPrice.toFixed(0)}` } : undefined,
      udhaarCustomerName: udhaarResult.isUdhaar ? udhaarResult.customerName : undefined
    };
  }

  // --- Known items: Catalogue-Locked Pricing (price always from catalog) ---
  const leadingQtyMatch = lower.match(/^(\d+(?:\.\d+)?)\s+(.+)$/);
  const trailingQtyMatch = lower.match(/^(.+?)\s+(\d+(?:\.\d+)?)$/);

  let queryName = lower;
  let parsedQty = 1;
  let parsedUnit: string | undefined;

  if (leadingQtyMatch) {
    parsedQty = parseFloat(leadingQtyMatch[1]);
    queryName = leadingQtyMatch[2].trim();
  } else if (trailingQtyMatch) {
    const potentialNum = parseFloat(trailingQtyMatch[2]);
    if (potentialNum <= 1000) {
      parsedQty = potentialNum;
      queryName = trailingQtyMatch[1].trim();
    }
  }

  queryName = queryName.replace(/^(just|add|please add|put)\s+/i, '').trim();

  // Extract unit if present
  const unitResult = extractUnit(queryName);
  queryName = unitResult.cleanText;
  parsedUnit = unitResult.unit;

  const match = findBestProductMatch(queryName, catalog);
  if (match) {
    const anomaly = isLookalikeAmbiguous(parsedQty) ? {
      originalQty: parsedQty,
      alternateQty: isLookalikeAmbiguous(parsedQty)![0] === parsedQty
        ? isLookalikeAmbiguous(parsedQty)![1]
        : isLookalikeAmbiguous(parsedQty)![0],
      reason: 'Ambiguous quantity'
    } : undefined;

    return {
      type: 'add_item',
      rawText: clean,
      productName: match.product.name,
      matchedProduct: match.product,
      qty: parsedQty,
      unit: parsedUnit,
      price: match.product.sellingPrice, // CATALOGUE-LOCKED PRICING
      anomaly
    };
  }

  // --- Unknown item fallback ---
  return {
    type: 'unknown',
    rawText: clean,
    productName: capitalizeWords(queryName),
    qty: parsedQty,
    unit: parsedUnit,
    needsPriceFallback: true,
    udhaarCustomerName: udhaarResult.isUdhaar ? udhaarResult.customerName : undefined
  };
}

// ============================================================
// Restock parser (extended v2)
// ============================================================
export interface ParsedRestockCommand {
  type: 'restock' | 'deduct' | 'damage' | 'unknown';
  productName: string;
  qty: number;
  unit?: string;
  totalCost?: number;
  rawText: string;
}

export function parseRestockCommand(rawInput: string, locale?: Locale): ParsedRestockCommand {
  const clean = rawInput.trim();
  if (!clean) return { type: 'unknown', productName: '', qty: 0, rawText: rawInput };

  const normalized = wordsToNumbers(clean, locale);
  const lower = normalized.toLowerCase();

  const damageMatch = lower.match(/(?:damaged|damage|broken|kharab|kharaab)\s+(\d+(?:\.\d+)?)\s+(.+)/i)
    || lower.match(/(\d+(?:\.\d+)?)\s+(.+?)\s+(?:damaged|kharab)/i);
  if (damageMatch) {
    const { cleanText, unit } = extractUnit(damageMatch[2].trim());
    return { type: 'damage', qty: parseFloat(damageMatch[1]), productName: capitalizeWords(cleanText), unit, rawText: clean };
  }

  const removeMatch = lower.match(/(?:removed|remove|minus|hatao|nikala|kadho)\s+(\d+(?:\.\d+)?)\s+(.+)/i);
  if (removeMatch) {
    const { cleanText, unit } = extractUnit(removeMatch[2].trim());
    return { type: 'deduct', qty: parseFloat(removeMatch[1]), productName: capitalizeWords(cleanText), unit, rawText: clean };
  }

  const costMatch = lower.match(/(?:bought|added|add|purchase|purchased|khareeda|liya|kharideyu)\s+(\d+(?:\.\d+)?)\s+(.+?)\s+(?:for|at|me|₹|rs\.?)\s*(\d+(?:\.\d+)?)\s*(?:rupees|₹|rs\.?)?/i);
  if (costMatch) {
    const { cleanText, unit } = extractUnit(costMatch[2].trim());
    return { type: 'restock', qty: parseFloat(costMatch[1]), productName: capitalizeWords(cleanText), totalCost: parseFloat(costMatch[3]), unit, rawText: clean };
  }

  const noCostMatch = lower.match(/(?:bought|added|add|purchase|purchased|khareeda|liya|kharideyu)\s+(\d+(?:\.\d+)?)\s+(.+)/i);
  if (noCostMatch) {
    const { cleanText, unit } = extractUnit(noCostMatch[2].trim());
    return { type: 'restock', qty: parseFloat(noCostMatch[1]), productName: capitalizeWords(cleanText), unit, rawText: clean };
  }

  const simpleMatch = lower.match(/^(\d+(?:\.\d+)?)\s+(.+)/i);
  if (simpleMatch) {
    const { cleanText, unit } = extractUnit(simpleMatch[2].trim());
    return { type: 'restock', qty: parseFloat(simpleMatch[1]), productName: capitalizeWords(cleanText), unit, rawText: clean };
  }

  return { type: 'unknown', productName: clean, qty: 0, rawText: clean };
}

// ============================================================
// Utilities
// ============================================================
export function capitalizeWords(str: string): string {
  return str
    .split(' ')
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}
