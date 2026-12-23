// Times as the patient's phone shows them, sent with its time zone so the day stays the patient's day.
const two = (n) => String(n).padStart(2, '0');

export const localDay = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const localMinute = (d = new Date()) => `${localDay(d)}T${two(d.getHours())}:${two(d.getMinutes())}`;

export function withZone(local) {
  const off = -new Date(local).getTimezoneOffset();
  return `${local}:00${off < 0 ? '-' : '+'}${two(Math.floor(Math.abs(off) / 60))}:${two(Math.abs(off) % 60)}`;
}
