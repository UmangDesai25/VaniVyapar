import { Product, ParsedBillingCommand, Locale } from '../types';
import { findBestProductMatch, normalizeText } from './fuzzyMatch';
import { normalizeTagLookup } from './tagUtils';

// ============================================================
// Extended Number Word Maps — Kathiawadi Gujarati + Hindi + English
// ============================================================
const NUMBER_MAP: Record<string, number> = {
  // English
  'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5,
  'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10,
  'eleven': 11, 'twelve': 12, 'thirteen': 13, 'fourteen': 14, 'fifteen': 15,
  'sixteen': 16, 'seventeen': 17, 'eighteen': 18, 'nineteen': 19, 'twenty': 20,
  'twenty-five': 25, 'thirty': 30, 'forty': 40, 'fifty': 50, 'sixty': 60,
  'seventy': 70, 'eighty': 80, 'ninety': 90, 'hundred': 100,
  'half': 0.5, 'quarter': 0.25, 'dozen': 12,

  // Hindi
  'ek': 1, 'do': 2, 'teen': 3, 'char': 4, 'chaar': 4,
  'paanch': 5, 'panch': 5, 'chhah': 6, 'che': 6,
  'saat': 7, 'sat': 7, 'aath': 8, 'ath': 8, 'nau': 9, 'das': 10,
  'gyarah': 11, 'barah': 12, 'terah': 13, 'choudah': 14, 'pandrah': 15,
  'solah': 16, 'satrah': 17, 'atharah': 18, 'unnees': 19, 'bees': 20,
  'pachees': 25, 'tees': 30, 'chalis': 40, 'pachas': 50, 'saath': 60,
  'sattar': 70, 'assi': 80, 'nabbe': 90, 'sau': 100,
  'aadha': 0.5, 'adha': 0.5, 'paav': 0.25, 'pao': 0.25, 'pav': 0.25,
  'sava': 1.25, 'dedh': 1.5, 'dhai': 2.5, 'paune': 0.75, 'pauna': 0.75,

  // Kathiawadi & Standard Gujarati (Romanized + Gujarati Script)
  'ekad': 1, 'be': 2, 'tran': 3, 'chha': 6, 'nav': 9,
  'pandar': 15, 'vees': 20, 'tris': 30, 'chalis_gu': 40, 'pachas_gu': 50,
  'adho': 0.5, 'ardho': 0.5, 'ardhu': 0.5, 'aadhu': 0.5,
  'pa': 0.25, 'pauno': 0.75, 'pono': 0.75, 'ponu': 0.75, 'pona': 0.75,
  'dodh': 1.5, 'adhi': 2.5,
  'એક': 1, 'બે': 2, 'ત્રણ': 3, 'ચાર': 4, 'પાંચ': 5,
  'છ': 6, 'સાત': 7, 'આઠ': 8, 'નવ': 9, 'દસ': 10,
  'અગિયાર': 11, 'બાર': 12, 'તેર': 13, 'ચૌદ': 14, 'પંદર': 15,
  'સોળ': 16, 'સત્તર': 17, 'અઢાર': 18, 'ઓગણીસ': 19, 'વીસ': 20,
  'પચીસ': 25, 'ત્રીસ': 30, 'ચાલીસ': 40, 'પચાસ': 50, 'સો': 100,
  'અડધો': 0.5, 'અડધું': 0.5, 'અડધી': 0.5,
  'પા': 0.25, 'પોણો': 0.75, 'પોણું': 0.75, 'પોણી': 0.75, 'પોણા': 0.75,
  'સવા': 1.25, 'દોઢ': 1.5, 'અઢી': 2.5,
};

// Lookalike ambiguous number pairs (phonetically similar in Indian languages)
const LOOKALIKE_PAIRS: Array<[number, number]> = [
  [12, 20], [13, 30], [14, 40], [15, 50],
  [16, 60], [17, 70], [18, 80], [19, 90],
];

export function isLookalikeAmbiguous(n: number): [number, number] | null {
  for (const pair of LOOKALIKE_PAIRS) {
    if (pair[0] === n || pair[1] === n) return pair;
  }
  return null;
}

