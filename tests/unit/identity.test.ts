import { describe, expect, it } from "vitest";
import { parseHandle, validatePostUrl } from "@/features/platforms/handles";
import { formatMoney, fromMinorUnits, minorDigits, toMinorUnits } from "@/lib/currency";
import { displayUrl, safeHttpUrl } from "@/lib/urls";
import { isReservedUsername, suggestUsername, usernameKey, validateUsername } from "@/lib/usernames";

describe("usernames", () => {
  it("normalises and validates", () => {
    expect(validateUsername("@Ada.Lovelace")).toEqual({ ok: true, username: "ada.lovelace", key: "adalovelace" });
    expect(validateUsername("ab").ok).toBe(false);
    expect(validateUsername("-ada").ok).toBe(false);
    expect(validateUsername("ada..l").ok).toBe(false);
    expect(validateUsername("ada lovelace").ok).toBe(false);
    expect(validateUsername("a".repeat(31)).ok).toBe(false);
  });

  it("reserves routes, platforms and official-looking names", () => {
    for (const name of ["api", "studio", "x", "insta", "fb", "quenori", "quenori-support", "official_nike", "admin2", "verified"]) {
      expect(isReservedUsername(name), name).toBe(true);
    }
    expect(isReservedUsername("ada.lovelace")).toBe(false);
  });

  it("folds look-alike usernames to the same key", () => {
    expect(usernameKey("mr.beast")).toBe(usernameKey("mrbeast"));
    expect(usernameKey("mrb3ast")).toBe(usernameKey("mrbeast"));
    expect(usernameKey("rnrbeast")).toBe(usernameKey("mrbeast"));
    expect(usernameKey("j0hn_doe")).toBe(usernameKey("john.doe"));
    expect(usernameKey("ada")).not.toBe(usernameKey("adam"));
  });

  it("suggests usernames from handles and names", () => {
    expect(suggestUsername("@Zoë_Studio")).toBe("zoe_studio");
    expect(suggestUsername("A")).toBe("");
  });
});

describe("platform handles", () => {
  it("accepts handles and profile links", () => {
    expect(parseHandle("x", "@Ada_Builds")).toMatchObject({ ok: true, handle: "Ada_Builds", profileUrl: "https://x.com/Ada_Builds" });
    expect(parseHandle("x", "https://twitter.com/ada_builds/status/1")).toMatchObject({ ok: true, handle: "ada_builds" });
    expect(parseHandle("instagram", "instagram.com/ada.makes/")).toMatchObject({ ok: true, handle: "ada.makes" });
    expect(parseHandle("tiktok", "https://www.tiktok.com/@ada.makes?lang=en")).toMatchObject({ ok: true, handle: "ada.makes" });
    expect(parseHandle("linkedin", "https://www.linkedin.com/in/ada-lovelace-123/")).toMatchObject({ ok: true, handle: "ada-lovelace-123" });
  });

  it("rejects invalid handles and foreign links", () => {
    expect(parseHandle("x", "this_handle_is_too_long").ok).toBe(false);
    expect(parseHandle("instagram", "https://x.com/ada").ok).toBe(false);
    expect(parseHandle("facebook", "https://facebook.com/profile.php?id=1").ok).toBe(false);
    expect(parseHandle("instagram", "ada..makes").ok).toBe(false);
  });

  it("validates campaign post links per platform", () => {
    expect(validatePostUrl("x", "https://x.com/ada/status/123#frag")).toEqual({ ok: true, url: "https://x.com/ada/status/123" });
    expect(validatePostUrl("x", "https://instagram.com/p/abc").ok).toBe(false);
    expect(validatePostUrl("instagram", "javascript:alert(1)").ok).toBe(false);
  });
});

describe("urls", () => {
  it("only allows public http(s) URLs", () => {
    expect(safeHttpUrl("brand.com/launch")?.toString()).toBe("https://brand.com/launch");
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpUrl("data:text/html,hi")).toBeNull();
    expect(safeHttpUrl("https://user:pass@brand.com")).toBeNull();
    expect(safeHttpUrl("http://localhost:3000")).toBeNull();
    expect(safeHttpUrl("http://127.0.0.1")).toBeNull();
    expect(displayUrl("https://www.brand.com/launch/")).toBe("brand.com/launch");
  });
});

describe("currency", () => {
  it("respects each currency's minor units", () => {
    expect(minorDigits("USD")).toBe(2);
    expect(minorDigits("JPY")).toBe(0);
    expect(toMinorUnits(1200.5, "USD")).toBe(120050);
    expect(toMinorUnits(80000, "JPY")).toBe(80000);
    expect(fromMinorUnits(4500000, "INR")).toBe(45000);
  });

  it("formats without assuming USD", () => {
    expect(formatMoney(1200, "USD")).toBe("$1,200");
    expect(formatMoney(45000, "INR")).toBe("₹45,000");
    expect(formatMoney(19.99, "EUR")).toBe("€19.99");
  });
});
