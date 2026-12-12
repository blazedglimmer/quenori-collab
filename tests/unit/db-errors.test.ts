import { describe, expect, it } from "vitest";
import { DatabaseUnavailableError, describeDatabaseError, isDatabaseUnavailable, rethrowDatabaseError } from "@/server/db-errors";

function prismaError(code: string, message = "Invalid `db.creator.findMany()` invocation", modelName = "Creator") {
  return Object.assign(new Error(message), { name: "PrismaClientKnownRequestError", code, meta: { modelName } });
}

describe("database error classification", () => {
  it("treats connection failures as a temporary outage", () => {
    // What Prisma 7 + @prisma/adapter-pg raised for /explore when Postgres was down.
    expect(isDatabaseUnavailable(prismaError("ECONNREFUSED"))).toBe(true);
    expect(isDatabaseUnavailable(prismaError("P1001"))).toBe(true);
    expect(isDatabaseUnavailable(prismaError("P2024"))).toBe(true);
    expect(isDatabaseUnavailable(Object.assign(new Error("x"), { cause: { code: "57P01" } }))).toBe(true);
    expect(isDatabaseUnavailable(Object.assign(new Error("x"), { name: "PrismaClientInitializationError" }))).toBe(true);
  });

  it("does not hide schema or query bugs", () => {
    expect(isDatabaseUnavailable(prismaError("P2021"))).toBe(false); // table does not exist
    expect(isDatabaseUnavailable(prismaError("P2022"))).toBe(false); // column does not exist
    expect(isDatabaseUnavailable(new TypeError("boom"))).toBe(false);
    expect(isDatabaseUnavailable(null)).toBe(false);
  });

  it("keeps the classification across a \"use cache\" boundary", () => {
    // Next re-creates errors leaving a cached function as plain Errors with only
    // name and message, so the outage is converted before it crosses.
    let converted: unknown;
    try {
      rethrowDatabaseError(prismaError("ECONNREFUSED"));
    } catch (e) {
      converted = e;
    }
    expect(converted).toBeInstanceOf(DatabaseUnavailableError);
    expect((converted as Error).message).toBe("Database unavailable: ECONNREFUSED (Creator)");
    const rehydrated = Object.assign(new Error((converted as Error).message), { name: (converted as Error).name });
    expect(isDatabaseUnavailable(rehydrated)).toBe(true);

    // A real query bug keeps its identity, and without a code it is never mistaken for an outage.
    const bug = prismaError("P2022");
    expect(() => rethrowDatabaseError(bug)).toThrow(bug);
    expect(isDatabaseUnavailable(Object.assign(new Error(bug.message), { name: bug.name }))).toBe(false);
  });

  it("summarises errors for logs without connection strings", () => {
    const err = prismaError("ECONNREFUSED", "Invalid invocation\nconnect failed for postgresql://user:secret@db.example.com/app");
    const summary = describeDatabaseError(err);
    expect(summary).toMatchObject({ name: "PrismaClientKnownRequestError", code: "ECONNREFUSED", model: "Creator" });
    expect(summary.message).not.toContain("secret");
    expect(summary.message).toContain("<redacted-url>");
  });
});
