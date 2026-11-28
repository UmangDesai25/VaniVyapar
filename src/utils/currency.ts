/**
 * Indian Currency Formatter
 * Formats numbers into Indian Rupee style grouping: e.g. ₹1,24,500.00
 */
export function formatINR(amount: number, showDecimals: boolean = true): string {
  if (isNaN(amount) || amount === null || amount === undefined) {
    return showDecimals ? '₹0.00' : '₹0';
  }

  const isNegative = amount < 0;
  const absAmount = Math.abs(amount);

  const fixed = absAmount.toFixed(showDecimals ? 2 : 0);
  const parts = fixed.split('.');
  let integerPart = parts[0];
  const decimalPart = parts[1];

  // Indian numbering system: last 3 digits, then groups of 2
  let lastThree = integerPart.substring(integerPart.length - 3);
  const otherNumbers = integerPart.substring(0, integerPart.length - 3);
  if (otherNumbers !== '') {
    lastThree = ',' + lastThree;
  }
  const formattedInteger = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;

  const result = showDecimals && decimalPart !== undefined
    ? `₹${formattedInteger}.${decimalPart}`
    : `₹${formattedInteger}`;

  return isNegative ? `-${result}` : result;
}

export function formatNumber(amount: number): string {
  return formatINR(amount).replace('₹', '');
}
