import type { Location } from "../types";

const GAP = 3600e3;
const DAY = 24 * 3600e3;
export const HORIZON_DAYS = 14;

const two = (n: number) => String(n).padStart(2, "0");

export const localDay = (date: Date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
export const daysAhead = (days: number) => new Date(Date.now() + days * DAY);
export const hours = Array.from({ length: 24 }, (_, h) => `${two(h)}:00`);

export function nextSaturday() {
  const day = new Date().getDay();
  return daysAhead((6 - day + 7) % 7 || 7);
}

export function parseStart(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function clash(location: Location, start: Date, due: Date) {
  return location.busy.find(
    b => start.getTime() < new Date(b.to).getTime() + GAP && new Date(b.from).getTime() < due.getTime() + GAP,
  );
}
