import { format, differenceInCalendarDays } from "date-fns";
import { fr, enUS } from "date-fns/locale";

export function formatCurrency(
  amount: number | string | null | undefined,
  currency = "MAD",
  locale = "fr-MA"
): string {
  if (amount === null || amount === undefined || amount === "") return "—";
  const num = typeof amount === "string" ? Number(amount) : amount;
  if (Number.isNaN(num)) return "—";
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${num.toFixed(2)} ${currency}`;
  }
}

export function formatDate(
  date: Date | string | null | undefined,
  dateFormat = "dd/MM/yyyy",
  lang: "fr" | "en" | "ar" = "fr"
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return format(d, dateFormat, {
    locale: lang === "en" ? enUS : fr,
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const k = 1024;
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${units[i]}`;
}

export function maskSensitiveValue(value: string | null | undefined, visibleEnd = 4): string {
  if (!value) return "—";
  const clean = value.replace(/\s+/g, "");
  if (clean.length <= visibleEnd) return "••••";
  return `${"•".repeat(Math.min(12, clean.length - visibleEnd))} ${clean.slice(-visibleEnd)}`;
}

export type ExpirationStatus = "VALID" | "EXPIRING_SOON" | "EXPIRED" | "NO_EXPIRATION";

export function getDocumentExpirationStatus(
  expirationDate: Date | string | null | undefined,
  warningDays = 30
): { status: ExpirationStatus; daysRemaining: number | null } {
  if (!expirationDate) {
    return { status: "NO_EXPIRATION", daysRemaining: null };
  }
  const exp = typeof expirationDate === "string" ? new Date(expirationDate) : expirationDate;
  if (Number.isNaN(exp.getTime())) {
    return { status: "NO_EXPIRATION", daysRemaining: null };
  }
  const daysRemaining = differenceInCalendarDays(exp, new Date());
  if (daysRemaining < 0) {
    return { status: "EXPIRED", daysRemaining };
  }
  if (daysRemaining <= warningDays) {
    return { status: "EXPIRING_SOON", daysRemaining };
  }
  return { status: "VALID", daysRemaining };
}
