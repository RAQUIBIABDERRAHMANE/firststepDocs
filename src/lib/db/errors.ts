/**
 * True for Prisma's unique-constraint violation (P2002).
 *
 * Checked structurally rather than with `instanceof` so it keeps working when
 * the error comes from a different copy of the Prisma runtime (driver adapters,
 * bundling, tests).
 */
export function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  );
}
