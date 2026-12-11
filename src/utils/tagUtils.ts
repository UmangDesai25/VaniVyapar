import { Product } from '../types';

/**
 * Normalizes a Tag ID for display & storage (e.g., "ray-1 " -> "RAY-1").
 */
export function formatTagId(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\-_]/g, '')
    .slice(0, 20);
}

/**
 * Normalizes a Tag ID or spoken tag code for deterministic matching
 * (ignores spaces, hyphens, underscores, and case: "ray 1" == "RAY-1" == "ray1").
 */
export function normalizeTagLookup(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\s\-_]+/g, '')
    .replace(/[^a-z0-9\u0900-\u097F\u0A80-\u0AFF]/g, '');
}

/**
 * Generates a short, easy-to-speak unique Tag ID for a product (e.g., RAY1, PET1, BAL1).
 */
export function generateUniqueTagId(
  name: string,
  brand: string | undefined,
  catalog: Product[],
  excludeProductId?: string
): string {
  const existingTags = new Set(
    catalog
      .filter(p => p.id !== excludeProductId && p.tagId)
      .map(p => normalizeTagLookup(p.tagId!))
  );

  const brandClean = (brand || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const nameClean = (name || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

  let prefix = '';
  if (brandClean.length >= 2 && nameClean.length >= 1) {
    prefix = brandClean.slice(0, 3);
  } else if (nameClean.length >= 2) {
    prefix = nameClean.slice(0, 3);
  } else {
    prefix = 'TAG';
  }

  let idx = 1;
  while (idx < 9999) {
    const candidate = `${prefix}${idx}`;
    if (!existingTags.has(normalizeTagLookup(candidate))) {
      return candidate;
    }
    idx++;
  }
  return `${prefix}${Date.now().toString().slice(-4)}`;
}

/**
 * Checks whether a Tag ID is already used by another product in the catalog.
 */
export function findTagConflict(
  tagId: string,
  catalog: Product[],
  excludeProductId?: string
): Product | undefined {
  const norm = normalizeTagLookup(tagId);
  if (!norm) return undefined;
  return catalog.find(
    p => p.id !== excludeProductId && p.tagId && normalizeTagLookup(p.tagId) === norm
  );
}

/**
 * Formats product name with optional brand label for clear disambiguation.
 */
export function formatProductWithBrand(name: string, brand?: string): string {
  const cleanBrand = brand?.trim();
  return cleanBrand ? `${name} (${cleanBrand})` : name;
}
