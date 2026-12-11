import { Product } from '../types';
import { normalizeTagLookup } from './tagUtils';

/**
 * Normalizes input text by removing extra punctuation, lowercase, and trimming.
 */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[₹$,.!?:;()'"\-_\/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Levenshtein distance between two strings
 */
export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const matrix: number[][] = [];
  for (let i = 0; i <= m; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= n; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,      // deletion
        matrix[i][j - 1] + 1,      // insertion
        matrix[i - 1][j - 1] + cost // substitution
      );
    }
  }

  return matrix[m][n];
}

/**
 * Calculates similarity between two words or phrases (0 to 1)
 */
export function calculateSimilarity(s1: string, s2: string): number {
  const n1 = normalizeText(s1);
  const n2 = normalizeText(s2);

  if (n1 === n2) return 1.0;
  if (!n1 || !n2) return 0.0;

  // Token-level overlap (Jaccard)
  const words1 = n1.split(' ').filter(Boolean);
  const words2 = n2.split(' ').filter(Boolean);

  // Direct containment check
  if (n1.includes(n2) || n2.includes(n1)) {
    const lenRatio = Math.min(n1.length, n2.length) / Math.max(n1.length, n2.length);

    // If one is multi-word (e.g. "dairy milk silk") and the other is a single short word (e.g. "milk"),
    // don't treat it as a strong match unless it represents a substantial portion of the phrase.
    if (Math.max(words1.length, words2.length) >= 2 && Math.min(words1.length, words2.length) === 1) {
      if (lenRatio < 0.55) {
        return 0.35 * lenRatio;
      }
    }

    if (lenRatio >= 0.5) {
      return 0.70 + 0.30 * lenRatio;
    }
  }

  // Token-level overlap (Jaccard)
  const tokens1 = new Set(n1.split(' ').filter(Boolean));
  const tokens2 = new Set(n2.split(' ').filter(Boolean));

  let common = 0;
  for (const t1 of tokens1) {
    if (tokens2.has(t1)) {
      common++;
    } else {
      // Check for 1-char typo in tokens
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

  // Edit distance similarity
  const maxLen = Math.max(n1.length, n2.length);
  const dist = levenshteinDistance(n1, n2);
  const distScore = Math.max(0, 1 - dist / maxLen);

  return Math.max(tokenScore, distScore);
}

export interface MatchResult {
  product: Product;
  score: number;
  matchedAlias?: string;
  matchedByTag?: boolean;
}

/**
 * Finds the closest matching product from catalog for a given search query.
 * Deterministic exact Tag ID / Barcode match always wins with score 1.0.
 */
export function findBestProductMatch(query: string, catalog: Product[]): MatchResult | null {
  const normQuery = normalizeText(query);
  if (!normQuery) return null;

  // 0. Exact Tag ID or Barcode match (highest priority — disambiguates identical product names)
  const strippedTagQuery = normalizeTagLookup(
    normQuery.replace(/^(?:tag|code|id|no|number)\s+/i, '')
  );
  if (strippedTagQuery) {
    for (const product of catalog) {
      if (product.tagId && normalizeTagLookup(product.tagId) === strippedTagQuery) {
        return { product, score: 1.0, matchedByTag: true };
      }
      if (product.barcode && normalizeTagLookup(product.barcode) === strippedTagQuery) {
        return { product, score: 1.0, matchedByTag: true };
      }
    }
  }

  let bestResult: MatchResult | null = null;
  let highestScore = 0;

  for (const product of catalog) {
    // Check main name
    const nameScore = calculateSimilarity(normQuery, product.name);
    if (nameScore > highestScore) {
      highestScore = nameScore;
      bestResult = { product, score: nameScore };
    }

    // Check brand + name combinations (e.g., "raymond cotton shirt" or "cotton shirt raymond")
    if (product.brand && product.brand.trim()) {
      const brandNameScore = calculateSimilarity(normQuery, `${product.brand} ${product.name}`);
      if (brandNameScore > highestScore) {
        highestScore = brandNameScore;
        bestResult = { product, score: brandNameScore };
      }
      const nameBrandScore = calculateSimilarity(normQuery, `${product.name} ${product.brand}`);
      if (nameBrandScore > highestScore) {
        highestScore = nameBrandScore;
        bestResult = { product, score: nameBrandScore };
      }
    }

    // Check all aliases
    if (product.aliases && Array.isArray(product.aliases)) {
      for (const alias of product.aliases) {
        const aliasScore = calculateSimilarity(normQuery, alias);
        if (aliasScore > highestScore) {
          highestScore = aliasScore;
          bestResult = { product, score: aliasScore, matchedAlias: alias };
        }
      }
    }
  }

  // Acceptance threshold (0.58 allows typos like "balaji wafer" for "Balaji Masala Wafers")
  if (bestResult && highestScore >= 0.58) {
    return bestResult;
  }

  return null;
}
