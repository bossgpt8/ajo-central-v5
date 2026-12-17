import { ensure, type Schedule } from "./types";
export function date(value: unknown): string {
  ensure(typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value), "Use a valid YYYY-MM-DD date.");
  const d = new Date(`${value}T12:00:00Z`);
  ensure(Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value && value >= "2000-01-01" && value <= "2199-12-31", "Date is invalid or outside 2000–2199.");
  return value;
}
export function today() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (key: string) => parts.find(p => p.type === key)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}
export function shift(day: string, days: number) {
  ensure(Number.isInteger(days) && Math.abs(days) <= 3660, "Shift must be a whole number of days within ten years.");
  const d = new Date(`${date(day)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return date(d.toISOString().slice(0, 10));
}
export function uniqueDates(values: string[]) {
  ensure(values.length > 0 && values.length <= 366, "Choose between 1 and 366 dates.");
  const valid = values.map(date);
  ensure(new Set(valid).size === valid.length, "Duplicate custom dates are not allowed.");
  return valid.sort();
}
export function scheduleDates(schedule: Schedule) {
  if (schedule.kind === "custom") return uniqueDates(schedule.dates);
  const anchor = date(schedule.startDate);
  ensure(Number.isInteger(schedule.count) && schedule.count >= 1 && schedule.count <= 366, "Choose 1–366 contribution periods.");
  ensure(Number.isInteger(schedule.interval) && schedule.interval >= 1 && schedule.interval <= 366, "Choose a valid interval.");
  const start = new Date(`${anchor}T12:00:00Z`);
  return Array.from({ length: schedule.count }, (_, i) => {
    if (schedule.kind !== "monthly") return shift(anchor, i * (schedule.kind === "weekly" ? 7 : schedule.kind === "interval" ? schedule.interval : 1));
    const first = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1, 12));
    const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0, 12)).getUTCDate();
    first.setUTCDate(Math.min(start.getUTCDate(), last));
    return date(first.toISOString().slice(0, 10));
  });
}
