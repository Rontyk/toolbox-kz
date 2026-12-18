import type { Item } from "../types";

export const SUPPORT = { phone: "+7 700 000 00 00", telegram: "@toolboxkz_support" };

const OVERDUE_MULTIPLIER = 1.5;

export const overdueHour = (priceHour: number) => priceHour * OVERDUE_MULTIPLIER;
export const overdueDay = (item: Item) => item.priceDay * OVERDUE_MULTIPLIER;
export const protectionPrice = (base: number) => Math.max(200, Math.ceil(base / 10));

export const money = (value: number | null) => `${Math.round(value ?? 0).toLocaleString("ru-RU")} ₸`;

export const dateTime = (value: string | Date | null) =>
  value
    ? new Date(value).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })
    : "";

export function plural(n: number, one: string, few: string, many: string) {
  const tens = n % 100;
  const ones = n % 10;
  if (tens > 10 && tens < 20) return `${n} ${many}`;
  return `${n} ${ones === 1 ? one : ones > 1 && ones < 5 ? few : many}`;
}

export function duration(ms: number) {
  const minutes = Math.max(0, Math.floor(ms / 60e3));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days) return `${days} сут. ${hours} ч`;
  return hours ? `${hours} ч ${minutes % 60} мин` : `${minutes} мин`;
}
