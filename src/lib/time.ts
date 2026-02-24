// Timezone conversion helpers using the Intl API (fully supported in Workers)

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export { DAY_NAMES, DAY_SHORT };

/**
 * Get the day of week (0=Sun) for a given date string in a timezone.
 */
export function getDayOfWeekInTimezone(dateStr: string, timezone: string): number {
  const date = new Date(dateStr + "T12:00:00Z");
  const formatter = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: timezone,
  });
  const dayStr = formatter.format(date);
  return DAY_SHORT.indexOf(dayStr);
}

/**
 * Convert a local time (HH:MM) on a specific date to a UTC ISO string.
 * dateStr: "YYYY-MM-DD", localTime: "HH:MM", timezone: IANA timezone
 */
export function localTimeToUTC(dateStr: string, localTime: string, timezone: string): string {
  // Build a date in the target timezone by trial:
  // Start with a guess, then adjust based on the offset
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hours, minutes] = localTime.split(":").map(Number);

  // Create a UTC date as initial guess
  const guess = new Date(Date.UTC(year, month - 1, day, hours, minutes));

  // Get what time this guess is in the target timezone
  const parts = getDatePartsInTimezone(guess, timezone);
  const offsetMs =
    (parts.hours - hours) * 3600000 +
    (parts.minutes - minutes) * 60000 +
    (parts.day - day) * 86400000;

  const adjusted = new Date(guess.getTime() - offsetMs);

  // Verify and do a second adjustment if needed (DST edge cases)
  const check = getDatePartsInTimezone(adjusted, timezone);
  if (check.hours !== hours || check.minutes !== minutes) {
    const offsetMs2 =
      (check.hours - hours) * 3600000 +
      (check.minutes - minutes) * 60000 +
      (check.day - day) * 86400000;
    return new Date(adjusted.getTime() - offsetMs2).toISOString();
  }

  return adjusted.toISOString();
}

function getDatePartsInTimezone(date: Date, timezone: string) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((p) => [p.type, p.value])
  );
  return {
    year: parseInt(parts.year),
    month: parseInt(parts.month),
    day: parseInt(parts.day),
    hours: parseInt(parts.hour) % 24, // "24" → 0
    minutes: parseInt(parts.minute),
  };
}

/**
 * Format an ISO UTC timestamp in a user's timezone for display.
 */
export function formatTimeInTimezone(isoUtc: string, timezone: string): string {
  const date = new Date(isoUtc);
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatDateInTimezone(isoUtc: string, timezone: string): string {
  const date = new Date(isoUtc);
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatDateTimeInTimezone(isoUtc: string, timezone: string): string {
  const date = new Date(isoUtc);
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/**
 * Generate an array of date strings ("YYYY-MM-DD") for the next N days,
 * starting from today in the given timezone.
 */
export function getNextDays(timezone: string, count: number): string[] {
  const now = new Date();
  const todayParts = getDatePartsInTimezone(now, timezone);
  const dates: string[] = [];

  for (let i = 0; i < count; i++) {
    const d = new Date(Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day + i, 12));
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    dates.push(`${y}-${m}-${dd}`);
  }

  return dates;
}

/**
 * Check if a given date string is today in the user's timezone.
 */
export function isTodayInTimezone(dateStr: string, timezone: string): boolean {
  const todayDates = getNextDays(timezone, 1);
  return todayDates[0] === dateStr;
}

/**
 * Get the current time in HH:MM format in a timezone.
 */
export function getCurrentTimeInTimezone(timezone: string): string {
  const now = new Date();
  const parts = getDatePartsInTimezone(now, timezone);
  return `${String(parts.hours).padStart(2, "0")}:${String(parts.minutes).padStart(2, "0")}`;
}
