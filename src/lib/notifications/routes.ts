/**
 * Where a notification points. Entity types come from the Notification row
 * (written by the actions themselves); unknown types land on the dashboard.
 */
const ROUTES: Record<string, string> = {
  Document: "/documents",
  Invoice: "/invoices",
  Payment: "/payments",
  Reminder: "/reminders",
  BusinessParty: "/clients",
  Declaration: "/declarations",
  AdministrativeRequest: "/administration",
  ShareLink: "/dashboard",
};

export function entityRoute(entityType: string | null | undefined): string {
  if (!entityType) return "/dashboard";
  return ROUTES[entityType] ?? "/dashboard";
}
