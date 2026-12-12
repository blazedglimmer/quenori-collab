import "server-only";
import type { DemographicDimension as DbDimension, MetricUnit as DbUnit, Platform as DbPlatform } from "@/generated/prisma/enums";
import type { DemographicDimension, MetricUnit, PlatformKey } from "@/features/platforms/types";

export const PLATFORM_TO_DB = {
  x: "X",
  instagram: "INSTAGRAM",
  linkedin: "LINKEDIN",
  tiktok: "TIKTOK",
  facebook: "FACEBOOK",
  youtube: "YOUTUBE",
} as const satisfies Record<PlatformKey, DbPlatform>;

export const PLATFORM_FROM_DB: Record<DbPlatform, PlatformKey> = {
  X: "x",
  INSTAGRAM: "instagram",
  LINKEDIN: "linkedin",
  TIKTOK: "tiktok",
  FACEBOOK: "facebook",
  YOUTUBE: "youtube",
};

export const DIMENSION_TO_DB = {
  country: "COUNTRY",
  city: "CITY",
  age: "AGE",
  gender: "GENDER",
  interest: "INTEREST",
  job_function: "JOB_FUNCTION",
  seniority: "SENIORITY",
  industry: "INDUSTRY",
  company_size: "COMPANY_SIZE",
} as const satisfies Record<DemographicDimension, DbDimension>;

export const DIMENSION_FROM_DB: Record<DbDimension, DemographicDimension> = {
  COUNTRY: "country",
  CITY: "city",
  AGE: "age",
  GENDER: "gender",
  INTEREST: "interest",
  JOB_FUNCTION: "job_function",
  SENIORITY: "seniority",
  INDUSTRY: "industry",
  COMPANY_SIZE: "company_size",
};

export const UNIT_TO_DB = { count: "COUNT", percent: "PERCENT", seconds: "SECONDS" } as const satisfies Record<MetricUnit, DbUnit>;

/** ISO date (YYYY-MM-DD) for a @db.Date column value. */
export function isoDay(date: Date | null | undefined): string | null {
  return date ? date.toISOString().slice(0, 10) : null;
}

export function dayToDate(day: string | null): Date | null {
  return day ? new Date(`${day}T00:00:00.000Z`) : null;
}

/** BigInt money from the database as a JS number (amounts are capped well below 2^53). */
export function moneyNumber(value: bigint | null | undefined): number | null {
  return value === null || value === undefined ? null : Number(value);
}
