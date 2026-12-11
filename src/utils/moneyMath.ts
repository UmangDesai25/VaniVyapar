/**
 * Deterministic Integer-Paisa Financial Math Utilities
 * All monetary calculations run in integer paisa (1 INR = 100 paisa)
 * to eliminate IEEE 754 floating-point drift.
 */

export function toPaisa(rupees: number): number {
  if (!Number.isFinite(rupees)) return 0;
  return Math.round(rupees * 100);
}

export function fromPaisa(paisa: number): number {
  if (!Number.isFinite(paisa)) return 0;
  return Math.round(paisa) / 100;
}

export function addRupees(...amounts: number[]): number {
  const totalPaisa = amounts.reduce((sum, amt) => sum + toPaisa(amt), 0);
  return fromPaisa(totalPaisa);
}

export function subRupees(a: number, b: number): number {
  return fromPaisa(toPaisa(a) - toPaisa(b));
}

export function mulQtyPaisa(unitPriceRupees: number, qty: number): number {
  if (!Number.isFinite(unitPriceRupees) || !Number.isFinite(qty)) return 0;
  return Math.round(toPaisa(unitPriceRupees) * qty);
}

export function mulQtyRupees(unitPriceRupees: number, qty: number): number {
  return fromPaisa(mulQtyPaisa(unitPriceRupees, qty));
}

export interface GstPaisaBreakdown {
  taxablePaisa: number;
  gstPaisa: number;
  cgstPaisa: number;
  sgstPaisa: number;
  igstPaisa: number;
  totalPaisa: number;
}

export function calcExclusiveGstPaisa(
  taxablePaisa: number,
  gstRate: number,
  supplyType: 'intra' | 'inter' = 'intra'
): GstPaisaBreakdown {
  const safeTaxable = Math.round(taxablePaisa);
  const safeRate = Number.isFinite(gstRate) && gstRate > 0 ? gstRate : 0;
  const gstPaisa = Math.round((safeTaxable * safeRate) / 100);

  if (supplyType === 'inter') {
    return {
      taxablePaisa: safeTaxable,
      gstPaisa,
      cgstPaisa: 0,
      sgstPaisa: 0,
      igstPaisa: gstPaisa,
      totalPaisa: safeTaxable + gstPaisa,
    };
  }

  const cgstPaisa = Math.floor(gstPaisa / 2);
  const sgstPaisa = gstPaisa - cgstPaisa;
  return {
    taxablePaisa: safeTaxable,
    gstPaisa,
    cgstPaisa,
    sgstPaisa,
    igstPaisa: 0,
    totalPaisa: safeTaxable + gstPaisa,
  };
}

export function extractInclusiveGstPaisa(
  totalPaisa: number,
  gstRate: number,
  supplyType: 'intra' | 'inter' = 'intra'
): GstPaisaBreakdown {
  const safeTotal = Math.round(totalPaisa);
  const safeRate = Number.isFinite(gstRate) && gstRate > 0 ? gstRate : 0;
  if (safeRate <= 0) {
    return {
      taxablePaisa: safeTotal,
      gstPaisa: 0,
      cgstPaisa: 0,
      sgstPaisa: 0,
      igstPaisa: 0,
      totalPaisa: safeTotal,
    };
  }

  const taxablePaisa = Math.round((safeTotal * 100) / (100 + safeRate));
  const gstPaisa = safeTotal - taxablePaisa;

  if (supplyType === 'inter') {
    return {
      taxablePaisa,
      gstPaisa,
      cgstPaisa: 0,
      sgstPaisa: 0,
      igstPaisa: gstPaisa,
      totalPaisa: safeTotal,
    };
  }

  const cgstPaisa = Math.floor(gstPaisa / 2);
  const sgstPaisa = gstPaisa - cgstPaisa;
  return {
    taxablePaisa,
    gstPaisa,
    cgstPaisa,
    sgstPaisa,
    igstPaisa: 0,
    totalPaisa: safeTotal,
  };
}

export function calcWeightedAvgBuyRupees(
  oldStock: number,
  oldBuyRupees: number,
  addedQty: number,
  costForAvgRupees: number
): number {
  const newStock = oldStock + addedQty;
  if (newStock <= 0) return fromPaisa(toPaisa(oldBuyRupees));
  const oldTotalPaisa = Math.round(oldStock * toPaisa(oldBuyRupees));
  const addedTotalPaisa = toPaisa(costForAvgRupees);
  const newAvgPaisa = Math.round((oldTotalPaisa + addedTotalPaisa) / newStock);
  return fromPaisa(newAvgPaisa);
}

export function generateIdempotencyUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => {
    const r = (Math.random() * 16) | 0;
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
