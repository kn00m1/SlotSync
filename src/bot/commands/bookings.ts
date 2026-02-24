import type { Context } from "grammy";
import { InlineKeyboard } from "grammy";
import type { Env } from "../../index";
import {
  getUserByTelegramId,
  getBookingsByUserId,
  cancelBooking,
  getBookingById,
  getEventTypeById,
} from "../../db/queries";
import { notifyCancellation } from "../../services/notifications";
import { formatDateTimeInTimezone } from "../../lib/time";
import { bookingActionsKeyboard } from "../keyboards";

export async function handleBookings(ctx: Context, env: Env): Promise<void> {
  const user = await getUserByTelegramId(env.DB, ctx.from!.id);
  if (!user) {
    await ctx.reply("Please run /start first to set up your account.");
    return;
  }

  const bookings = await getBookingsByUserId(env.DB, user.id, true);

  if (bookings.length === 0) {
    await ctx.reply("No upcoming bookings.\n\nShare your booking link with /link to get started!");
    return;
  }

  for (const booking of bookings) {
    const timeStr = formatDateTimeInTimezone(booking.start_time, user.timezone);
    const text =
      `📅 *${booking.event_name}*\n` +
      `🕐 ${timeStr}\n` +
      `👤 ${booking.customer_name}\n` +
      `📧 ${booking.customer_email}` +
      (booking.notes ? `\n📝 ${booking.notes}` : "");

    await ctx.reply(text, {
      parse_mode: "Markdown",
      reply_markup: bookingActionsKeyboard(booking.id),
    });
  }
}

export async function handleBookingsCallback(
  ctx: Context,
  env: Env,
  data: string
): Promise<void> {
  const parts = data.split(":");

  if (parts[1] === "cancel") {
    const bookingId = parseInt(parts[2]);

    if (parts[3] === "yes") {
      const booking = await getBookingById(env.DB, bookingId);
      if (!booking || booking.status === "cancelled") {
        await ctx.answerCallbackQuery("Booking already cancelled.");
        return;
      }

      await cancelBooking(env.DB, bookingId);
      await ctx.editMessageText("Booking cancelled. ✅");
      return;
    }

    if (parts[3] === "no") {
      await ctx.editMessageText("Cancellation aborted.");
      return;
    }

    // First click — confirm
    const kb = new InlineKeyboard()
      .text("Yes, cancel", `bookings:cancel:${bookingId}:yes`)
      .text("No, keep it", `bookings:cancel:${bookingId}:no`);

    await ctx.editMessageText("Are you sure you want to cancel this booking?", {
      reply_markup: kb,
    });
  }
}
