export type BangladeshDayRange = {
  dateFrom: string;
  dateTo: string;
  start: Date;
  end: Date;
};

/** Bangladesh (UTC+6) day boundaries for YYYY-MM-DD strings. */
export function parseBangladeshDayRange(
  dateFrom: string,
  dateTo?: string,
): BangladeshDayRange {
  const from = String(dateFrom || "").trim();
  const to = String(dateTo || from).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    throw new Error("Invalid date format. Use YYYY-MM-DD.");
  }
  if (to < from) {
    throw new Error("End date must be on or after start date.");
  }
  const spanDays =
    Math.floor(
      (new Date(`${to}T23:59:59.999+06:00`).getTime() -
        new Date(`${from}T00:00:00+06:00`).getTime()) /
        (24 * 60 * 60 * 1000),
    ) + 1;
  const maxRangeDays = Number(process.env.SYNDICATION_MAX_RANGE_DAYS ?? 31);
  if (spanDays > maxRangeDays) {
    throw new Error(`Date range too wide (max ${maxRangeDays} days).`);
  }
  return {
    dateFrom: from,
    dateTo: to,
    start: new Date(`${from}T00:00:00+06:00`),
    end: new Date(`${to}T23:59:59.999+06:00`),
  };
}

export function publishedAtInRange(
  publishedAt: string | undefined,
  start: Date,
  end: Date,
): boolean {
  if (!publishedAt) return false;
  const pub = new Date(publishedAt);
  if (Number.isNaN(pub.getTime())) return false;
  return pub >= start && pub <= end;
}

export function estimateDateScrapeMaxPages(start: Date): number {
  const daysBack = Math.max(
    1,
    Math.ceil((Date.now() - start.getTime()) / (24 * 60 * 60 * 1000)),
  );
  const fromEnv = parseInt(process.env.SYNDICATION_DATE_MAX_PAGES || "0", 10);
  if (fromEnv > 0) return fromEnv;
  return Math.min(150, Math.max(60, Math.ceil(daysBack * 2.5)));
}
