const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export const BN_MONTHS = [
  "জানুয়ারি",
  "ফেব্রুয়ারি",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টেম্বর",
  "অক্টোবর",
  "নভেম্বর",
  "ডিসেম্বর",
];

export const BN_WEEKDAYS = [
  "রবিবার",
  "সোমবার",
  "মঙ্গলবার",
  "বুধবার",
  "বৃহস্পতিবার",
  "শুক্রবার",
  "শনিবার",
];

export const BN_WEEKDAYS_SHORT = [
  "রবি",
  "সোম",
  "মঙ্গল",
  "বুধ",
  "বৃহ",
  "শুক্র",
  "শনি",
];

export function toBengaliNumber(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function ymdToDate(ymd: string | null | undefined): Date | null {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const parts = ymd.split("-").map(Number);
  const y = parts[0]!;
  const m = parts[1]!;
  const d = parts[2]!;
  return new Date(y, m - 1, d);
}

export function dateToYmd(date: Date | null | undefined): string {
  if (!date) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatBnDateLabel(ymd: string): string {
  const date = ymdToDate(ymd);
  if (!date) return "";
  return `${toBengaliNumber(date.getDate())} ${BN_MONTHS[date.getMonth()]}, ${toBengaliNumber(date.getFullYear())}`;
}

export function formatBnDateRangeLabel(from?: string, to?: string): string {
  if (!from && !to) return "";
  if (from && (!to || from === to)) return formatBnDateLabel(from);
  if (from && to)
    return `${formatBnDateLabel(from)} – ${formatBnDateLabel(to)}`;
  return formatBnDateLabel(to!);
}

export function compareYmd(a?: string, b?: string): number {
  if (!a || !b) return 0;
  return a.localeCompare(b);
}

export function isYmdInRange(ymd: string, from: string, to: string): boolean {
  if (!ymd || !from || !to) return false;
  const start = from <= to ? from : to;
  const end = from <= to ? to : from;
  return ymd >= start && ymd <= end;
}

/** Full Bengali date with weekday — for navbar / article meta. */
export function formatBengaliDate(ms: number | string | Date): string {
  const d = ms instanceof Date ? ms : new Date(ms);
  return `${toBengaliNumber(d.getDate())} ${BN_MONTHS[d.getMonth()]} ${toBengaliNumber(d.getFullYear())}, ${BN_WEEKDAYS[d.getDay()]}`;
}

/** Compact relative time in Bengali. */
export function timeAgoBengali(ms: number | string | Date | null | undefined): string {
  if (ms == null || ms === "") return "";
  const t = ms instanceof Date ? ms.getTime() : Number(new Date(ms).getTime());
  if (!Number.isFinite(t)) return "";
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 60) return `${toBengaliNumber(s)} সেকেন্ড আগে`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${toBengaliNumber(m)} মিনিট আগে`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${toBengaliNumber(h)} ঘণ্টা আগে`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${toBengaliNumber(d)} দিন আগে`;
  const w = Math.floor(d / 7);
  if (w < 5) return `${toBengaliNumber(w)} সপ্তাহ আগে`;
  return formatBengaliDate(t).split(",")[0] ?? "";
}
