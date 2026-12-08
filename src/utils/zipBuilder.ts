import { Bill } from '../types';
import { generatePlainTextReceipt } from './receiptGen';

export interface ZipFileEntry {
  path: string; // e.g. "2026/October/INV-2026-0001.txt"
  content: string;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

// Standard CRC-32 table
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipBlob(entries: ZipFileEntry[]): Blob {
  const encoder = new TextEncoder();
  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.path);
    const dataBytes = encoder.encode(entry.content);
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    // Local file header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local signature
    lv.setUint16(4, 20, true); // Version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // Compression: STORE (0)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localChunks.push(localHeader, dataBytes);

    // Central directory header (46 bytes + name)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralChunks.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralChunks.reduce((acc, c) => acc + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const blobParts: BlobPart[] = [...localChunks, ...centralChunks, eocd].map(
    u8 => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer
  );
  return new Blob(blobParts, { type: 'application/zip' });
}

function triggerZipDownload(filename: string, entries: ZipFileEntry[]) {
  const blob = buildZipBlob(entries);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function billsToCsv(bills: Bill[]): string {
  const headers = ['Bill ID', 'Date', 'Payment Mode', 'Customer', 'Items', 'Subtotal', 'GST', 'Total', 'Profit'];
  const rows = bills.map(b => [
    b.id,
    new Date(b.createdAt).toLocaleString('en-IN'),
    b.paymentMode,
    `"${(b.customerName || 'Walk-in').replace(/"/g, '""')}"`,
    `"${b.items.map(i => `${i.qty}x ${i.name}`).join('; ').replace(/"/g, '""')}"`,
    (b.subtotalAmount ?? b.totalAmount).toFixed(2),
    (b.gstAmount ?? 0).toFixed(2),
    b.totalAmount.toFixed(2),
    (b.totalProfit ?? 0).toFixed(2)
  ].join(','));
  return '\uFEFF' + [headers.join(','), ...rows].join('\n');
}

function buildMonthFolderEntries(folderPrefix: string, monthBills: Bill[]): ZipFileEntry[] {
  const entries: ZipFileEntry[] = [];
  if (monthBills.length === 0) {
    entries.push({
      path: `${folderPrefix}/README.txt`,
      content: 'No bills recorded in this month.'
    });
    return entries;
  }
  entries.push({
    path: `${folderPrefix}/Summary.csv`,
    content: billsToCsv(monthBills)
  });
  monthBills.forEach(bill => {
    entries.push({
      path: `${folderPrefix}/${bill.id}.txt`,
      content: generatePlainTextReceipt(bill)
    });
    entries.push({
      path: `${folderPrefix}/${bill.id}.json`,
      content: JSON.stringify(bill, null, 2)
    });
  });
  return entries;
}

export function downloadMonthArchiveZip(allBills: Bill[], monthIndex: number, year: number): number {
  const monthName = MONTH_NAMES[monthIndex];
  const monthBills = allBills.filter(b => {
    const d = new Date(b.createdAt);
    return d.getFullYear() === year && d.getMonth() === monthIndex;
  });
  const entries = buildMonthFolderEntries(`${year}-${monthName}`, monthBills);
  triggerZipDownload(`VaniVyapar_${monthName}_${year}.zip`, entries);
  return monthBills.length;
}

export function downloadQuarterArchiveZip(allBills: Bill[], quarter: 1 | 2 | 3 | 4, year: number): number {
  const startMonth = (quarter - 1) * 3;
  const entries: ZipFileEntry[] = [];
  let totalCount = 0;

  for (let m = startMonth; m < startMonth + 3; m++) {
    const monthName = MONTH_NAMES[m];
    const monthBills = allBills.filter(b => {
      const d = new Date(b.createdAt);
      return d.getFullYear() === year && d.getMonth() === m;
    });
    totalCount += monthBills.length;
    entries.push(...buildMonthFolderEntries(`Q${quarter}-${year}/${monthName}`, monthBills));
  }

  triggerZipDownload(`VaniVyapar_Q${quarter}_${year}_Archive.zip`, entries);
  return totalCount;
}

export function downloadYearArchiveZip(allBills: Bill[], year: number): number {
  const entries: ZipFileEntry[] = [];
  let totalCount = 0;

  for (let m = 0; m < 12; m++) {
    const monthName = MONTH_NAMES[m];
    const monthBills = allBills.filter(b => {
      const d = new Date(b.createdAt);
      return d.getFullYear() === year && d.getMonth() === m;
    });
    totalCount += monthBills.length;
    entries.push(...buildMonthFolderEntries(`${year}/${monthName}`, monthBills));
  }

  triggerZipDownload(`VaniVyapar_${year}_Full_Archive.zip`, entries);
  return totalCount;
}
