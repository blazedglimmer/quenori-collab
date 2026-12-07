"use client";

import type { ComponentProps } from "react";
import { NativeSelect } from "@/components/ui/input";
import { CURRENCIES, currencyName, isCurrency, type CurrencyCode } from "@/lib/currency";

const EURO_REGIONS = new Set([
  "AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK",
]);

const REGION_CURRENCY: Record<string, CurrencyCode> = {
  US: "USD", GB: "GBP", IN: "INR", CA: "CAD", AU: "AUD", NZ: "NZD", SG: "SGD", AE: "AED", SA: "SAR", QA: "QAR",
  JP: "JPY", KR: "KRW", CN: "CNY", HK: "HKD", TW: "TWD", ID: "IDR", MY: "MYR", PH: "PHP", TH: "THB", VN: "VND",
  BR: "BRL", MX: "MXN", AR: "ARS", CL: "CLP", CO: "COP", PE: "PEN", ZA: "ZAR", NG: "NGN", KE: "KES", GH: "GHS",
  EG: "EGP", MA: "MAD", TR: "TRY", PL: "PLN", CZ: "CZK", HU: "HUF", RO: "RON", SE: "SEK", NO: "NOK", DK: "DKK",
  CH: "CHF", IL: "ILS", PK: "PKR", BD: "BDT", LK: "LKR", NP: "NPR", UA: "UAH",
};

/** A suggestion from the browser's locale, shown first. Never applied without the creator choosing it. */
export function suggestedCurrency(): CurrencyCode | null {
  if (typeof navigator === "undefined") return null;
  try {
    const region = new Intl.Locale(navigator.language).maximize().region;
    if (!region) return null;
    if (EURO_REGIONS.has(region)) return "EUR";
    return REGION_CURRENCY[region] ?? null;
  } catch {
    return null;
  }
}

/** Currency picker with no default: prices are never assumed to be in any currency. */
export function CurrencySelect({
  value,
  onCurrencyChange,
  ...props
}: Omit<ComponentProps<"select">, "value" | "onChange"> & {
  value: string;
  onCurrencyChange: (currency: CurrencyCode | "") => void;
}) {
  const suggestion = suggestedCurrency();
  return (
    <NativeSelect value={isCurrency(value) ? value : ""} onChange={(e) => onCurrencyChange(isCurrency(e.target.value) ? e.target.value : "")} {...props}>
      <option value="">Choose a currency</option>
      {suggestion ? (
        <optgroup label="Suggested for you">
          <option value={suggestion}>
            {suggestion} · {currencyName(suggestion)}
          </option>
        </optgroup>
      ) : null}
      <optgroup label="All currencies">
        {CURRENCIES.map((c) => (
          <option key={c} value={c}>
            {c} · {currencyName(c)}
          </option>
        ))}
      </optgroup>
    </NativeSelect>
  );
}
