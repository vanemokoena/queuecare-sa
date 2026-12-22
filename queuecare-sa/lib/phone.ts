/** Normalises South African (and other E.164) numbers. Returns null if invalid. */
export function normalisePhone(input: string): string | null {
  let s = input.replace(/[\s\-().]/g, "");
  if (s.startsWith("00")) s = "+" + s.slice(2);
  if (/^0[1-8]\d{8}$/.test(s)) s = "+27" + s.slice(1);
  if (/^27\d{9}$/.test(s)) s = "+" + s;
  return /^\+[1-9]\d{8,14}$/.test(s) ? s : null;
}
