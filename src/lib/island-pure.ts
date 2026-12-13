import { differenceInCalendarDays } from "date-fns";

/**
 * Pure helpers for the island, kept out of `island.ts` so unit tests do not
 * import the browser-only toast library.
 */

/**
 * The island hugs the top edge, like a Dynamic Island. It is intentionally
 * transparent about route: the header search field was replaced by an icon
 * button, so the centre of the top bar is free on every page.
 */
export function islandOffsetFor(_pathname: string): number {
  // Kept as a parameter for future route-aware placement.
  void _pathname;
  return 10;
}

export function deadlineLabel(
  reminder: { title: string; dueDate: string | Date } | null | undefined,
  now: Date = new Date()
): string | undefined {
  if (!reminder) return undefined;
  const days = differenceInCalendarDays(new Date(reminder.dueDate), now);
  const when =
    days < 0
      ? `En retard de ${Math.abs(days)}j`
      : days === 0
        ? "Aujourd'hui"
        : `J-${days}`;
  return `${when} · ${reminder.title}`;
}
