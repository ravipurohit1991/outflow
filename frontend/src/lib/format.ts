import type { BillingInterval } from "../types";

export function money(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

/** Parse an ISO date string as a local date (not UTC midnight). */
export function parseIso(iso: string): Date {
  return new Date(`${iso}T00:00:00`);
}

export function shortDate(iso: string): string {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(
    parseIso(iso),
  );
}

export function longDate(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(parseIso(iso));
}

export function monthLabel(year: number, month: number): string {
  return new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(
    new Date(year, month - 1, 1),
  );
}

export function daysUntil(iso: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parseIso(iso).getTime() - today.getTime()) / 86_400_000);
}

export function relativeDays(iso: string): string {
  const days = daysUntil(iso);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  if (days < 0) return `${-days} days ago`;
  return `in ${days} days`;
}

export function cycleLabel(every: number, interval: BillingInterval): string {
  return every === 1 ? `every ${interval}` : `every ${every} ${interval}s`;
}

export function percentChange(from: number, to: number): string {
  if (from <= 0) return "";
  const pct = ((to - from) / from) * 100;
  const sign = pct >= 0 ? "+" : "−";
  return `${sign}${Math.abs(pct).toFixed(0)}%`;
}
