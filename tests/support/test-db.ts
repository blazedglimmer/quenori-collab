/**
 * The integration-test database from TEST_DATABASE_URL, or null to skip those
 * tests. The tests delete everything in it, so its name must contain "test":
 * a guard against pointing them at a development or production database.
 */
export function testDatabaseUrl(): string | null {
  const url = process.env.TEST_DATABASE_URL?.trim();
  if (!url) return null;
  const name = decodeURIComponent(new URL(url).pathname.slice(1));
  if (!/test/i.test(name)) {
    throw new Error(
      `TEST_DATABASE_URL must name a database containing "test" (got "${name}"). The integration tests delete all of its data.`,
    );
  }
  return url;
}
