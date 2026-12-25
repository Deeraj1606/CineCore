import { convertCurrency, getCachedFxRates } from '../services/currencyService';

let seq = 0;
let activeDisplayCurrencyOverride: string | null = null;
const moneyFormatCache = new Map<string, Intl.NumberFormat>();

/** Sets the signed-in user's personal display currency (e.g., Editor views INR project in USD live). */
export function setDisplayCurrencyOverride(code: string | null): void {
  activeDisplayCurrencyOverride = code ? code.trim().toUpperCase() : null;
}

export function getDisplayCurrencyOverride(): string | null {
  return activeDisplayCurrencyOverride;
}

export function makeId(prefix = 'id'): string {
  seq += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${seq.toString(36)}_${rand}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function formatMoney(amount: number, currency = 'INR', forceExactCurrency = false): string {
  const baseCurrency = (currency || 'INR').toUpperCase();
  const targetCurrency =
    !forceExactCurrency && activeDisplayCurrencyOverride
      ? activeDisplayCurrencyOverride
      : baseCurrency;

  const isValidCode = /^[A-Z]{3}$/.test(baseCurrency) && /^[A-Z]{3}$/.test(targetCurrency);
  if (!isValidCode) {
    return `${baseCurrency} ${Math.round(amount || 0).toLocaleString()}`;
  }

  const finalAmount =
    targetCurrency !== baseCurrency
      ? convertCurrency(amount || 0, baseCurrency, targetCurrency, getCachedFxRates())
      : amount || 0;

  const locale = targetCurrency === 'INR' ? 'en-IN' : 'default';
  const maxFrac = targetCurrency === 'INR' || targetCurrency === 'JPY' || Math.abs(finalAmount) >= 1000 ? 0 : 2;
  const cacheKey = `${locale}:${targetCurrency}:${maxFrac}`;
  try {
    let fmt = moneyFormatCache.get(cacheKey);
    if (!fmt) {
      fmt = new Intl.NumberFormat(locale === 'default' ? undefined : locale, {
        style: 'currency',
        currency: targetCurrency,
        maximumFractionDigits: maxFrac,
      });
      moneyFormatCache.set(cacheKey, fmt);
    }
    return fmt.format(finalAmount);
  } catch {
    return `${targetCurrency} ${Math.round(finalAmount).toLocaleString(locale === 'default' ? undefined : locale)}`;
  }
}

export function formatDateShort(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatTimeAgo(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return formatDateShort(iso);
}

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}