// ============================================================
// Unit Normalization (Loose Weights, Volumes & Regional Packs)
// ============================================================
const UNIT_MAP: Record<string, string> = {
  'kg': 'kg', 'kilo': 'kg', 'kilos': 'kg', 'kgs': 'kg', 'kilogram': 'kg', 'kilograms': 'kg',
  'किलो': 'kg', 'કિલો': 'kg', 'કિલોગ્રામ': 'kg',
  'gram': 'gm', 'grams': 'gm', 'gm': 'gm', 'gms': 'gm', 'g': 'gm',
  'ग्राम': 'gm', 'ગ્રામ': 'gm',
  'liter': 'L', 'litre': 'L', 'liters': 'L', 'litres': 'L', 'ltr': 'L', 'ltrs': 'L', 'l': 'L',
  'लीटर': 'L', 'લિટર': 'L', 'લીટર': 'L',
  'ml': 'ml', 'milliliter': 'ml', 'millilitre': 'ml', 'milliliters': 'ml', 'millilitres': 'ml',
  'મિલી': 'ml', 'मिली': 'ml',
  'dozen': 'dz', 'darjan': 'dz', 'dz': 'dz', 'दर्जन': 'dz', 'ડઝન': 'dz',
  'peti': 'peti', 'carton': 'peti', 'crate': 'peti', 'case': 'peti', 'पेटी': 'peti', 'પેટી': 'peti',
  'bora': 'bora', 'bori': 'bora', 'katta': 'bora', 'બોરી': 'bora',
  'packet': 'pkt', 'packets': 'pkt', 'pkt': 'pkt', 'pkts': 'pkt', 'પડીકું': 'pkt', 'પેકેટ': 'pkt',
  'piece': 'pcs', 'pieces': 'pcs', 'pcs': 'pcs', 'pc': 'pcs', 'નંગ': 'pcs',
  'box': 'box', 'dabba': 'box', 'ડબ્બો': 'box', 'bottle': 'btl', 'btl': 'btl', 'pouch': 'pouch', 'can': 'can',
  'વાડકી': 'pkt',
};

function normalizeIndicDigits(text: string): string {
  const gujaratiZero = 0x0ae6;
  const devanagariZero = 0x0966;
  return text
    .replace(/[\u0AE6-\u0AEF]/g, ch => String(ch.charCodeAt(0) - gujaratiZero))
    .replace(/[\u0966-\u096F]/g, ch => String(ch.charCodeAt(0) - devanagariZero));
}

function extractUnit(text: string): { cleanText: string; unit?: string } {
  const lowerWords = text.toLowerCase().split(/\s+/).filter(Boolean);
  for (let i = 0; i < lowerWords.length; i++) {
    const w = lowerWords[i].replace(/[^a-zA-Z\u0900-\u097F\u0A80-\u0AFF]/g, '');
    if (UNIT_MAP[w]) {
      const unit = UNIT_MAP[w];
      lowerWords.splice(i, 1);
      const cleaned = lowerWords.filter(token => !['of', 'nu', 'no', 'ni', 'na', 'ka', 'ki'].includes(token)).join(' ').trim();
      return { cleanText: cleaned, unit };
    }
  }
  return { cleanText: text };
}

/**
 * Converts loose sub-units to the catalog product's stocked unit when applicable:
 * e.g., "250 gram dal" on Dal stocked per "kg" -> 0.25 kg
 *       "500 ml oil" on Oil stocked per "L" -> 0.5 L
 */
export function resolveLooseQuantityForProduct(
  qty: number,
  parsedUnit: string | undefined,
  product: Product
): { qty: number; unit?: string } {
  const prodUnit = (product.unit || '').trim();
  const isKgProduct = prodUnit === 'kg' || /\b1\s*kg\b|\bkg\b/i.test(product.name);
  const isLitreProduct = prodUnit === 'L' || /\b1\s*(l|litre|liter)\b/i.test(product.name);

  if (parsedUnit === 'gm' && isKgProduct) {
    return { qty: Math.round((qty / 1000) * 1000) / 1000, unit: 'kg' };
  }
  if (parsedUnit === 'ml' && isLitreProduct) {
    return { qty: Math.round((qty / 1000) * 1000) / 1000, unit: 'L' };
  }
  if (parsedUnit === 'kg' && prodUnit === 'gm') {
    return { qty: Math.round(qty * 1000 * 100) / 100, unit: 'gm' };
  }
  if (parsedUnit === 'L' && prodUnit === 'ml') {
    return { qty: Math.round(qty * 1000 * 100) / 100, unit: 'ml' };
  }
  if (parsedUnit === 'dz' && (prodUnit === 'pcs' || !prodUnit)) {
    return { qty: Math.round(qty * 12 * 100) / 100, unit: 'pcs' };
  }
  return { qty: Math.round(qty * 1000) / 1000, unit: parsedUnit || prodUnit || undefined };
}

