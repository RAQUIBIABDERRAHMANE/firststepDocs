/**
 * Date parsing for client-supplied values.
 *
 * `new Date("not a date")` produces an Invalid Date, and passing that to Prisma
 * throws a 500. Every route that accepts a date string must go through this
 * helper so bad input becomes a 400 with a field-specific message.
 *
 * Accepted format: `YYYY-MM-DD` optionally followed by a time part
 * (`T…` or a space). That covers `<input type="date">` and ISO timestamps while
 * rejecting loosely-parseable strings like `"2026"` or `"next tuesday"`.
 */

export type ParsedDate =
  | { ok: true; date: Date | null }
  | { ok: false; error: string };

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/;

export function parseDateInput(
  value: unknown,
  field = "date"
): ParsedDate {
  if (value === undefined || value === null) {
    return { ok: true, date: null };
  }

  if (typeof value !== "string") {
    return { ok: false, error: `${field} must be a date string` };
  }

  const trimmed = value.trim();
  if (trimmed === "") {
    return { ok: true, date: null };
  }

  const match = DATE_PATTERN.exec(trimmed);
  if (!match) {
    return { ok: false, error: `${field} must use the YYYY-MM-DD format` };
  }

  const [, year, month, day] = match;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    return { ok: false, error: `${field} is not a valid date` };
  }

  // `new Date("2026-02-31")` silently rolls over to March 3. For plain dates,
  // require the parsed value to round-trip to the exact calendar day.
  if (trimmed.length === 10) {
    if (
      date.getUTCFullYear() !== Number(year) ||
      date.getUTCMonth() + 1 !== Number(month) ||
      date.getUTCDate() !== Number(day)
    ) {
      return { ok: false, error: `${field} is not a valid calendar date` };
    }
  }

  return { ok: true, date };
}

/**
 * Convenience wrapper for required dates: empty is an error, not `null`.
 */
export function parseRequiredDate(
  value: unknown,
  field = "date"
): { ok: true; date: Date } | { ok: false; error: string } {
  const parsed = parseDateInput(value, field);
  if (!parsed.ok) return parsed;
  if (parsed.date === null) {
    return { ok: false, error: `${field} is required` };
  }
  return { ok: true, date: parsed.date };
}
