import type { AvailabilityRule, Booking } from "../db/queries";
import {
  getDayOfWeekInTimezone,
  localTimeToUTC,
  getCurrentTimeInTimezone,
  isTodayInTimezone,
} from "../lib/time";

export interface BusyPeriod {
  start: string; // ISO 8601 UTC
  end: string;
}

export interface TimeSlot {
  start: string; // ISO 8601 UTC
  end: string;
  startLocal: string; // HH:MM in user's timezone
}

/**
 * Calculate available time slots for a given date.
 *
 * @param date - "YYYY-MM-DD" date string
 * @param timezone - IANA timezone of the business owner
 * @param rules - availability rules for the user
 * @param bookings - existing confirmed bookings that overlap the date
 * @param durationMinutes - event duration
 * @param bufferMinutes - buffer between events
 * @param busyPeriods - external calendar busy periods (Phase 2)
 */
export function calculateAvailableSlots(
  date: string,
  timezone: string,
  rules: AvailabilityRule[],
  bookings: Booking[],
  durationMinutes: number,
  bufferMinutes: number,
  busyPeriods: BusyPeriod[] = []
): TimeSlot[] {
  const dayOfWeek = getDayOfWeekInTimezone(date, timezone);

  // Find applicable rules for this day
  const dayRules = rules.filter((r) => r.day_of_week === dayOfWeek);
  if (dayRules.length === 0) return [];

  const slots: TimeSlot[] = [];

  for (const rule of dayRules) {
    // Convert rule boundaries to UTC
    const windowStartUtc = localTimeToUTC(date, rule.start_time, timezone);
    const windowEndUtc = localTimeToUTC(date, rule.end_time, timezone);
    const windowStart = new Date(windowStartUtc).getTime();
    const windowEnd = new Date(windowEndUtc).getTime();

    const slotDuration = durationMinutes * 60000;
    const buffer = bufferMinutes * 60000;

    // If today, skip slots in the past
    let effectiveStart = windowStart;
    if (isTodayInTimezone(date, timezone)) {
      const nowLocal = getCurrentTimeInTimezone(timezone);
      const nowUtc = localTimeToUTC(date, nowLocal, timezone);
      const nowMs = new Date(nowUtc).getTime();
      if (nowMs > effectiveStart) {
        // Snap to next slot boundary
        const elapsed = nowMs - effectiveStart;
        const slotsElapsed = Math.ceil(elapsed / (slotDuration + buffer));
        effectiveStart = windowStart + slotsElapsed * (slotDuration + buffer);
      }
    }

    // Generate slots
    let cursor = effectiveStart;
    while (cursor + slotDuration <= windowEnd) {
      const slotStart = cursor;
      const slotEnd = cursor + slotDuration;
      const slotStartIso = new Date(slotStart).toISOString();
      const slotEndIso = new Date(slotEnd).toISOString();

      // Check overlap with existing bookings (including buffer)
      const hasBookingConflict = bookings.some((b) => {
        const bStart = new Date(b.start_time).getTime() - buffer;
        const bEnd = new Date(b.end_time).getTime() + buffer;
        return slotStart < bEnd && slotEnd > bStart;
      });

      // Check overlap with external busy periods
      const hasBusyConflict = busyPeriods.some((bp) => {
        const bpStart = new Date(bp.start).getTime();
        const bpEnd = new Date(bp.end).getTime();
        return slotStart < bpEnd && slotEnd > bpStart;
      });

      if (!hasBookingConflict && !hasBusyConflict) {
        // Extract local time string
        const localHour = String(
          new Date(slotStart).toLocaleString("en-US", {
            timeZone: timezone,
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          })
        );
        // Use Intl for reliable formatting
        const parts = new Intl.DateTimeFormat("en-US", {
          timeZone: timezone,
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).formatToParts(new Date(slotStart));
        const h = parts.find((p) => p.type === "hour")?.value ?? "00";
        const m = parts.find((p) => p.type === "minute")?.value ?? "00";
        const startLocal = `${h}:${m}`;

        slots.push({ start: slotStartIso, end: slotEndIso, startLocal });
      }

      cursor += slotDuration + buffer;
    }
  }

  return slots.sort(
    (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()
  );
}
