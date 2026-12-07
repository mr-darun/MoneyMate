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

/**
 * Formats integer minor units (e.g. 12550 cents) into localized currency display.
 */
export function formatMoney(amountMinor, currency = 'USD', options = {}) {
  if (amountMinor === null || amountMinor === undefined || Number.isNaN(Number(amountMinor))) {
    return '—';
  }
  const decimals = getCurrencyDecimals(currency);
  const majorValue = Number(amountMinor) / 10 ** decimals;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: options.compact ? 0 : decimals,
    maximumFractionDigits: options.compact ? 1 : decimals,
    notation: options.compact ? 'compact' : 'standard',
  }).format(majorValue);
}

/**
 * Converts decimal string (e.g. "49.99") to exact integer minor units without float drift.
 */
export function decimalToMinorUnits(rawValue, currency = 'USD') {
  const cleaned = String(rawValue ?? '').trim();
  if (!cleaned || !/^\d+(\.\d+)?$/.test(cleaned)) {
    return null;
  }
  const decimals = getCurrencyDecimals(currency);
  const [wholePart, fracPart = ''] = cleaned.split('.');
  if (fracPart.length > decimals) {
    return null;
  }
  const paddedFrac = fracPart.padEnd(decimals, '0');
  const minor = Number(wholePart) * 10 ** decimals + Number(paddedFrac || 0);
  return Number.isSafeInteger(minor) ? minor : null;
}

export function formatShortDate(isoDate) {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function getCurrentPeriodKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatPeriodLabel(periodKey) {
  if (!periodKey || !/^\d{4}-\d{2}$/.test(periodKey)) return periodKey || '';
  const [year, month] = periodKey.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(
    new Date(year, month - 1, 1)
  );
}
