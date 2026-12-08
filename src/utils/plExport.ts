import { triggerFileDownload } from './receiptGen';

export interface PLExportPayload {
  storeName: string;
  periodLabel: string;
  revenue: number;
  cogs: number;
  expenses: number;
  grossProfit: number;
  netProfit: number;
  netMargin: number;
  billCount: number;
  products: Array<{
    name: string;
    unitsSold: number;
    revenue: number;
    cogs: number;
    profit: number;
    margin: number;
  }>;
  dailyRows: Array<{
    label: string;
    bills: number;
    revenue: number;
    cogs: number;
    profit: number;
  }>;
  balanceSheet: {
    cashInHand: number;
    bankBalance: number;
    inventoryValue: number;
    customerReceivable: number;
    totalAssets: number;
    vendorPayable: number;
    totalLiabilities: number;
    netWorth: number;
  };
}

function xmlEscape(val: string | number): string {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildWorksheet(name: string, rows: Array<Array<string | number>>): string {
  const xmlRows = rows
    .map(r => {
      const cells = r
        .map(cell => {
          const isNum = typeof cell === 'number' && !isNaN(cell);
          return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${xmlEscape(cell)}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('\n');
  return `<Worksheet ss:Name="${xmlEscape(name)}"><Table>${xmlRows}</Table></Worksheet>`;
}

export function exportPLToExcel(data: PLExportPayload): void {
  const summaryRows: Array<Array<string | number>> = [
    ['VaniVyapar Profit & Loss Report', data.storeName],
    ['Period', data.periodLabel],
    ['Generated At', new Date().toLocaleString('en-IN')],
    [],
    ['Metric', 'Amount (INR)'],
    ['Total Sales Revenue', data.revenue],
    ['Cost of Goods Sold (COGS)', data.cogs],
    ['Shop Expenses', data.expenses],
    ['Gross Profit', data.grossProfit],
    ['Net Profit', data.netProfit],
    ['Net Profit Margin (%)', Number(data.netMargin.toFixed(2))],
    ['Total Bills', data.billCount]
  ];

  const productRows: Array<Array<string | number>> = [
    ['Product Name', 'Units Sold', 'Revenue (INR)', 'COGS (INR)', 'Profit (INR)', 'Margin (%)'],
    ...data.products.map(p => [p.name, p.unitsSold, p.revenue, p.cogs, p.profit, Number(p.margin.toFixed(1))])
  ];

  const dailyRows: Array<Array<string | number>> = [
    ['Date', 'Bills', 'Sales (INR)', 'COGS (INR)', 'Profit (INR)'],
    ...data.dailyRows.map(d => [d.label, d.bills, d.revenue, d.cogs, d.profit])
  ];

  const bsRows: Array<Array<string | number>> = [
    ['Balance Sheet Snapshot', 'Amount (INR)'],
    ['Cash in Hand (Asset)', data.balanceSheet.cashInHand],
    ['Bank / UPI Balance (Asset)', data.balanceSheet.bankBalance],
    ['Closing Stock Value (Asset)', data.balanceSheet.inventoryValue],
    ['Customer Udhaar Lena Hai (Asset)', data.balanceSheet.customerReceivable],
    ['Total Assets', data.balanceSheet.totalAssets],
    [],
    ['Vendor Payables Dena Hai (Liability)', data.balanceSheet.vendorPayable],
    ['Total Liabilities', data.balanceSheet.totalLiabilities],
    ['Net Business Worth (Equity)', data.balanceSheet.netWorth]
  ];

  const workbook = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 ${buildWorksheet('PL Summary', summaryRows)}
 ${buildWorksheet('Products', productRows)}
 ${buildWorksheet('Day by Day', dailyRows)}
 ${buildWorksheet('Balance Sheet', bsRows)}
</Workbook>`;

  const safeSlug = data.periodLabel.replace(/[^a-zA-Z0-9]+/g, '_');
  triggerFileDownload(`VaniVyapar_PL_${safeSlug}.xls`, workbook, 'application/vnd.ms-excel');
}

export function buildPLCsv(data: PLExportPayload): string {
  const lines: string[] = [
    `"VaniVyapar P&L Report - ${data.storeName} (${data.periodLabel})"`,
    '',
    'Metric,Value',
    `Sales Revenue,${data.revenue.toFixed(2)}`,
    `COGS,${data.cogs.toFixed(2)}`,
    `Expenses,${data.expenses.toFixed(2)}`,
    `Net Profit,${data.netProfit.toFixed(2)}`,
    `Net Margin %,${data.netMargin.toFixed(2)}%`,
    '',
    'Product,Units Sold,Revenue,COGS,Profit,Margin %',
    ...data.products.map(p =>
      `"${p.name.replace(/"/g, '""')}",${p.unitsSold},${p.revenue.toFixed(2)},${p.cogs.toFixed(2)},${p.profit.toFixed(2)},${p.margin.toFixed(1)}%`
    ),
    '',
    'Assets & Liabilities,Amount',
    `Cash in Hand,${data.balanceSheet.cashInHand.toFixed(2)}`,
    `Bank Balance,${data.balanceSheet.bankBalance.toFixed(2)}`,
    `Closing Stock,${data.balanceSheet.inventoryValue.toFixed(2)}`,
    `Customer Udhaar,${data.balanceSheet.customerReceivable.toFixed(2)}`,
    `Vendor Payables,${data.balanceSheet.vendorPayable.toFixed(2)}`,
    `Net Worth,${data.balanceSheet.netWorth.toFixed(2)}`
  ];
  return '\uFEFF' + lines.join('\n');
}

export function exportPLCsv(data: PLExportPayload): void {
  const safeSlug = data.periodLabel.replace(/[^a-zA-Z0-9]+/g, '_');
  triggerFileDownload(`VaniVyapar_PL_${safeSlug}.csv`, buildPLCsv(data), 'text/csv;charset=utf-8');
}

export async function exportPLToGoogleSheets(data: PLExportPayload): Promise<void> {
  const tsvRows = [
    ['VaniVyapar P&L Report', data.storeName, data.periodLabel],
    ['Metric', 'Amount (INR)'],
    ['Sales Revenue', data.revenue.toFixed(2)],
    ['COGS', data.cogs.toFixed(2)],
    ['Expenses', data.expenses.toFixed(2)],
    ['Net Profit', data.netProfit.toFixed(2)],
    ['Net Margin %', `${data.netMargin.toFixed(2)}%`],
    [],
    ['Product', 'Units Sold', 'Revenue', 'COGS', 'Profit', 'Margin %'],
    ...data.products.map(p => [p.name, p.unitsSold, p.revenue.toFixed(2), p.cogs.toFixed(2), p.profit.toFixed(2), `${p.margin.toFixed(1)}%`])
  ];
  const tsv = tsvRows.map(r => r.join('\t')).join('\n');
  try {
    await navigator.clipboard.writeText(tsv);
  } catch {}
  exportPLCsv(data);
  window.open('https://sheets.new', '_blank');
}

export function exportPLJson(data: PLExportPayload): void {
  const safeSlug = data.periodLabel.replace(/[^a-zA-Z0-9]+/g, '_');
  triggerFileDownload(`VaniVyapar_PL_${safeSlug}.json`, JSON.stringify(data, null, 2), 'application/json');
}