// ============================================================
// Multilingual word-to-number & fractional expression normalizer
// ============================================================
export function wordsToNumbers(text: string, _locale?: Locale): string {
  let lower = normalizeIndicDigits(text).toLowerCase().trim();

  // Separate attached number+unit tokens: "250g", "250gm", "500ml", "1.5kg", "2L"
  lower = lower.replace(
    /(\d+(?:\.\d+)?)\s*(kg|kgs|kilo|kilos|kilogram|kilograms|gm|gms|gram|grams|g|ml|milliliter|millilitre|litre|litres|liter|liters|ltr|l|peti|dz|dozen|box|pkt|pkts)\b/gi,
    '$1 $2'
  );

  // Normalize symbolic fractions
  lower = lower.replace(/\b(\d+)\s+1\/2\b/g, (_, n) => String(Number(n) + 0.5));
  lower = lower.replace(/\b1\/2\b/g, '0.5');
  lower = lower.replace(/\b1\/4\b/g, '0.25');
  lower = lower.replace(/\b3\/4\b/g, '0.75');

  // Normalize compound Indian fractional expressions BEFORE single-word lookup (Hindi + Gujarati)
  lower = lower.replace(/(?:^|\s)(?:ek|એક|1)\s+(?:paav|pao|pav|પા)(?=\s|$)/gi, ' 0.25');
  lower = lower.replace(/(?:^|\s)(?:ek|એક|1)\s+(?:aadha|adha|adho|ardho|અડધો|અડધું|half)(?=\s|$)/gi, ' 0.5');

  lower = lower.replace(/(?:^|\s)(?:paune|pauna|pona|પોણા|પોણો)\s+(?:do|be|બે|2)(?=\s|$)/gi, ' 1.75');
  lower = lower.replace(/(?:^|\s)(?:paune|pauna|pona|પોણા|પોણો)\s+(?:teen|tran|ત્રણ|3)(?=\s|$)/gi, ' 2.75');
  lower = lower.replace(/(?:^|\s)(?:paune|pauna|pona|પોણા|પોણો)\s+(?:char|chaar|ચાર|4)(?=\s|$)/gi, ' 3.75');
  lower = lower.replace(/(?:^|\s)(?:paune|pauna|pona|પોણા|પોણો)\s+(?:paanch|panch|પાંચ|5)(?=\s|$)/gi, ' 4.75');

  lower = lower.replace(/(?:^|\s)(?:sava|સવા)\s+(?:do|be|બે|2)(?=\s|$)/gi, ' 2.25');
  lower = lower.replace(/(?:^|\s)(?:sava|સવા)\s+(?:teen|tran|ત્રણ|3)(?=\s|$)/gi, ' 3.25');
  lower = lower.replace(/(?:^|\s)(?:sava|સવા)\s+(?:char|chaar|ચાર|4)(?=\s|$)/gi, ' 4.25');
  lower = lower.replace(/(?:^|\s)(?:sava|સવા)\s+(?:paanch|panch|પાંચ|5)(?=\s|$)/gi, ' 5.25');

  lower = lower.replace(/(?:^|\s)(?:sadhe|sadha|sada|સાડા)\s+(?:teen|tran|ત્રણ|3)(?=\s|$)/gi, ' 3.5');
  lower = lower.replace(/(?:^|\s)(?:sadhe|sadha|sada|સાડા)\s+(?:char|chaar|ચાર|4)(?=\s|$)/gi, ' 4.5');
  lower = lower.replace(/(?:^|\s)(?:sadhe|sadha|sada|સાડા)\s+(?:paanch|panch|પાંચ|5)(?=\s|$)/gi, ' 5.5');
  lower = lower.replace(/(?:^|\s)(?:sadhe|sadha|sada|સાડા)\s+(?:chhah|che|chha|છ|6)(?=\s|$)/gi, ' 6.5');
  lower = lower.replace(/(?:^|\s)(?:sadhe|sadha|sada|સાડા)\s+(?:saat|sat|સાત|7)(?=\s|$)/gi, ' 7.5');
  lower = lower.replace(/(?:^|\s)(?:sadhe|sadha|sada|સાડા)\s+(?:aath|ath|આઠ|8)(?=\s|$)/gi, ' 8.5');
  lower = lower.replace(/(?:^|\s)(?:sadhe|sadha|sada|સાડા)\s+(?:nau|nav|નવ|9)(?=\s|$)/gi, ' 9.5');
  lower = lower.replace(/(?:^|\s)(?:sadhe|sadha|sada|સાડા)\s+(?:das|દસ|10)(?=\s|$)/gi, ' 10.5');

  // Protect "kar do" phrase so "do" isn't turned into "2"
  lower = lower.replace(/\bkar\s+do\b/gi, '__KAR_DO__');

  // Normalize currency words across all 3 languages
  lower = lower.replace(/\b(rupaye|rupiya|rupee|rs|inr|rupees|રૂપિયા|રૂપિયો)\b/gi, 'rupees');
  lower = lower.replace(/\b(nag|dane|નંગ)\b/gi, 'quantity');
  lower = lower.replace(/\b(sirf|just|only|please|aapo|aapjo|આપો|આપજો|de\s+do|dedo)\b/gi, '');

  // Gujarati / Hindi bought/sold markers
  lower = lower.replace(/\b(khareeda|kharideyu|khareedya|ખરીદ્યા|ખરીદિયા)\b/gi, 'bought');
  lower = lower.replace(/\b(becha|vecheyu|વેચ્યા)\b/gi, 'sold');
  lower = lower.replace(/\b(hatao|kadho|hatavo|કાઢો)\b/gi, 'remove');
  lower = lower.replace(/\b(udhaar|udhar|ઉધાર)\b/gi, 'udhaar');

  // Replace number words with digits
  const words = lower.split(/\s+/).filter(Boolean);
  const transformed = words.map(w => {
    if (w === '__KAR_DO__') return 'kar do';
    const cleanWord = w.replace(/[^a-z0-9.\u0900-\u097F\u0A80-\u0AFF]/g, '');
    if (NUMBER_MAP[cleanWord] !== undefined) {
      return String(NUMBER_MAP[cleanWord]);
    }
    return w;
  });

  return transformed.join(' ').replace(/\s+/g, ' ').trim();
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
// Return ("wapas liya") detector
// ============================================================
function detectAndStripReturnIntent(lower: string): { isReturn: boolean; cleaned: string } {
  const returnRegex = /(?:^|\s)(wapas\s+liya|vapas\s+liya|wapas\s+aaya|vapas\s+aaya|wapas|vapas|return\s+item|returned|return|pachhu\s+aapyu|pachhu|પાછું\s+આપ્યું|પાછું|વાપસ\s+લીધા|વાપસ)(?=\s|$)/gi;
  const isReturn = returnRegex.test(lower);
  if (!isReturn) return { isReturn: false, cleaned: lower };
  const cleaned = lower.replace(returnRegex, ' ').replace(/\s+/g, ' ').trim();
  return { isReturn: true, cleaned };
}

// ============================================================
// Udhaar voice command detector
// ============================================================
function detectUdhaarCommand(lower: string): { isUdhaar: boolean; customerName?: string } {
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
// Merchant Alias Lookup (normalizedSpokenPhrase -> skuId)
// ============================================================
function matchWithMerchantAliasOrFuzzy(
  queryName: string,
  catalog: Product[],
  merchantVocabAliases?: Record<string, string>
): {
  product: Product;
  score: number;
  matchedByAlias: boolean;
  matchedByTag: boolean;
} | null {
  const normQuery = normalizeText(queryName);
  if (!normQuery) return null;

  // 1. Exact Tag ID or Barcode match (highest priority)
  const tagCandidate = normalizeTagLookup(
    normQuery.replace(/^(?:tag|code|id|no|number)\s+/i, '')
  );
  if (tagCandidate) {
    const tagHit = catalog.find(
      p =>
        (p.tagId && normalizeTagLookup(p.tagId) === tagCandidate) ||
        (p.barcode && normalizeTagLookup(p.barcode) === tagCandidate)
    );
    if (tagHit) {
      return { product: tagHit, score: 1.0, matchedByAlias: false, matchedByTag: true };
    }
  }

  // 2. Merchant learned vocabulary alias
  if (merchantVocabAliases && Object.keys(merchantVocabAliases).length > 0) {
    const directSkuId = merchantVocabAliases[normQuery];
    if (directSkuId) {
      const hit = catalog.find(p => p.id === directSkuId);
      if (hit) {
        return { product: hit, score: 1.0, matchedByAlias: true, matchedByTag: false };
      }
    }
  }

  // 3. Fuzzy name / brand / catalog alias match
  const fuzzy = findBestProductMatch(queryName, catalog);
  if (fuzzy) {
    return {
      product: fuzzy.product,
      score: fuzzy.score,
      matchedByAlias: false,
      matchedByTag: Boolean(fuzzy.matchedByTag)
    };
  }
  return null;
}

// ============================================================
// Billing command parser (hardened for loose weights, regional fractions & merchant aliases)
// ============================================================
export function parseBillingCommand(
  rawInput: string,
  catalog: Product[],
  locale?: Locale,
  merchantVocabAliases?: Record<string, string>
): ParsedBillingCommand {
  const clean = rawInput.trim();
  if (!clean) return { type: 'unknown', rawText: rawInput };

  const normalizedText = wordsToNumbers(clean, locale);
  const returnCheck = detectAndStripReturnIntent(normalizedText.toLowerCase());
  const lower = returnCheck.cleaned;
  const isReturn = returnCheck.isReturn;

  if (!lower && isReturn) {
    return { type: 'unknown', rawText: clean, isReturn: true };
  }

  // --- Udhaar detection (can appear in any command) ---
  const udhaarResult = detectUdhaarCommand(lower);
  if (udhaarResult.isUdhaar && !lower.includes('rupees') && !lower.match(/\d+/)) {
    return {
      type: 'set_udhaar',
      rawText: clean,
      udhaarCustomerName: udhaarResult.customerName,
      isReturn,
    };
  }

  // --- Clear bill ---
  if (/^(clear bill|cancel bill|reset bill|bill clear|khali karo|new bill|bill reset|naya bill)/i.test(lower)) {
    return { type: 'clear_bill', rawText: clean };
  }

  // --- Remove item ---
  const removeMatch = lower.match(/(?:remove|delete|drop|cancel|hatao|hata do|kadho)\s+(?:item\s+)?(?:(\d+(?:\.\d+)?)\s+)?(.+)/i);
  if (removeMatch) {
    const targetName = removeMatch[2].replace(/\b(ko|hatao|hata do|kadho)\b/gi, '').trim();
    const matched = matchWithMerchantAliasOrFuzzy(targetName, catalog, merchantVocabAliases);
    return {
      type: 'remove_item',
      rawText: clean,
      spokenQuery: targetName,
      productName: matched ? matched.product.name : targetName,
      matchedProduct: matched?.product,
      matchScore: matched?.score,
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
      const matched = matchWithMerchantAliasOrFuzzy(targetName, catalog, merchantVocabAliases);

      const pair = isLookalikeAmbiguous(targetQty);
      const anomaly = pair
        ? { originalQty: targetQty, alternateQty: pair[0] === targetQty ? pair[1] : pair[0], reason: `Check quantity: ${pair[0]} vs ${pair[1]}` }
        : undefined;

      return {
        type: 'update_qty',
        rawText: clean,
        spokenQuery: targetName,
        productName: matched ? matched.product.name : targetName,
        matchedProduct: matched?.product,
        matchScore: matched?.score,
        matchedByMerchantAlias: matched?.matchedByAlias,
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
    const rawQty = trailingQty || leadingQty || 1;

    const { cleanText, unit } = extractUnit(namePart);
    namePart = cleanText;

    const existing = matchWithMerchantAliasOrFuzzy(namePart, catalog, merchantVocabAliases);
    if (existing && existing.score >= 0.85) {
      const resolved = resolveLooseQuantityForProduct(rawQty, unit, existing.product);
      const pair = isLookalikeAmbiguous(resolved.qty);
      const anomaly = pair ? {
        originalQty: resolved.qty,
        alternateQty: pair[0] === resolved.qty ? pair[1] : pair[0],
        reason: `Ambiguous number: ${pair[0]} vs ${pair[1]}`
      } : undefined;
      return {
        type: 'add_item',
        rawText: clean,
        spokenQuery: namePart,
        productName: existing.product.name,
        matchedProduct: existing.product,
        matchScore: existing.score,
        matchedByMerchantAlias: existing.matchedByAlias,
        isReturn,
        qty: resolved.qty,
        unit: resolved.unit,
        price: existing.product.sellingPrice,
        anomaly
      };
    }

    const avgCatalogPrice = catalog.length > 0
      ? catalog.reduce((s, p) => s + p.sellingPrice, 0) / catalog.length
      : 0;
    const priceAnomaly = avgCatalogPrice > 0 && Math.abs(price - avgCatalogPrice) / avgCatalogPrice > 0.3;

    return {
      type: 'create_and_add',
      rawText: clean,
      spokenQuery: namePart,
      productName: capitalizeWords(namePart),
      price,
      qty: rawQty,
      unit,
      isReturn,
      anomaly: priceAnomaly ? { reason: `Price ₹${price} deviates significantly from catalog average ₹${avgCatalogPrice.toFixed(0)}` } : undefined,
      udhaarCustomerName: udhaarResult.isUdhaar ? udhaarResult.customerName : undefined
    };
  }

  // --- Known & loose-weight items (check full-phrase Tag ID before trailing-number split, e.g. "ray 1" -> RAY1) ---
  const wholeTagLookup = normalizeTagLookup(
    lower.replace(/^(?:just|add|please add|put)\s+/i, '').replace(/^(?:tag|code|id|no|number)\s+/i, '')
  );
  const directWholeTagHit = wholeTagLookup
    ? catalog.find(
        p =>
          (p.tagId && normalizeTagLookup(p.tagId) === wholeTagLookup) ||
          (p.barcode && normalizeTagLookup(p.barcode) === wholeTagLookup)
      )
    : undefined;
  if (directWholeTagHit) {
    return {
      type: 'add_item',
      rawText: clean,
      spokenQuery: lower,
      productName: directWholeTagHit.name,
      matchedProduct: directWholeTagHit,
      matchScore: 1.0,
      matchedByMerchantAlias: false,
      matchedByTag: true,
      isReturn,
      qty: 1,
      unit: directWholeTagHit.unit,
      price: directWholeTagHit.sellingPrice
    };
  }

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

  // Extract unit if present (supports kg, gm, L, ml, peti, dz, bora, pkt, etc.)
  const unitResult = extractUnit(queryName);
  queryName = unitResult.cleanText;
  parsedUnit = unitResult.unit;

  const match = matchWithMerchantAliasOrFuzzy(queryName, catalog, merchantVocabAliases);
  if (match) {
    const resolved = resolveLooseQuantityForProduct(parsedQty, parsedUnit, match.product);
    const pair = isLookalikeAmbiguous(resolved.qty);
    const anomaly = pair ? {
      originalQty: resolved.qty,
      alternateQty: pair[0] === resolved.qty ? pair[1] : pair[0],
      reason: `Ambiguous number: ${pair[0]} vs ${pair[1]}`
    } : undefined;

    return {
      type: 'add_item',
      rawText: clean,
      spokenQuery: queryName,
      productName: match.product.name,
      matchedProduct: match.product,
      matchScore: match.score,
      matchedByMerchantAlias: match.matchedByAlias,
      matchedByTag: match.matchedByTag,
      isReturn,
      qty: resolved.qty,
      unit: resolved.unit,
      price: match.product.sellingPrice,
      anomaly
    };
  }

  // --- Unknown item fallback ---
  return {
    type: 'unknown',
    rawText: clean,
    spokenQuery: queryName,
    productName: capitalizeWords(queryName),
    qty: parsedQty,
    unit: parsedUnit,
    isReturn,
    needsPriceFallback: true,
    udhaarCustomerName: udhaarResult.isUdhaar ? udhaarResult.customerName : undefined
  };
}

/**
 * Splits multi-item spoken phrases like "paav kilo cheeni aur 250 gram dal"
 */
export function parseBillingCommands(
  rawInput: string,
  catalog: Product[],
  locale?: Locale,
  merchantVocabAliases?: Record<string, string>
): ParsedBillingCommand[] {
  const parts = rawInput
    .split(/\s*(?:,|\band\b|\baur\b|\bplus\b|\bઅને\b)\s*/i)
    .map(s => s.trim())
    .filter(Boolean);
  if (parts.length <= 1) {
    return [parseBillingCommand(rawInput, catalog, locale, merchantVocabAliases)];
  }
  return parts.map(part => parseBillingCommand(part, catalog, locale, merchantVocabAliases));
}

// ============================================================
// Restock parser (extended for loose weights & regional packs)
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
export function formatProductName(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/(^|[\s\-\/])([a-z])/g, (_, sep, ch) => `${sep}${ch.toUpperCase()}`);
}

export function capitalizeWords(str: string): string {
  return str
    .split(' ')
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}
