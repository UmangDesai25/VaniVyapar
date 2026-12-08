import { Product } from '../types';
import { findBestProductMatch } from './fuzzyMatch';
import { parseRestockCommand } from './nlpParser';

export interface ExtractedBillLine {
  id: string;
  name: string;
  qty: number;
  unitPrice: number;
  totalCost: number;
  matchedProduct?: Product;
  oldStock: number;
  newStock: number;
  oldAvgBuyPrice: number;
  newAvgBuyPrice: number;
}

function buildLine(name: string, qty: number, totalCost: number, catalog: Product[], idx: number): ExtractedBillLine {
  const cleanQty = Math.max(0.01, Math.round(qty * 100) / 100);
  const cleanTotal = Math.max(0, Math.round(totalCost * 100) / 100);
  const unitPrice = cleanQty > 0 ? Math.round((cleanTotal / cleanQty) * 100) / 100 : 0;
  const match = findBestProductMatch(name, catalog);
  const existing = match?.product;

  const oldStock = existing?.stock ?? 0;
  const oldAvgBuy = existing?.buyingPrice ?? 0;
  const newStock = Math.round((oldStock + cleanQty) * 100) / 100;
  const newAvgBuy =
    newStock > 0
      ? Math.round((((oldStock * oldAvgBuy) + cleanTotal) / newStock) * 100) / 100
      : unitPrice;

  return {
    id: `ext_${Date.now()}_${idx}`,
    name: existing ? existing.name : name.trim(),
    qty: cleanQty,
    unitPrice,
    totalCost: cleanTotal,
    matchedProduct: existing,
    oldStock,
    newStock,
    oldAvgBuyPrice: oldAvgBuy,
    newAvgBuyPrice: newAvgBuy
  };
}

export function recalculateLine(line: ExtractedBillLine, catalog: Product[]): ExtractedBillLine {
  return buildLine(line.name, line.qty, line.totalCost, catalog, Math.floor(Math.random() * 10000));
}

