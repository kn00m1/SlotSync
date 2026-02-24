import { Hono } from "hono";
import type { Env } from "../index";
import {
  getUserByUsername,
  getEventTypesByUserId,
  getEventTypeBySlug,
  getAvailabilityRules,
  getConfirmedBookingsInRange,
  getBookingById,
} from "../db/queries";
import type { BusyPeriod } from "../services/availability";
import { calculateAvailableSlots } from "../services/availability";
import { getNextDays, localTimeToUTC } from "../lib/time";
import { BookingPage } from "../views/booking-page";
import { TimeSlotsPage } from "../views/time-slots";
import { ConfirmationPage } from "../views/confirmation";

const app = new Hono<{ Bindings: Env }>();

// Booking confirmation page
app.get("/:username/confirmed/:id", async (c) => {
  const user = await getUserByUsername(c.env.DB, c.req.param("username"));
  if (!user) return c.text("Not found", 404);

  const booking = await getBookingById(c.env.DB, parseInt(c.req.param("id")));
  if (!booking || booking.user_id !== user.id) return c.text("Not found", 404);

  return c.html(<ConfirmationPage user={user} booking={booking} />);
});

// Event type page (date picker + slots + booking form)
app.get("/:username/:slug", async (c) => {
  const user = await getUserByUsername(c.env.DB, c.req.param("username"));
  if (!user) return c.text("Not found", 404);

  const eventType = await getEventTypeBySlug(c.env.DB, user.id, c.req.param("slug"));
  if (!eventType) return c.text("Not found", 404);

  const dates = getNextDays(user.timezone, 14);
  const selectedDate = c.req.query("date") || null;
  const selectedTime = c.req.query("time") || null;

  let slots: { start: string; end: string; startLocal: string }[] = [];

  if (selectedDate) {
    // Validate date is within our range
    if (!dates.includes(selectedDate)) {
      return c.text("Invalid date", 400);
    }

    const rules = await getAvailabilityRules(c.env.DB, user.id);

    // Get day boundaries in UTC for booking lookup
    const dayStartUtc = localTimeToUTC(selectedDate, "00:00", user.timezone);
    const dayEndUtc = localTimeToUTC(selectedDate, "23:59", user.timezone);
    const bookings = await getConfirmedBookingsInRange(c.env.DB, user.id, dayStartUtc, dayEndUtc);

    // Phase 2: read KV cache for external calendar busy periods
    let busyPeriods: BusyPeriod[] = [];
    try {
      const cached = await c.env.KV.get(`calendar:busy:${user.id}`);
      if (cached) {
        busyPeriods = JSON.parse(cached);
      }
    } catch {
      // Cache miss or parse error — proceed without external busy periods
    }

    slots = calculateAvailableSlots(
      selectedDate,
      user.timezone,
      rules,
      bookings,
      eventType.duration_minutes,
      eventType.buffer_minutes,
      busyPeriods
    );
  }

  return c.html(
    <TimeSlotsPage
      user={user}
      eventType={eventType}
      dates={dates}
      selectedDate={selectedDate}
      slots={slots}
      selectedTime={selectedTime}
      timezone={user.timezone}
    />
  );
});

// User profile page (event type listing)
app.get("/:username", async (c) => {
  const user = await getUserByUsername(c.env.DB, c.req.param("username"));
  if (!user) return c.text("Not found", 404);

  const eventTypes = await getEventTypesByUserId(c.env.DB, user.id, true);

  return c.html(<BookingPage user={user} eventTypes={eventTypes} />);
});

export default app;
