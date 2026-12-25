const FX_CACHE_KEY = 'cinecore_fx_rates_inr_v1';
const FX_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

export interface FxRatesSnapshot {
  base: 'INR';
  rates: Record<string, number>;
  fetchedAt: string;
  source: 'live' | 'fallback';
}

/** Reliable offline/initial fallback table anchored to 1 INR. */
const FALLBACK_RATES_FROM_INR: Record<string, number> = {
  INR: 1,
  USD: 0.0119,
  EUR: 0.011,
  GBP: 0.0094,
  AED: 0.0437,
  SGD: 0.016,
  CAD: 0.0164,
  AUD: 0.0182,
  JPY: 1.83,
};

let memoryRates: FxRatesSnapshot | null = null;
let inFlightFxFetch: Promise<FxRatesSnapshot> | null = null;
const fxFormatCache = new Map<string, Intl.NumberFormat>();

export function getCachedFxRates(): FxRatesSnapshot {
  if (memoryRates) return memoryRates;
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(FX_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as FxRatesSnapshot;
        if (parsed?.base === 'INR' && parsed.rates?.USD > 0) {
          memoryRates = parsed;
          return parsed;
        }
      }
    } catch {
      // ignore corrupt cache
    }
  }
  return {
    base: 'INR',
    rates: { ...FALLBACK_RATES_FROM_INR },
    fetchedAt: new Date().toISOString(),
    source: 'fallback',
  };
}

/** Fetches live FX rates from open.er-api.com (free, no key, CORS enabled) with 6h cache. */
export async function fetchLiveFxRates(force = false): Promise<FxRatesSnapshot> {
  const cached = getCachedFxRates();
  const ageMs = Date.now() - (Date.parse(cached.fetchedAt) || 0);
  if (!force && cached.source === 'live' && ageMs < FX_TTL_MS) {
    return cached;
  }
  if (inFlightFxFetch) return inFlightFxFetch;

  inFlightFxFetch = (async () => {
    const ctrl = new AbortController();
    const timer = globalThis.setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/INR', { signal: ctrl.signal });
      if (!res.ok) return cached;
      const data = (await res.json()) as { result?: string; rates?: Record<string, number> };
      if (data?.result !== 'success' || !data.rates?.USD) return cached;

      const snap: FxRatesSnapshot = {
        base: 'INR',
        rates: { ...FALLBACK_RATES_FROM_INR, ...data.rates, INR: 1 },
        fetchedAt: new Date().toISOString(),
        source: 'live',
      };
      memoryRates = snap;
      try {
        localStorage.setItem(FX_CACHE_KEY, JSON.stringify(snap));
      } catch {
        // ignore quota errors
      }
      return snap;
    } catch {
      return cached;
    } finally {
      globalThis.clearTimeout(timer);
      inFlightFxFetch = null;
    }
  })();

  return inFlightFxFetch;
}

/** Converts an amount from `fromCurrency` to `toCurrency` using INR pivot rates. */
export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  snapshot: FxRatesSnapshot = getCachedFxRates()
): number {
  const val = Number.isFinite(amount) ? amount : 0;
  const from = (fromCurrency || 'INR').toUpperCase();
  const to = (toCurrency || 'INR').toUpperCase();
  if (from === to) return val;

  const fromRate = snapshot.rates[from] || FALLBACK_RATES_FROM_INR[from] || 1;
  const toRate = snapshot.rates[to] || FALLBACK_RATES_FROM_INR[to] || 1;
  const inInr = val / fromRate;
  return inInr * toRate;
}

/** Formats money cleanly (uses Indian Lakh/Crore grouping for INR!). */
export function formatConvertedMoney(
  amount: number,
  projectCurrency = 'INR',
  displayCurrency?: string,
  snapshot?: FxRatesSnapshot
): string {
  const target = (displayCurrency || projectCurrency || 'INR').toUpperCase();
  const converted = convertCurrency(amount, projectCurrency, target, snapshot);
  const locale = target === 'INR' ? 'en-IN' : 'en-US';
  const maxFrac = converted >= 1000 || target === 'INR' || target === 'JPY' ? 0 : 2;
  const cacheKey = `${locale}:${target}:${maxFrac}`;
  try {
    let fmt = fxFormatCache.get(cacheKey);
    if (!fmt) {
      fmt = new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: target,
        maximumFractionDigits: maxFrac,
      });
      fxFormatCache.set(cacheKey, fmt);
    }
    return fmt.format(converted);
  } catch {
    return `${target} ${Math.round(converted).toLocaleString(locale)}`;
  }
}
