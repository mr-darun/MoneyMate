/**
 * Computes UTC [start, end) Date range for a periodKey ('YYYY-MM')
 * taking into account monthStartDay (1..28).
 */
export function getPeriodBounds(periodKey, monthStartDay = 1) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(periodKey || '');
  if (!match) {
    throw new Error('periodKey must match YYYY-MM');
  }
  const year = Number(match[1]);
  const month = Number(match[2]); // 1..12
  const day = Math.min(28, Math.max(1, Number(monthStartDay) || 1));

  const start = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, day, 0, 0, 0, 0));
  return { start, end };
}

export function getPeriodKeyForDate(dateInput, monthStartDay = 1) {
  const d = new Date(dateInput);
  const day = Math.min(28, Math.max(1, Number(monthStartDay) || 1));
  let year = d.getUTCFullYear();
  let month = d.getUTCMonth() + 1;
  if (d.getUTCDate() < day) {
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function getCurrentPeriodKey(monthStartDay = 1) {
  return getPeriodKeyForDate(new Date(), monthStartDay);
}

export function advanceDateByFrequency(dateInput, frequency) {
  const d = new Date(dateInput);
  switch (frequency) {
    case 'daily':
      d.setUTCDate(d.getUTCDate() + 1);
      break;
    case 'weekly':
      d.setUTCDate(d.getUTCDate() + 7);
      break;
    case 'monthly':
      d.setUTCMonth(d.getUTCMonth() + 1);
      break;
    case 'yearly':
      d.setUTCFullYear(d.getUTCFullYear() + 1);
      break;
    default:
      throw new Error(`Unsupported recurrence frequency: ${frequency}`);
  }
  return d;
}
