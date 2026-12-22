// South African Standard Time is UTC+2 all year (no daylight saving).
export const TZ = "Africa/Johannesburg";

export function today(now: Date = new Date()) {
  return new Date(now.getTime() + 2 * 3600_000).toISOString().slice(0, 10);
}
export function addDays(day: string, n: number) {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const atSast = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+02:00`);
/** ISO weekday: 1 = Monday ... 7 = Sunday */
export const weekday = (day: string) => new Date(day + "T00:00:00Z").getUTCDay() || 7;

const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-ZA", { timeZone: TZ, ...o });
export const fmtTime = (d: string | Date) => f({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(d));
export const fmtDate = (d: string | Date) => f({ day: "numeric", month: "long", year: "numeric" }).format(new Date(d));
export const fmtShort = (d: string | Date) => f({ weekday: "short", day: "numeric", month: "short" }).format(new Date(d));
export const fmtLong = (d: string | Date) => f({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(d));
