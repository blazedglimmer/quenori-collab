import { describe, expect, it } from "vitest";
import { parseMetricValue, parseNumericCore, tokenize } from "@/features/extraction/numbers";

describe("parseNumericCore", () => {
  it.each([
    ["12,345", 12345],
    ["1,234,567", 1234567],
    ["12.5", 12.5],
    ["12,5", 12.5],
    ["1.234.567", 1234567],
    ["1.234,56", 1234.56],
    ["1,234.56", 1234.56],
    ["12 345", 12345],
  ])("parses %s", (input, expected) => {
    expect(parseNumericCore(input)).toBe(expected);
  });

  it("treats 12.345 as thousands only when asked (count context)", () => {
    expect(parseNumericCore("12.345")).toBe(12.345);
    expect(parseNumericCore("12.345", true)).toBe(12345);
  });

  it("rejects garbage", () => {
    expect(parseNumericCore("1.23.4")).toBeNull();
    expect(parseNumericCore("abc")).toBeNull();
  });
});

describe("tokenize", () => {
  it("reads compact suffixes, percents and signs", () => {
    const tokens = tokenize("Followers 84.3K +1.2% 1.2M 2.1 lakh 1.4Cr");
    expect(tokens.map((t) => t.value)).toEqual([84300, 1.2, 1_200_000, 210_000, 14_000_000]);
    expect(tokens[1]).toMatchObject({ isPercent: true, isSigned: true });
  });

  it("does not treat words starting with suffix letters as suffixes", () => {
    const [token] = tokenize("12 Men");
    expect(token?.value).toBe(12);
    expect(token?.hasSuffix).toBe(false);
  });
});

describe("parseMetricValue", () => {
  it("parses counts, percents and durations typed by creators", () => {
    expect(parseMetricValue("48,213", "count")).toBe(48213);
    expect(parseMetricValue("3.4K", "count")).toBe(3400);
    expect(parseMetricValue("2,8 %", "percent")).toBe(2.8);
    expect(parseMetricValue("140%", "percent")).toBeNull();
    expect(parseMetricValue("12.4s", "seconds")).toBe(12.4);
    expect(parseMetricValue("1m 05s", "seconds")).toBe(65);
    expect(parseMetricValue("1:05", "seconds")).toBe(65);
    expect(parseMetricValue("", "count")).toBeNull();
  });
});
