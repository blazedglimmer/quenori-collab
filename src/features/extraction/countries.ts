/** ISO 3166-1 alpha-2 codes; English names come from Intl so they stay current. */
const CODES =
  "AD AE AF AG AI AL AM AO AR AS AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW".split(
    " ",
  );

const ALIASES: Record<string, string[]> = {
  US: ["united states", "usa", "u.s.", "u.s.a.", "united states of america", "us"],
  GB: ["united kingdom", "uk", "u.k.", "great britain", "britain", "england"],
  AE: ["united arab emirates", "uae"],
  KR: ["south korea", "korea", "republic of korea"],
  KP: ["north korea"],
  RU: ["russia", "russian federation"],
  TR: ["turkey", "türkiye", "turkiye"],
  CZ: ["czechia", "czech republic"],
  HK: ["hong kong", "hong kong sar"],
  MO: ["macau", "macao"],
  MM: ["myanmar", "burma"],
  CI: ["côte d'ivoire", "cote d'ivoire", "ivory coast"],
  CD: ["democratic republic of the congo", "dr congo", "congo - kinshasa"],
  CG: ["republic of the congo", "congo - brazzaville", "congo"],
  VN: ["vietnam", "viet nam"],
  TW: ["taiwan"],
  PS: ["palestine", "palestinian territories"],
  IR: ["iran"],
  SY: ["syria"],
  LA: ["laos"],
  BO: ["bolivia"],
  VE: ["venezuela"],
  TZ: ["tanzania"],
  MK: ["north macedonia", "macedonia"],
  SZ: ["eswatini", "swaziland"],
  XK: ["kosovo"],
  NL: ["netherlands", "the netherlands", "holland"],
  PH: ["philippines", "the philippines"],
};

export interface CountryMatch {
  code: string;
  name: string;
}

let index: Map<string, CountryMatch> | null = null;

function buildIndex(): Map<string, CountryMatch> {
  const map = new Map<string, CountryMatch>();
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames(["en"], { type: "region" });
  } catch {
    names = null;
  }
  for (const code of CODES) {
    const intlName = names?.of(code);
    const name = intlName && intlName !== code ? intlName : titleCase(ALIASES[code]?.[0] ?? code);
    const entry = { code, name };
    map.set(normalizeName(name), entry);
    for (const alias of ALIASES[code] ?? []) map.set(normalizeName(alias), entry);
  }
  return map;
}

function titleCase(s: string): string {
  return s.replace(/\b\p{L}/gu, (c) => c.toUpperCase());
}

export function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’`]/g, "'")
    .replace(/[^a-z' .-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Exact lookup of a country by English name or common alias. */
export function findCountry(label: string): CountryMatch | null {
  index ??= buildIndex();
  return index.get(normalizeName(label)) ?? null;
}

export function countryName(code: string): string {
  index ??= buildIndex();
  for (const entry of index.values()) if (entry.code === code) return entry.name;
  return code;
}

/** All index keys, longest first, for scanning free text. */
export function countryKeys(): string[] {
  index ??= buildIndex();
  return [...index.keys()].filter((k) => k.length > 2).sort((a, b) => b.length - a.length);
}
