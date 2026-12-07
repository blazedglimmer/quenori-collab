/**
 * Currencies offered in the rate-card editor. Prices are stored as integer minor
 * units (cents, paise, yen...) alongside an ISO 4217 code; nothing assumes USD.
 */
export const CURRENCIES = [
  "USD", "EUR", "GBP", "INR", "CAD", "AUD", "NZD", "SGD", "AED", "SAR", "QAR", "JPY", "KRW",
  "CNY", "HKD", "TWD", "IDR", "MYR", "PHP", "THB", "VND", "BRL", "MXN", "ARS", "CLP", "COP",
  "PEN", "ZAR", "NGN", "KES", "GHS", "EGP", "MAD", "TRY", "PLN", "CZK", "HUF", "RON", "SEK",
  "NOK", "DKK", "CHF", "ILS", "PKR", "BDT", "LKR", "NPR", "UAH",
] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

export function isCurrency(value: unknown): value is CurrencyCode {
  return typeof value === "string" && (CURRENCIES as readonly string[]).includes(value);
}

const digitsCache = new Map<string, number>();

/** Number of minor-unit digits for a currency, per the runtime's ICU data. */
export function minorDigits(currency: CurrencyCode): number {
  const cached = digitsCache.get(currency);
  if (cached !== undefined) return cached;
  const digits =
    new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  digitsCache.set(currency, digits);
  return digits;
}

export function toMinorUnits(amount: number, currency: CurrencyCode): number {
  return Math.round(amount * 10 ** minorDigits(currency));
}

export function fromMinorUnits(minor: number, currency: CurrencyCode): number {
  return minor / 10 ** minorDigits(currency);
}

/** "$1,200", "₹45,000", "¥80,000" — whole amounts drop trailing zeros. */
export function formatMoney(amount: number, currency: CurrencyCode, locale = "en"): string {
  const whole = Number.isInteger(amount);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: whole ? 0 : undefined,
    maximumFractionDigits: whole ? 0 : minorDigits(currency),
  }).format(amount);
}

export function currencyName(currency: CurrencyCode, locale = "en"): string {
  try {
    return new Intl.DisplayNames([locale], { type: "currency" }).of(currency) ?? currency;
  } catch {
    return currency;
  }
}
