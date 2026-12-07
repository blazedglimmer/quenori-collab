// Appearance options for a media kit. Shared by the builder (client) and the
// public pages (server); the matching CSS lives in globals.css.

export const THEMES = {
  newsprint: { label: "Newsprint", tone: "light", swatch: ["#f1ede4", "#121212"] },
  gallery: { label: "Gallery", tone: "light", swatch: ["#ffffff", "#0b0b0b"] },
  nocturne: { label: "Nocturne", tone: "dark", swatch: ["#111110", "#f1ede4"] },
  fern: { label: "Fern", tone: "dark", swatch: ["#15251b", "#ede8da"] },
  cobalt: { label: "Cobalt", tone: "dark", swatch: ["#0e1b3d", "#f3f1ea"] },
} as const satisfies Record<string, { label: string; tone: "light" | "dark"; swatch: [string, string] }>;

export const ACCENTS = {
  vermilion: { label: "Vermilion", fill: "#ff5b1f" },
  ultramarine: { label: "Ultramarine", fill: "#2f4bff" },
  emerald: { label: "Emerald", fill: "#14a554" },
  saffron: { label: "Saffron", fill: "#ffb800" },
  rose: { label: "Rose", fill: "#ff4f8b" },
  mono: { label: "Monochrome", fill: "currentColor" },
} as const satisfies Record<string, { label: string; fill: string }>;

export const HEADLINE_FONTS = {
  serif: { label: "Serif", sample: "Fraunces" },
  grotesk: { label: "Grotesk", sample: "Schibsted" },
  mono: { label: "Mono", sample: "Martian" },
} as const satisfies Record<string, { label: string; sample: string }>;

export type ThemeKey = keyof typeof THEMES;
export type AccentKey = keyof typeof ACCENTS;
export type HeadlineFontKey = keyof typeof HEADLINE_FONTS;

export const THEME_KEYS = Object.keys(THEMES) as ThemeKey[];
export const ACCENT_KEYS = Object.keys(ACCENTS) as AccentKey[];
export const HEADLINE_FONT_KEYS = Object.keys(HEADLINE_FONTS) as HeadlineFontKey[];

export interface Appearance {
  theme: ThemeKey;
  accent: AccentKey;
  headlineFont: HeadlineFontKey;
}

export const DEFAULT_APPEARANCE: Appearance = {
  theme: "newsprint",
  accent: "vermilion",
  headlineFont: "serif",
};

export function isThemeKey(v: unknown): v is ThemeKey {
  return typeof v === "string" && v in THEMES;
}
export function isAccentKey(v: unknown): v is AccentKey {
  return typeof v === "string" && v in ACCENTS;
}
export function isHeadlineFontKey(v: unknown): v is HeadlineFontKey {
  return typeof v === "string" && v in HEADLINE_FONTS;
}

/** Normalises stored values (which may predate an option being removed). */
export function resolveAppearance(input: Partial<Record<keyof Appearance, unknown>>): Appearance {
  return {
    theme: isThemeKey(input.theme) ? input.theme : DEFAULT_APPEARANCE.theme,
    accent: isAccentKey(input.accent) ? input.accent : DEFAULT_APPEARANCE.accent,
    headlineFont: isHeadlineFontKey(input.headlineFont) ? input.headlineFont : DEFAULT_APPEARANCE.headlineFont,
  };
}

/** Data attributes that activate the kit theme in CSS. */
export function kitThemeAttributes(a: Appearance) {
  return {
    "data-kit-theme": a.theme,
    "data-kit-tone": THEMES[a.theme].tone,
    "data-kit-accent": a.accent,
    "data-kit-font": a.headlineFont,
  } as const;
}

export function themeColor(a: Appearance): string {
  return THEMES[a.theme].swatch[0];
}
