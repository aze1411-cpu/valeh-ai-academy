import { TIMEZONE } from "./config";
export function bakuDate(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("az-AZ", { timeZone: TIMEZONE, dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
}
export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("az-AZ", { timeZone: TIMEZONE, dateStyle: "medium" }).format(new Date(iso));
}