export function parseVendorBillText(rawContent: string, catalog: Product[]): ExtractedBillLine[] {
  const trimmed = rawContent.trim();
  if (!trimmed) return [];

  // 1. Try JSON format
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed.items) ? parsed.items : [];
      const lines: ExtractedBillLine[] = [];
      arr.forEach((entry: any, i: number) => {
        const name = String(entry.name || entry.item || entry.product || '').trim();
        const qty = Number(entry.qty ?? entry.quantity ?? 1);
        const total =
          entry.totalCost !== undefined
            ? Number(entry.totalCost)
            : entry.amount !== undefined
            ? Number(entry.amount)
            : Number(entry.unitPrice ?? entry.price ?? 0) * qty;
        if (name && qty > 0) {
          lines.push(buildLine(name, qty, total, catalog, i));
        }
      });
      if (lines.length > 0) return lines;
    } catch {}
  }

  // 2. Line-by-line CSV / Pipe / Invoice text parser
  const rawLines = trimmed.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const results: ExtractedBillLine[] = [];

  // Check if first row looks like CSV header
  let startIndex = 0;
  let colMap: { name: number; qty: number; rate: number; total: number } | null = null;
  if (rawLines.length > 1 && /[,|\t]/.test(rawLines[0])) {
    const sep = rawLines[0].includes('\t') ? '\t' : rawLines[0].includes('|') ? '|' : ',';
    const headers = rawLines[0].split(sep).map(h => h.trim().toLowerCase());
    const nameIdx = headers.findIndex(h => /(item|product|name|desc|particular)/.test(h));
    const qtyIdx = headers.findIndex(h => /(qty|quantity|nos|units|pcs)/.test(h));
    const rateIdx = headers.findIndex(h => /(rate|unit|buy|price)/.test(h));
    const totalIdx = headers.findIndex(h => /(total|amount|net|cost|value)/.test(h));

    if (nameIdx >= 0 && qtyIdx >= 0) {
      colMap = { name: nameIdx, qty: qtyIdx, rate: rateIdx, total: totalIdx };
      startIndex = 1;
    }
  }

  for (let i = startIndex; i < rawLines.length; i++) {
    const line = rawLines[i];
    // Skip divider / summary lines
    if (/^[-=_*]+$/.test(line) || /^(grand\s*total|subtotal|gst|tax|invoice|bill\s*no|date|vendor|phone)/i.test(line)) {
      continue;
    }

    // Delimited row (CSV / Tab / Pipe)
    if (colMap || /[,|\t]/.test(line)) {
      const sep = line.includes('\t') ? '\t' : line.includes('|') ? '|' : ',';
      const cols = line.split(sep).map(c => c.trim().replace(/^["']|["']$/g, ''));
      if (cols.length >= 2) {
        if (colMap) {
          const name = cols[colMap.name] || '';
          const qty = parseFloat((cols[colMap.qty] || '0').replace(/[^\d.]/g, '')) || 0;
          const totalVal = colMap.total >= 0 ? parseFloat((cols[colMap.total] || '0').replace(/[^\d.]/g, '')) || 0 : 0;
          const rateVal = colMap.rate >= 0 ? parseFloat((cols[colMap.rate] || '0').replace(/[^\d.]/g, '')) || 0 : 0;
          const totalCost = totalVal > 0 ? totalVal : rateVal * qty;
          if (name && qty > 0) {
            results.push(buildLine(name, qty, totalCost, catalog, i));
            continue;
          }
        } else {
          // Heuristic CSV without header: [Name, Qty, Price/Total] or [Name, Qty, Rate, Total]
          const name = cols[0];
          const qty = parseFloat((cols[1] || '0').replace(/[^\d.]/g, '')) || 0;
          const third = parseFloat((cols[2] || '0').replace(/[^\d.]/g, '')) || 0;
          const fourth = cols[3] ? parseFloat(cols[3].replace(/[^\d.]/g, '')) || 0 : 0;
          const totalCost = fourth > 0 ? fourth : cols.length === 3 ? third : third * qty;
          if (name && qty > 0 && !/^(item|product|name)/i.test(name)) {
            results.push(buildLine(name, qty, totalCost, catalog, i));
            continue;
          }
        }
      }
    }

    // Pattern: "Item Name   qty   rate   total" or "Item Name x 10 @ 8 = 80"
    const atPattern = line.match(/^(.+?)\s+(?:x|×|\*)\s*(\d+(?:\.\d+)?)\s*(?:pcs|pkt|kg|units)?\s*[@=:-]?\s*(?:rs\.?|₹)?\s*(\d+(?:\.\d+)?)(?:\s*=\s*(?:rs\.?|₹)?\s*(\d+(?:\.\d+)?))?$/i);
    if (atPattern) {
      const name = atPattern[1].trim();
      const qty = parseFloat(atPattern[2]);
      const p1 = parseFloat(atPattern[3]);
      const p2 = atPattern[4] ? parseFloat(atPattern[4]) : undefined;
      const total = p2 !== undefined ? p2 : p1;
      if (name && qty > 0) {
        results.push(buildLine(name, qty, total, catalog, i));
        continue;
      }
    }

    // Pattern: Natural restock command ("Bought 10 Balaji masala wafers for 80 rupees")
    const restock = parseRestockCommand(line);
    if (restock.type === 'restock' && restock.productName && restock.qty > 0) {
      results.push(buildLine(restock.productName, restock.qty, restock.totalCost ?? 0, catalog, i));
      continue;
    }

    // Generic trailing numbers pattern: "Balaji Masala Wafers 20 8.50 170" or "Parle G 15 60"
    const numMatch = line.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s+(?:pcs|pkt|kg|gm|l|units)?\s*(?:₹|rs\.?)?\s*(\d+(?:\.\d+)?)(?:\s+(?:₹|rs\.?)?\s*(\d+(?:\.\d+)?))?$/i);
    if (numMatch) {
      const name = numMatch[1].trim();
      const qty = parseFloat(numMatch[2]);
      const n2 = parseFloat(numMatch[3]);
      const n3 = numMatch[4] ? parseFloat(numMatch[4]) : undefined;
      const totalCost = n3 !== undefined ? n3 : n2;
      if (name.length >= 2 && qty > 0) {
        results.push(buildLine(name, qty, totalCost, catalog, i));
      }
    }
  }

  return results;
}

export const SAMPLE_VENDOR_BILL_CSV = `Item Name,Qty,Unit Rate,Total Amount
Balaji Masala Wafers,20,8.50,170
Parle-G Gold Biscuit,30,4.20,126
Amul Taaza Milk 500ml,15,24.50,367.50
Kurkure Masala Munch,24,7.50,180`;
