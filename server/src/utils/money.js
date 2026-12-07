export const MAX_MONEY_MINOR = 100_000_000_00; // 1 billion major units

const CURRENCY_DECIMALS = {
  USD: 2,
  EUR: 2,
  GBP: 2,
  INR: 2,
  CAD: 2,
  AUD: 2,
  JPY: 0,
  KRW: 0,
};

export function getCurrencyDecimals(currency = 'USD') {
  return CURRENCY_DECIMALS[currency] ?? 2;
}

export function roundPct(numerator, denominator) {
  if (!denominator || denominator <= 0) return 0;
  return Math.round(((numerator / denominator) * 100) * 10) / 10;
}

export function assertSafePositiveMinor(value, field = 'amountMinor') {
  if (!Number.isSafeInteger(value) || value <= 0 || value > MAX_MONEY_MINOR) {
    throw new Error(`${field} must be a safe positive integer minor unit`);
  }
  return value;
}
