/**
 * Shared request validation for the public form routes. Untrusted JSON can
 * hold any type in any field, so every value is type-checked before use.
 */

/** Parses a JSON object body. Returns null for bad JSON, null, arrays and primitives. */
export async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  const parsed: unknown = await request.json().catch(() => null);
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  return parsed as Record<string, unknown>;
}

/** Returns the string truncated to max, or "" for any other type. */
export function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}

/** True when the value is absent or a string within the limit. Rejects other types and overlong input. */
export function isOptionalString(v: unknown, max: number): boolean {
  return v === undefined || v === null || (typeof v === "string" && v.length <= max);
}

/** Array of short strings, capped in count and length. Anything else becomes []. */
export function strList(v: unknown, maxItems: number, maxLen: number): string[] {
  return Array.isArray(v)
    ? v
        .filter((x): x is string => typeof x === "string")
        .slice(0, maxItems)
        .map((x) => x.slice(0, maxLen))
    : [];
}

// Built from char codes so the source holds no raw line separators.
const CONTROL_RE = new RegExp("[\\u0000-\\u001f\\u007f\\u2028\\u2029]+", "g");

/** Collapses CR, LF and other control characters so a value is safe in an email subject. */
export function oneLine(s: string): string {
  return s.replace(CONTROL_RE, " ").trim();
}

export const BAD_BODY = { error: "Invalid request body" };
export const BAD_FIELD = { error: "Invalid field value" };
