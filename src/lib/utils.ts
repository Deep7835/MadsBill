import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Case-insensitive A–Z that puts "Item 2" before "Item 10". */
export function compareText(a: string | null | undefined, b: string | null | undefined): number {
  return (a ?? "").localeCompare(b ?? "", "en", { sensitivity: "base", numeric: true });
}

/**
 * Group products by category for a picker: categories A–Z ("Other" last),
 * products A–Z inside each.
 */
export function groupByCategory<T extends { name: string; category: string | null }>(
  items: T[],
): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = item.category?.trim() || "Other";
    const list = groups.get(key) ?? [];
    list.push(item);
    groups.set(key, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a === "Other" ? 1 : b === "Other" ? -1 : compareText(a, b)))
    .map(([key, list]) => [key, [...list].sort((x, y) => compareText(x.name, y.name))]);
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
