/** Only same-site relative paths are allowed as post-sign-in destinations. */
export function safeNext(value: unknown, fallback = "/studio"): string {
  if (typeof value !== "string") return fallback;
  const v = value.trim();
  if (!v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\") || v.length > 300) return fallback;
  if (/[\u0000-\u001f]/.test(v)) return fallback;
  return v;
}
