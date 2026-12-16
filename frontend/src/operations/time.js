import { clock, seconds } from "./common.js";

export const localISO = (v) => (v ? v.slice(0, 16) + ":00+07:00" : null);
export function dateText(value, withTime = false) {
  const iso = new Date(+new Date(value) + 7 * 3600000).toISOString();
  return withTime
    ? iso.slice(11, 16) + " · " + iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4)
    : iso.slice(0, 10);
}
export function stamp(c, s) {
  if (!c?.origin) return s>=86400 ? `+${Math.floor(s/86400)} · ${clock(s%86400)}` : clock(s);
  return dateText(new Date(+new Date(c.origin) + 1000 * s), true);
}
export function inputTime(c, s) {
  return c?.origin
    ? new Date(+new Date(c.origin) + 7 * 3600000 + 1000 * s).toISOString().slice(0, 16)
    : clock(s % 86400);
}
export function elapsed(c, v) {
  if (!v) return NaN;
  return c?.origin ? (+new Date(localISO(v)) - Date.parse(c.origin)) / 1000 : seconds(v);
}
