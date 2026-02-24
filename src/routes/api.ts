import { Hono } from "hono";
import type { Env } from "../index";
import {
  getEventTypeById,
  atomicCreateBooking,
  updateBookingGoogleEvent,
} from "../db/queries";
import type { User } from "../db/queries";
import { localTimeToUTC } from "../lib/time";
import { notifyNewBooking } from "../services/notifications";
import { GoogleCalendarService } from "../services/calendar";

const app = new Hono<{ Bindings: Env }>();

app.post("/api/book", async (c) => {
  const body = await c.req.parseBody();

  const eventTypeId = parseInt(body.event_type_id as string);
  const date = body.date as string;
  const time = body.time as string;
  const timezone = body.timezone as string;
  const name = (body.name as string)?.trim();
  const email = (body.email as string)?.trim();
  const notes = (body.notes as string)?.trim() || "";

  // Validate required fields
  if (!eventTypeId || !date || !time || !timezone || !name || !email) {
    return c.text("Missing required fields", 400);
  }

  // Validate email format
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.text("Invalid email address", 400);
  }

  // Validate date format
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return c.text("Invalid date format", 400);
  }

  // Validate time format
  if (!/^\d{2}:\d{2}$/.test(time)) {
    return c.text("Invalid time format", 400);
  }

  const eventType = await getEventTypeById(c.env.DB, eventTypeId);
  if (!eventType || !eventType.active) {
    return c.text("Event type not found", 404);
  }

  // Calculate UTC start/end
  const startTimeUtc = localTimeToUTC(date, time, timezone);
  const endTimeUtc = new Date(
    new Date(startTimeUtc).getTime() + eventType.duration_minutes * 60000
  ).toISOString();

  // Atomic insert with overlap check
  const booking = await atomicCreateBooking(c.env.DB, {
    event_type_id: eventType.id,
    user_id: eventType.user_id,
    customer_name: name,
    customer_email: email,
    start_time: startTimeUtc,
    end_time: endTimeUtc,
    notes,
  });

  if (!booking) {
    return c.text("This time slot is no longer available. Please choose another time.", 409);
  }

  // Notify business owner via Telegram (fire and forget)
  const user = await c.env.DB
    .prepare("SELECT * FROM users WHERE id = ?")
    .bind(eventType.user_id)
    .first<User>();

  if (user) {
    try {
      await notifyNewBooking(c.env.BOT_TOKEN, user, eventType, booking);
    } catch {
      // Notification failure shouldn't block booking
    }

    // Create Google Calendar event if user has tokens (fire and forget)
    if (user.google_tokens) {
      try {
        const calService = await GoogleCalendarService.fromUser(user, c.env);
        const result = await calService.createEvent({
          summary: `${eventType.name} — ${booking.customer_name}`,
          description: `Booked by ${booking.customer_name} (${booking.customer_email})${
            booking.notes ? `\n\nNotes: ${booking.notes}` : ""
          }`,
          startTime: booking.start_time,
          endTime: booking.end_time,
          attendeeEmail: booking.customer_email,
          googleMeet: eventType.google_meet === 1,
        });
        await updateBookingGoogleEvent(
          c.env.DB,
          booking.id,
          result.eventId,
          result.meetUrl
        );
      } catch {
        // Google Calendar failure shouldn't block booking confirmation
      }
    }
  }

  // Redirect to confirmation page
  const ownerUsername = user ? user.username : "";
  return c.redirect(`/${ownerUsername}/confirmed/${booking.id}`);
});

export default app;
