import { Bill } from '../types';
import { formatINR } from './currency';

/**
 * Builds a standard UPI deep link for a bill amount
 */
export function buildUpiPaymentLink(upiId: string, storeName: string, amount: number, billId: string): string {
  if (!upiId || !upiId.trim()) return '';
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: storeName || 'VaniVyapar Store',
    am: amount.toFixed(2),
    cu: 'INR',
    tn: `Bill ${billId}`
  });
  return `upi://pay?${params.toString()}`;
}

/**
 * Formats a bill as a WhatsApp text message (including optional UPI payment link)
 */
export function generateWhatsAppText(
  bill: Bill,
  storeName: string = 'VaniVyapar Store',
  upiId?: string
): string {
  const dateFormatted = new Date(bill.createdAt).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });

  const lines = [
    `🧾 *${storeName.toUpperCase()}*`,
    `_Voice-First Smart Retail Receipt_`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `*Bill No:* ${bill.id}`,
    `*Date:* ${dateFormatted}`,
    `*Payment Mode:* ${bill.paymentMode || 'Cash'}`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `*ITEMS:*`
  ];

  bill.items.forEach((item, idx) => {
    const gstLabel = typeof item.gstRate === 'number' && item.gstRate > 0 ? ` [GST ${item.gstRate}%]` : '';
    const unitLabel = item.unit ? ` ${item.unit}` : '';
    lines.push(
      `${idx + 1}. *${item.name}*${gstLabel}\n   ${item.qty}${unitLabel} × ${formatINR(item.sellingPrice)} = *${formatINR(item.subtotal)}*`
    );
  });

  lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━`);
  if (bill.gstAmount && bill.gstAmount > 0) {
    const sub = bill.subtotalAmount ?? bill.totalAmount - bill.gstAmount;
    lines.push(`Subtotal: ${formatINR(sub)}`);
    lines.push(`GST Tax: ${formatINR(bill.gstAmount)}`);
  }
  lines.push(`*GRAND TOTAL: ${formatINR(bill.totalAmount)}*`);

  if (upiId && upiId.trim()) {
    const upiLink = buildUpiPaymentLink(upiId, storeName, bill.totalAmount, bill.id);
    lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━`);
    if (bill.paymentMode === 'Udhaar' || bill.paymentMode === 'UPI') {
      lines.push(`💳 *Pay ${formatINR(bill.totalAmount)} via UPI:*`);
      lines.push(`UPI ID: ${upiId.trim()}`);
      lines.push(upiLink);
    } else {
      lines.push(`💳 Store UPI ID: ${upiId.trim()}`);
    }
  }

  lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━`);
  lines.push(`🙏 _Thank you for shopping with us!_`);
  lines.push(`⚡ _Powered by VaniVyapar_`);

  return lines.join('\n');
}

/**
 * Generates WhatsApp API share link with fallback to web share
 */
export function getWhatsAppShareUrl(
  bill: Bill,
  phone?: string,
  storeName: string = 'VaniVyapar Store',
  upiId?: string
): string {
  const text = encodeURIComponent(generateWhatsAppText(bill, storeName, upiId));
  if (phone && phone.trim()) {
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    const fullPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    return `https://wa.me/${fullPhone}?text=${text}`;
  }
  // Zero-API fallback — opens WhatsApp with pre-filled text, user picks contact
  return `https://wa.me/?text=${text}`;
}

/**
 * Generates 80mm monospace plain text receipt
 */
export function generatePlainTextReceipt(bill: Bill, storeName: string = 'VANIVYAPAR STORE'): string {
  const dateFormatted = new Date(bill.createdAt).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });

  const border = '========================================';
  const divider = '----------------------------------------';

  const lines = [
    border,
    centerText(storeName, 40),
    centerText('Voice-First Smart Retail System', 40),
    border,
    `Bill ID:  ${bill.id}`,
    `Date:     ${dateFormatted}`,
    `Payment:  ${bill.paymentMode || 'Cash'}`,
    divider,
    padRow('ITEM', 'QTY', 'PRICE', 'TOTAL'),
    divider
  ];

  bill.items.forEach(item => {
    const itemName = item.name.length > 18 ? item.name.substring(0, 16) + '..' : item.name;
    lines.push(
      padRow(
        itemName,
        String(item.qty),
        item.sellingPrice.toFixed(2),
        item.subtotal.toFixed(2)
      )
    );
  });

  lines.push(divider);
  if (bill.gstAmount && bill.gstAmount > 0) {
    const sub = bill.subtotalAmount ?? bill.totalAmount - bill.gstAmount;
    lines.push(padRow('SUBTOTAL', '', '', `Rs. ${sub.toFixed(2)}`));
    lines.push(padRow('GST TAX', '', '', `Rs. ${bill.gstAmount.toFixed(2)}`));
  }
  lines.push(padRow('GRAND TOTAL', '', '', `Rs. ${bill.totalAmount.toFixed(2)}`));
  lines.push(border);
  lines.push(centerText('Thank You! Visit Again.', 40));
  lines.push(border);

  return lines.join('\n');
}

function centerText(text: string, width: number): string {
  if (text.length >= width) return text;
  const left = Math.floor((width - text.length) / 2);
  return ' '.repeat(left) + text;
}

function padRow(c1: string, c2: string, c3: string, c4: string): string {
  const p1 = c1.padEnd(18, ' ');
  const p2 = c2.padStart(4, ' ');
  const p3 = c3.padStart(8, ' ');
  const p4 = c4.padStart(10, ' ');
  return `${p1} ${p2} ${p3} ${p4}`;
}

/**
 * Download a file in the browser
 */
export function triggerFileDownload(filename: string, content: string, mimeType: string = 'text/plain') {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Exports a list of bills as a CSV file for accounting
 */
export function exportMonthToCsv(bills: Bill[], monthName: string, year: number) {
  const headers = ['Bill ID', 'Date & Time', 'Payment Mode', 'Items Count', 'Revenue (INR)', 'Estimated COGS (INR)', 'Net Profit (INR)', 'Item Details'];
  const rows = bills.map(b => {
    const date = new Date(b.createdAt).toLocaleString('en-IN');
    const itemsSummary = b.items.map(i => `${i.name} (x${i.qty} @ Rs.${i.sellingPrice})`).join('; ');
    return [
      `"${b.id}"`,
      `"${date}"`,
      `"${b.paymentMode || 'Cash'}"`,
      b.items.length,
      b.totalAmount.toFixed(2),
      b.totalCost.toFixed(2),
      b.totalProfit.toFixed(2),
      `"${itemsSummary.replace(/"/g, '""')}"`
    ].join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  triggerFileDownload(`VaniVyapar_${monthName}_${year}_Accounting.csv`, csvContent, 'text/csv');
}
